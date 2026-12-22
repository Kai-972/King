//! King program. Instruction set: docs/ARCHITECTURE.md §12 (hackathon cut).
//!
//! Base: init_config, update_config, create_round, join_round, leave_round,
//!       lock_round, delegate_plan, delegate_round, claim.
//! TEE:  init_permission, start_round, submit_opening, submit_plan, tick,
//!       close_permission, settle_round.
//!
//! Never log plan contents, session secrets or rank targets.
use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};
use ephemeral_rollups_sdk::{
    access_control::{
        instructions::{CloseEphemeralPermissionCpi, CreateEphemeralPermissionCpi},
        structs::{
            EphemeralMembersArgs, EphemeralPermission, Member, AUTHORITY_FLAG, PERMISSION_SEED,
            TX_BALANCES_FLAG, TX_LOGS_FLAG, TX_MESSAGE_FLAG,
        },
    },
    anchor::{commit, delegate, ephemeral},
    consts::{MAGIC_ACCOUNT_VAULT_ID, MAGIC_PROGRAM_ID, PERMISSION_PROGRAM_ID},
    cpi::DelegateConfig,
    ephem::MagicIntentBundleBuilder,
};

pub mod constants;
pub mod errors;
pub mod rules;
pub mod state;

use constants::*;
use errors::KingError;
use state::{Config, Phase, Round, SeatPlan, VoidReason, ROUND_SPACE};

declare_id!("DCcEuERjf2NNZMECGnzpQ74sjAZWerdA4vBh5ANxtT1e");

#[ephemeral]
#[program]
pub mod king {
    use super::*;

    // ------------------------------------------------------------------ base

