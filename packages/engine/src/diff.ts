import { competitionRanks } from "./rules";
import type { Rank, SeatState, Side } from "./types";

/** Minimal view shape diff() needs. The SDK's RoundView satisfies it. */
export interface DiffableView {
  phase: string;
  mark: number;
  priceTicks: number | null;
  seats: readonly SeatState[];
  awards: readonly bigint[] | null;
  voidReason: string | null;
}

export type RoundEvent =
  | { type: "MarkApplied"; mark: number; priceTicks: number | null; delta: number | null }
  | { type: "BankFilled"; seat: number; alias: string; mark: number; rank: Rank; score: number }
  | { type: "SideChanged"; seat: number; alias: string; mark: number; from: Side; to: Side }
  | { type: "LeaderChanged"; mark: number; from: number[]; to: number[]; tied: boolean }
  | { type: "RoundEnded"; mark: number; winners: number[]; awards: bigint[] | null }
  | { type: "Voided"; reason: string | null };

function leaders(seats: readonly SeatState[]): number[] {
  if (seats.length === 0) return [];
  const top = Math.max(...seats.map((s) => s.score));
  return seats.filter((s) => s.score === top).map((s) => s.seat);
}

/** Events between two consecutive views, in display order. Banks are reported instead of their side change. */
export function diff(prev: DiffableView | null, next: DiffableView): RoundEvent[] {
  const ev: RoundEvent[] = [];
  if (next.phase === "voided" && prev?.phase !== "voided") {
    ev.push({ type: "Voided", reason: next.voidReason });
    return ev;
  }
  if (!prev) return ev;
  if (next.mark !== prev.mark && (next.phase === "live" || next.phase === "ended" || next.phase === "settled")) {
    const delta = next.priceTicks !== null && prev.priceTicks !== null ? next.priceTicks - prev.priceTicks : null;
    ev.push({ type: "MarkApplied", mark: next.mark, priceTicks: next.priceTicks, delta });
  }
  const ranks = competitionRanks(next.seats.map((s) => s.score));
  for (const s of next.seats) {
    const p = prev.seats[s.seat];
    if (!p) continue;
    if (s.bankMark !== null && p.bankMark !== s.bankMark) {
      ev.push({ type: "BankFilled", seat: s.seat, alias: s.alias, mark: s.bankMark, rank: ranks[s.seat]!, score: s.score });
    } else if (p.side !== s.side) {
      ev.push({ type: "SideChanged", seat: s.seat, alias: s.alias, mark: next.mark, from: p.side, to: s.side });
    }
  }
  if (next.mark !== prev.mark) {
    const a = leaders(prev.seats);
    const b = leaders(next.seats);
    if (a.join(",") !== b.join(",")) ev.push({ type: "LeaderChanged", mark: next.mark, from: a, to: b, tied: b.length > 1 });
  }
  const endedNow = (next.phase === "ended" || next.phase === "settled") && prev.phase !== "ended" && prev.phase !== "settled";
  if (endedNow) ev.push({ type: "RoundEnded", mark: next.mark, winners: leaders(next.seats), awards: next.awards ? [...next.awards] : null });
  return ev;
}
