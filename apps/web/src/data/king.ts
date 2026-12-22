/**
 * Single data-access module for @king/web.
 * Now powered by the REAL @king/engine + @king/sdk `createMockKingClient`.
 * Contract: docs/INTERFACES.md §1–§2.
 *
 * SWAP POINT for devnet live:
 *   When ready to connect to live devnet-tee, swap createMockKingClient below
 *   for createKingClient({ cluster: "devnet", wallet, keeperUrl }).
 */

import {
  applyMark,
  BOTS,
  CANONICAL_FIXTURE,
  competitionRanks,
  computeAwards,
  createEngineState,
  createPracticeRound,
  diff,
  estTimeRewards,
  FIXTURE_ALIASES,
  FIXTURE_ME,
  FIXTURE_POOL,
  FIXTURE_SOL_USD,
  fixtureTape,
  fixtureWindowSides,
  linesFor,
  LIVE_SOL_USD,
  MARKS,
  nextBoundary,
  randomTape,
  replay,
  runFixture,
  sidesByMarkFromStates,
  threatsToLeader,
  whatIf,
  WINDOW,
  type EngineState,
  type FixtureCase,
  type FixtureEnding,
  type Line,
  type MarketSpec,
  type PracticeRound,
  type Rank,
  type RoundEvent,
  type SeatState,
  type Side,
  type WhatIfOutcome,
} from "@king/engine";
import {
  createKingClient,
  createMockKingClient,
  explorerTx,
  type Ack,
  type BrowserWallet,
  type KingClient,
  type KingClientOptions,
  type LiveSession,
  type MintInfo,
  type Phase,
  type PlanView,
  type Receipt,
  type ReceiptStatus,
  type RoundSeatView,
  type RoundSource,
  type RoundSummary as SdkRoundSummary,
  type RoundView,
  type Unsubscribe,
} from "@king/sdk";

export type {
  Ack,
  BrowserWallet,
  EngineState,
  FixtureCase,
  FixtureEnding,
  KingClient,
  KingClientOptions,
  Line,
  LiveSession,
  MarketSpec,
  MintInfo,
  Phase,
  PlanView,
  PracticeRound,
  Rank,
  Receipt,
  ReceiptStatus,
  RoundEvent,
  RoundSeatView,
  RoundSource,
  SdkRoundSummary as RoundSummary,
  RoundView,
  SeatState,
  Side,
  Unsubscribe,
  WhatIfOutcome,
};

export {
  applyMark,
  BOTS,
  CANONICAL_FIXTURE,
  competitionRanks,
  computeAwards,
  createEngineState,
  createKingClient,
  createPracticeRound,
  diff,
  estTimeRewards,
  explorerTx,
  FIXTURE_ALIASES,
  FIXTURE_ME,
  FIXTURE_POOL,
  FIXTURE_SOL_USD,
  fixtureTape,
  fixtureWindowSides,
  linesFor,
  LIVE_SOL_USD,
  MARKS,
  nextBoundary,
  randomTape,
  replay,
  runFixture,
  sidesByMarkFromStates,
  threatsToLeader,
  whatIf,
  WINDOW,
};

/** Default keeper endpoint for live Solana devnet rooms. */
export const KEEPER_URL: string =
  (import.meta.env.VITE_KING_KEEPER_URL as string | undefined) ?? "http://localhost:8787";

/** Routing rule: numeric round IDs use the live createKingClient; everything else stays on mock. */
export function isLiveRoundId(id: string | undefined | null): boolean {
  return typeof id === "string" && /^\d+$/.test(id.trim());
}

/** Extended room metadata displayed in UI room lists (maps cleanly from SDK RoundSummary). */
export interface UiRoundSummary extends SdkRoundSummary {
  code: string;
  name: string;
  mode: "sponsored" | "practice" | "replay";
  hostAlias: string;
  region: string;
  isRecorded: boolean;
}

/** Extended receipt metadata for U14 Receipt screen. */
export interface UiReceipt extends Receipt {
  roundId: string;
  roundCode: string;
  roundName: string;
  finishAward: bigint;
  timeReward: bigint;
  mint: MintInfo;
  network: "devnet";
  source: RoundSource;
}

export const DEMO_MINT: MintInfo = {
  address: "5DTXv42Awq76pK1ciC5jMHLnBmr8YjJTMpoEWVoGbonD",
  decimals: 6,
  symbol: "test USDC",
};