    /// Base layer, once per deployment.
    pub fn init_config(ctx: Context<InitConfig>, args: ConfigArgs) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.admin = ctx.accounts.admin.key();
        config.validator = args.validator;
        config.feed = args.feed;
        config.keeper = args.keeper;
        config.prize_mint = args.prize_mint;
        config.next_round_id = 1;
        config.bump = ctx.bumps.config;
        Ok(())
    }

    /// Base layer, admin only. Affects rounds created afterwards.
    pub fn update_config(ctx: Context<UpdateConfig>, args: ConfigArgs) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.validator = args.validator;
        config.feed = args.feed;
        config.keeper = args.keeper;
        config.prize_mint = args.prize_mint;
        Ok(())
    }

    pub fn create_round(ctx: Context<CreateRound>, capacity: u8, pool: u64) -> Result<()> {
        require!(
            capacity >= MIN_SEATS && capacity as usize <= MAX_SEATS,
            KingError::InvalidCapacity
        );
        let config = &mut ctx.accounts.config;
        let round_id = config.next_round_id;
        config.next_round_id = round_id.checked_add(1).ok_or(KingError::MathOverflow)?;

        let round = &mut ctx.accounts.round;
        round.round_id = round_id;
        round.rules_version = RULES_VERSION;
        round.bump = ctx.bumps.round;
        round.vault_bump = ctx.bumps.vault_authority;
        round.phase = Phase::Open;
        round.void_reason = VoidReason::None;
        round.host = ctx.accounts.host.key();
        round.sponsor = ctx.accounts.host.key();
        round.mint = ctx.accounts.mint.key();
        round.vault = ctx.accounts.vault.key();
        round.pool = pool;
        round.capacity = capacity;
        round.seat_count = 0;
        round.allow_bots = false;
        round.feed = config.feed;
        round.crank = Pubkey::default();
        round.keeper = config.keeper;
        round.seats_ready = 0;
        round.winners_mask = 0;

        if pool > 0 {
            token::transfer_checked(
                CpiContext::new(
                    ctx.accounts.token_program.key(),
                    TransferChecked {
                        from: ctx.accounts.host_token_account.to_account_info(),
                        mint: ctx.accounts.mint.to_account_info(),
                        to: ctx.accounts.vault.to_account_info(),
                        authority: ctx.accounts.host.to_account_info(),
                    },
                ),
                pool,
                ctx.accounts.mint.decimals,
            )?;
        }
        Ok(())
    }

    pub fn join_round(ctx: Context<JoinRound>, seat: u8, session_key: Pubkey) -> Result<()> {
        let wallet = ctx.accounts.wallet.key();
        let round_key = ctx.accounts.round.key();
        require_keys_eq!(ctx.accounts.session_key.key(), session_key, KingError::NotSessionKey);
        require_keys_neq!(session_key, wallet, KingError::NotSessionKey);
        {
            let round = &mut ctx.accounts.round;
            require!(round.phase == Phase::Open, KingError::WrongPhase);
            require!(seat < round.capacity, KingError::InvalidSeat);
            let idx = seat as usize;
            require!(!round.seats[idx].occupied, KingError::InvalidSeat);
            require!(
                !round.seats.iter().any(|s| s.occupied && s.wallet == wallet),
                KingError::AlreadySeated
            );
            let s = &mut round.seats[idx];
            *s = state::Seat::default();
            s.wallet = wallet;
            s.session_key = session_key;
            s.occupied = true;
            round.seat_count = round.seat_count.checked_add(1).ok_or(KingError::MathOverflow)?;
        }
        let plan = &mut ctx.accounts.plan;
        plan.round = round_key;
        plan.seat = seat;
        plan.bump = ctx.bumps.plan;

        // ER fee payer for the session key.
        transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.wallet.to_account_info(),
                    to: ctx.accounts.session_key.to_account_info(),
                },
            ),
            SESSION_FUND_LAMPORTS,
        )?;
        // Rent for the plan's EphemeralPermission, paid by the plan PDA on the ER.
        transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.wallet.to_account_info(),
                    to: ctx.accounts.plan.to_account_info(),
                },
            ),
            ephemeral_rollups_sdk::ephemeral_accounts::rent(
                EphemeralPermission::size_of(PERMISSION_MEMBERS) as u32,
            ),
        )?;
        Ok(())
    }

    pub fn leave_round(ctx: Context<LeaveRound>, seat: u8) -> Result<()> {
        let round = &mut ctx.accounts.round;
        require!(round.phase == Phase::Open, KingError::WrongPhase);
        let idx = seat as usize;
        require!(idx < MAX_SEATS, KingError::InvalidSeat);
        let s = &round.seats[idx];
        require!(
            s.occupied && s.wallet == ctx.accounts.wallet.key(),
            KingError::NotSeatOwner
        );
        round.seats[idx] = state::Seat::default();
        round.seat_count = round.seat_count.checked_sub(1).ok_or(KingError::MathOverflow)?;
        Ok(())
    }

    pub fn lock_round(ctx: Context<LockRound>) -> Result<()> {
        let round = &mut ctx.accounts.round;
        require!(round.phase == Phase::Open, KingError::WrongPhase);
        require!(round.seat_count == round.capacity, KingError::RoundNotFull);
        round.phase = Phase::Locked;
        Ok(())
    }

    pub fn delegate_plan(ctx: Context<DelegatePlan>, seat: u8) -> Result<()> {
        require!(ctx.accounts.round.phase == Phase::Locked, KingError::WrongPhase);
        require!(seat < ctx.accounts.round.capacity, KingError::InvalidSeat);
        let round_key = ctx.accounts.round.key();
        let seat_bytes = [seat];
        ctx.accounts.delegate_plan(
            &ctx.accounts.payer,
            &[seeds::PLAN, round_key.as_ref(), &seat_bytes],
            DelegateConfig {
                validator: Some(ctx.accounts.config.validator),
                ..Default::default()
            },
        )?;
        Ok(())
    }

    /// Call after every `delegate_plan`. Round stops being writable on base.
    pub fn delegate_round(ctx: Context<DelegateRound>, round_id: u64) -> Result<()> {
        {
            let info = ctx.accounts.round.to_account_info();
            require_keys_eq!(*info.owner, crate::ID, KingError::WrongPhase);
            let data = info.try_borrow_data()?;
            let round = Round::try_deserialize(&mut &data[..])?;
            require!(round.round_id == round_id, KingError::InvalidAccountData);
            require!(round.phase == Phase::Locked, KingError::WrongPhase);
        }
        let id_bytes = round_id.to_le_bytes();
        ctx.accounts.delegate_round(
            &ctx.accounts.payer,
            &[seeds::ROUND, &id_bytes],
            DelegateConfig {
                validator: Some(ctx.accounts.config.validator),
                ..Default::default()
            },
        )?;
        Ok(())
    }

    // ------------------------------------------------------------------- TEE

    /// Create the plan's private EphemeralPermission (members: seat wallet + session key).
    /// Idempotent.
    pub fn init_permission(ctx: Context<InitPermission>, seat: u8) -> Result<()> {
        require!(ctx.accounts.round.phase == Phase::Locked, KingError::WrongPhase);
        if ctx.accounts.permission.lamports() > 0 {
            return Ok(());
        }
        require!((seat as usize) < MAX_SEATS, KingError::InvalidSeat);
        let s = ctx.accounts.round.seats[seat as usize];
        require!(s.occupied, KingError::InvalidSeat);
        let round_key = ctx.accounts.round.key();
        let seat_bytes = [seat];
        let bump = [ctx.accounts.plan.bump];
        let signer: &[&[u8]] = &[seeds::PLAN, round_key.as_ref(), &seat_bytes, &bump];
        let flags = AUTHORITY_FLAG | TX_LOGS_FLAG | TX_MESSAGE_FLAG | TX_BALANCES_FLAG;
        CreateEphemeralPermissionCpi {
            payer: ctx.accounts.plan.to_account_info(),
            permissioned_account: ctx.accounts.plan.to_account_info(),
            permission: ctx.accounts.permission.to_account_info(),
            vault: ctx.accounts.ephemeral_vault.to_account_info(),
            magic_program: ctx.accounts.magic_program.to_account_info(),
            permission_program: ctx.accounts.permission_program.to_account_info(),
            args: EphemeralMembersArgs {
                is_private: true,
                members: vec![
                    Member { flags, pubkey: s.wallet },
                    Member { flags, pubkey: s.session_key },
                ],
            },
        }
        .invoke_signed(&[signer])?;
        let round = &mut ctx.accounts.round;
        round.seats_ready = round.seats_ready.checked_add(1).ok_or(KingError::MathOverflow)?;
        Ok(())
    }

    pub fn start_round(ctx: Context<StartRound>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let round = &mut ctx.accounts.round;
        require!(round.phase == Phase::Locked, KingError::WrongPhase);
        require!(round.seats_ready == round.seat_count, KingError::SeatsNotReady);
        round.phase = Phase::Opening;
        round.opening_deadline = now.checked_add(OPENING_SECS).ok_or(KingError::MathOverflow)?;
        Ok(())
    }

    pub fn submit_opening(ctx: Context<SubmitOpening>, seat: u8, side: i8) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let round = &ctx.accounts.round;
        require!(round.phase == Phase::Opening, KingError::WrongPhase);
        require!(now < round.opening_deadline, KingError::OpeningClosed);
        require!(side == 1 || side == -1, KingError::InvalidOpeningSide);
        require!((seat as usize) < MAX_SEATS, KingError::InvalidSeat);
        let s = &round.seats[seat as usize];
        require!(
            s.occupied && s.session_key == ctx.accounts.session_key.key(),
            KingError::NotSessionKey
        );
        ctx.accounts.plan.opening_side = side;
        Ok(())
    }

    /// side: -1/0/1, or 2 = keep current side. target: 0 none, else place #target.
    pub fn submit_plan(
        ctx: Context<SubmitPlan>,
        seat: u8,
        boundary: u8,
        side: i8,
        target: u8,
        revision: u32,
        seen_exit_gen: u16,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let round = &ctx.accounts.round;
        require!(
            round.phase == Phase::Countdown || round.phase == Phase::Live,
            KingError::WrongPhase
        );
        require!((seat as usize) < MAX_SEATS, KingError::InvalidSeat);
        let s = &round.seats[seat as usize];
        require!(
            s.occupied && s.session_key == ctx.accounts.session_key.key(),
            KingError::NotSessionKey
        );
        let next = round
            .mark
            .checked_div(WINDOW)
            .and_then(|w| w.checked_add(1))
            .and_then(|w| w.checked_mul(WINDOW))
            .ok_or(KingError::MathOverflow)?;
        require!(next <= LAST_EDIT_BOUNDARY, KingError::FinalLock);
        require!(boundary == next, KingError::MissedCutoff);
        if round.phase == Phase::Live {
            let due = round
                .t0
                .checked_add(next as i64)
                .ok_or(KingError::MathOverflow)?;
            require!(now < due, KingError::MissedCutoff);
        }
        let plan = &mut ctx.accounts.plan;
        require!(revision > plan.revision, KingError::StaleRevision);
        require!(seen_exit_gen == s.exit_gen, KingError::StaleExitGeneration);
        require!((-1..=SIDE_KEEP).contains(&side), KingError::InvalidSide);
        require!(target <= round.seat_count, KingError::InvalidTarget);
        let resulting = if side == SIDE_KEEP { s.side } else { side };
        require!(target == 0 || resulting != 0, KingError::FlatNeedsSide);

        plan.revision = revision;
        if side == SIDE_KEEP && target == 0 {
            plan.next_boundary = 0;
            plan.has_side = false;
            plan.next_side = 0;
            plan.next_target = 0;
        } else {
            plan.next_boundary = boundary;
            plan.has_side = side != SIDE_KEEP;
            plan.next_side = if side == SIDE_KEEP { 0 } else { side };
            plan.next_target = target;
        }
        Ok(())
    }

    /// Keeper-driven state machine. At most one transition per call; no-op returns Ok.
    /// remaining_accounts: every SeatPlan in seat order (writable).
    pub fn tick<'info>(ctx: Context<'info, Tick<'info>>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let round = &mut ctx.accounts.round;
        let round_key = round.key();
        let n = round.seat_count as usize;
        match round.phase {
            Phase::Opening => {
                if now < round.opening_deadline {
                    return Ok(());
                }
                let plans = load_plans(ctx.remaining_accounts, &round_key, n)?;
                for (i, p) in plans.iter().enumerate() {
                    // Missing choice -> Flat (ARCHITECTURE H3).
                    round.seats[i].side = if p.opening_side == 1 || p.opening_side == -1 {
                        p.opening_side
                    } else {
                        0
                    };
                }
                round.phase = Phase::Countdown;
                round.countdown_end =
                    now.checked_add(COUNTDOWN_SECS).ok_or(KingError::MathOverflow)?;
            }
            Phase::Countdown => {
                if now < round.countdown_end {
                    return Ok(());
                }
                match read_sample(&ctx.accounts.price_feed, now, round.last_publish_time)? {
                    Some((ticks, publish_time)) => {
                        round.anchor_ticks = ticks;
                        round.last_ticks = ticks;
                        round.tape[0] = 0;
                        round.t0 = now;
                        round.mark = 0;
                        round.last_good_sample = now;
                        round.last_publish_time = publish_time;
                        round.phase = Phase::Live;
                    }
                    None => {
                        let limit = round
                            .countdown_end
                            .checked_add(OPENING_PRICE_GRACE_SECS)
                            .ok_or(KingError::MathOverflow)?;
                        if now >= limit {
                            round.phase = Phase::Voided;
                            round.void_reason = VoidReason::NoOpeningPrice;
                        }
                    }
                }
            }
            Phase::Live => {
                let m = round.mark.checked_add(1).ok_or(KingError::MathOverflow)?;
                let due = round.t0.checked_add(m as i64).ok_or(KingError::MathOverflow)?;
                if now < due {
                    return Ok(());
                }
                let Some((ticks, publish_time)) =
                    read_sample(&ctx.accounts.price_feed, now, round.last_publish_time)?
                else {
                    let since = now
                        .checked_sub(round.last_good_sample)
                        .ok_or(KingError::MathOverflow)?;
                    if since >= FEED_STALE_VOID_SECS {
                        round.phase = Phase::Voided;
                        round.void_reason = VoidReason::FeedStale;
                    }
                    return Ok(());
                };
                let mut plans = load_plans(ctx.remaining_accounts, &round_key, n)?;
                let delta = ticks.checked_sub(round.last_ticks).ok_or(KingError::MathOverflow)?;

                let mut seat_states = [rules::SeatState::default(); MAX_SEATS];
                let mut plan_states = [rules::PlanState::default(); MAX_SEATS];
                for i in 0..n {
                    let s = &round.seats[i];
                    seat_states[i] = rules::SeatState {
                        side: s.side,
                        score: s.score,
                        weight: s.weight,
                        bank_mark: s.bank_mark,
                        exit_gen: s.exit_gen,
                    };
                    let p = &plans[i];
                    plan_states[i] = rules::PlanState {
                        next_boundary: p.next_boundary,
                        has_side: p.has_side,
                        next_side: p.next_side,
                        next_target: p.next_target,
                        armed_target: p.armed_target,
                        armed_until: p.armed_until,
                    };
                }
                let out = rules::apply_mark(&mut seat_states[..n], &mut plan_states[..n], m, delta)
                    .ok_or(KingError::MathOverflow)?;
                for i in 0..n {
                    let ss = &seat_states[i];
                    let s = &mut round.seats[i];
                    s.side = ss.side;
                    s.score = ss.score;
                    s.weight = ss.weight;
                    s.bank_mark = ss.bank_mark;
                    s.exit_gen = ss.exit_gen;
                    let ps = &plan_states[i];
                    let p = &mut plans[i];
                    p.next_boundary = ps.next_boundary;
                    p.has_side = ps.has_side;
                    p.next_side = ps.next_side;
                    p.next_target = ps.next_target;
                    p.armed_target = ps.armed_target;
                    p.armed_until = ps.armed_until;
                }
                store_plans(ctx.remaining_accounts, &plans)?;

                let rel = ticks.checked_sub(round.anchor_ticks).ok_or(KingError::MathOverflow)?;
                round.tape[m as usize] = i32::try_from(rel).map_err(|_| KingError::MathOverflow)?;
                round.mark = m;
                round.last_ticks = ticks;
                round.moved = round.moved || delta != 0;
                round.last_good_sample = now;
                round.last_publish_time = publish_time;

                if out.final_mark {
                    if !round.moved {
                        round.phase = Phase::Voided;
                        round.void_reason = VoidReason::FlatMarket;
                    } else {
                        let mut weights = [0u32; MAX_SEATS];
                        let mut scores = [0i64; MAX_SEATS];
                        for i in 0..n {
                            weights[i] = round.seats[i].weight;
                            scores[i] = round.seats[i].score;
                        }
                        let (awards, mask) =
                            rules::compute_awards(round.pool, &weights[..n], &scores[..n])
                                .ok_or(KingError::MathOverflow)?;
                        for (i, a) in awards.iter().enumerate().take(n) {
                            round.seats[i].award = *a;
                        }
                        round.winners_mask = mask;
                        round.phase = Phase::Ended;
                    }
                }
            }
            _ => {}
        }
        Ok(())
    }

    /// Scrub the plan's private fields and close its permission. Idempotent.
    pub fn close_permission(ctx: Context<ClosePermission>, seat: u8) -> Result<()> {
        let phase = ctx.accounts.round.phase;
        require!(
            phase == Phase::Ended || phase == Phase::Voided,
            KingError::WrongPhase
        );
        {
            let plan = &mut ctx.accounts.plan;
            plan.opening_side = 0;
            plan.next_boundary = 0;
            plan.has_side = false;
            plan.next_side = 0;
            plan.next_target = 0;
            plan.revision = 0;
            plan.armed_target = 0;
            plan.armed_until = 0;
        }
        if ctx.accounts.permission.lamports() == 0 {
            return Ok(());
        }
        let round_key = ctx.accounts.round.key();
        let seat_bytes = [seat];
        let bump = [ctx.accounts.plan.bump];
        let signer: &[&[u8]] = &[seeds::PLAN, round_key.as_ref(), &seat_bytes, &bump];
        CloseEphemeralPermissionCpi {
            payer: ctx.accounts.plan.to_account_info(),
            permissioned_account: ctx.accounts.plan.to_account_info(),
            permission: ctx.accounts.permission.to_account_info(),
            vault: ctx.accounts.ephemeral_vault.to_account_info(),
            magic_program: ctx.accounts.magic_program.to_account_info(),
            permission_program: ctx.accounts.permission_program.to_account_info(),
            authority: ctx.accounts.plan.to_account_info(),
            authority_is_signer: false,
        }
        .invoke_signed(&[signer])?;
        Ok(())
    }

    /// Commit + undelegate Round and every (scrubbed) SeatPlan back to base.
    /// remaining_accounts: every SeatPlan in seat order (writable).
    pub fn settle_round<'info>(ctx: Context<'info, SettleRound<'info>>) -> Result<()> {
        let round = &ctx.accounts.round;
        require!(
            round.phase == Phase::Ended || round.phase == Phase::Voided,
            KingError::WrongPhase
        );
        let round_key = round.key();
        let n = round.seat_count as usize;
        let plans = load_plans(ctx.remaining_accounts, &round_key, n)?;
        for p in plans.iter() {
            require!(
                p.opening_side == 0 && p.next_boundary == 0 && p.armed_target == 0,
                KingError::PlanNotScrubbed
            );
        }
        let mut accounts = Vec::with_capacity(n.checked_add(1).ok_or(KingError::MathOverflow)?);
        accounts.push(ctx.accounts.round.to_account_info());
        for info in ctx.remaining_accounts.iter().take(n) {
            accounts.push(info.clone());
        }
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&accounts)
        .build_and_invoke()?;
        Ok(())
    }

    // ------------------------------------------------------------- base again

    pub fn claim(ctx: Context<Claim>, seat: u8) -> Result<()> {
        let round_key = ctx.accounts.round.key();
        let (amount, vault_bump) = {
            let round = &ctx.accounts.round;
            require!(round.phase == Phase::Ended, KingError::WrongPhase);
            let idx = seat as usize;
            require!(idx < MAX_SEATS, KingError::InvalidSeat);
            let s = &round.seats[idx];
            require!(
                s.occupied && s.wallet == ctx.accounts.wallet.key(),
                KingError::NotSeatOwner
            );
            require!(s.award > 0 && !s.claimed, KingError::NothingToClaim);
            (s.award, round.vault_bump)
        };
        let bump = [vault_bump];
        let signer: &[&[u8]] = &[seeds::VAULT, round_key.as_ref(), &bump];
        token::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.vault.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.wallet_token_account.to_account_info(),
                    authority: ctx.accounts.vault_authority.to_account_info(),
                },
                &[signer],
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;
        ctx.accounts.round.seats[seat as usize].claimed = true;
        Ok(())
    }
}

