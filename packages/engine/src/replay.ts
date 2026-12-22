import { competitionRanks, computeAwards, MARKS, WEIGHT_PER_MARK, WINDOW } from "./rules";
import type { PublicTape, Rank, SeatState, Side } from "./types";

export interface ReplayFrame {
  mark: number;
  priceTicks: number;
  seats: SeatState[];
}

/**
 * Recompute per-mark public standings from a public tape. Frame 0 = M0 (opening sides, zero scores).
 * Side in frame m = side held after mark m (i.e. sidesByMark[m+1]), matching a live RoundView.
 * Label any UI built on this "Replay".
 */
export function replay(round: PublicTape): ReplayFrame[] {
  const n = round.sidesByMark[1]?.length ?? round.sidesByMark[0]?.length ?? 0;
  const seats: SeatState[] = Array.from({ length: n }, (_, i) => ({
    seat: i,
    alias: round.aliases?.[i] ?? `Seat ${i + 1}`,
    isBot: false,
    side: (round.sidesByMark[1]?.[i] ?? round.sidesByMark[0]?.[i] ?? 0) as Side,
    score: 0,
    weight: 0,
    bankMark: null,
  }));
  const frames: ReplayFrame[] = [{ mark: 0, priceTicks: round.tape[0]!, seats: seats.map((s) => ({ ...s })) }];
  for (let m = 1; m < round.tape.length && m <= MARKS; m++) {
    const delta = round.tape[m]! - round.tape[m - 1]!;
    const held = round.sidesByMark[m]!;
    for (const s of seats) s.score += held[s.seat]! * delta;
    const top = Math.max(...seats.map((s) => s.score));
    if (top > 0) {
      const leaders = seats.filter((s) => s.score === top);
      for (const l of leaders) if (held[l.seat] !== 0) l.weight += WEIGHT_PER_MARK / leaders.length;
    }
    const after = round.sidesByMark[m + 1];
    for (const s of seats) {
      s.side = (after ? after[s.seat]! : held[s.seat]!) as Side;
      const bm = round.bankMarks?.[s.seat];
      if (bm !== undefined && bm !== null && bm <= m) s.bankMark = bm;
    }
    frames.push({ mark: m, priceTicks: round.tape[m]!, seats: seats.map((s) => ({ ...s })) });
  }
  return frames;
}

export interface WhatIfOutcome {
  label: "What if";
  seat: number;
  bankMark: number;
  /** Side the seat held before banking, assumed held through `heldUntil`. */
  heldSide: Side;
  heldUntil: number;
  actualScore: number;
  whatIfScore: number;
  actualFinalScores: number[];
  whatIfFinalScores: number[];
  actualRank: Rank;
  whatIfRank: Rank;
  actualAwards: bigint[] | null;
  whatIfAwards: bigint[] | null;
}

function finalScores(tape: readonly number[], sides: readonly (readonly Side[])[]): number[] {
  const n = sides[1]!.length;
  const sc = new Array<number>(n).fill(0);
  for (let m = 1; m <= MARKS && m < tape.length; m++) {
    const d = tape[m]! - tape[m - 1]!;
    for (let i = 0; i < n; i++) sc[i] = sc[i]! + sides[m]![i]! * d;
  }
  return sc;
}

function weights(tape: readonly number[], sides: readonly (readonly Side[])[]): number[] {
  const n = sides[1]!.length;
  const sc = new Array<number>(n).fill(0);
  const w = new Array<number>(n).fill(0);
  for (let m = 1; m <= MARKS && m < tape.length; m++) {
    const d = tape[m]! - tape[m - 1]!;
    for (let i = 0; i < n; i++) sc[i] = sc[i]! + sides[m]![i]! * d;
    const top = Math.max(...sc);
    if (top > 0) {
      const L = sc.filter((x) => x === top).length;
      for (let i = 0; i < n; i++) if (sc[i] === top && sides[m]![i] !== 0) w[i] = w[i]! + WEIGHT_PER_MARK / L;
    }
  }
  return w;
}

/**
 * Hypothetical: `seat` keeps its pre-bank side from bankMark+1 through the next boundary (or the bell), others fixed.
 * Never changes a real result; label the outcome "What if".
 */
export function whatIf(
  inputs: { tape: number[]; sidesByMark: Side[][]; pool?: bigint },
  seat: number,
  bankMark: number,
): WhatIfOutcome {
  const { tape, sidesByMark } = inputs;
  const heldSide = sidesByMark[bankMark]![seat]!;
  const heldUntil = Math.min(MARKS, (Math.floor(bankMark / WINDOW) + 1) * WINDOW);
  const alt = sidesByMark.map((row) => [...row]);
  for (let m = bankMark + 1; m <= heldUntil; m++) alt[m]![seat] = heldSide;
  const actualFinalScores = finalScores(tape, sidesByMark);
  const whatIfFinalScores = finalScores(tape, alt);
  const pool = inputs.pool;
  return {
    label: "What if",
    seat,
    bankMark,
    heldSide,
    heldUntil,
    actualScore: actualFinalScores[seat]!,
    whatIfScore: whatIfFinalScores[seat]!,
    actualFinalScores,
    whatIfFinalScores,
    actualRank: competitionRanks(actualFinalScores)[seat]!,
    whatIfRank: competitionRanks(whatIfFinalScores)[seat]!,
    actualAwards: pool !== undefined ? computeAwards(pool, weights(tape, sidesByMark), actualFinalScores) : null,
    whatIfAwards: pool !== undefined ? computeAwards(pool, weights(tape, alt), whatIfFinalScores) : null,
  };
}

/** Build sidesByMark (index m = side held over the interval ending at m) from a sequence of engine states. */
export function sidesByMarkFromStates(states: readonly { seats: readonly { side: Side }[] }[]): Side[][] {
  const out: Side[][] = [states[0]!.seats.map((s) => s.side)];
  for (let m = 1; m < states.length; m++) out.push(states[m - 1]!.seats.map((s) => s.side));
  return out;
}
