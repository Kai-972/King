//! Account layouts. See docs/ARCHITECTURE.md §7.1. Changing a layout is a [CONTRACT] change.

use anchor_lang::prelude::*;

use crate::constants::{MARKS, MAX_SEATS};

/// Global settings, base layer, cloned read-only into the ER.
#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    /// TEE validator identity every round delegates to.
    pub validator: Pubkey,
    /// Canonical SOL/USD price feed account (MagicBlock Pricing Oracle).
    pub feed: Pubkey,
    /// Fallback `tick` caller when the Hydra crank is unavailable.
    pub keeper: Pubkey,
    /// Only prize mint accepted for sponsored rounds (devnet test USDC).
    pub prize_mint: Pubkey,
    pub next_round_id: u64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum Phase {
    Open,
    Locked,
    Opening,
    Countdown,
    Live,
    Ended,
    Settled,
    Voided,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum VoidReason {
    None,
    HostCancelled,
    MissingOpening,
    NoOpeningPrice,
    FeedStale,
    FlatMarket,
}

/// Public per-seat state. `side` is current exposure (revealed once it takes effect).
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, Debug, InitSpace)]
pub struct Seat {
    pub wallet: Pubkey,
    pub session_key: Pubkey,
    pub occupied: bool,
    pub is_bot: bool,
    /// -1 Short, 0 Flat, +1 Long.
    pub side: i8,
    /// Cumulative virtual P&L in ticks.
    pub score: i64,
    /// Time-weight units (60 / tied-leaders per qualifying mark).
    pub weight: u32,
    /// Mark of the most recent automatic bank, 0 if none.
    pub bank_mark: u8,
    /// Incremented on every automatic exit; plans must reference the current value.
    pub exit_gen: u16,
    pub award: u64,
    pub claimed: bool,
}

/// Exact Borsh size of `Round` (derive(InitSpace) undercounts const-expression arrays; pinned by test).
pub const ROUND_SPACE: usize = 1219;

/// One match. Public. Delegated to the TEE from lock until settle.
#[account]
#[derive(InitSpace)]
pub struct Round {
    pub round_id: u64,
    pub rules_version: u16,
    pub bump: u8,
    pub vault_bump: u8,
    pub phase: Phase,
    pub void_reason: VoidReason,

    pub host: Pubkey,
    pub sponsor: Pubkey,
    pub mint: Pubkey,
    pub vault: Pubkey,
    pub pool: u64,
    pub capacity: u8,
    pub seat_count: u8,
    pub allow_bots: bool,

    pub feed: Pubkey,
    /// Hydra crank allowed to call `tick` (set by `open_round`).
    pub crank: Pubkey,
    /// Keeper allowed to call `tick` (copied from Config.keeper at create).
    pub keeper: Pubkey,
    /// Seats whose EphemeralPermission exists on the ER.
    pub seats_ready: u8,

    pub opening_deadline: i64,
    pub countdown_end: i64,
    /// Unix seconds of M0.
    pub t0: i64,
    /// Last applied mark (0 = only the anchor).
    pub mark: u8,
    pub last_publish_time: i64,
    pub last_good_sample: i64,

    pub anchor_ticks: i64,
    pub last_ticks: i64,
    pub moved: bool,
    /// Price ticks relative to the anchor, index = mark. Public replay tape.
    pub tape: [i32; (MARKS as usize) + 1],

    pub seats: [Seat; MAX_SEATS],
    /// Bit i set = seat i shares the final championship.
    pub winners_mask: u8,
}

/// Private next instruction for one seat. ER-only ephemeral account with an
/// EphemeralPermission whose members are the seat wallet and session key.
/// Never written to Round, never logged, never committed.
#[account]
#[derive(InitSpace)]
pub struct SeatPlan {
    pub round: Pubkey,
    pub seat: u8,
    pub bump: u8,
    /// 0 = not chosen yet, else -1 / +1.
    pub opening_side: i8,
    /// Boundary mark this plan applies to; 0 = no plan.
    pub next_boundary: u8,
    pub has_side: bool,
    pub next_side: i8,
    /// Rank target attached to the next window; 0 = none.
    pub next_target: u8,
    pub revision: u32,
    /// Active rank order for the current window; 0 = none.
    pub armed_target: u8,
    /// Last mark (inclusive) the armed order may fire on.
    pub armed_until: u8,
}

#[cfg(test)]
mod size_tests {
    use super::*;
    #[test]
    fn round_space_matches_serialized_len() {
        let r = Round {
            round_id: 0, rules_version: 0, bump: 0, vault_bump: 0, phase: Phase::Open, void_reason: VoidReason::None,
            host: Pubkey::default(), sponsor: Pubkey::default(), mint: Pubkey::default(), vault: Pubkey::default(),
            pool: 0, capacity: 0, seat_count: 0, allow_bots: false, feed: Pubkey::default(), crank: Pubkey::default(),
            keeper: Pubkey::default(), seats_ready: 0, opening_deadline: 0, countdown_end: 0, t0: 0, mark: 0,
            last_publish_time: 0, last_good_sample: 0, anchor_ticks: 0, last_ticks: 0, moved: false,
            tape: [0; (MARKS as usize) + 1], seats: [Seat::default(); MAX_SEATS], winners_mask: 0,
        };
        let mut v = Vec::new(); AnchorSerialize::serialize(&r, &mut v).unwrap(); let len = v.len();
        assert_eq!(len, ROUND_SPACE);
        let plan = SeatPlan { round: Pubkey::default(), seat: 0, bump: 0, opening_side: 0, next_boundary: 0, has_side: false,
            next_side: 0, next_target: 0, revision: 0, armed_target: 0, armed_until: 0 };
        let mut v = Vec::new(); AnchorSerialize::serialize(&plan, &mut v).unwrap();
        assert!(v.len() <= SeatPlan::INIT_SPACE, "plan {} > {}", v.len(), SeatPlan::INIT_SPACE);
    }
}