// ---------------------------------------------------------------- helpers

/// Local mirror of the PriceUpdateV2-compatible layout (after the 8-byte discriminator).
#[derive(AnchorDeserialize)]
#[allow(dead_code)]
enum FeedVerificationLevel {
    Partial { num_signatures: u8 },
    Full,
}

#[derive(AnchorDeserialize)]
#[allow(dead_code)]
struct FeedPriceMessage {
    feed_id: [u8; 32],
    price: i64,
    conf: u64,
    exponent: i32,
    publish_time: i64,
    prev_publish_time: i64,
    ema_price: i64,
    ema_conf: u64,
}

#[derive(AnchorDeserialize)]
#[allow(dead_code)]
struct FeedPriceUpdate {
    write_authority: Pubkey,
    verification_level: FeedVerificationLevel,
    price_message: FeedPriceMessage,
    posted_slot: u64,
}

/// Returns Some((ticks, publish_time)) for a valid sample, None otherwise.
/// Key and owner are enforced by account constraints. Stored exponent is ignored (-8 used).
fn read_sample(feed: &AccountInfo, now: i64, last_publish_time: i64) -> Result<Option<(i64, i64)>> {
    let data = feed.try_borrow_data()?;
    if data.len() < 8 {
        return Ok(None);
    }
    let mut body: &[u8] = &data[8..];
    let Ok(update) = FeedPriceUpdate::deserialize(&mut body) else {
        return Ok(None);
    };
    let msg = update.price_message;
    if msg.feed_id != feed.key.to_bytes() {
        return Ok(None);
    }
    if !rules::sample_valid(msg.price, msg.publish_time, now, last_publish_time) {
        return Ok(None);
    }
    Ok(rules::normalize_price(msg.price).map(|t| (t, msg.publish_time)))
}

