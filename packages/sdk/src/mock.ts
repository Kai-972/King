/**
 * In-memory KingClient driven by @king/engine. No network, deterministic per scenario + seed.
 * Fixture scenarios replay the canonical recorded market (source "recorded"): label them, never call them live.
 */
import {
  applyMark,
  BOTS,
  createEngineState,
  estTimeRewards,
  FIXTURE_ALIASES,
  FIXTURE_ME,
  FIXTURE_POOL,
  FIXTURE_SOL_USD,
  fixtureTape,
  fixtureWindowSides,
  LAST_EDIT_BOUNDARY,
  LIVE_SOL_USD,
  MARKS,
  nextBoundary,
  queuePlan,
  randomTape,
  WINDOW,
  type BotPolicy,
  type EngineState,
  type MarketSpec,
  type Side,
} from "@king/engine";
import type {
  Ack,
  CreateRoundParams,
  KingClient,
  LiveSession,
  MintInfo,
  Phase,
  PlanSubmission,
  PlanView,
  Receipt,
  RoundSource,
  RoundSummary,
  RoundView,
  Unsubscribe,
  Watcher,
} from "./types";

export type MockScenario = "fixture-A" | "fixture-B" | "six-seat-random";

export interface MockOptions {
  scenario: MockScenario;
  /** Time multiplier (1 = one mark per second). */
  speed?: number;
  /** Human seat. Fixture: always 2 ("You"). Random: default 0. */
  humanSeat?: number;
  /** Fast-forward instantly to this mark at M0 (e.g. 84 to demo the ending). Default 0. */
  startMark?: number;
  /** Join the human automatically so the round starts without UI action. Default false. */
  autoJoin?: boolean;
  /** Seed for random tapes and flipper bots. Default 1. */
  seed?: number;
  /** Opening phase length in ms at speed 1. Default 8000. */
  openingMs?: number;
  /** Countdown length in ms at speed 1. Default 3000. */
  countdownMs?: number;
  /** Simulated TEE ack latency in ms (scaled down at high speed so it stays < 30% of a mark). Default 150. */
  ackLatencyMs?: number;
}

const MOCK_MINT: MintInfo = { address: "MOCK-test-usdc-mint", decimals: 6, symbol: "test USDC" };
const MOCK_WALLET = "MOCKwallet1111111111111111111111111111111111";
const BOT_NAMES = ["Kai", "Mia", "Leo", "Ava", "Zed", "Ivy"];

let sigCounter = 0;
function mockSig(kind: string): string {
  sigCounter += 1;
  return `MOCK-${kind}-${Date.now().toString(36)}-${sigCounter}`;
}

interface RoundCfg {
  roundId: string;
  source: RoundSource;
  capacity: number;
  aliases: string[];
  /** per seat: bot policy, "script" (fixture recording), or null (human) */
  drivers: (BotPolicy | "script" | null)[];
  script: Side[][] | null;
  tape: number[];
  humanSeat: number;
  pool: bigint;
  market: MarketSpec;
  startMark: number;
  allowBots: boolean;
}

class MockRound {
  phase: Phase = "open";
  engine: EngineState | null = null;
  joined = false;
  openingSide: 1 | -1 | null = null;
  openingDeadline: number | null = null;
  t0: number | null = null;
  signatures: RoundView["signatures"] = {};
  claimSig: string | null = null;
  voidReason: string | null = null;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private roundCbs = new Set<(r: RoundView) => void>();
  private planCbs = new Set<(p: PlanView) => void>();

  constructor(
    readonly cfg: RoundCfg,
    private readonly timing: { markMs: number; openingMs: number; countdownMs: number; ackMs: number },
  ) {}

