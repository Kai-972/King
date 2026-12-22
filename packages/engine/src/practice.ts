import { BOTS, mulberry32, type BotPolicy } from "./bots";
import { fixtureTape } from "./fixture";
import { applyMark, createEngineState, MARKS, nextBoundary, queuePlan, WINDOW } from "./rules";
import type { EngineState, MarkResult, PlanInput, PlanRejectReason, QueuedPlan } from "./types";

export interface PracticeOptions {
  seats: 4 | 6;
  /** 91 prices (index = mark), or a canonical fixture tape, or "random" (seeded walk). */
  tape: number[] | "fixture-A" | "fixture-B" | "random";
  seed: number;
  humanSeat?: number;
  pool?: bigint;
  aliases?: string[];
}

export type PracticeAck =
  | { ok: true; revision: number; boundary: number }
  | { ok: false; reason: PlanRejectReason };

export interface PracticeRound {
  readonly humanSeat: number;
  readonly tape: readonly number[];
  /** Current engine state (immutable snapshot). */
  state(): EngineState;
  /** "opening" until start(), then "live", then "ended". */
  phase(): "opening" | "live" | "ended";
  submitOpening(side: 1 | -1): PracticeAck;
  /** Full desired next plan for the human. `{}` clears. */
  submitPlan(plan: PlanInput): PracticeAck;
  humanPlan(): QueuedPlan | null;
  /** M0: apply openings (missing human opener → Flat). */
  start(): EngineState;
  /** Apply the next mark. Defaults to the tape price for that mark. */
  step(priceTicks?: number): MarkResult;
  nextBoundary(): number | null;
}

export function randomTape(seed: number, anchor = 10000, maxStep = 3): number[] {
  const rnd = mulberry32(seed ^ 0x9e3779b9);
  const out = [anchor];
  for (let m = 1; m <= MARKS; m++) {
    let p = out[m - 1]! + Math.round((rnd() * 2 - 1) * maxStep);
    if (p < 1) p = 1;
    out.push(p);
  }
  return out;
}

const BOT_NAMES = ["Kai", "Mia", "Leo", "Ava", "Zed", "Ivy"];

export function createPracticeRound(opts: PracticeOptions): PracticeRound {
  const n = opts.seats;
  const humanSeat = opts.humanSeat ?? 0;
  if (humanSeat < 0 || humanSeat >= n) throw new Error("humanSeat out of range");
  const tape =
    opts.tape === "fixture-A"
      ? fixtureTape("A")
      : opts.tape === "fixture-B"
        ? fixtureTape("B")
        : opts.tape === "random"
          ? randomTape(opts.seed)
          : [...opts.tape];
  if (tape.length !== MARKS + 1) throw new Error("tape must have 91 prices");
  const policies: (BotPolicy | null)[] = [];
  const aliases: string[] = [];
  let b = 0;
  for (let i = 0; i < n; i++) {
    if (i === humanSeat) {
      policies.push(null);
      aliases.push(opts.aliases?.[i] ?? "You");
      continue;
    }
    const kind = b % 3;
    policies.push(kind === 0 ? BOTS.trend : kind === 1 ? BOTS.contrarian : BOTS.flipper(opts.seed + i));
    aliases.push(opts.aliases?.[i] ?? `${BOT_NAMES[b % BOT_NAMES.length]} (bot)`);
    b++;
  }
  let humanOpening: 1 | -1 | null = null;
  let phase: "opening" | "live" | "ended" = "opening";
  let st = createEngineState({
    seats: aliases.map((alias, i) => ({ alias, isBot: i !== humanSeat })),
    anchorTicks: tape[0]!,
    openingSides: new Array(n).fill(0),
    pool: opts.pool ?? 0n,
  });

  const botsPlan = () => {
    for (let i = 0; i < n; i++) {
      const p = policies[i];
      if (!p) continue;
      const d = p.decide({ mark: st.mark, tape: st.tape, self: st.seats[i]!, seats: n });
      const plan: PlanInput = { side: d.side };
      if (d.target && d.side !== 0) plan.target = d.target;
      const q = queuePlan(st, i, plan);
      if (q.ok) st = q.state;
    }
  };

  return {
    humanSeat,
    tape,
    state: () => st,
    phase: () => phase,
    submitOpening(side) {
      if (phase !== "opening") return { ok: false, reason: "not-live" };
      humanOpening = side;
      return { ok: true, revision: 0, boundary: 0 };
    },
    submitPlan(plan) {
      if (phase !== "live") return { ok: false, reason: "not-live" };
      const q = queuePlan(st, humanSeat, plan);
      if (!q.ok) return q;
      st = q.state;
      return { ok: true, revision: q.revision, boundary: q.boundary };
    },
    humanPlan: () => st.next[humanSeat] ?? null,
    start() {
      if (phase !== "opening") return st;
      const openings = policies.map((p, i) =>
        p ? p.opening({ mark: 0, tape: st.tape, self: st.seats[i]!, seats: n }) : humanOpening,
      );
      st = createEngineState({
        seats: aliases.map((alias, i) => ({ alias, isBot: i !== humanSeat })),
        anchorTicks: tape[0]!,
        openingSides: openings,
        pool: opts.pool ?? 0n,
      });
      phase = "live";
      return st;
    },
    step(priceTicks) {
      if (phase === "opening") this.start();
      if (phase === "ended") throw new Error("round ended");
      const m = st.mark + 1;
      const r = applyMark(st, priceTicks ?? tape[m]!);
      st = r.state;
      if (r.ended) phase = "ended";
      // bots decide one mark before each cutoff, from public prices + own seat only
      else if ((st.mark + 1) % WINDOW === 0 && nextBoundary(st.mark) !== null) botsPlan();
      return r;
    },
    nextBoundary: () => (phase === "live" ? nextBoundary(st.mark) : null),
  };
}