fn plan_address(round: &Pubkey, seat: u8, bump: u8) -> Result<Pubkey> {
    Pubkey::create_program_address(&[seeds::PLAN, round.as_ref(), &[seat], &[bump]], &crate::ID)
        .map_err(|_| error!(KingError::WrongPlan))
}

/// Load and validate `n` SeatPlans (seat order) from remaining accounts.
fn load_plans(infos: &[AccountInfo], round: &Pubkey, n: usize) -> Result<Vec<SeatPlan>> {
    require!(infos.len() == n, KingError::WrongPlanCount);
    let mut out = Vec::with_capacity(n);
    for (i, info) in infos.iter().enumerate() {
        require_keys_eq!(*info.owner, crate::ID, KingError::WrongPlan);
        let data = info.try_borrow_data()?;
        let plan = SeatPlan::try_deserialize(&mut &data[..])?;
        require!(
            plan.round == *round && plan.seat as usize == i,
            KingError::WrongPlan
        );
        require_keys_eq!(plan_address(round, plan.seat, plan.bump)?, info.key(), KingError::WrongPlan);
        out.push(plan);
    }
    Ok(out)
}

fn store_plans(infos: &[AccountInfo], plans: &[SeatPlan]) -> Result<()> {
    for (info, plan) in infos.iter().zip(plans.iter()) {
        require!(info.is_writable, KingError::WrongPlan);
        let mut data = info.try_borrow_mut_data()?;
        let mut dst: &mut [u8] = &mut data[..];
        plan.try_serialize(&mut dst)?;
    }
    Ok(())
}

