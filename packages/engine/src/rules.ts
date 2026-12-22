import type {
  EngineState,
  MarkResult,
  PlanInput,
  PlanRejectReason,
  QueuedPlan,
  Rank,
  SeatState,
  Side,
} from "./types";

export const RULES_VERSION = 1;
export const MARKS = 90;
export const WINDOW = 3;
export const LAST_EDIT_BOUNDARY = MARKS - WINDOW;
export const WEIGHT_PER_MARK = 60;
/** time award = floor(pool * 30 * weight / 540_000) */
export const TIME_POOL_PCT = 30n;
export const WEIGHT_DENOM = BigInt(100 * MARKS * WEIGHT_PER_MARK);

/** Competition ranking: 1 + number of seats with a strictly higher score (1, 1, 3). */
export function competitionRanks(scores: readonly number[]): Rank[] {
  return scores.map((s) => 1 + scores.filter((o) => o > s).length);
}

/** Place secured for a Bank at #target: score > 0 and at most target-1 others with score >= mine. */
export function bankSecured(scores: readonly number[], me: number, target: Rank): boolean {
  const mine = scores[me]!;
  if (mine <= 0) return false;
  let ahead = 0;
  for (let j = 0; j < scores.length; j++) if (j !== me && scores[j]! >= mine) ahead++;
  return ahead <= target - 1;
}

/** Next boundary that a plan submitted after `mark` applies to, or null in the final lock (mark >= 87). */
export function nextBoundary(mark: number): number | null {
  if (mark >= LAST_EDIT_BOUNDARY) return null;
  return (Math.floor(mark / WINDOW) + 1) * WINDOW;
}

export interface SeatInit {
  alias: string;
  isBot: boolean;
}

/**
 * State at M0. `openingSides[i]` null/undefined = missing opener → Flat (H3).
 */
export function createEngineState(opts: {
  seats: SeatInit[];
  anchorTicks: number;
  openingSides: (1 | -1 | 0 | null | undefined)[];
  pool?: bigint;
}): EngineState {
  const n = opts.seats.length;
  const seats: SeatState[] = opts.seats.map((s, i) => ({
    seat: i,
    alias: s.alias,
    isBot: s.isBot,
    side: (opts.openingSides[i] ?? 0) as Side,
    score: 0,
    weight: 0,
    bankMark: null,
  }));
  return {
    mark: 0,
    lastPrice: opts.anchorTicks,
    tape: [opts.anchorTicks],
    seats,
    armed: new Array(n).fill(null),
    next: new Array(n).fill(null),
    exitGen: new Array(n).fill(0),
    planRevision: new Array(n).fill(0),
    moved: false,
    ended: false,
    voided: false,
    pool: opts.pool ?? 0n,
    awards: null,
  };
}

export function cloneState(s: EngineState): EngineState {
  return {
    ...s,
    tape: [...s.tape],
    seats: s.seats.map((x) => ({ ...x })),
    armed: s.armed.map((a) => (a ? { ...a } : null)),
    next: s.next.map((p) => (p ? { ...p } : null)),
    exitGen: [...s.exitGen],
    planRevision: [...s.planRevision],
    awards: s.awards ? [...s.awards] : null,
  };
}

/** Validate a plan for the next boundary; does not mutate. */
export function validatePlan(
  state: EngineState,
  seat: number,
  plan: PlanInput,
): { ok: true; boundary: number } | { ok: false; reason: PlanRejectReason } {
  if (state.ended) return { ok: false, reason: "not-live" };
  const boundary = nextBoundary(state.mark);
  if (boundary === null) return { ok: false, reason: "final-lock" };
  const cur = state.seats[seat];
  if (!cur) return { ok: false, reason: "invalid-target" };
  const n = state.seats.length;
  if (plan.target !== undefined) {
    if (!Number.isInteger(plan.target) || plan.target < 1 || plan.target >= n)
      return { ok: false, reason: "invalid-target" };
    const side = plan.side ?? cur.side;
    if (side === 0) return { ok: false, reason: "flat-needs-side" };
  }
  return { ok: true, boundary };
}

/**
 * Queue (replace) the seat's full next plan. `{}` clears it. Returns the new state.
 * Revision increments on every accepted call.
 */
export function queuePlan(
  state: EngineState,
  seat: number,
  plan: PlanInput,
): { ok: true; state: EngineState; plan: QueuedPlan | null; revision: number; boundary: number } | { ok: false; reason: PlanRejectReason } {
  const v = validatePlan(state, seat, plan);
  if (!v.ok) return v;
  const next = cloneState(state);
  const revision = (state.planRevision[seat] ?? 0) + 1;
  const isClear = plan.side === undefined && plan.target === undefined;
  const q: QueuedPlan | null = isClear
    ? null
    : { boundary: v.boundary, side: plan.side ?? null, target: plan.target ?? null, revision };
  next.next[seat] = q;
  next.planRevision[seat] = revision;
  return { ok: true, state: next, plan: q, revision, boundary: v.boundary };
}

