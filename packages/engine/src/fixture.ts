import fixture from "../fixtures/canonical-round.json";
import { applyMark, createEngineState, queuePlan, WINDOW } from "./rules";
import type { EngineState, Side } from "./types";

export const CANONICAL_FIXTURE = fixture;
export type FixtureEnding = "A" | "B";
export type FixtureCase = "A-bank" | "A-hold" | "B-bank" | "B-hold";

const LETTER: Record<string, Side> = { L: 1, S: -1, F: 0 };

export const FIXTURE_ALIASES: string[] = [...fixture.seats];
export const FIXTURE_ME: number = fixture.me;
export const FIXTURE_POOL: bigint = BigInt(fixture.pool);

export function fixtureTape(ending: FixtureEnding): number[] {
  return [...fixture.tapes[ending]];
}

/** windowSides[seat][w] = side held from M(3w) to M(3w+3). */
export function fixtureWindowSides(): Side[][] {
  const ws = fixture.windowSides as Record<string, string>;
  return fixture.seats.map((name) => [...ws[name]!].map((c) => LETTER[c]!));
}

/** Scripted side for `seat` from boundary `boundary` (multiple of 3, 3..87). */
export function fixtureSideAt(seat: number, boundary: number): Side {
  return fixtureWindowSides()[seat]![boundary / WINDOW]!;
}

export interface FixtureRun {
  states: EngineState[];
  scoresAt: Record<string, number[]>;
  bankMark: number | null;
  timeWeightsAtM87: number[];
  awards: bigint[];
}

/** Run a canonical case through applyMark exactly as a live round would. */
export function runFixture(caseName: FixtureCase): FixtureRun {
  const c = fixture.cases[caseName];
  const tape = fixtureTape(c.ending as FixtureEnding);
  const sides = fixtureWindowSides();
  const n = sides.length;
  let st = createEngineState({
    seats: fixture.seats.map((alias, i) => ({ alias, isBot: i !== fixture.me })),
    anchorTicks: tape[0]!,
    openingSides: sides.map((s) => s[0]!),
    pool: FIXTURE_POOL,
  });
  const states: EngineState[] = [st];
  const scoresAt: Record<string, number[]> = {};
  let bankMark: number | null = null;
  let w87: number[] = [];
  const order = fixture.rankOrders[0]!;
  for (let m = 1; m <= 90; m++) {
    // queue every seat's plan for the next boundary right after the previous one (or at M0)
    if ((m - 1) % WINDOW === 0 && m - 1 < 87) {
      const b = m - 1 + WINDOW;
      for (let i = 0; i < n; i++) {
        const plan: { side: Side; target?: number } = { side: sides[i]![b / WINDOW]! };
        if (c.bank && i === order.seat && b === order.queuedForBoundary) plan.target = order.target;
        const q = queuePlan(st, i, plan);
        if (!q.ok) throw new Error(`fixture plan rejected: ${q.reason}`);
        st = q.state;
      }
    }
    const r = applyMark(st, tape[m]!);
    st = r.state;
    states.push(st);
    if (r.banked.includes(order.seat)) bankMark = m;
    if ([30, 60, 87, 88, 89, 90].includes(m)) scoresAt[String(m)] = st.seats.map((x) => x.score);
    if (m === 87) w87 = st.seats.map((x) => x.weight);
  }
  return { states, scoresAt, bankMark, timeWeightsAtM87: w87, awards: st.awards ?? [] };
}