// --------------------------------------------------------------- accounts

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct ConfigArgs {
    pub validator: Pubkey,
    pub feed: Pubkey,
    pub keeper: Pubkey,
    pub prize_mint: Pubkey,
}

#[derive(Accounts)]
pub struct InitConfig<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(
        init,
        payer = admin,
        space = 8 + Config::INIT_SPACE,
        seeds = [seeds::CONFIG],
        bump
    )]
    pub config: Account<'info, Config>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [seeds::CONFIG], bump = config.bump, has_one = admin @ KingError::Unauthorized)]
    pub config: Account<'info, Config>,
}

#[derive(Accounts)]
pub struct CreateRound<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(mut, seeds = [seeds::CONFIG], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(
        init,
        payer = host,
        space = 8 + ROUND_SPACE,
        seeds = [seeds::ROUND, &config.next_round_id.to_le_bytes()],
        bump
    )]
    pub round: Box<Account<'info, Round>>,
    /// CHECK: PDA that owns the prize vault; holds no data.
    #[account(seeds = [seeds::VAULT, round.key().as_ref()], bump)]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(address = config.prize_mint @ KingError::WrongMint)]
    pub mint: Box<Account<'info, Mint>>,
    #[account(
        init,
        payer = host,
        associated_token::mint = mint,
        associated_token::authority = vault_authority,
        associated_token::token_program = token_program
    )]
    pub vault: Box<Account<'info, TokenAccount>>,
    #[account(mut, token::mint = mint, token::authority = host)]
    pub host_token_account: Box<Account<'info, TokenAccount>>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(seat: u8)]
