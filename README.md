# king

**Trade the leaderboard.** Up to six players trade one live SOL/USD chart for 90 seconds. Tap a rank,
"Bank at #1", and your trade closes automatically the moment you take that place in profit. Banking
freezes your score but not your rank: a rival can still pass you. Highest P&L at the bell wins the prize.

Built for **MagicBlock Solana Blitz v11, "Play the Market"**. Runs on Solana devnet plus a MagicBlock
**Private Ephemeral Rollup (TEE)**. Devnet prizes are test USDC with no cash value.

## Why MagicBlock

| MagicBlock feature | What it does in King |
|---|---|
| Private Ephemeral Rollup (`devnet-tee`) + `EphemeralPermission` | Each player's queued side and armed "Bank at #k" order lives in a private `SeatPlan` that only that player's wallet and session key can read. Rivals see scores and current sides, never intentions |
| Delegation / commit / undelegate | The `Round` and every `SeatPlan` are delegated to the TEE for the match (free, ~10 ms slots), then settled to Solana once. Plans are scrubbed before commit, so nothing private reaches the base layer |
| Pricing Oracle (SOL/USD, read on the ER) | One shared official mark per second for every seat. No browser or host picks the price |
| Ephemeral execution | One `tick` scores all seats, fires all rank orders at once from a single snapshot, and accrues time rewards |
| Solana base layer | Prize vault (SPL token), one claim per wallet |

## Verified on devnet

Program `DCcEuERjf2NNZMECGnzpQ74sjAZWerdA4vBh5ANxtT1e`. Every full round so far was delegated to the TEE, played over 90 oracle
marks, committed back to Solana and claimed. Signatures are in [docs/PROGRESS.md](docs/PROGRESS.md). Example: round 4, a Bank at #1 order
filled at M39, settled, and the claim went through (`3diDU9c1…`). An anonymous TEE read of a private plan returns `null`; the owner's token read returns the data.

## Run it

```bash
pnpm install
pnpm --filter @king/keeper setup     # once: prize mint + config (idempotent)
pnpm --filter @king/keeper start     # keeper: hosts rooms, seats bots, runs ticks + settlement (:8787)
pnpm --filter @king/web dev          # frontend (http://localhost:5173), Phantom/Solflare on devnet
```

Headless checks:
```bash
pnpm --filter @king/engine test      # rules vs the canonical fixture (24 tests)
cargo test -p king                   # on-chain rules vs the same fixture
pnpm --filter @king/keeper smoke 2   # bots-only round: create → TEE → 90 marks → settle → claim
pnpm --filter @king/keeper human 4   # same through the real browser client (keeper must be running)
```

## Layout

```
programs/king      Anchor 1.2.2 program, ephemeral-rollups-sdk 0.20.2 (15 instructions)
packages/engine    pure TS rules: scoring, rank orders, lines, awards, bots, replay (golden fixture)
packages/sdk       KingClient: real (base + TEE) and mock, oracle price stream
services/keeper    room host, lifecycle driver, bots, smoke/E2E scripts
apps/web           Vite + React frontend
docs/              ARCHITECTURE.md · INTERFACES.md · PROGRESS.md        AGENTS.md: agent rules
```

## Honest limits (hackathon build)

- The keeper signs `tick`. It can only choose *when* within a second the mark is taken. Price, scoring, fills and awards are fixed by
  program state and the oracle. A Hydra crank is the next step.
- Practice rooms seat keeper-run bots that use only public past marks.
- Cut for time: pause/resume on feed loss (the round voids instead), sponsor refund on void, VRF market draw, fee-sponsored claims.
