# King · Progress log

Shared, **append-only** log for all agents and humans. Newest entries go **at the bottom** of the current day.
Never rewrite someone else's entry. To correct one, add a new entry that references it.

## Entry format

```
### [TAG] Short title
- When: YYYY-MM-DD HH:MM UTC · Who: <agent/human> · Area: <path or package>
- What: what changed (files / accounts / decisions)
- Test: command(s) run or manual steps, and the result (pass/fail, signatures, numbers)
- Next / Notes: follow-ups, risks, links
```

Tags: `[DONE]` tested work · `[WIP]` partial work, say what is missing · `[DECISION]` design choice or flip ·
`[CONTRACT]` change to INTERFACES/layout/fixture · `[REQUEST]` ask another owner, name them ·
`[BLOCKER]` blocked, say on what · `[BUG]` found a defect · `[FIXED]` closes a BUG/BLOCKER, reference it ·
`[DEPLOY]` devnet deploy with program ID / signature.

## Open items board

Keep this list current. Strike an item through when you close it, and log the closing entry below.

| ID | Item | Owner | Status |
|---|---|---|---|
| Q1 | Confirm Blitz v11 submission deadline | Human | open |
| Q2 | Missing opening choice: void (01 spec) or start Flat? | Human | open, default void |
| Q3 | Prize mint: own devnet test-USDC mint or Circle devnet USDC | Human | open, default own mint |
| S1 | Spike: Hydra crank + oracle tick on devnet-tee | Backend | todo |
| S2 | Spike: private SeatPlan unreadable from second identity on TEE | Backend | todo |
| S3 | Spike: unfunded session key can send TEE tx | Backend | todo |
| S4 | Spike: commit+undelegate → finalize → claim test USDC | Backend | todo |
| U1 | Scaffold `apps/web` (Vite+React+TS, wallet adapter, DESIGN.md tokens) against mock client | UI | todo |

---

## 2026-12-22

### [DONE] Research: hackathon, MagicBlock stack, live devnet probes
- When: 2026-12-22 07:00 UTC · Who: Kiro · Area: docs
- What: Read all `pvt-docs` (5 md + 2 pdf), the Blitz v11 Luma page, MagicBlock docs (PER quickstart, access control,
  sealed-auction template), the MagicBlock engine examples (`sealed-auction`, `crank-counter`, `rock-paper-scissor`,
  `binary-prediction`, cloned at `788f335`) and the MagicBlock skill references.
- Test: live probes. devnet-tee `getVersion` = core 2.1.3. Identity `MTEWGuqx…xzo`. ~106 slots/s. Block time within 1 s of UTC.
  SOL/USD feed `ENYwebB…` fresh on TEE without a token (stored expo +8, conf 0, publish_time +1/s, price moves inside a
  second). Base copy stale. Hydra/Permission/VRF/Session programs present on TEE. Status API: all devnet services up.
  Crates `ephemeral-rollups-sdk` latest 0.20.2. npm latest 0.20.2 / legacy 0.18.3. Anchor CLI 1.2.2 installed via avm.
- Next: owner answers Q1–Q3.

### [DONE] Verified the canonical fixture in 03 §6
- When: 2026-12-22 07:10 UTC · Who: Kiro · Area: packages/engine/fixtures
- What: Independent Python simulation of the rules (scoring, competition ranks, 60/L weights, bank at official marks,
  awards with floor and finish split). Wrote `packages/engine/fixtures/canonical-round.json` (tapes A/B, window sides,
  rank order, 4 cases).
- Test: all checkpoint vectors in 03 §6 matched exactly (M30, M60, M87, M88, M89, M90, M87 time rewards, all award
  vectors). The STITCH-BRIEF M65–M90 tape matches the fixture. Additional derived value: B-bank Leo time reward = 1.35.
- Next: Rust `rules.rs` and TS engine must both pass this file (golden test).

### [DECISION] MVP architecture v0.1
- When: 2026-12-22 07:40 UTC · Who: Kiro · Area: docs/ARCHITECTURE.md, docs/INTERFACES.md
- What: PER on devnet-tee. Public delegated `Round`. Private ephemeral `SeatPlan` per seat. Hydra crank `tick`
  (keeper fallback). Oracle on ER. Program-native round session key. Awards fixed at M90. Base vault + claim. No
  database. Deviations D1–D13 are listed in ARCHITECTURE §3.2.
- Next: owner review. Then spikes S1–S4 before the full program build.

### [DONE] Repo scaffold builds end to end
- When: 2026-12-22 13:10 UTC · Who: Kiro · Area: repo root
- What: pnpm workspace (`@king/engine`, `@king/sdk`, `@king/keeper`; `apps/web` reserved for the UI agent), Anchor
  workspace `programs/king` (constants, errors, state layouts per ARCHITECTURE §7.1, `rules.rs` stub with
  `normalize_price`, `init_config`), AGENTS.md, README, .env.example, .gitignore, `.keys/`.
  Program ID **`DCcEuERjf2NNZMECGnzpQ74sjAZWerdA4vBh5ANxtT1e`** (keypair in `target/deploy/` with a backup in `.keys/`, both gitignored).
- Test: `cargo test -p king` passes (1 test). `anchor build` → `target/deploy/king.so` (142 KB) + IDL (`init_config`,
  `process_undelegation` from `#[ephemeral]`). This proves `ephemeral-rollups-sdk 0.20.2` features
  `anchor, access-control, crank` compile with `anchor-lang 1.2.2` (D1 holds). `pnpm -r typecheck` passes.
  `pnpm --filter @king/engine test`: 2 passed, 1 todo.
- Notes: `anchor build` needs `cargo-build-sbf`, which local Agave 4.5.0 lacks, so Anchor.toml pins
  `solana_version = "3.1.10"` (platform-tools v1.57). First SBF build takes ~16 min, cached after that.
  pnpm: only `esbuild` may run install scripts (pnpm-workspace.yaml `allowBuilds`).
- Next (backend, build session): spikes S1–S4 → full instruction set → rules.rs + engine golden tests → sdk mock driver
  (unblocks UI) → keeper → devnet E2E.
- Next (UI): U1, scaffold `apps/web` per `apps/web/README.md` and start the arena against `createMockKingClient`
  once the backend logs the mock driver `[DONE]`. Until then, static components from DESIGN.md + the fixture JSON.