  // ---------- scheduling ----------
  private after(ms: number, fn: () => void) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }
  dispose() {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.roundCbs.clear();
    this.planCbs.clear();
  }

  // ---------- lifecycle ----------
  join(seat?: number): number {
    if (this.phase !== "open") throw new Error("round is not open");
    if (seat !== undefined && seat !== this.cfg.humanSeat) throw new Error(`seat ${seat} is taken; open seat is ${this.cfg.humanSeat}`);
    this.joined = true;
    this.phase = "opening";
    this.openingDeadline = Date.now() / 1000 + this.timing.openingMs / 1000;
    this.emit();
    this.after(this.timing.openingMs, () => this.toCountdown());
    return this.cfg.humanSeat;
  }

  leave() {
    if (this.phase !== "open" || !this.joined) throw new Error("can only leave an open round you joined");
    this.joined = false;
    this.emit();
  }

  private toCountdown() {
    this.phase = "countdown";
    this.signatures.delegate = mockSig("delegate");
    this.emit();
    this.after(this.timing.countdownMs, () => this.toLive());
  }

  private toLive() {
    const { cfg } = this;
    const openings = cfg.drivers.map((d, i) => {
      if (d === null) {
        // H3: missing opener → Flat. When fast-forwarding a recording, the human follows the script.
        if (this.openingSide !== null) return this.openingSide;
        return cfg.startMark > 0 && cfg.script ? (cfg.script[i]![0]! as Side) : 0;
      }
      if (d === "script") return cfg.script![i]![0]! as Side;
      return d.opening({ mark: 0, tape: [cfg.tape[0]!], self: this.blankSeat(i), seats: cfg.capacity });
    });
    this.engine = createEngineState({
      seats: cfg.aliases.map((alias, i) => ({ alias, isBot: cfg.drivers[i] !== null })),
      anchorTicks: cfg.tape[0]!,
      openingSides: openings,
      pool: cfg.pool,
    });
    this.phase = "live";
    this.t0 = Date.now() / 1000;
    this.autoPlans();
    while (this.engine.mark < Math.min(cfg.startMark, MARKS - 1)) this.stepMark(false);
    this.emit();
    this.emitPlan();
    this.scheduleMark();
  }

  private scheduleMark() {
    this.after(this.timing.markMs, () => {
      this.stepMark(true);
      if (this.phase === "live") this.scheduleMark();
    });
  }

  private stepMark(emit: boolean) {
    const e = this.engine!;
    const m = e.mark + 1;
    const r = applyMark(e, this.cfg.tape[m]!);
    this.engine = r.state;
    if (r.ended) {
      if (r.state.voided) {
        this.phase = "voided";
        this.voidReason = "market-unchanged";
      } else {
        this.phase = "ended";
        this.after(Math.max(1000, this.timing.markMs * 2), () => {
          this.phase = "settled";
          this.signatures.commit = mockSig("commit");
          this.emit();
        });
      }
    } else {
      this.autoPlans();
    }
    if (emit) {
      this.emit();
      this.emitPlan();
    }
  }

  /** Scripted seats queue right after each boundary; bots decide one mark before the cutoff. */
  private autoPlans() {
    const e = this.engine!;
    const b = nextBoundary(e.mark);
    if (b === null) return;
    const { cfg } = this;
    let st = e;
    for (let i = 0; i < cfg.capacity; i++) {
      const d = cfg.drivers[i];
      const scriptedSeat = d === "script" || (d === null && cfg.script !== null);
      if (scriptedSeat && e.mark % WINDOW === 0) {
        // the human's recorded default is only a default: their own edits replace it
        const q = queuePlan(st, i, { side: cfg.script![i]![b / WINDOW]! });
        if (q.ok) st = q.state;
      } else if (d && d !== "script" && e.mark === b - 1) {
        const dec = d.decide({ mark: e.mark, tape: e.tape, self: e.seats[i]!, seats: cfg.capacity });
        const q = queuePlan(st, i, dec.target && dec.side !== 0 ? { side: dec.side, target: dec.target } : { side: dec.side });
        if (q.ok) st = q.state;
      }
    }
    this.engine = st;
  }

  private blankSeat(i: number) {
    return { seat: i, alias: this.cfg.aliases[i]!, isBot: this.cfg.drivers[i] !== null, side: 0 as Side, score: 0, weight: 0, bankMark: null };
  }

  // ---------- private actions ----------
  submitOpening(side: 1 | -1): Promise<Ack> {
    return this.delay(() => {
      if (!this.joined || this.phase !== "opening") return { ok: false, reason: "not-live" };
      this.openingSide = side;
      this.emitPlan();
      return { ok: true, revision: 0, boundary: 0 };
    });
  }

  submitPlan(plan: PlanSubmission): Promise<Ack> {
    if (!this.joined || this.phase !== "live" || !this.engine) return Promise.resolve({ ok: false, reason: "not-live" });
    if (this.engine.mark >= LAST_EDIT_BOUNDARY) return Promise.resolve({ ok: false, reason: "final-lock" });
    const named = nextBoundary(this.engine.mark)!;
    return this.delay(() => {
      const e = this.engine;
      if (!e || this.phase !== "live") return { ok: false, reason: "not-live" };
      if (e.mark >= LAST_EDIT_BOUNDARY) return { ok: false, reason: "final-lock" };
      if (e.mark >= named) return { ok: false, reason: "missed-cutoff" };
      const h = this.cfg.humanSeat;
      if (plan.expectedRevision !== undefined && plan.expectedRevision !== e.planRevision[h])
        return { ok: false, reason: "stale-revision" };
      const input: { side?: Side; target?: number } = {};
      if (plan.side !== undefined) input.side = plan.side;
      if (plan.target !== undefined) input.target = plan.target;
      const q = queuePlan(e, h, input);
      if (!q.ok) return { ok: false, reason: q.reason };
      this.engine = q.state;
      this.emitPlan();
      return { ok: true, revision: q.revision, boundary: q.boundary };
    });
  }

  private delay(fn: () => Ack): Promise<Ack> {
    return new Promise((resolve) => this.after(this.timing.ackMs, () => resolve(fn())));
  }

  // ---------- views ----------
  view(): RoundView {
    const { cfg } = this;
    const e = this.engine;
    const seats = cfg.aliases.map((alias, i) => {
      const isHuman = cfg.drivers[i] === null;
      const base = e ? { ...e.seats[i]! } : this.blankSeat(i); // pre-M0: never reveal opening choices
      return {
        ...base,
        alias: isHuman && !this.joined ? "Open seat" : alias,
        wallet: isHuman ? (this.joined ? MOCK_WALLET : null) : `MOCK-${cfg.drivers[i] === "script" ? "player" : "bot"}-${i}`,
        isMe: isHuman && this.joined,
      };
    });
    const tape: (number | null)[] = new Array(MARKS + 1).fill(null);
    if (e) for (let m = 0; m <= e.mark; m++) tape[m] = e.tape[m]!;
    const live = this.phase === "live";
    return {
      roundId: cfg.roundId,
      phase: this.phase,
      layer: live || this.phase === "countdown" || this.phase === "ended" ? "tee" : "base",
      source: cfg.source,
      capacity: cfg.capacity,
      seats,
      market: cfg.market,
      mark: e?.mark ?? 0,
      marksTotal: 90,
      priceTicks: e ? e.lastPrice : null,
      anchorTicks: e ? e.tape[0]! : null,
      tape,
      openingDeadline: this.openingDeadline,
      t0: this.t0,
      nextBoundary: live && e ? nextBoundary(e.mark) : null,
      pool: cfg.pool,
      mint: MOCK_MINT,
      estTimeReward: e ? estTimeRewards(cfg.pool, e.seats.map((s) => s.weight)) : cfg.aliases.map(() => 0n),
      awards: e?.awards ? [...e.awards] : null,
      voidReason: this.voidReason,
      signatures: { ...this.signatures },
    };
  }

  planView(): PlanView {
    const e = this.engine;
    const h = this.cfg.humanSeat;
    const n = e?.next[h] ?? null;
    const a = e?.armed[h] ?? null;
    return {
      openingSide: this.openingSide,
      next: n ? { boundary: n.boundary, side: n.side, target: n.target, revision: n.revision } : null,
      armed: a ? { target: a.target, untilMark: a.untilMark } : null,
      exitGen: e?.exitGen[h] ?? 0,
    };
  }

  summary(): RoundSummary {
    const { cfg } = this;
    const bots = cfg.drivers.filter((d) => d !== null && d !== "script").length;
    const label =
      cfg.source === "recorded"
        ? `Recorded market · ${cfg.capacity} seats`
        : cfg.pool === 0n
          ? `Practice · bots seated · no prize`
          : `Simulated market · bots seated`;
    return {
      roundId: cfg.roundId,
      phase: this.phase,
      source: cfg.source,
      capacity: cfg.capacity,
      seatsTaken: cfg.capacity - (this.joined ? 0 : 1),
      botsSeated: bots,
      allowBots: cfg.allowBots,
      pool: cfg.pool,
      mint: MOCK_MINT,
      market: cfg.market,
      label,
    };
  }

  receipt(): Receipt {
    if (!this.joined) return { status: "none", amount: 0n, wallet: MOCK_WALLET };
    if (this.phase === "voided") return { status: "void", amount: 0n, wallet: MOCK_WALLET };
    const amount = this.engine?.awards?.[this.cfg.humanSeat] ?? 0n;
    if (this.claimSig) return { status: "claimed", amount, wallet: MOCK_WALLET, signature: this.claimSig };
    if (this.phase === "settled") return { status: amount > 0n ? "claimable" : "none", amount, wallet: MOCK_WALLET };
    if (this.phase === "ended") return { status: "provisional", amount, wallet: MOCK_WALLET };
    return { status: "none", amount: 0n, wallet: MOCK_WALLET };
  }

  onRound(cb: (r: RoundView) => void): Unsubscribe {
    this.roundCbs.add(cb);
    cb(this.view());
    return () => this.roundCbs.delete(cb);
  }
  onPlan(cb: (p: PlanView) => void): Unsubscribe {
    this.planCbs.add(cb);
    cb(this.planView());
    return () => this.planCbs.delete(cb);
  }
  private emit() {
    if (this.roundCbs.size === 0) return;
    const v = this.view();
    for (const cb of [...this.roundCbs]) cb(v);
  }
  private emitPlan() {
    if (this.planCbs.size === 0) return;
    const p = this.planView();
    for (const cb of [...this.planCbs]) cb(p);
  }
}

