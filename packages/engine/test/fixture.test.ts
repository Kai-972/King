import { describe, expect, it } from "vitest";
import fixture from "../fixtures/canonical-round.json";
import {
  applyMark,
  bankSecured,
  competitionRanks,
  computeAwards,
  createEngineState,
  createPracticeRound,
  diff,
  estTimeRewards,
  linesFor,
  queuePlan,
  runFixture,
  sidesByMarkFromStates,
  threatsToLeader,
  whatIf,
  type FixtureCase,
  type SeatState,
} from "../src/index";

const CASES: FixtureCase[] = ["A-bank", "A-hold", "B-bank", "B-hold"];

describe("canonical fixture (03 §6)", () => {
  it("is well formed", () => {
    expect(fixture.seats).toEqual(["Kai", "Mia", "You", "Leo"]);
    expect(fixture.tapes.A).toHaveLength(91);
    expect(fixture.tapes.B).toHaveLength(91);
    for (const sides of Object.values(fixture.windowSides)) expect(sides).toHaveLength(30);
    for (const c of Object.values(fixture.cases)) {
      const sum = c.awards.reduce((a, b) => a + BigInt(b), 0n);
      expect(sum).toBe(BigInt(fixture.pool));
    }
  });

  it("ranks M87 standings with competition ranking", () => {
    expect(competitionRanks(fixture.cases["A-bank"].scoresAt["87"])).toEqual([1, 2, 3, 4]);
    expect(competitionRanks([9, 9, 4])).toEqual([1, 1, 3]);
  });

  for (const name of CASES) {
    it(`replays ${name} through applyMark and computeAwards`, () => {
      const c = fixture.cases[name];
      const r = runFixture(name);
      expect(r.scoresAt).toEqual(c.scoresAt);
      expect(r.bankMark).toBe(c.bankMark);
      expect(r.timeWeightsAtM87).toEqual(c.timeWeightsAtM87);
      const final = r.states[90]!;
      expect(estTimeRewards(BigInt(fixture.pool), final.seats.map((s) => s.weight))).toEqual(c.timeRewards.map(BigInt));
      expect(r.awards).toEqual(c.awards.map(BigInt));
      expect(r.awards.reduce((a, b) => a + b, 0n)).toBe(BigInt(fixture.pool));
      if (c.bank) {
        const you = r.states[89]!;
        expect(you.seats[2]!.side).toBe(0);
        expect(you.seats[2]!.bankMark).toBe(89);
        expect(you.exitGen[2]).toBe(1);
      }
    });
  }

  it("arms Bank at #1 at boundary 87 for marks 88..90", () => {
    const r = runFixture("A-bank");
    expect(r.states[87]!.armed[2]).toEqual({ target: 1, untilMark: 90 });
    expect(r.states[88]!.seats[2]!.side).toBe(-1); // second at 88, not first: no fill
  });

  it("lines at M87: You → #2 at 9996, sole #1 at 9994", () => {
    const st = runFixture("A-bank").states[87]!;
    expect(st.seats.map((s) => s.side)).toEqual([1, 0, -1, -1]);
    const lines = linesFor({ seats: st.seats, priceTicks: st.lastPrice }, 2);
    expect(lines.find((l) => l.kind === "crown")).toMatchObject({ rank: 1, priceTicks: 9994, status: "reachable" });
    expect(lines.find((l) => l.kind === "next")).toMatchObject({ rank: 2, priceTicks: 9996, status: "reachable" });
    const t2 = linesFor({ seats: st.seats, priceTicks: st.lastPrice }, 2, -1, 2);
    expect(t2[1]).toMatchObject({ kind: "target", rank: 2, priceTicks: 9996 });
    const t3 = linesFor({ seats: st.seats, priceTicks: st.lastPrice }, 2, -1, 3);
    expect(t3[1]).toMatchObject({ kind: "target", rank: 3, status: "already-reached" });
  });

  it("threats to the leader Kai at M87", () => {
    const st = runFixture("A-bank").states[87]!;
    const th = threatsToLeader({ seats: st.seats, priceTicks: st.lastPrice }, 0);
    // Kai long +11, Mia flat +9: Mia ties at 9998, passes at 9997 (down). Nobody catches Kai going up.
    expect(th).toEqual([
      expect.objectContaining({ rank: 1, priceTicks: 9998 }),
      expect.objectContaining({ rank: 2, priceTicks: 9997 }),
    ]);
    expect(threatsToLeader({ seats: st.seats, priceTicks: st.lastPrice }, 2)).toEqual([]);
  });

  it("what-if: holding instead of banking", () => {
    for (const [name, hold] of [["A-bank", 7], ["B-bank", 14]] as const) {
      const r = runFixture(name);
      const w = whatIf(
        { tape: r.states[90]!.tape, sidesByMark: sidesByMarkFromStates(r.states), pool: BigInt(fixture.pool) },
        2,
        89,
      );
      expect(w.actualScore).toBe(10);
      expect(w.whatIfScore).toBe(hold);
      expect(w.actualAwards).toEqual(fixture.cases[name].awards.map(BigInt));
      const holdName = name.replace("bank", "hold") as FixtureCase;
      expect(w.whatIfAwards).toEqual(fixture.cases[holdName].awards.map(BigInt));
    }
  });
});

