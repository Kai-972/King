export type Side = -1 | 0 | 1;
export type Rank = number;

export interface MarketSpec {
  symbol: "SOL/USD";
  /** USD per tick: 0.0001 live, 0.01 in the fixture/tutorial. */
  tickSize: number;
  displayDecimals: number;
}

export interface SeatState {
  seat: number;
  alias: string;
  isBot: boolean;
  side: Side;
  /** Cumulative virtual P&L in ticks. */
  score: number;
  /** Time weight (60 per mark split among exposed tied leaders). */
  weight: number;
  bankMark: number | null;
}

/** A queued private plan for one boundary. `side: null` keeps the current side. */
export interface QueuedPlan {
  boundary: number;
  side: Side | null;
  target: Rank | null;
  revision: number;
}

export interface ArmedOrder {
  target: Rank;
  /** Last mark (inclusive) on which the order may fire. */
  untilMark: number;
}

export interface EngineState {
  /** Last applied mark (0 = anchor). */
  mark: number;
  lastPrice: number;
  /** index = mark */
  tape: number[];
  seats: SeatState[];
  armed: (ArmedOrder | null)[];
  next: (QueuedPlan | null)[];
  exitGen: number[];
  /** Accepted plan submissions per seat (monotonic). */
  planRevision: number[];
  moved: boolean;
  ended: boolean;
  voided: boolean;
  pool: bigint;
  /** Fixed at M90. All zero if voided. */
  awards: bigint[] | null;
}

export interface MarkResult {
  state: EngineState;
  mark: number;
  priceTicks: number;
  delta: number;
  /** Seats whose rank order fired on this mark. */
  banked: number[];
  /** Seats that received weight this mark. */
  weighted: number[];
  /** Boundary mark whose plans were applied (m % 3 == 0 and m < 90), else null. */
  boundary: number | null;
  /** Armed orders dropped at activation because the place was already secured. */
  droppedTargets: number[];
  ended: boolean;
}

export type LineStatus =
  | "reachable"
  | "same-side-gap-fixed"
  | "tie-only"
  | "already-reached"
  | "needs-profit"
  | "out-of-range";

export interface Line {
  kind: "crown" | "next" | "target";
  rank: Rank;
  priceTicks: number | null;
  status: LineStatus;
  label: string;
}

/** Public record of a round, enough to replay it. */
export interface PublicTape {
  /** index = mark, length 91 */
  tape: number[];
  /** sidesByMark[m][seat] = side held over the interval ending at mark m (m = 1..90). Index 0 = opening sides. */
  sidesByMark: Side[][];
  aliases?: string[];
  bankMarks?: (number | null)[];
  pool?: bigint;
}

export interface PlanInput {
  side?: Side;
  target?: Rank;
}

export type PlanRejectReason =
  | "missed-cutoff"
  | "stale-revision"
  | "final-lock"
  | "not-live"
  | "flat-needs-side"
  | "invalid-target";
