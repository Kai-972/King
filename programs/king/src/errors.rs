use anchor_lang::prelude::*;

#[error_code]
pub enum KingError {
    #[msg("Round is not in the required phase")]
    WrongPhase,
    #[msg("Seat index out of range or already taken")]
    InvalidSeat,
    #[msg("Wallet already holds a seat in this round")]
    AlreadySeated,
    #[msg("Signer is not this seat's session key")]
    NotSessionKey,
    #[msg("Plan targets a boundary that is no longer open")]
    MissedCutoff,
    #[msg("Plan revision is not newer than the accepted one")]
    StaleRevision,
    #[msg("Plan was built before the latest automatic exit")]
    StaleExitGeneration,
    #[msg("Final three seconds are locked")]
    FinalLock,
    #[msg("A rank target needs a Long or Short side")]
    FlatNeedsSide,
    #[msg("Rank target must be a better place than the current one")]
    InvalidTarget,
    #[msg("Opening choice must be Long or Short")]
    InvalidOpeningSide,
    #[msg("Caller is not this round's crank or the configured keeper")]
    UnauthorizedTick,
    #[msg("Price feed account is not the configured SOL/USD feed")]
    WrongFeed,
    #[msg("Arithmetic overflow")]
    MathOverflow,
    #[msg("Prize mint does not match the configuration")]
    WrongMint,
    #[msg("Nothing to claim or already claimed")]
    NothingToClaim,
    #[msg("Round capacity must be between 2 and 6")]
    InvalidCapacity,
    #[msg("Bots are not allowed in prize rounds")]
    BotsNotAllowed,
    #[msg("Side must be -1, 0, 1 (or 2 = keep, for plans)")]
    InvalidSide,
    #[msg("Round is not full")]
    RoundNotFull,
    #[msg("Not every seat has its permission set up")]
    SeatsNotReady,
    #[msg("Opening choice window has closed")]
    OpeningClosed,
    #[msg("Signer does not own this seat")]
    NotSeatOwner,
    #[msg("Plan account does not match the round seat")]
    WrongPlan,
    #[msg("Wrong number of plan accounts")]
    WrongPlanCount,
    #[msg("Plan still holds private data; close its permission first")]
    PlanNotScrubbed,
    #[msg("Caller is not the config admin")]
    Unauthorized,
    #[msg("Account data could not be decoded")]
    InvalidAccountData,
}
