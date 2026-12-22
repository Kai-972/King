//! Game constants. Changing any of these changes the rules version.

/// Bumped whenever scoring, timing or payout semantics change.
pub const RULES_VERSION: u16 = 1;

pub const MAX_SEATS: usize = 6;
pub const MIN_SEATS: u8 = 2;
/// Scored marks M1..=M90. M0 is the unscored opening anchor.
pub const MARKS: u8 = 90;
/// Direction changes apply at every multiple of this mark.
pub const WINDOW: u8 = 3;
/// Last boundary that accepts a new plan (final 3 s are locked).
pub const LAST_EDIT_BOUNDARY: u8 = MARKS - WINDOW;

/// Opening choice window and the locked countdown before M0 (seconds).
/// 12 s (spec says 8): leaves room for wallet confirmation + TEE auth latency on devnet.
pub const OPENING_SECS: i64 = 12;
pub const COUNTDOWN_SECS: i64 = 3;

/// Time-weight units per scored mark (divisible by 1..=6 tied leaders).
pub const WEIGHT_PER_MARK: u32 = 60;
/// award_time = pool * TIME_POOL_PCT * weight / (100 * MARKS * WEIGHT_PER_MARK) = pool*30*w/540_000
pub const TIME_POOL_PCT: u128 = 30;
pub const WEIGHT_DENOM: u128 = 100 * MARKS as u128 * WEIGHT_PER_MARK as u128;

/// Oracle policy (MagicBlock Pricing Oracle, read on the ER only).
pub const FEED_MAX_AGE_SECS: i64 = 3;
pub const FEED_STALE_VOID_SECS: i64 = 5;
/// Feed-list exponent for SOL/USD. The account's stored exponent (+8) is wrong; never use it.
pub const SOL_USD_EXPONENT: i32 = -8;
/// raw (1e-8 USD) -> tick ($0.0001): divide by 10_000, half up.
pub const RAW_PER_TICK: i64 = 10_000;

/// Grace after countdown end to obtain the M0 price before voiding (NoOpeningPrice).
pub const OPENING_PRICE_GRACE_SECS: i64 = 3;
/// Owner of MagicBlock Pricing Oracle feed accounts.
pub const ORACLE_PROGRAM_ID: anchor_lang::prelude::Pubkey =
    anchor_lang::pubkey!("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");
/// Lamports sent wallet -> session key at join (ER fee payer).
pub const SESSION_FUND_LAMPORTS: u64 = 5_000_000;
/// EphemeralPermission members per plan: seat wallet + session key.
pub const PERMISSION_MEMBERS: usize = 2;
/// `submit_plan` side value meaning "keep the current side".
pub const SIDE_KEEP: i8 = 2;

pub mod seeds {
    pub const CONFIG: &[u8] = b"config";
    pub const ROUND: &[u8] = b"round";
    pub const PLAN: &[u8] = b"plan";
    pub const VAULT: &[u8] = b"vault";
}
