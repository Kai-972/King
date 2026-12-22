# king

**Trade the leaderboard.** Up to six players trade one live SOL/USD chart for 90 seconds. Tap a rank to
close your trade automatically when you take that place in profit. Highest P&L at the bell wins.

Built for **MagicBlock Solana Blitz v11** ("Play the Market"). It runs on Solana devnet with a MagicBlock
Private Ephemeral Rollup: private queued orders, a shared oracle mark every second driven by a Hydra crank,
and one settlement to Solana. Devnet prizes are test USDC with no cash value.

| Doc | Purpose |
|---|---|
| [AGENTS.md](AGENTS.md) | Rules for every coding agent working here |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | MVP architecture, spec review, scope |
| [docs/INTERFACES.md](docs/INTERFACES.md) | `@king/engine` / `@king/sdk` contract for the UI |
| [docs/PROGRESS.md](docs/PROGRESS.md) | Shared progress log |
| [pvt-docs/](pvt-docs/) | Product, UX and visual specs (owner) |

```
programs/king      Anchor program (Rust, MagicBlock SDK 0.20)
packages/engine    pure TS rules engine + golden fixture
packages/sdk       TS client (base + TEE)
services/keeper    lifecycle keeper, crank fallback, bots
apps/web           frontend (Vite + React)
scripts/  tests/   devnet ops and integration tests
```

Quick start: `pnpm install && pnpm -r typecheck && pnpm --filter @king/engine test && cargo test -p king`.