function botDrivers(capacity: number, humanSeat: number, seed: number): { drivers: (BotPolicy | null)[]; aliases: string[] } {
  const drivers: (BotPolicy | null)[] = [];
  const aliases: string[] = [];
  let b = 0;
  for (let i = 0; i < capacity; i++) {
    if (i === humanSeat) {
      drivers.push(null);
      aliases.push("You");
      continue;
    }
    const k = b % 3;
    drivers.push(k === 0 ? BOTS.trend : k === 1 ? BOTS.contrarian : BOTS.flipper(seed + i));
    aliases.push(`${BOT_NAMES[b % BOT_NAMES.length]} (bot)`);
    b++;
  }
  return { drivers, aliases };
}

export function createMockKingClient(opts: MockOptions): KingClient & { dispose(): void } {
  const speed = opts.speed && opts.speed > 0 ? opts.speed : 1;
  const markMs = 1000 / speed;
  const timing = {
    markMs,
    openingMs: (opts.openingMs ?? 8000) / speed,
    countdownMs: (opts.countdownMs ?? 3000) / speed,
    ackMs: Math.min(opts.ackLatencyMs ?? 150, markMs * 0.3),
  };
  const seed = opts.seed ?? 1;
  const startMark = Math.max(0, Math.min(opts.startMark ?? 0, MARKS - 1));
  const rounds = new Map<string, MockRound>();
  let counter = 0;

  const addRandom = (capacity: number, humanSeat: number, pool: bigint, allowBots: boolean, s: number, id?: string) => {
    const { drivers, aliases } = botDrivers(capacity, humanSeat, s);
    const roundId = id ?? `mock-round-${++counter}`;
    const r = new MockRound(
      {
        roundId,
        source: "simulated",
        capacity,
        aliases,
        drivers,
        script: null,
        tape: randomTape(s, 567_440, 25),
        humanSeat,
        pool,
        market: LIVE_SOL_USD,
        startMark,
        allowBots,
      },
      timing,
    );
    rounds.set(roundId, r);
    return r;
  };

  let main: MockRound;
  if (opts.scenario === "six-seat-random") {
    main = addRandom(6, opts.humanSeat ?? 0, 2_000_000n, true, seed, "mock-six-seat-random");
  } else {
    const ending = opts.scenario === "fixture-A" ? "A" : "B";
    const roundId = `mock-${opts.scenario}`;
    main = new MockRound(
      {
        roundId,
        source: "recorded",
        capacity: 4,
        aliases: [...FIXTURE_ALIASES],
        drivers: FIXTURE_ALIASES.map((_, i) => (i === FIXTURE_ME ? null : "script")),
        script: fixtureWindowSides(),
        tape: fixtureTape(ending),
        humanSeat: FIXTURE_ME,
        pool: FIXTURE_POOL,
        market: FIXTURE_SOL_USD,
        startMark,
        allowBots: false,
      },
      timing,
    );
    rounds.set(roundId, main);
  }
  if (opts.autoJoin) main.join();

  const get = (roundId: string): MockRound => {
    const r = rounds.get(roundId);
    if (!r) throw new Error(`unknown round ${roundId}`);
    return r;
  };

  return {
    isMock: true,
    wallet: MOCK_WALLET,
    async listRounds() {
      return [...rounds.values()].map((r) => r.summary());
    },
    async getRound(roundId) {
      return get(roundId).view();
    },
    async createRound(params: CreateRoundParams) {
      if (params.capacity < 2 || params.capacity > 6) throw new Error("capacity must be 2..6");
      // Mock: remaining seats are filled with bots so the round can run.
      const r = addRandom(params.capacity, 0, params.pool, params.allowBots, seed + counter + 1);
      return { roundId: r.cfg.roundId, signature: mockSig("create") };
    },
    async joinRound(roundId, seat) {
      const s = get(roundId).join(seat);
      return { seat: s, signature: mockSig("join") };
    },
    async leaveRound(roundId) {
      get(roundId).leave();
      return mockSig("leave");
    },
    async requestPracticeRoom({ capacity }) {
      const cap = Math.max(2, Math.min(6, capacity));
      const r = addRandom(cap, 0, 0n, true, seed + counter + 7);
      return { roundId: r.cfg.roundId };
    },
    async connectLive(roundId): Promise<LiveSession> {
      const r = get(roundId);
      const unsubs: Unsubscribe[] = [];
      let closed = false;
      return {
        onRound(cb) {
          const u = r.onRound(cb);
          unsubs.push(u);
          return u;
        },
        onPlan(cb) {
          const u = r.onPlan(cb);
          unsubs.push(u);
          return u;
        },
        submitOpening: (side) => (closed ? Promise.resolve({ ok: false, reason: "network" }) : r.submitOpening(side)),
        submitPlan: (plan) => (closed ? Promise.resolve({ ok: false, reason: "network" }) : r.submitPlan(plan)),
        status: () => (closed ? "lost" : "live"),
        close() {
          closed = true;
          for (const u of unsubs) u();
        },
      };
    },
    async getReceipt(roundId) {
      return get(roundId).receipt();
    },
    async claim(roundId) {
      const r = get(roundId);
      const rc = r.receipt();
      if (rc.status === "claimed") return { signature: rc.signature! };
      if (rc.status !== "claimable") throw new Error(`not claimable (${rc.status})`);
      await new Promise((res) => setTimeout(res, 600));
      r.claimSig = mockSig("claim");
      return { signature: r.claimSig };
    },
    async watch(roundId): Promise<Watcher> {
      const r = get(roundId);
      const unsubs: Unsubscribe[] = [];
      return {
        onRound(cb) {
          const u = r.onRound(cb);
          unsubs.push(u);
          return u;
        },
        close() {
          for (const u of unsubs) u();
        },
      };
    },
    dispose() {
      for (const r of rounds.values()) r.dispose();
    },
  };
}
