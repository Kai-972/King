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
}