pub struct JoinRound<'info> {
    #[account(mut)]
    pub wallet: Signer<'info>,
    #[account(mut, seeds = [seeds::ROUND, &round.round_id.to_le_bytes()], bump = round.bump)]
    pub round: Box<Account<'info, Round>>,
    #[account(
        init,
        payer = wallet,
        space = 8 + SeatPlan::INIT_SPACE,
        seeds = [seeds::PLAN, round.key().as_ref(), &[seat]],
        bump
    )]
    pub plan: Account<'info, SeatPlan>,
    /// CHECK: receives the ER fee float; must equal the `session_key` arg (checked in handler).
    #[account(mut)]
    pub session_key: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(seat: u8)]
pub struct LeaveRound<'info> {
    #[account(mut)]
    pub wallet: Signer<'info>,
    #[account(mut, seeds = [seeds::ROUND, &round.round_id.to_le_bytes()], bump = round.bump)]
    pub round: Box<Account<'info, Round>>,
    #[account(
        mut,
        close = wallet,
        seeds = [seeds::PLAN, round.key().as_ref(), &[seat]],
        bump = plan.bump
    )]
    pub plan: Account<'info, SeatPlan>,
}

#[derive(Accounts)]
pub struct LockRound<'info> {
    #[account(mut, seeds = [seeds::ROUND, &round.round_id.to_le_bytes()], bump = round.bump)]
    pub round: Box<Account<'info, Round>>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(seat: u8)]