const DEMO_WALLETS = [
  "7kM2xQ4pL9rW3nV8tB5jC6dF1hG9sA2eR4uY6wP8mK1a",
  "3fN8zR2qT7vK5cX1mP9bH4jL6wD2sE8yA5uC3nQ7pM2b",
  "9xP4wE7rT2yU5iO8pA1sD4fG7hJ0kL3zX6cV9bN2mK4c",
  "5tY8uI1oP4aS7dF0gH3jK6lZ9xC2vB5nM8qW1eR4tY6d",
  "2aS5dF8gH1jK4lZ7xC0vB3nM6qW9eR2tY5uI8oP1aS4e",
  "6hJ9kL2zX5cV8bN1mQ4wE7rT0yU3iO6pA9sD2fG5hJ8f",
];

// Instantiate the REAL @king/sdk mock client (deterministic fixture-A, speed x1)
export const king: KingClient = createMockKingClient({
  scenario: "fixture-A",
  speed: 1,
  startMark: 84,
  seed: 42,
});

// Cached canonical fixture runs from @king/engine `runFixture`
const RUN_A_BANK = runFixture("A-bank");
const RUN_A_HOLD = runFixture("A-hold");
const RUN_B_BANK = runFixture("B-bank");
const RUN_B_HOLD = runFixture("B-hold");

export function getFixtureRun(ending: FixtureEnding, bank: boolean) {
  if (ending === "A" && bank) return RUN_A_BANK;
  if (ending === "A" && !bank) return RUN_A_HOLD;
  if (ending === "B" && bank) return RUN_B_BANK;
  return RUN_B_HOLD;
}

/** Build a typed RoundView directly from @king/engine `runFixture`. */
export function buildFixtureRoundView(opts: {
  roundId: string;
  ending: FixtureEnding;
  bank: boolean;
  mark: number;
  phaseOverride?: Phase;
  meAlias?: string;
}): RoundView {
  const run = getFixtureRun(opts.ending, opts.bank);
  const clamped = Math.max(0, Math.min(MARKS, opts.mark));
  const st = run.states[clamped] ?? run.states[0]!;
  const tape: (number | null)[] = Array.from({ length: MARKS + 1 }, (_, i) =>
    i <= clamped ? (st.tape[i] ?? null) : null,
  );
  const weights = st.seats.map((s) => s.weight);
  const isEnded = clamped >= MARKS;
  const estTime = estTimeRewards(FIXTURE_POOL, weights);
  const awards = isEnded ? (st.awards ? [...st.awards] : computeAwards(FIXTURE_POOL, weights, st.seats.map((s) => s.score))) : null;

  return {
    roundId: opts.roundId,
    phase: opts.phaseOverride ?? (isEnded ? "settled" : "live"),
    layer: isEnded ? "base" : "tee",
    source: "recorded",
    capacity: st.seats.length,
    seats: st.seats.map((s, idx) => ({
      ...s,
      isBot: false,
      alias: idx === FIXTURE_ME ? (opts.meAlias ?? "Nova") : s.alias,
      wallet: DEMO_WALLETS[idx] ?? null,
      isMe: idx === FIXTURE_ME,
    })),
    market: FIXTURE_SOL_USD,
    mark: clamped,
    marksTotal: 90,
    priceTicks: st.lastPrice,
    anchorTicks: st.tape[0] ?? 10000,
    tape,
    openingDeadline: null,
    t0: 1734860000,
    nextBoundary: isEnded ? null : nextBoundary(clamped),
    pool: FIXTURE_POOL,
    mint: DEMO_MINT,
    estTimeReward: estTime,
    awards,
    voidReason: null,
    signatures: isEnded
      ? {
          delegate: "4NsUZu1UmockDelegateSig5xKq9mP3rT8vN2bC6dF",
          commit: "5c33K5comockCommitSig3zMn7pQ2wS5xC8vB1nM",
          finalize: "5MWP41rgmockClaimSig9kLp4rT7yU0iO3pA6sD9f",
        }
      : {
          delegate: "4NsUZu1UmockDelegateSig5xKq9mP3rT8vN2bC6dF",
        },
  };
}

