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
| ~~Q1~~ | Deadline: **22 Dec 15:30 IST**, code freeze 15:00 | Human | closed |
| ~~Q2~~ | Missing opener → starts Flat (ARCHITECTURE H3) | Human | closed |
| ~~Q3~~ | Circle devnet USDC, fallback own mint (H7) | Human | closed |
| S1 | Keeper tick + oracle on devnet-tee (Hydra = stretch) | Backend | todo |
| S2 | Private SeatPlan unreadable from second identity on TEE | Backend | todo |
| ~~S3~~ | Session key funded at join (H6) | Backend | closed by design |
| S4 | commit+undelegate → claim USDC | Backend | todo |
| U1 | Scaffold `apps/web` (Vite+React+TS, wallet adapter, DESIGN.md tokens) against mock client | UI | built (fixture-backed; ready for mock client swap) |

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

### [DONE] apps/web scaffold + all P0/P1 screens (fixture-backed behind src/data/king.ts)
- When: 2026-12-22 08:08 UTC · Who: Antigravity (UI agent) · Area: apps/web
- What:
  - Scaffolded `@king/web` (Vite 6 + React 18 + TypeScript strict, workspace deps `@king/engine` + `@king/sdk`,
    Wallet Standard adapter on devnet via `WalletProviders.tsx`, `Buffer` polyfill, zero direct `@solana/web3.js` game actions).
  - Visual system (`src/styles/tokens.css`, `src/styles/global.css`) following `pvt-docs/DESIGN.md`
    (paper `#F7F4ED`, ink `#171412`, pink `#F5A6CB`/`#942A5C`, orange `#FF8749`/`#9C350B`, Space Grotesk / Inter / IBM Plex Mono tabular nums, flat surfaces, no gradients).
  - Components: lowercase `king` wordmark + geometric motif + 2D crown (`Brand.tsx`), 12 distinct preset geometric avatars (`Avatar.tsx`), responsive SVG `PriceChart.tsx` (price trace, orange `#1` line, pink next-pass line, tag collision avoidance, bank stamp, mobile taller aspect ratio, off-screen arrows), `ArenaView.tsx` (strictly separates Current position vs Next move, 3-segment cutoff indicator, competition ranks, >=44px touch targets, desktop 70/30 layout, mobile 390px/320px order), `Layout.tsx` (mobile bottom nav hidden in live arena).
  - Single data-access module `src/data/king.ts` matching `docs/INTERFACES.md`, currently backed by static fixture data (`packages/engine/fixtures/canonical-round.json`) + `src/data/rules-local.ts` (ready to swap to `createMockKingClient` once `[DONE] engine + mock client` lands, then `createKingClient`).
  - Screens built:
    1. Live Arena `/match/:id` (`MatchPage.tsx`): flagship M84–M90 arena + all required state presets (Editable, Pending, Queued, Missed cutoff, Armed, Banked `+10¢ · Flat`, Final 3s locked, Same side · gap fixed, Tied `#1, #1, #3`, Reconnecting, Market paused) + Play to Bell A/B.
    2. Play `/` & `/play` (`PlayPage.tsx`) + Try the finish `/learn` (`LearnPage.tsx`): editorial hero, interactive final-3s miniature labeled `Replay · Recorded market`, Bank vs Hold walkthrough across Endings A and B.
    3. Result `/result/:id` (`ResultPage.tsx`) + Rewards/Receipt `/rewards` & `/rewards/:id` (`RewardsPage.tsx`): virtual P&L strictly separated from `test USDC · no cash value`, finish+time ledger, What-if Hold toggle, claim status progression, wrong-wallet guard (active when `king.mode !== "fixture"`).
    4. Join `/join/:code` (`JoinPage.tsx`), Lobby `/room/:id` (`LobbyPage.tsx`), Opening `/room/:id/open` (`OpeningPage.tsx`), Rooms `/rooms` (`RoomsPage.tsx`), Create `/create` (`CreatePage.tsx`).
    5. Watch `/watch/:id` (`WatchPage.tsx`): read-only arena, leader threat lines only, no private orders or controls.
    6. Practice `/practice` (`PracticePage.tsx`): playable 90s local game vs 3 labeled bots (Trend, Contrarian, Flipper), 1x/3x speed, results handoff.
    7. Profile `/profile` (`ProfilePage.tsx`): localStorage alias + 12-avatar picker.
- Test:
  - `pnpm --filter @king/web build` → pass (exit 0; `tsc --noEmit` 0 errors; `dist/assets/index-BPBZ0ae-.css` 24.02 kB / 4.83 kB gzip, `dist/assets/index-oCtfSs9C.js` 734.09 kB / 224.29 kB gzip).
  - `pnpm --filter @king/web typecheck` → pass (exit 0).
  - Bundled `apps/web/src/data/rules-local.ts` verified via esbuild + Node against all 4 cases in `canonical-round.json` (`A-bank`, `A-hold`, `B-bank`, `B-hold` scores at M30/M60/M87/M88/M89/M90, `bankMark`, `timeRewards`, `awards` all PASS), plus `linesFor` M84 (`#1 $99.94`, `#2 $99.96`), same-side (`#1 · Same side · gap fixed`, `#2 $99.94`), and leader threats (`Tie #1 $99.98`).
  - Manual browser QA via Chrome DevTools subagent blocked: `/home/kai/.config/google-chrome/DevToolsActivePort` missing (Chrome remote debugging not enabled). Preview server running at `http://127.0.0.1:4173/`.
