# King · Frontend ↔ backend contract

Status: **v0.1 draft**. Owner: backend (Kiro). Consumers: UI agents (Codex / Antigravity).

The UI imports **only** `@king/engine` and `@king/sdk`. It never builds program instructions, picks RPC
endpoints, or computes payouts itself. If you need something that is not listed here, add a `[REQUEST]`
entry in `docs/PROGRESS.md` instead of working around it. Breaking changes to this file need a
`[CONTRACT]` entry in PROGRESS.

Units used everywhere:
- `ticks`: integer price/score units. Live SOL room: 1 tick = $0.0001. Fixture/tutorial: 1 tick = 1¢.
  Format with `market.tickSize` and `market.displayDecimals`. Never round before comparing.
- `side`: `1` Long, `0` Flat, `-1` Short.
- `mark`: 0..90. M0 is the opening anchor (no score).
- Token amounts: `bigint` base units + `mint.decimals`. The UI formats them. Never use floats for money.

## 1 · `@king/engine` (pure, sync, no network)

```ts
type Side = -1 | 0 | 1;
type Rank = number;                       // competition rank: 1,1,3

interface SeatState { seat: number; alias: string; isBot: boolean; side: Side; score: number;
                      weight: number; bankMark: number | null; }
interface MarketSpec { symbol: "SOL/USD"; tickSize: number; displayDecimals: number; }

// Rules (identical to programs/king/src/rules.rs, verified by the same golden fixture)
function competitionRanks(scores: number[]): Rank[];
function applyMark(state: EngineState, priceTicks: number): MarkResult;   // score, weights, banks, boundary
function computeAwards(pool: bigint, weights: number[], finalScores: number[]): bigint[];

// Lines and previews (everything the arena chart needs)
interface Line { kind: "crown" | "next" | "target"; rank: Rank; priceTicks: number | null;
                 status: "reachable" | "same-side-gap-fixed" | "tie-only" | "already-reached"
                       | "needs-profit" | "out-of-range"; label: string; }
function linesFor(view: { seats: SeatState[]; priceTicks: number }, me: number,
                  plannedSide?: Side, target?: Rank): Line[];
function threatsToLeader(view, me: number): Line[];    // for a leader: nearest tie / loss prices

// Replay and what-if from a public tape
function replay(round: PublicTape): EngineState[];      // per-mark states
function whatIf(round: PublicTape, seat: number, change: "hold-instead-of-bank" | "bank-at-rank", rank?: Rank): Outcome;

// Practice
function createPracticeRound(opts: { seats: 4 | 6; tape: "fixture" | "live"; seed: number }): PracticeRound;
const BOTS: { trend: BotPolicy; contrarian: BotPolicy; flipper: (seed: number) => BotPolicy };
```

Fixture: `packages/engine/fixtures/canonical-round.json` (03 §6). UI may import it for the tutorial (U02)
and the Stitch scenario (M84–M90).

## 2 · `@king/sdk` (network; web3.js under the hood)

```ts
const king = createKingClient({ cluster: "devnet", wallet /* wallet-adapter */, keeperUrl });

// Discovery & lobby (base layer)
king.listRounds(): Promise<RoundSummary[]>;                 // Open/Live rounds, cached via keeper
king.getRound(roundId): Promise<RoundView>;                 // routes to base or TEE automatically
king.createRound({ capacity, allowBots, pool }): Promise<{ roundId, signature }>;
king.joinRound(roundId, seat?): Promise<{ seat, signature }>;  // wallet popup #1: also registers session key
king.leaveRound(roundId): Promise<string>;
king.requestPracticeRoom({ capacity }): Promise<{ roundId }>;  // keeper fills bots (prize 0)

// Live (TEE, signed by the round session key, no wallet popups)
king.connectLive(roundId): Promise<LiveSession>;            // gets TEE token for the session key
live.onRound(cb: (r: RoundView) => void): Unsubscribe;     // public, every confirmed change
live.onPlan(cb: (p: PlanView) => void): Unsubscribe;       // private, own seat only
live.submitOpening(side: 1 | -1): Promise<Ack>;
live.submitPlan({ side?: Side; target?: Rank }): Promise<Ack>; // full desired next plan; {} = clear
live.status(): "connecting" | "live" | "reconnecting" | "lost";

// Settlement (base)
king.getReceipt(roundId): Promise<Receipt>;                 // for the connected wallet
king.claim(roundId): Promise<{ signature }>;                // wallet popup #2

// Spectator: same as getRound/onRound with no wallet
king.watch(roundId): Promise<{ onRound, close }>;

// Mock: same interface, driven by the fixture (no network, deterministic, speed x1/x5)
createMockKingClient({ scenario: "fixture-A" | "fixture-B" | "six-seat-random", speed?: number });
```

### Views

```ts
type Phase = "open" | "locked" | "opening" | "countdown" | "live" | "ended" | "settled" | "voided";

interface RoundView {
  roundId: string; phase: Phase; layer: "base" | "tee";
  capacity: number; seats: (SeatState & { wallet: string | null; isMe: boolean })[];
  market: MarketSpec; mark: number; marksTotal: 90;
  priceTicks: number | null; anchorTicks: number | null; tape: (number | null)[]; // index = mark
  openingDeadline: number | null; t0: number | null;      // unix seconds, for countdown display only
  nextBoundary: number | null;                            // next multiple of 3 that edits apply to; null in final lock
  pool: bigint; mint: { address: string; decimals: number; symbol: "test USDC" };
  estTimeReward: bigint[];                                // derived from weights, per seat (Est.)
  awards: bigint[] | null;                                // fixed at M90 (provisional until settled)
  voidReason: string | null; signatures: { delegate?: string; commit?: string; finalize?: string };
}

interface PlanView {                    // private, own seat
  openingSide: 1 | -1 | null;
  next: { boundary: number; side: Side | null; target: Rank | null; revision: number } | null;
  armed: { target: Rank; untilMark: number } | null;
  exitGen: number;
}

type Ack = { ok: true; revision: number; boundary: number }
         | { ok: false; reason: "missed-cutoff" | "stale-revision" | "final-lock" | "not-live"
                              | "flat-needs-side" | "invalid-target" | "network" };

interface Receipt { status: "none" | "provisional" | "claimable" | "submitted" | "confirmed"
                          | "finalized" | "claimed" | "void"; amount: bigint; wallet: string;
                    signature?: string; explorerUrl?: string; }
```

### UI rules the SDK guarantees, so the UI must not re-implement them
- `submitPlan` resolves only after the TEE executed the tx. Show "Sending" until then (02 interaction contract).
- Older acks never overwrite newer ones. `PlanView.revision` is the truth.
- On bank, `onRound` shows `side = 0` and `bankMark = m` for that seat. `onPlan` shows `next = null`.
  The UI shows "Banked … · Flat" and "Next order cleared".
- `nextBoundary === null` → final 3 s lock (from M87 on).

## 3 · Events → UI copy mapping
Derive these from consecutive `RoundView`s with `engine.diff(prev, next)`, which returns
`MarkApplied | BankFilled | SideChanged | LeaderChanged | RoundEnded | Voided`, so all screens use the same wording.