/** Build the canonical PlanView at a given mark for Ending A/B. */
export function buildFixturePlanView(mark: number, hasBankOrder = true): PlanView {
  if (!hasBankOrder) {
    return { openingSide: -1, next: null, armed: null, exitGen: 0 };
  }
  if (mark < 87) {
    return {
      openingSide: -1,
      next: { boundary: 87, side: -1, target: 1, revision: 12 },
      armed: null,
      exitGen: 0,
    };
  }
  if (mark === 87 || mark === 88) {
    return {
      openingSide: -1,
      next: null,
      armed: { target: 1, untilMark: 90 },
      exitGen: 0,
    };
  }
  return { openingSide: -1, next: null, armed: null, exitGen: 1 };
}

/** Compute exact WhatIfOutcome for the canonical fixture using @king/engine `whatIf`. */
export function getCanonicalWhatIf(ending: FixtureEnding): WhatIfOutcome {
  const run = getFixtureRun(ending, true);
  const tape = fixtureTape(ending);
  const sidesByMark = sidesByMarkFromStates(run.states);
  return whatIf({ tape, sidesByMark, pool: FIXTURE_POOL }, FIXTURE_ME, 89);
}

/** Room directory combining live mock client summaries + canonical invite previews. */
const EXTRA_ROOMS: UiRoundSummary[] = [
  {
    roundId: "fixture-a",
    phase: "live",
    source: "recorded",
    capacity: 4,
    seatsTaken: 4,
    botsSeated: 0,
    allowBots: false,
    pool: FIXTURE_POOL,
    mint: DEMO_MINT,
    market: FIXTURE_SOL_USD,
    label: "Recorded market · 4 seats",
    code: "V7K4",
    name: "Friday close (canonical replay)",
    mode: "replay",
    hostAlias: "Kai",
    region: "Recorded fixture",
    isRecorded: true,
  },
  {
    roundId: "invite-v7k4",
    phase: "open",
    source: "recorded",
    capacity: 4,
    seatsTaken: 3,
    botsSeated: 0,
    allowBots: false,
    pool: FIXTURE_POOL,
    mint: DEMO_MINT,
    market: LIVE_SOL_USD,
    label: "Invite preview · 3/4 seats",
    code: "V7K4",
    name: "Friday close invite",
    mode: "sponsored",
    hostAlias: "Kai",
    region: "devnet-tee",
    isRecorded: false,
  },
  {
    roundId: "room-m2r9",
    phase: "open",
    source: "simulated",
    capacity: 6,
    seatsTaken: 4,
    botsSeated: 0,
    allowBots: false,
    pool: FIXTURE_POOL,
    mint: DEMO_MINT,
    market: LIVE_SOL_USD,
    label: "Six-seat lobby · 4/6 seats",
    code: "M2R9",
    name: "Six-seat demo lobby",
    mode: "sponsored",
    hostAlias: "Mia",
    region: "devnet-tee",
    isRecorded: false,
  },
  {
    roundId: "practice-demo",
    phase: "open",
    source: "simulated",
    capacity: 4,
    seatsTaken: 3,
    botsSeated: 3,
    allowBots: true,
    pool: 0n,
    mint: DEMO_MINT,
    market: FIXTURE_SOL_USD,
    label: "Practice · bots seated · no prize",
    code: "SOLO",
    name: "Solo practice vs 3 bots",
    mode: "practice",
    hostAlias: "Local engine",
    region: "Browser engine",
    isRecorded: false,
  },
];

const createdRooms = new Map<string, RoundView>();
const claimedSigs = new Map<string, string>();
const lobbyJoined = new Map<string, number>();

export async function listUiRounds(): Promise<UiRoundSummary[]> {
  const sdkList = await king.listRounds();
  const custom: UiRoundSummary[] = Array.from(createdRooms.values()).map((r) => ({
    roundId: r.roundId,
    phase: r.phase,
    source: r.source,
    capacity: r.capacity,
    seatsTaken: r.seats.filter((s) => s.wallet !== null || s.isMe).length,
    botsSeated: r.seats.filter((s) => s.isBot).length,
    allowBots: r.seats.some((s) => s.isBot),
    pool: r.pool,
    mint: r.mint,
    market: r.market,
    label: r.pool === 0n ? "Practice · bots seated · no prize" : "Custom room",
    code: r.roundId.replace(/^local-/, "").toUpperCase().slice(0, 6),
    name: r.pool === 0n ? "Friends practice room" : "Custom lobby",
    mode: r.pool === 0n ? "practice" : "sponsored",
    hostAlias: "You",
    region: "Mock client",
    isRecorded: r.source === "recorded",
  }));
  // Include SDK-backed mock rounds when not already represented by static label
  const sdkMapped: UiRoundSummary[] = sdkList
    .filter((s) => !EXTRA_ROOMS.some((e) => e.roundId === s.roundId || s.roundId === "mock-fixture-A"))
    .map((s) => ({
      ...s,
      code: s.roundId.slice(-4).toUpperCase(),
      name: s.label,
      mode: s.source === "recorded" ? "replay" : s.pool > 0n ? "sponsored" : "practice",
      hostAlias: "Mock",
      region: "In-memory SDK",
      isRecorded: s.source === "recorded",
    }));
  return [...custom, ...sdkMapped, ...EXTRA_ROOMS];
}

