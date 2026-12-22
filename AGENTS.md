# AGENTS.md · King

Instructions for every coding agent working in this repo (Kiro, Codex, Antigravity, others). Read this
file fully before your first change. It is short on purpose.

## What we are building

**King**: "Trade the leaderboard." Up to six players trade one live SOL/USD chart for 90 seconds. Tap a
rank ("Bank at #1") to close your trade automatically when you reach that place in profit. Highest P&L at
the bell wins a test-USDC prize. Built for **MagicBlock Solana Blitz v11** (theme "Play the Market").
It runs on **Solana devnet + MagicBlock Private Ephemeral Rollup (TEE)**. The name is always **King**
(wordmark lowercase `king`). Never invent another name.

## Read in this order

1. `docs/ARCHITECTURE.md`: what we build, where state lives, deviations from the specs, scope tiers (P0/P1/P2).
2. `docs/INTERFACES.md`: the only API the UI may use (`@king/engine`, `@king/sdk`).
3. `docs/PROGRESS.md`: the shared log. Read the latest entries before starting.
4. `pvt-docs/01-Product-and-Rules.md` (game behavior), `02-UI-and-Flows.md` (screens),
   `DESIGN.md` (visual system, **overrides the colors in 02**), `STITCH-BRIEF.md` (fixture copy & states),
   `03-Architecture-and-QA.md` (original reference design; ARCHITECTURE.md §3 lists where we deviate).

## Repo map and ownership

| Path | What | Owner |
|---|---|---|
| `programs/king/` | Anchor program (Rust): rounds, seats, tick, awards, claims | Backend (Kiro) |
| `packages/engine/` | Pure TS rules engine, lines/previews, bots, replay. Golden fixture | Backend |
| `packages/sdk/` | TS client: connections (base/TEE), routing, tx builders, decoders, mock driver | Backend |
| `services/keeper/` | Node keeper: lifecycle driver, crank fallback, bots, small HTTP API | Backend |
| `scripts/` | Devnet setup (mint, config, funding), smoke tests | Backend |
| `tests/` | Cross-package / MagicSVM / devnet integration tests | Backend |
| `apps/web/` | Vite + React + TS frontend | UI agent (Codex / Antigravity) |
| `docs/` | Architecture, interfaces, progress log | Shared (append-only for PROGRESS) |
| `pvt-docs/` | Product owner's specs and PDFs | Owner. **Read-only for agents** |

Stay inside your area. To change another area, add a `[REQUEST]` entry in PROGRESS and let its owner
do it, or coordinate with the human owner. The UI never imports `@solana/web3.js` program code directly
for game actions. Everything goes through `@king/sdk`. Wallet adapter UI components are fine.

## Non-negotiable product rules

- Never present a recording, fixture or replay as live. Label it "Replay", "Recorded market" or "What if".
- Devnet prizes are **test USDC with no cash value**. Say so wherever an amount appears.
- Keep **virtual P&L** (¢ / ticks) visually and semantically separate from **token amounts**.
- Never show another player's queued side, untriggered rank order, or opening choice.
- Current exposure and the next plan are two different things. Never merge them into one control state.
- No paid entry, deposits, leverage, power-ups, or fake metrics/social proof.

## MagicBlock / Solana gotchas (backend, and anyone touching `sdk`)

- Routing: init/delegate/finalize/claim → **base** (`https://rpc.magicblock.app/devnet` or `api.devnet.solana.com`).
  Anything on a delegated `Round`/`SeatPlan` → **TEE** `https://devnet-tee.magicblock.app?token=…`.
  Decide by account owner (Delegation Program on base = delegated).
- Oracle: read the SOL/USD feed **on the ER only**. The base copy is stale. The stored exponent is wrong (+8),
  so use **−8**. Decode with `try_deserialize_unchecked`, check key + owner `PriCems…`, freshness, and price > 0.
- On the ER, `skipPreflight: true` hides execution errors. Keep preflight, or check status and logs.
- Delegated accounts must stay ≤ 10 KB. Use `MagicIntentBundleBuilder` for commit/undelegate.
- `#[ephemeral]` goes before `#[program]`. `del` fields must be `UncheckedAccount`/`AccountInfo`.
- Hydra crank handlers must call `require_hydra_crank(ix_sysvar, &round.crank, 0)`. Never scan back for any Trigger.
- No `msg!` / logs containing plan contents, session secrets or rank targets.
- Versions: Rust `ephemeral-rollups-sdk 0.20.x` + `anchor-lang 1.2.x`. TS `@magicblock-labs/ephemeral-rollups-sdk 0.20.x`,
  `@coral-xyz/anchor 0.32.1`. Do not bump without a `[DECISION]` entry.
- The MagicBlock skill is at `~/.agents/skills/magicblock/`. Kiro has it loaded. Other agents can read its
  `SKILL.md` and `references/*.md` for details.

## Secrets and safety

- Never commit keypairs, `.env`, TEE tokens or session keys. Keys live in `~/.config/solana/` or `.keys/`
  (gitignored). Use `.env.example` for names only.
- Devnet only. Any mainnet action needs explicit human approval.
- Ask the human before deploys that change the program ID, before closing accounts holding funds, and
  before any destructive git operation.

## Working protocol (every agent, every task)

1. **Before:** read the latest PROGRESS entries and the relevant docs section. Check open `[REQUEST]`/`[BLOCKER]` items for your area.
2. **Do:** small, scoped changes in your area. Follow the existing conventions. TypeScript strict. Rust: checked math, no `unwrap()` in program code.
3. **Test** before you log. "Done" means the relevant command below passed, or you ran a manual check and
   wrote down exactly what you did and saw. Never log untested work as done.
4. **Log:** append one entry to `docs/PROGRESS.md` (format inside that file). Include what changed, how you tested
   it, and the results (commands, signatures, screenshots path). Add any follow-up, blocker or contract change.
5. Changing a contract (`INTERFACES.md`, account layouts, fixture) needs a `[CONTRACT]` entry, and the
   fixture must still pass in both Rust and TS.

## Commands

```bash
pnpm install                      # JS workspace (engine, sdk, keeper, web)
pnpm -r typecheck                 # all TS packages
pnpm --filter @king/engine test   # golden fixture + rules (vitest)
anchor build                      # program (Anchor 1.2.2: `avm use 1.2.2`)
cargo test -p king                # Rust rules unit tests (fixture)
pnpm --filter @king/web dev       # frontend (once scaffolded by UI agent)
```

Devnet E2E commands are added by the backend in `scripts/README.md` as they land.
