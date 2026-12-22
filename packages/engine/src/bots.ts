import type { Rank, SeatState, Side } from "./types";

/** What a bot may see: public prices up to `mark` and its own seat. Never other players' plans. */
export interface BotContext {
  mark: number;
  /** Public tape, index = mark, up to and including `mark`. */
  tape: readonly number[];
  self: Readonly<SeatState>;
  seats: number;
}

export interface BotDecision {
  side: Side;
  target?: Rank | null;
}

export type BotPolicy = {
  name: string;
  /** Opening side at M0 (bots always open exposed). */
  opening(ctx: BotContext): 1 | -1;
  /** Side for the next window. */
  decide(ctx: BotContext): BotDecision;
};

/** Seeded PRNG (mulberry32). Returns floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lastMove(ctx: BotContext): number {
  const m = ctx.mark;
  const now = ctx.tape[m];
  const before = ctx.tape[Math.max(0, m - 3)];
  if (now === undefined || before === undefined) return 0;
  return now - before;
}

const trend: BotPolicy = {
  name: "trend",
  opening: () => 1,
  decide(ctx) {
    const mv = lastMove(ctx);
    if (mv > 0) return { side: 1 };
    if (mv < 0) return { side: -1 };
    return { side: ctx.self.side === 0 ? 1 : ctx.self.side };
  },
};

const contrarian: BotPolicy = {
  name: "contrarian",
  opening: () => -1,
  decide(ctx) {
    const mv = lastMove(ctx);
    if (mv > 0) return { side: -1 };
    if (mv < 0) return { side: 1 };
    return { side: ctx.self.side === 0 ? -1 : ctx.self.side };
  },
};

function flipper(seed: number): BotPolicy {
  const rnd = mulberry32(seed);
  return {
    name: "flipper",
    opening: () => (rnd() < 0.5 ? 1 : -1),
    decide(ctx) {
      const r = rnd();
      if (ctx.self.side === 0) return { side: r < 0.5 ? 1 : -1 };
      if (r < 0.25) return { side: (-ctx.self.side) as Side };
      if (r < 0.3) return { side: 0 };
      // occasionally protect a lead with a rank order
      if (r > 0.9 && ctx.self.score > 0) return { side: ctx.self.side, target: 1 };
      return { side: ctx.self.side };
    },
  };
}

export const BOTS: { trend: BotPolicy; contrarian: BotPolicy; flipper: (seed: number) => BotPolicy } = {
  trend,
  contrarian,
  flipper,
};