/**
 * Apply one official mark (03 §4 / ARCHITECTURE §7.4). Pure: returns a new state.
 */
export function applyMark(state: EngineState, priceTicks: number): MarkResult {
  if (state.ended) throw new Error("round already ended");
  if (!Number.isInteger(priceTicks)) throw new Error("priceTicks must be an integer");
  const s = cloneState(state);
  const m = s.mark + 1;
  const n = s.seats.length;
  const delta = priceTicks - s.lastPrice;
  // 1. score
  for (const seat of s.seats) seat.score += seat.side * delta;
  if (delta !== 0) s.moved = true;
  s.tape[m] = priceTicks;
  const scores = s.seats.map((x) => x.score);
  // 2. weights
  const weighted: number[] = [];
  const top = Math.max(...scores);
  if (top > 0) {
    const leaders = s.seats.filter((x) => x.score === top);
    const share = WEIGHT_PER_MARK / leaders.length;
    for (const l of leaders)
      if (l.side !== 0) {
        l.weight += share;
        weighted.push(l.seat);
      }
  }
  // 3. armed orders, evaluated together on this snapshot (no cascade)
  const banked: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = s.armed[i];
    const seat = s.seats[i]!;
    if (!a || m > a.untilMark) continue;
    if (seat.side !== 0 && bankSecured(scores, i, a.target)) banked.push(i);
  }
  for (const i of banked) {
    const seat = s.seats[i]!;
    seat.side = 0;
    seat.bankMark = m;
    s.exitGen[i] = s.exitGen[i]! + 1;
    s.armed[i] = null;
    s.next[i] = null;
  }
  s.mark = m;
  s.lastPrice = priceTicks;
  // 4. bell
  if (m === MARKS) {
    s.ended = true;
    s.armed = s.armed.map(() => null);
    if (!s.moved) {
      s.voided = true;
      s.awards = s.seats.map(() => 0n);
    } else {
      s.awards = computeAwards(s.pool, s.seats.map((x) => x.weight), scores);
    }
    return { state: s, mark: m, priceTicks, delta, banked, weighted, boundary: null, droppedTargets: [], ended: true };
  }
  // 5. boundary
  let boundary: number | null = null;
  const droppedTargets: number[] = [];
  if (m % WINDOW === 0) {
    boundary = m;
    s.armed = s.armed.map(() => null);
    for (let i = 0; i < n; i++) {
      const p = s.next[i];
      if (!p || p.boundary !== m) continue;
      const seat = s.seats[i]!;
      if (p.side !== null) seat.side = p.side;
      if (p.target !== null && seat.side !== 0) {
        if (bankSecured(scores, i, p.target)) droppedTargets.push(i);
        else s.armed[i] = { target: p.target, untilMark: m + WINDOW };
      }
      s.next[i] = null;
    }
    // stale plans naming an earlier boundary can't exist (validated at queue time) but clear defensively
    for (let i = 0; i < n; i++) if (s.next[i] && s.next[i]!.boundary <= m) s.next[i] = null;
  }
  return { state: s, mark: m, priceTicks, delta, banked, weighted, boundary, droppedTargets, ended: false };
}

/** Integer awards (01 §6 / 03 §5). Sum == pool. */
export function computeAwards(pool: bigint, weights: readonly number[], finalScores: readonly number[]): bigint[] {
  const time = weights.map((w) => {
    if (!Number.isInteger(w) || w < 0) throw new Error("weights must be non-negative integers");
    return (pool * TIME_POOL_PCT * BigInt(w)) / WEIGHT_DENOM;
  });
  const sumTime = time.reduce((a, b) => a + b, 0n);
  if (sumTime > pool) throw new Error("time awards exceed pool");
  const finish = pool - sumTime;
  const top = Math.max(...finalScores);
  const winners = finalScores.map((s, i) => (s === top ? i : -1)).filter((i) => i >= 0);
  const w = BigInt(winners.length);
  const share = finish / w;
  let rem = finish % w;
  const out = [...time];
  for (const i of winners) {
    out[i] = out[i]! + share + (rem > 0n ? 1n : 0n);
    if (rem > 0n) rem -= 1n;
  }
  return out;
}

/** Time reward so far (Est.), per seat. */
export function estTimeRewards(pool: bigint, weights: readonly number[]): bigint[] {
  return weights.map((w) => (pool * TIME_POOL_PCT * BigInt(w)) / WEIGHT_DENOM);
}
