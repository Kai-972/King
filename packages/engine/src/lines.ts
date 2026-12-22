import { competitionRanks } from "./rules";
import type { Line, LineStatus, Rank, SeatState, Side } from "./types";

export interface LinesView {
  seats: readonly Pick<SeatState, "seat" | "alias" | "side" | "score">[];
  priceTicks: number;
}

interface Dist {
  seat: number;
  gap: number;
  ticks: number; // Infinity if unreachable while both hold
}

function distances(view: LinesView, me: number, s: Side): Dist[] {
  const mine = view.seats[me]!.score;
  const out: Dist[] = [];
  for (const o of view.seats) {
    if (o.seat === me) continue;
    const gap = o.score - mine;
    let ticks: number;
    if (gap < 0) ticks = 0;
    else if (o.side === s) ticks = Infinity;
    else if (o.side === 0) ticks = gap + 1;
    else ticks = Math.floor(gap / 2) + 1;
    out.push({ seat: o.seat, gap, ticks });
  }
  return out;
}

/**
 * Favorable ticks needed for `me` (holding side s) to reach rank k (strictly pass N-k opponents).
 */
function lineFor(
  view: LinesView,
  me: number,
  s: Side,
  k: Rank,
  kind: Line["kind"],
  requireProfit: boolean,
): Line {
  const n = view.seats.length;
  const mine = view.seats[me]!.score;
  const placeName = k === 1 ? "sole #1" : `#${k}`;
  if (s === 0)
    return { kind, rank: k, priceTicks: null, status: "out-of-range", label: "Pick Long or Short to see lines" };
  if (k < 1 || k > n)
    return { kind, rank: k, priceTicks: null, status: "out-of-range", label: `No place #${k} in this room` };
  const d = distances(view, me, s);
  const sorted = [...d].sort((a, b) => a.ticks - b.ticks);
  const need = n - k; // number of opponents to strictly pass
  let ticks = need === 0 ? 0 : sorted[need - 1]!.ticks;
  if (!Number.isFinite(ticks)) {
    const blockers = d.filter((x) => !Number.isFinite(x.ticks));
    const best = Math.min(n, 1 + blockers.length);
    const tieOnly = blockers.every((b) => b.gap === 0);
    const names = blockers.map((b) => view.seats[b.seat]!.alias).join(", ");
    return {
      kind,
      rank: k,
      priceTicks: null,
      status: tieOnly ? "tie-only" : "same-side-gap-fixed",
      label: tieOnly
        ? `Tied with same-side ${names}: can only tie while both hold`
        : `Same-side ${names} ahead: gap fixed while both hold. Best reachable: #${best}`,
    };
  }
  let status: LineStatus = ticks === 0 ? "already-reached" : "reachable";
  if (requireProfit && mine + ticks <= 0) {
    ticks = 1 - mine;
    status = "needs-profit";
  }
  const price = view.priceTicks + s * ticks;
  if (price <= 0) return { kind, rank: k, priceTicks: null, status: "out-of-range", label: `${placeName} out of range` };
  const label =
    status === "already-reached"
      ? kind === "next"
        ? `Holding ${placeName}`
        : `Bank at ${placeName}: secured now`
      : status === "needs-profit"
        ? `Bank at ${placeName}: needs profit first`
        : kind === "next"
          ? `Pass to ${placeName}`
          : `Bank at ${placeName}`;
  return { kind, rank: k, priceTicks: price, status, label };
}

/**
 * Lines for the arena chart: a gold crown line (sole #1, with profit floor) plus at most one smaller line:
 * the manual target (if given) or the next pass (current rank - 1, no profit floor). Merged when equal.
 * Others' sides are held fixed. `plannedSide` defaults to the current side.
 */
export function linesFor(view: LinesView, me: number, plannedSide?: Side, target?: Rank): Line[] {
  const s = plannedSide ?? view.seats[me]!.side;
  const crown = lineFor(view, me, s, 1, "crown", true);
  if (s === 0) return [crown];
  const ranks = competitionRanks(view.seats.map((x) => x.score));
  const myRank = ranks[me]!;
  let second: Line | null = null;
  if (target !== undefined && target !== 1) second = lineFor(view, me, s, target, "target", true);
  else if (target === undefined && myRank > 2) second = lineFor(view, me, s, myRank - 1, "next", false);
  if (!second) return [crown];
  if (second.priceTicks !== null && second.priceTicks === crown.priceTicks) return [crown];
  return [crown, second];
}

/**
 * For a leader (`me` at competition rank 1): nearest price in each direction at which an opponent first ties
 * (rank 1 shared) or overtakes (rank 2). Lines have kind "crown"; rank 1 = tie, rank 2 = loss.
 * Returns [] if `me` is not a leader. A flat leader may get threats on both sides.
 */
export function threatsToLeader(view: LinesView, me: number): Line[] {
  const meS = view.seats[me]!;
  const ranks = competitionRanks(view.seats.map((x) => x.score));
  if (ranks[me] !== 1) return [];
  const out: Line[] = [];
  for (const dir of [1, -1] as const) {
    let tieT = Infinity;
    let tieBy = -1;
    let lossT = Infinity;
    let lossBy = -1;
    for (const o of view.seats) {
      if (o.seat === me) continue;
      const g = meS.score - o.score; // >= 0
      const r = (o.side - meS.side) * dir; // closing speed per favorable tick for o
      if (r <= 0) continue;
      if (g > 0 && g % r === 0 && g / r < tieT) {
        tieT = g / r;
        tieBy = o.seat;
      }
      const l = Math.floor(g / r) + 1;
      if (l < lossT) {
        lossT = l;
        lossBy = o.seat;
      }
    }
    const dirName = dir === 1 ? "up" : "down";
    if (tieBy >= 0 && tieT < lossT) {
      const price = view.priceTicks + dir * tieT;
      if (price > 0)
        out.push({
          kind: "crown",
          rank: 1,
          priceTicks: price,
          status: "reachable",
          label: `${view.seats[tieBy]!.alias} ties you for #1 (${dirName})`,
        });
    }
    if (lossBy >= 0) {
      const price = view.priceTicks + dir * lossT;
      if (price > 0)
        out.push({
          kind: "crown",
          rank: 2,
          priceTicks: price,
          status: "reachable",
          label: `${view.seats[lossBy]!.alias} takes #1 (${dirName})`,
        });
    }
  }
  return out;
}
