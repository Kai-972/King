import { describe, expect, it } from "vitest";
import fixture from "../fixtures/canonical-round.json";
import { competitionRanks } from "../src/index";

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

  it.todo("replays all four cases through applyMark and computeAwards (build session)");
});