pub struct DelegatePlan<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(seeds = [seeds::CONFIG], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(seeds = [seeds::ROUND, &round.round_id.to_le_bytes()], bump = round.bump)]
    pub round: Box<Account<'info, Round>>,
    /// CHECK: SeatPlan PDA being delegated.
    #[account(mut, del, seeds = [seeds::PLAN, round.key().as_ref(), &[seat]], bump)]
    pub plan: UncheckedAccount<'info>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(round_id: u64)]
pub struct DelegateRound<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(seeds = [seeds::CONFIG], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: Round PDA being delegated; phase checked in the handler.
    #[account(mut, del, seeds = [seeds::ROUND, &round_id.to_le_bytes()], bump)]
    pub round: UncheckedAccount<'info>,
}

#[derive(Accounts)]
#[instruction(seat: u8)]
pub struct InitPermission<'info> {
    pub payer: Signer<'info>,
    #[account(mut, seeds = [seeds::ROUND, &round.round_id.to_le_bytes()], bump = round.bump)]
    pub round: Box<Account<'info, Round>>,
    #[account(mut, seeds = [seeds::PLAN, round.key().as_ref(), &[seat]], bump = plan.bump)]
    pub plan: Account<'info, SeatPlan>,
    /// CHECK: verified by the permission program.
    #[account(
        mut,
        seeds = [PERMISSION_SEED, plan.key().as_ref()],
        bump,
        seeds::program = PERMISSION_PROGRAM_ID
    )]
    pub permission: UncheckedAccount<'info>,
    /// CHECK: Permission Program
    #[account(address = PERMISSION_PROGRAM_ID)]
    pub permission_program: UncheckedAccount<'info>,
    /// CHECK: verified by the magic program
    #[account(mut, address = MAGIC_ACCOUNT_VAULT_ID)]
    pub ephemeral_vault: UncheckedAccount<'info>,
    /// CHECK: Magic Program
    #[account(address = MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct StartRound<'info> {
    #[account(mut, seeds = [seeds::ROUND, &round.round_id.to_le_bytes()], bump = round.bump)]
    pub round: Box<Account<'info, Round>>,
}

