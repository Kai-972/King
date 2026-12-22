# scripts · devnet operations (backend)

Planned (build session). Each script must be idempotent and print every signature.

| Script | Does |
|---|---|
| `setup-devnet.ts` | Create test-USDC mint (6 decimals), mint to sponsor, `init_config` (TEE validator, SOL/USD feed, keeper, mint) |
| `spike-tee.ts` | S1–S3: delegate a probe round, run crank/keeper ticks, verify privacy from a second identity |
| `smoke-round.ts` | S4 / E2E: full round with bots → settle → finalize → claim, asserts Σ awards = pool |
| `status.ts` | MagicBlock status API + `getVersion` for devnet-tee, feed freshness |

Run with `pnpm tsx scripts/<name>.ts` from the repo root once implemented.