- Next / Notes:
  - Saw `packages/engine/src/{rules,lines,bots,replay,practice,diff,fixture,types}.ts` and `packages/sdk/src/{mock,price,types}.ts` appearing in working tree; waiting for `[DONE] engine + mock client` entry in `PROGRESS.md` before swapping `src/data/king.ts` to `createMockKingClient` (and dropping `src/data/rules-local.ts`).
  - Visual screenshot verification pending Chrome remote debugging (desktop 1440×900, mobile 390×844 & 320×568).
  - Did not edit `packages/`, `programs/`, or `services/`.

### [FIXED] Headless Thorium desktop QA + SVG chart bug fixes
- When: 2026-12-22 08:16 UTC · Who: Antigravity (UI agent) · Area: apps/web/src/components/{PriceChart,ArenaView}.tsx, apps/web/src/pages/MatchPage.tsx
- What:
  - Ran full desktop (1440×900) + mobile (390×844, 320×568) visual QA in headless Thorium (`Chrome/138.0.7204.303`) against `http://127.0.0.1:4173/`, capturing PNG screenshots for every primary route and arena state.
  - Caught & fixed a real duplicate React key bug in `PriceChart.tsx`: both `Tie #1 $99.99` and `Tie #1 $99.91` leader threats shared `key="next-1-l"`, leaving a ghost `Tie $99.99` `<g>` node stuck in the SVG after switching away from `Banked` into `Same side`, `Tied`, `Armed`, or `Reconnecting`. Fixed with a unique composite key (and for `nonLineStatuses`).
  - Hid right-axis grid price labels when within 18px of any target/threat tag `labelY` so `$100.00` / `$99.90` never collide with tags.
  - Repositioned the `Banked +10¢ · Flat` stamp cleanly below the fill dot (with extra bottom padding when `bankStamp` is active) so it never sits over the falling price trace.
  - Aligned chart caption with `padLeft`, switched caption to `"SOL/USD · official recorded marks"` when no conditional lines are present (Result screen), synced `MatchPage` initial `preset` to `"queued"` so the active chip matches the rendered state, tightened mini chart aspect ratio, and fixed `ArenaView` footer check order so Practice shows `"Local practice · simulated SOL/USD vs labeled bots · no prize"`.
- Test:
  - Headless Thorium pass #1 + #2 (after fixes): `CONSOLE ERRORS: []`, `EXCEPTIONS: []`, `docOverflow: false` on every route including `390×844` and `320×568`, `smallButtons: []`, `svgIssues: []`.
  - Visually inspected PNG screenshots (`01`–`17` in conversation scratch `shots/`): confirmed ghost line eliminated, axis overlap gone, Same-side chip + `#2 $99.94` clean, Tied `#1/#1/#3` clean, Armed/Locked clean, Watch read-only clean, Result poster clean.
  - `pnpm --filter @king/web build` re-run after final footer order tweak (exit 0 verified below).
- Next / Notes:
  - Waiting on `[DONE] engine + mock client` in `PROGRESS.md` to swap `src/data/king.ts` to `createMockKingClient`.

### [DONE] Engine + mock client (sub-agent A, reviewed by Kiro)
- When: 2026-12-22 13:38 IST · Who: Kiro (sub-agent) · Area: packages/engine, packages/sdk/src/{types,mock,price}.ts
- What: rules, lines/threats, awards, bots, practice round, replay/whatIf, diff. `createMockKingClient`, `subscribeSolUsdPrice`.
- Test: `pnpm --filter @king/engine test` 24/24 (all 4 fixture cases exact, lines 9996/9994). `pnpm -r typecheck` clean.
- Notes for UI: mock `fixture-A` with `startMark: 84` demos the finish. Use `source` ("live" | "recorded" | "simulated") for labels. Full API list in sdk/src/types.ts.

### [DEPLOY] Program deployed to devnet + config
- When: 2026-12-22 13:48 IST · Who: Kiro · Area: programs/king, services/keeper/src/setup-devnet.ts
- What: program `DCcEuERjf2NNZMECGnzpQ74sjAZWerdA4vBh5ANxtT1e` (15 ix). Fixed Round space (InitSpace undercount 949 vs 1219, pinned by test).
  The Circle faucet had not been used, so the prize mint is our own test USDC `5DTXv42Awq76pK1ciC5jMHLnBmr8YjJTMpoEWVoGbonD` (6 dp). Setup switches to Circle automatically if the operator holds ≥ 2 USDC.
  Config init `3UR2nkW6…`. `packages/sdk/src/deployment.json` written.

### [DONE] Devnet E2E smoke: S1, S2-lite, S4 pass
- When: 2026-12-22 13:51 IST · Who: Kiro · Area: services/keeper (lifecycle.ts, smoke.ts), packages/sdk/src/chain.ts
- Test: `pnpm --filter @king/keeper smoke 2 1000000` → round 1 (`3VcETBF5…`): create `4Pq9D11b…`, delegate round `4NsUZu1U…`,
  permissions `2rV5G2c4…`, start `4oCyLm3p…`, 90 marks from the TEE oracle via keeper tick (~1/s), settle `5c33K5co…`,
  back on base in 2 s, claim `5MWP41rg…` (1.000000 test USDC to the winner). Privacy: anonymous TEE read of the plan → null,
  owner token read → 53 bytes.