#[derive(Accounts)]
#[instruction(seat: u8)]
pub struct SubmitOpening<'info> {
    pub session_key: Signer<'info>,
    #[account(seeds = [seeds::ROUND, &round.round_id.to_le_bytes()], bump = round.bump)]
    pub round: Box<Account<'info, Round>>,
    #[account(mut, seeds = [seeds::PLAN, round.key().as_ref(), &[seat]], bump = plan.bump)]
    pub plan: Account<'info, SeatPlan>,
}

#[derive(Accounts)]
#[instruction(seat: u8)]
pub struct SubmitPlan<'info> {
    pub session_key: Signer<'info>,
    #[account(seeds = [seeds::ROUND, &round.round_id.to_le_bytes()], bump = round.bump)]
    pub round: Box<Account<'info, Round>>,
    #[account(mut, seeds = [seeds::PLAN, round.key().as_ref(), &[seat]], bump = plan.bump)]
    pub plan: Account<'info, SeatPlan>,
}

#[derive(Accounts)]
pub struct Tick<'info> {
    #[account(address = round.keeper @ KingError::UnauthorizedTick)]
    pub keeper: Signer<'info>,
    #[account(mut, seeds = [seeds::ROUND, &round.round_id.to_le_bytes()], bump = round.bump)]
    pub round: Box<Account<'info, Round>>,
    /// CHECK: key == round.feed, owner == Pricing Oracle; decoded manually.
    #[account(
        address = round.feed @ KingError::WrongFeed,
        owner = ORACLE_PROGRAM_ID @ KingError::WrongFeed
    )]
    pub price_feed: UncheckedAccount<'info>,
}

#[derive(Accounts)]
#[instruction(seat: u8)]
pub struct ClosePermission<'info> {
    pub payer: Signer<'info>,
    #[account(seeds = [seeds::ROUND, &round.round_id.to_le_bytes()], bump = round.bump)]
    pub round: Box<Account<'info, Round>>,
    #[account(mut, seeds = [seeds::PLAN, round.key().as_ref(), &[seat]], bump = plan.bump)]
    pub plan: Account<'info, SeatPlan>,
    /// CHECK: verified by the permission program.
    #[account(
        mut,
        seeds = [PERMISSION_SEED, plan.key().as_ref()],
        bump,
        seeds::program = PERMISSION_PROGRAM_ID
    )]
    pub permission: UncheckedAccount<'info>,
    /// CHECK: Permission Program
    #[account(address = PERMISSION_PROGRAM_ID)]
    pub permission_program: UncheckedAccount<'info>,
    /// CHECK: verified by the magic program
    #[account(mut, address = MAGIC_ACCOUNT_VAULT_ID)]
    pub ephemeral_vault: UncheckedAccount<'info>,
    /// CHECK: Magic Program
    #[account(address = MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
}

#[commit]
#[derive(Accounts)]
pub struct SettleRound<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [seeds::ROUND, &round.round_id.to_le_bytes()], bump = round.bump)]
    pub round: Box<Account<'info, Round>>,
}

#[derive(Accounts)]
#[instruction(seat: u8)]
pub struct Claim<'info> {
    #[account(mut)]
    pub wallet: Signer<'info>,
    #[account(mut, seeds = [seeds::ROUND, &round.round_id.to_le_bytes()], bump = round.bump)]
    pub round: Box<Account<'info, Round>>,
    /// CHECK: vault owner PDA; signs the payout.
    #[account(seeds = [seeds::VAULT, round.key().as_ref()], bump = round.vault_bump)]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(address = round.mint @ KingError::WrongMint)]
    pub mint: Box<Account<'info, Mint>>,
    #[account(
        mut,
        address = round.vault,
        associated_token::mint = mint,
        associated_token::authority = vault_authority,
        associated_token::token_program = token_program
    )]
    pub vault: Box<Account<'info, TokenAccount>>,
    #[account(
        init_if_needed,
        payer = wallet,
        associated_token::mint = mint,
        associated_token::authority = wallet,
        associated_token::token_program = token_program
    )]
    pub wallet_token_account: Box<Account<'info, TokenAccount>>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}
