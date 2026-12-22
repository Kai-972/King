//! Pure game rules, no Solana types. Must stay byte-for-byte equivalent to
//! `packages/engine` and pass `packages/engine/fixtures/canonical-round.json`.
//!
//! Implemented in the build session (see docs/PROGRESS.md):
//! - `competition_ranks(scores) -> ranks` (1,1,3 style)
//! - `apply_mark(state, price_ticks) -> MarkOutcome` (03 §4 order of operations)
//! - `bank_secured(scores, me, target) -> bool` (at most target-1 others with score >= mine, mine > 0)
//! - `compute_awards(pool, weights, scores) -> [u64; N]` (03 §5, sum == pool)
//! - `normalize_price(raw) -> ticks` (exponent -8 -> $0.0001, half up)

use crate::constants::RAW_PER_TICK;

/// raw price with feed-list exponent -8 -> integer ticks of $0.0001, rounding half up.
pub fn normalize_price(raw: i64) -> Option<i64> {
    if raw <= 0 {
        return None;
    }
    raw.checked_add(RAW_PER_TICK / 2)?.checked_div(RAW_PER_TICK)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_live_sample() {
        // Live devnet-tee sample on 2026-12-22: 5674401519 = $56.74401519
        assert_eq!(normalize_price(5_674_401_519), Some(567_440));
        assert_eq!(normalize_price(5_674_405_000), Some(567_441));
        assert_eq!(normalize_price(0), None);
        assert_eq!(normalize_price(-1), None);
    }
}
