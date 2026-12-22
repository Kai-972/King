/**
 * @king/engine: pure rules shared by practice mode, UI previews, the keeper's bots and tests.
 * Must match programs/king/src/rules.rs. Both are checked against fixtures/canonical-round.json.
 * API contract: docs/INTERFACES.md §1.
 */
import type { MarketSpec } from "./types";

export * from "./types";
export * from "./rules";
export * from "./lines";
export * from "./bots";
export * from "./fixture";
export * from "./practice";
export * from "./replay";
export * from "./diff";

export const LIVE_SOL_USD: MarketSpec = { symbol: "SOL/USD", tickSize: 0.0001, displayDecimals: 4 };
export const FIXTURE_SOL_USD: MarketSpec = { symbol: "SOL/USD", tickSize: 0.01, displayDecimals: 2 };
