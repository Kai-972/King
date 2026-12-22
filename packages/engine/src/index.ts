/**
 * @king/engine: pure rules shared by practice mode, UI previews, the keeper's bots and tests.
 * Must match programs/king/src/rules.rs. Both are checked against fixtures/canonical-round.json.
 * API contract: docs/INTERFACES.md §1. Implementation lands in the build session.
 */

export type Side = -1 | 0 | 1;
export type Rank = number;

export const RULES_VERSION = 1;
export const MARKS = 90;
export const WINDOW = 3;
export const LAST_EDIT_BOUNDARY = MARKS - WINDOW;
export const WEIGHT_PER_MARK = 60;
/** time award = floor(pool * 30 * weight / 540_000) */
export const TIME_POOL_PCT = 30n;
export const WEIGHT_DENOM = BigInt(100 * MARKS * WEIGHT_PER_MARK);

export interface MarketSpec {
  symbol: "SOL/USD";
  /** USD per tick: 0.0001 live, 0.01 in the fixture/tutorial. */
  tickSize: number;
  displayDecimals: number;
}

export const LIVE_SOL_USD: MarketSpec = { symbol: "SOL/USD", tickSize: 0.0001, displayDecimals: 4 };
export const FIXTURE_SOL_USD: MarketSpec = { symbol: "SOL/USD", tickSize: 0.01, displayDecimals: 2 };

export interface SeatState {
  seat: number;
  alias: string;
  isBot: boolean;
  side: Side;
  /** Cumulative virtual P&L in ticks. */
  score: number;
  weight: number;
  bankMark: number | null;
}

/** Competition ranking: 1 + number of seats with a strictly higher score (1, 1, 3). */
export function competitionRanks(scores: readonly number[]): Rank[] {
  return scores.map((s) => 1 + scores.filter((o) => o > s).length);
}
