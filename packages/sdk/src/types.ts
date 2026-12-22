import type { MarketSpec, Rank, SeatState, Side } from "@king/engine";

export type Unsubscribe = () => void;

export type Phase = "open" | "locked" | "opening" | "countdown" | "live" | "ended" | "settled" | "voided";

/** Where the round's prices come from. Never present "recorded" or "simulated" as live. */
export type RoundSource = "live" | "recorded" | "simulated";

export interface RoundSeatView extends SeatState {
  wallet: string | null;
  isMe: boolean;
}

export interface MintInfo {
  address: string;
  decimals: number;
  symbol: "test USDC";
}

export interface RoundView {
  roundId: string;
  phase: Phase;
  layer: "base" | "tee";
  /** Extra vs INTERFACES v0.1: lets the UI label "Recorded market" / "Practice". */
  source: RoundSource;
  capacity: number;
  seats: RoundSeatView[];
  market: MarketSpec;
  mark: number;
  marksTotal: 90;
  priceTicks: number | null;
  anchorTicks: number | null;
  /** index = mark */
  tape: (number | null)[];
  /** unix seconds, for countdown display only */
  openingDeadline: number | null;
  t0: number | null;
  /** next multiple of 3 that edits apply to; null in final lock (from M87) or when not live */
  nextBoundary: number | null;
  pool: bigint;
  mint: MintInfo;
  /** derived from weights, per seat (Est.) */
  estTimeReward: bigint[];
  /** fixed at M90 (provisional until settled) */
  awards: bigint[] | null;
  voidReason: string | null;
  signatures: { delegate?: string; commit?: string; finalize?: string };
}

/** Private, own seat only. */
export interface PlanView {
  openingSide: 1 | -1 | null;
  next: { boundary: number; side: Side | null; target: Rank | null; revision: number } | null;
  armed: { target: Rank; untilMark: number } | null;
  exitGen: number;
}

export type AckRejectReason =
  | "missed-cutoff"
  | "stale-revision"
  | "final-lock"
  | "not-live"
  | "flat-needs-side"
  | "invalid-target"
  | "network";

export type Ack = { ok: true; revision: number; boundary: number } | { ok: false; reason: AckRejectReason };

export type ReceiptStatus =
  | "none"
  | "provisional"
  | "claimable"
  | "submitted"
  | "confirmed"
  | "finalized"
  | "claimed"
  | "void";

export interface Receipt {
  status: ReceiptStatus;
  amount: bigint;
  wallet: string;
  signature?: string;
  explorerUrl?: string;
}

/** Not specified in INTERFACES v0.1; lobby row. */
export interface RoundSummary {
  roundId: string;
  phase: Phase;
  source: RoundSource;
  capacity: number;
  seatsTaken: number;
  botsSeated: number;
  allowBots: boolean;
  pool: bigint;
  mint: MintInfo;
  market: MarketSpec;
  /** Short human label, e.g. "Recorded market · 4 seats". */
  label: string;
}

export interface PlanSubmission {
  side?: Side;
  target?: Rank;
  /** Optional optimistic-concurrency check: the PlanView.next revision (or last ack revision) the edit is based on. */
  expectedRevision?: number;
}

export type LiveStatus = "connecting" | "live" | "reconnecting" | "lost";

export interface LiveSession {
  onRound(cb: (r: RoundView) => void): Unsubscribe;
  onPlan(cb: (p: PlanView) => void): Unsubscribe;
  submitOpening(side: 1 | -1): Promise<Ack>;
  /** Full desired next plan; {} clears. Resolves only after execution. */
  submitPlan(plan: PlanSubmission): Promise<Ack>;
  status(): LiveStatus;
  close(): void;
}

export interface Watcher {
  onRound(cb: (r: RoundView) => void): Unsubscribe;
  close(): void;
}

export interface CreateRoundParams {
  capacity: number;
  allowBots: boolean;
  /** base units of test USDC */
  pool: bigint;
}

export interface KingClient {
  /** true for the in-memory mock. */
  readonly isMock: boolean;
  /** Connected wallet (base58) or null. */
  readonly wallet: string | null;
  listRounds(): Promise<RoundSummary[]>;
  getRound(roundId: string): Promise<RoundView>;
  createRound(params: CreateRoundParams): Promise<{ roundId: string; signature: string }>;
  joinRound(roundId: string, seat?: number): Promise<{ seat: number; signature: string }>;
  leaveRound(roundId: string): Promise<string>;
  requestPracticeRoom(opts: { capacity: number }): Promise<{ roundId: string }>;
  connectLive(roundId: string): Promise<LiveSession>;
  getReceipt(roundId: string): Promise<Receipt>;
  claim(roundId: string): Promise<{ signature: string }>;
  watch(roundId: string): Promise<Watcher>;
}