function seats(scores: number[], sides: (-1 | 0 | 1)[]): SeatState[] {
  return scores.map((score, seat) => ({
    seat,
    alias: `P${seat}`,
    isBot: false,
    side: sides[seat]!,
    score,
    weight: 0,
    bankMark: null,
  }));
}

describe("ties", () => {
  it("competition ranks 1,1,3", () => {
    expect(competitionRanks([9, 9, 4])).toEqual([1, 1, 3]);
  });
  it("a tie cannot trigger a bank", () => {
    expect(bankSecured([9, 9, 4], 0, 1)).toBe(false);
    expect(bankSecured([9, 9, 4], 0, 2)).toBe(true);
    expect(bankSecured([0, -1, -2], 0, 1)).toBe(false); // needs profit
  });
  it("tied armed order does not fire; sole first does", () => {
    let st = createEngineState({
      seats: [{ alias: "A", isBot: false }, { alias: "B", isBot: false }, { alias: "C", isBot: false }],
      anchorTicks: 100,
      openingSides: [1, 1, -1],
    });
    // marks 1..3: +1 each → A 3, B 3, C -3
    for (let m = 1; m <= 2; m++) st = applyMark(st, 100 + m).state;
    const q = queuePlan(st, 0, { side: 1, target: 1 });
    expect(q.ok).toBe(true);
    if (!q.ok) return;
    st = q.state;
    const q2 = queuePlan(st, 1, { side: 0 });
    if (!q2.ok) throw new Error();
    st = q2.state;
    let r = applyMark(st, 103);
    st = r.state;
    expect(st.armed[0]).toEqual({ target: 1, untilMark: 6 });
    expect(st.seats[1]!.side).toBe(0);
    // price flat: A and B tied at 3 → no fill
    r = applyMark(st, 103);
    expect(r.banked).toEqual([]);
    st = r.state;
    r = applyMark(st, 104);
    expect(r.banked).toEqual([0]);
    expect(r.state.seats[0]!.side).toBe(0);
    expect(r.state.seats[0]!.bankMark).toBe(5);
  });
  it("weights split among tied leaders; flat leader's share is not redistributed", () => {
    let st = createEngineState({
      seats: [{ alias: "A", isBot: false }, { alias: "B", isBot: false }],
      anchorTicks: 100,
      openingSides: [1, 1],
    });
    st = applyMark(st, 101).state;
    expect(st.seats.map((s) => s.weight)).toEqual([30, 30]);
    const q = queuePlan(st, 1, { side: 0 });
    if (!q.ok) throw new Error();
    st = applyMark(applyMark(q.state, 101).state, 101).state; // boundary 3 applies B flat
    expect(st.seats[1]!.side).toBe(0);
    st = applyMark(st, 101).state;
    expect(st.seats.map((s) => s.weight)).toEqual([120, 90]);
  });
});

describe("awards", () => {
  it("dust case: pool 7 units, 2 winners", () => {
    const a = computeAwards(7n, [0, 0, 0], [5, 5, 1]);
    expect(a).toEqual([4n, 3n, 0n]);
    expect(a.reduce((x, y) => x + y, 0n)).toBe(7n);
  });
  it("time + finish sums to pool with rounding", () => {
    const a = computeAwards(1_000_003n, [5400, 0, 0], [1, 2, 2]);
    expect(a.reduce((x, y) => x + y, 0n)).toBe(1_000_003n);
    expect(a[0]).toBe(300_000n);
  });
});

