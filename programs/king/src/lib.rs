//! King program. Instruction set and routing: docs/ARCHITECTURE.md §7.3.
//!
//! Scaffold status: `init_config` only. The remaining instructions
//! (create_round, join_round, lock_and_delegate, setup_seat, open_round,
//! submit_opening, submit_plan, tick, close_seat, settle_round, finalize,
//! claim, refund_void) land in the build session after spikes S1–S4.

use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::ephemeral;

pub mod constants;
pub mod errors;
pub mod rules;
pub mod state;

use constants::seeds;
use state::Config;

// Compile-time check that the SDK features this design depends on are available.
#[allow(unused_imports)]
use ephemeral_rollups_sdk::{
    access_control::structs::EphemeralPermission,
    crank::hydra::require_hydra_crank,
    ephem::MagicIntentBundleBuilder,
};

declare_id!("DCcEuERjf2NNZMECGnzpQ74sjAZWerdA4vBh5ANxtT1e");

#[ephemeral]
#[program]
pub mod king {
    use super::*;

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
}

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