export async function getUiRound(idOrCode: string): Promise<{ round: RoundView; code: string; name: string; status: "open" | "full" | "expired" | "in-progress" | "completed" | "invalid" }> {
  const upper = idOrCode.toUpperCase();
  const custom = createdRooms.get(idOrCode);
  if (custom) {
    return {
      round: custom,
      code: idOrCode.replace(/^local-/, "").toUpperCase().slice(0, 6),
      name: "Friends practice room",
      status: "open",
    };
  }
  if (upper === "EXPIRED") {
    return {
      round: buildOpenLobby(idOrCode, 4, FIXTURE_POOL, ["Kai", "Mia"], false),
      code: upper,
      name: "Expired invite",
      status: "expired",
    };
  }
  if (upper === "INVALID" || upper === "NOPE") {
    return {
      round: buildOpenLobby(idOrCode, 4, 0n, [], false),
      code: upper,
      name: "Room not found",
      status: "invalid",
    };
  }
  if (upper === "FULL") {
    return {
      round: buildOpenLobby("room-full", 4, FIXTURE_POOL, ["Kai", "Mia", "Rina", "Leo"], false),
      code: "FULL",
      name: "Friday close (Full)",
      status: "full",
    };
  }
  if (upper === "LIVE") {
    return {
      round: buildFixtureRoundView({ roundId: "fixture-a", ending: "A", bank: true, mark: 84 }),
      code: "LIVE",
      name: "Match in progress",
      status: "in-progress",
    };
  }
  if (upper === "M2R9" || idOrCode === "room-m2r9") {
    return {
      round: buildOpenLobby("room-m2r9", 6, FIXTURE_POOL, ["Mia", "Kai", "Leo", "Rina"], false),
      code: "M2R9",
      name: "Six-seat demo lobby",
      status: "open",
    };
  }
  if (upper === "V7K4" || idOrCode === "invite-v7k4") {
    return {
      round: buildOpenLobby("invite-v7k4", 4, FIXTURE_POOL, ["Kai", "Mia", "Leo"], false),
      code: "V7K4",
      name: "Friday close invite",
      status: "open",
    };
  }
  if (idOrCode === "fixture-b" || upper === "V7K4-B") {
    return {
      round: buildFixtureRoundView({ roundId: "fixture-b", ending: "B", bank: true, mark: 90 }),
      code: "V7K4",
      name: "Friday close · Ending B",
      status: "completed",
    };
  }
  return {
    round: buildFixtureRoundView({ roundId: idOrCode, ending: "A", bank: true, mark: 84 }),
    code: "V7K4",
    name: "Friday close · Replay",
    status: "in-progress",
  };
}

function buildOpenLobby(roundId: string, capacity: number, pool: bigint, filledAliases: string[], allowBots: boolean): RoundView {
  const mySeat = lobbyJoined.get(roundId);
  const seats: RoundSeatView[] = Array.from({ length: capacity }, (_, idx) => {
    if (mySeat === idx) {
      return {
        seat: idx,
        alias: "Nova",
        isBot: false,
        side: 0,
        score: 0,
        weight: 0,
        bankMark: null,
        wallet: DEMO_WALLETS[2] ?? null,
        isMe: true,
      };
    }
    const alias = filledAliases[idx] ?? null;
    return {
      seat: idx,
      alias: alias ?? "Open seat",
      isBot: allowBots && alias !== null && alias.includes("bot"),
      side: 0,
      score: 0,
      weight: 0,
      bankMark: null,
      wallet: alias ? (DEMO_WALLETS[idx] ?? null) : null,
      isMe: false,
    };
  });

  return {
    roundId,
    phase: "open",
    layer: "base",
    source: pool > 0n ? "live" : "simulated",
    capacity,
    seats,
    market: pool > 0n ? LIVE_SOL_USD : FIXTURE_SOL_USD,
    mark: 0,
    marksTotal: 90,
    priceTicks: null,
    anchorTicks: null,
    tape: Array.from({ length: MARKS + 1 }, () => null),
    openingDeadline: null,
    t0: null,
    nextBoundary: null,
    pool,
    mint: DEMO_MINT,
    estTimeReward: seats.map(() => 0n),
    awards: null,
    voidReason: null,
    signatures: {},
  };
}