describe("lines", () => {
  it("same-side opponent ahead → gap fixed", () => {
    const v = { seats: seats([5, 10, 0], [1, 1, -1]), priceTicks: 1000 };
    const l = linesFor(v, 0);
    expect(l[0]).toMatchObject({ kind: "crown", status: "same-side-gap-fixed", priceTicks: null });
  });
  it("same-side tie → tie-only", () => {
    const v = { seats: seats([5, 5, 0], [1, 1, -1]), priceTicks: 1000 };
    expect(linesFor(v, 0)[0]).toMatchObject({ status: "tie-only", priceTicks: null });
  });
  it("profit floor on bank lines", () => {
    const v = { seats: seats([-5, -3, -10], [1, -1, -1]), priceTicks: 1000 };
    // vs opposite gap 2 → 2 ticks, but needs score > 0 → 6 ticks
    expect(linesFor(v, 0)[0]).toMatchObject({ status: "needs-profit", priceTicks: 1006 });
  });
  it("flat player gets no price lines", () => {
    const v = { seats: seats([1, 2], [0, 1]), priceTicks: 1000 };
    expect(linesFor(v, 0)[0]!.priceTicks).toBeNull();
  });
});

describe("plans", () => {
  it("final lock from M87 and validation", () => {
    let st = createEngineState({ seats: [{ alias: "A", isBot: false }, { alias: "B", isBot: false }], anchorTicks: 10, openingSides: [0, 1] });
    expect(queuePlan(st, 0, { target: 1 })).toEqual({ ok: false, reason: "flat-needs-side" });
    expect(queuePlan(st, 0, { side: 1, target: 2 })).toEqual({ ok: false, reason: "invalid-target" });
    for (let m = 1; m <= 87; m++) st = applyMark(st, 10 + (m % 2)).state;
    expect(queuePlan(st, 0, { side: 1 })).toEqual({ ok: false, reason: "final-lock" });
  });
  it("bank clears the queued next plan", () => {
    let st = createEngineState({ seats: [{ alias: "A", isBot: false }, { alias: "B", isBot: false }], anchorTicks: 10, openingSides: [1, -1] });
    st = applyMark(st, 10).state;
    st = applyMark(st, 10).state;
    let q = queuePlan(st, 0, { side: 1, target: 1 });
    if (!q.ok) throw new Error();
    st = applyMark(q.state, 10).state; // M3 arms (0 = tie, not secured)
    q = queuePlan(st, 0, { side: -1 });
    if (!q.ok) throw new Error();
    const r = applyMark(q.state, 11); // A +1, B -1 → fills
    expect(r.banked).toEqual([0]);
    expect(r.state.next[0]).toBeNull();
    expect(r.state.planRevision[0]).toBe(2);
  });
});

describe("practice + diff", () => {
  it("runs a 6-seat random practice round to the bell", () => {
    const p = createPracticeRound({ seats: 6, tape: "random", seed: 42, humanSeat: 0, pool: 1_000_000n });
    p.submitOpening(1);
    p.start();
    let prev = { phase: "live", mark: 0, priceTicks: p.tape[0]!, seats: p.state().seats, awards: null, voidReason: null };
    let events = 0;
    while (p.phase() !== "ended") {
      if (p.state().mark === 40) expect(p.submitPlan({ side: -1, target: 1 }).ok).toBe(true);
      const r = p.step();
      const st = r.state;
      const view = { phase: st.ended ? "ended" : "live", mark: st.mark, priceTicks: st.lastPrice, seats: st.seats, awards: st.awards, voidReason: null };
      events += diff(prev, view).length;
      prev = view as typeof prev;
    }
    expect(p.state().mark).toBe(90);
    expect(p.state().awards!.reduce((a, b) => a + b, 0n)).toBe(1_000_000n);
    expect(events).toBeGreaterThan(90);
  });
  it("fixture-A practice is deterministic per seed", () => {
    const run = () => {
      const p = createPracticeRound({ seats: 4, tape: "fixture-A", seed: 7 });
      while (p.phase() !== "ended") p.step();
      return p.state().seats.map((s) => s.score);
    };
    expect(run()).toEqual(run());
  });
});