export async function createUiRound(opts: { capacity: 4 | 6; allowBots: boolean; name: string }) {
  const res = await king.createRound({
    capacity: opts.capacity,
    allowBots: opts.allowBots,
    pool: 0n,
  });
  const filled = opts.allowBots
    ? ["Nova", "Trend bot", "Contrarian bot", "Flipper bot"].slice(0, Math.min(opts.capacity, 4))
    : ["Nova"];
  lobbyJoined.set(res.roundId, 0);
  createdRooms.set(res.roundId, buildOpenLobby(res.roundId, opts.capacity, 0n, filled, opts.allowBots));
  return res;
}

export async function joinUiRound(roundId: string, seat = 3) {
  lobbyJoined.set(roundId, seat);
  return { seat, signature: `mock-join-${roundId}` };
}

export async function leaveUiRound(roundId: string) {
  lobbyJoined.delete(roundId);
  return `mock-leave-${roundId}`;
}

export async function getUiReceipt(roundId: string): Promise<UiReceipt> {
  const isB = roundId.toLowerCase().includes("b");
  const sig = claimedSigs.get(roundId);
  const run = getFixtureRun(isB ? "B" : "A", true);
  const m90 = run.states[90]!;
  const tw = estTimeRewards(FIXTURE_POOL, m90.seats.map((s) => s.weight));
  const awards = m90.awards ?? computeAwards(FIXTURE_POOL, m90.seats.map((s) => s.weight), m90.seats.map((s) => s.score));
  const amount = awards[FIXTURE_ME] ?? 0n;
  const timeReward = tw[FIXTURE_ME] ?? 0n;
  const finishAward = amount > timeReward ? amount - timeReward : 0n;
  return {
    roundId,
    roundCode: "V7K4",
    roundName: `Friday close · Ending ${isB ? "B" : "A"} (Replay)`,
    status: sig ? "finalized" : "claimable",
    amount,
    finishAward,
    timeReward,
    wallet: DEMO_WALLETS[2]!,
    mint: DEMO_MINT,
    network: "devnet",
    source: "recorded",
    signature: sig,
    explorerUrl: sig ? `https://explorer.solana.com/tx/${sig}?cluster=devnet` : undefined,
  };
}

export async function listUiReceipts(): Promise<UiReceipt[]> {
  return [await getUiReceipt("fixture-a"), await getUiReceipt("fixture-b")];
}

export async function claimUiReceipt(roundId: string): Promise<{ signature: string }> {
  const sig = `MOCK-claim-${roundId.replace(/[^a-zA-Z0-9]/g, "")}-${Date.now().toString(36)}`;
  claimedSigs.set(roundId, sig);
  return { signature: sig };
}

/** Format a @king/engine RoundEvent into concise UI copy (INTERFACES.md §3). */
export function formatRoundEvent(ev: RoundEvent, market: MarketSpec): string {
  const fmtTicks = (ticks: number) => {
    const abs = Math.abs(ticks);
    const sign = ticks >= 0 ? "+" : "-";
    if (market.tickSize === 0.01) return `${sign}${abs}¢`;
    const scale = Math.round(1 / market.tickSize);
    return `${sign}$${Math.floor(abs / scale)}.${String(abs % scale).padStart(market.displayDecimals, "0")}`;
  };
  switch (ev.type) {
    case "BankFilled":
      return `M${ev.mark} · ${ev.alias} banked ${fmtTicks(ev.score)} (#${ev.rank}) → Flat`;
    case "SideChanged": {
      const lbl = ev.to === 1 ? "Long" : ev.to === -1 ? "Short" : "Flat";
      return `M${ev.mark} · ${ev.alias} → ${lbl}`;
    }
    case "LeaderChanged":
      return ev.tied ? `M${ev.mark} · Lead is now tied` : `M${ev.mark} · New sole leader`;
    case "RoundEnded":
      return `M${ev.mark} · Bell — final standings frozen`;
    case "Voided":
      return `Round voided (${ev.reason ?? "feed"})`;
    case "MarkApplied":
      return `M${ev.mark} · Mark applied`;
  }
}
