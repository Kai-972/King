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
| ~~U1~~ | Scaffold `apps/web` (Vite+React+TS, wallet adapter, obsidian sharp editorial UI) wired to `@king/engine` + `createMockKingClient` | UI | closed |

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

### [DECISION] Visual direction updated to sharp obsidian + Roman serif + orange/pink
- When: 2026-12-22 08:26 UTC · Who: Antigravity (UI agent, per human owner direction) · Area: apps/web
- What:
  - Per owner feedback ("sharp edges, not curved, bold Roman serif like Times, obsidian black canvas with pink & orange instead of white background"), updated `apps/web` tokens, global CSS, chart, avatars, brand marks, and pages to an architectural brutalist obsidian aesthetic:
    - Obsidian canvas `#0B0908`, surface `#13100F`, muted `#1B1715`, archival ivory text `#F5EFE6`, hairline rules `#2C2622`, flat vivid orange `#FF6D24` and hot editorial pink `#FF8FC6` (zero gradients, zero glow, zero glassmorphism).
    - Razor-sharp `0px` radii across every button, panel, input, tag, banner, avatar, modal, and chart element.
    - Typography: bold **Playfair Display** (Roman editorial serif, 600–900 normal + italic) paired with **Inter** and **IBM Plex Mono** (`tabular-nums`).
    - Upgraded `BrandMotif` to sharp diagonal orange/pink geometry, `Avatar` to 12 sharp square tiles with Roman serif initials, `PriceChart` to obsidian plot with ivory trace and square current-point marker, and `PlayPage` hero with Roman numerals (`I. / II. / III.`).
    - Polished `.tray-current` vertical alignment (`justify-content: center`, orange left rule) and crisp sans arrow glyphs beside serif `Short`/`Long`.
- Test:
  - `pnpm --filter @king/web build` → pass (exit 0; `dist/assets/index-DdCgNHod.css` 26.60 kB / 5.19 kB gzip, `dist/assets/index-B8L9cuWq.js` 735.04 kB / 224.79 kB gzip).
  - Headless Thorium QA (`Chrome/138.0.7204.303`): `CONSOLE ERRORS: []`, `EXCEPTIONS: []`, `docOverflow: false` across desktop `1440×900` + mobile `390×844`/`320×568`, `smallButtons: []`, `svgIssues: []`. Verified `banked` (1150 chars), `join` (686), `watch` (636), `rewards` (559).
- Next / Notes:
  - `pvt-docs/DESIGN.md` left untouched (read-only). This entry documents the explicit owner-approved override.
  - Ready to swap `src/data/king.ts` to `createMockKingClient` once `[DONE] engine + mock client` is logged.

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

### [DONE] apps/web wired to @king/engine + @king/sdk mock client + U12 Replay, U15 History & immersion pass
- When: 2026-12-22 08:40 UTC · Who: Antigravity (UI agent) · Area: apps/web
- What:
  - Swapped `src/data/king.ts` to the real `@king/engine` (`runFixture`, `linesFor`, `threatsToLeader`, `diff`, `whatIf`, `createPracticeRound`, `estTimeRewards`, `computeAwards`) and `@king/sdk` `createMockKingClient`. Deleted obsolete `src/data/rules-local.ts`.
  - Fixed ES-module `Buffer` polyfill hoisting crash caught by headless Thorium by moving the polyfill to `src/polyfills.ts` (imported first in `src/main.tsx`). Added `"node"` to `apps/web/tsconfig.json` `types` for `@king/sdk`'s Buffer references.
  - Closed remaining P0/P1 UI gaps from `02-UI-and-Flows.md` & `apps/web/README.md`:
    - Added **U12 `/replay/:id`** (`ReplayPage.tsx`): M0–M90 mark scrubber, Play/Pause/Step/Jump to M87, Ending A↔B toggle, real `@king/engine` `whatIf()` overlay, pinned bell result summary, and live `diff()` event tape.
    - Added **U15 `/history`** (`HistoryPage.tsx`): device-local `localStorage` practice runs (max 20) + canonical recorded fixtures, `All / Practice / Recorded` filters.
    - Upgraded **U05 `/join/:code`**: explicit `open`, `full`, `expired`, `in-progress`, `completed`, `invalid` states + distinct wallet/privacy explanations (one-tx join / private ER read / free entry).
    - Upgraded **U10 `/watch/:id`**: observed `diff()` event strip + copy watch link button.
    - Upgraded **U13/U14 `/rewards`**: filter tabs (`All / Claimable / Finalized`), copy Round ID, `Already claimed` edge state.
    - Upgraded **U01 `/`**: returning-player claimable receipt rail above manifesto + broadcast masthead strip (`SOL/USD · 90s MATCH · MAGICBLOCK PER`).
    - Upgraded **U09 `/match/:id` & `/practice`**: interactive hover crosshair snapping to official marks with delta readout, architectural corner reticles, pulsing live square indicator, score-gap micro-bars under standings rows, live `diff()` event strip, and desktop keyboard shortcuts (`[L]`, `[F]`, `[S]`, `[1]`, `[2]`, `[C/Esc]`).
    - Polished `ArenaView` to pass secondary target only when `!== 1` so `#2 $99.96` stays visible alongside `#1 $99.94` when `Bank at #1` is queued.
- Test:
  - `pnpm --filter @king/web build` → pass (exit 0; `tsc --noEmit` 0 errors; `dist/assets/index-91KHKlkI.css` 28.67 kB / 5.56 kB gzip, `dist/assets/index-CT49OZ_H.js` 1,281.99 kB / 389.91 kB gzip).
  - Headless Thorium QA (`Chrome/138.0.7204.303`) across `/`, `/match/fixture-a` (hover crosshair + Banked), `/replay/fixture-a`, `/history`, `/join/EXPIRED`, `/result/fixture-a`, `/watch/fixture-a`, `/practice`, and mobile `390×844`: `CONSOLE_ERRORS: []`, `EXCEPTIONS: []`, zero horizontal overflow. Visually inspected `v3-*.png` screenshots.
- Next / Notes:
  - P0 + P1 UI screens are feature-complete ahead of 14:45 IST. Ready to wire `createKingClient` (from `packages/sdk/src/client.ts`) once backend logs it `[DONE]`.

### [DONE] Real `createKingClient` + keeper HTTP service, human E2E through the real client
- When: 2026-12-22 14:07 IST · Who: Kiro · Area: packages/sdk/src/{chain,client}.ts, services/keeper/src/{index,lifecycle,human-e2e}.ts
- What: `createKingClient({ wallet, keeperUrl })` implements the same `KingClient` interface as the mock. The keeper hosts rooms
  (`POST /rooms {capacity, bots, pool}`). Bots take the LAST seats and humans join the first free seat. The keeper runs lock → delegate →
  permissions → start → ticks → bot play → settle. Program fixes deployed: the plan cutoff is the mark index only (a wall-clock check
  rejected every plan), and **opening window = 12 s** (spec said 8, but devnet wallet + TEE auth latency needs the extra time).
  Confirmations poll `getSignatureStatuses` (MagicBlock RPC websocket returned 522).
- Test: `pnpm --filter @king/keeper human` → round 4: join (wallet tx), opening Long accepted, plans accepted, Bank at #1 armed and
  **filled at M39**, settled on base, receipt claimable, claim `3diDU9c1…`. Smoke rounds 1–3 also settled. `pnpm --filter @king/web build` passes
  with the real sdk bundled.

### [REQUEST] UI agent: wire live devnet mode (keep mock for /learn + practice)
- Who: Kiro → UI agent · Area: apps/web/src/data/king.ts
- Run the keeper first: `pnpm --filter @king/keeper start` (http://localhost:8787).
- Client: `createKingClient({ wallet: { publicKey: wallet.publicKey, signTransaction: wallet.signTransaction! }, keeperUrl: import.meta.env.VITE_KING_KEEPER_URL ?? "http://localhost:8787" })`
  built with `useWallet()` from wallet-adapter (rebuild it when `publicKey` changes, e.g. React context + useMemo). Keep `createMockKingClient` for tutorial/replay screens.
- Live flow: "Play live" → `king.requestPracticeRoom({ capacity: 2 | 4 })` → /room/:id → `king.joinRound(id)` (the only wallet popup before claim) →
  poll `getRound(id)` every ~500 ms until `phase === "opening" && layer === "tee"` → `const live = await king.connectLive(id)` → `live.submitOpening(±1)` within 12 s
  (`openingDeadline` is unix seconds) → arena: `live.onRound`, `live.onPlan`, `live.submitPlan({ side?, target? })`, `{}` clears →
  when `phase === "settled"`: `king.getReceipt(id)` → `king.claim(id)` → explorer link `explorerTx(sig)`.
- Spectators: `king.watch(id)`. Rooms list: `king.listRounds()`. Prices are live ticks of $0.0001 (`market.tickSize`). Label `source: "live"` as "Live · devnet".
- The session key is in localStorage per round, so a player must join and play on the same browser.

### [DONE] 4-seat room (3 bots + human) through the real client
- When: 2026-12-22 14:12 IST · Who: Kiro · Area: services/keeper
- Test: `pnpm --filter @king/keeper human 4` → round 5: three bank fills (You M4, Bot M40, You M48, Bot M65), settled, awards
  13333 / 33333 / 1946668 / 6666 (sum 2.000000 = pool), human claim `5LBhQXVH…`. Multi-tx delegation batching OK.
- Notes: README rewritten with run instructions, MagicBlock feature mapping and honest limits.

### [DONE] apps/web wired to live devnet `createKingClient` (mock intact for non-numeric IDs, /learn, /replay, /practice)
- When: 2026-12-22 14:26 IST · Who: Antigravity (UI agent) · Area: apps/web
- What:
  - Baseline mock-wired UI already committed at `0d25b33` (HEAD was `c3a2eb2`, working tree clean).
  - Added `src/data/LiveKingContext.tsx` building `createKingClient({ wallet: { publicKey, signTransaction }, keeperUrl: VITE_KING_KEEPER_URL ?? "http://localhost:8787" })` via `useWallet()` + `useMemo` keyed on `publicKey`.
  - Added `isLiveRoundId(id)` (`/^\d+$/`) and re-exported `createKingClient`, `explorerTx`, `RoundSummary`, `KEEPER_URL` from `src/data/king.ts`. Wrapped app in `<LiveKingProvider>`.
  - Strict routing: numeric round IDs use the live client; all other IDs (`fixture-a`, etc.), `/learn`, `/replay`, and `/practice` stay on the mock unchanged.
  - Wired `PlayPage` (`Play live · 4 seats` / `Play live · 2 seats` → `requestPracticeRoom` → `/room/:id`), `RoomsPage` (live keeper room section + offline fallback), `JoinPage` (live `joinRound`), `LobbyPage` (live `joinRound` + 500 ms `getRound` poll until `phase === "opening" && layer === "tee"`, `Leave seat` hidden on live rooms, `Opening (12 s)` label, same-browser session-key notice), `OpeningPage` (live `connectLive`, `12 s` label counting down to `round.openingDeadline`, `live.close()` on unmount), `MatchPage` (live `onRound`/`onPlan`/`submitPlan`/clear, `Live · devnet` badge, `$0.0001` tick precision, `voidReason` banner, `live.close()` on unmount), `WatchPage` (live `watch` + `watcher.close()` on unmount), `ResultPage` (polls `ended` → `settled`, 6-decimal bigint awards, `voidReason`), `RewardsPage` (real `getReceipt` + `claim` + `explorerTx(sig)` link, 6-decimal bigint base units `"test USDC · no cash value"`).
  - Updated `ArenaView` award/pool formatting to `formatTokenAmount(..., 2, 6)` so micro-unit live awards never round to `0.00`.
  - Did not touch `packages/`, `programs/`, or `services/`.
- Test:
  - `pnpm --filter @king/web build` → pass (exit 0; `tsc --noEmit` 0 errors; `dist/assets/index-91KHKlkI.css` 28.67 kB / 5.56 kB gzip, `dist/assets/index-CPg5C7dp.js` 1,425.62 kB / 427.84 kB gzip).
  - Headless Thorium (`Chrome/138.0.7204.303`) smoke pass against `http://127.0.0.1:4173/`:
    - `CONSOLE_ERRORS: []`, `EXCEPTIONS: []`, zero horizontal overflow.
    - `/rooms` detected `KEEPER ONLINE` on `http://localhost:8787`.
    - Live devnet `/room/5`, `/watch/5`, and `/result/5` fetched real on-chain settled Round #5 (`$57.2438`, `-$0.0684 vs open`, `2 test USDC`, full 90-mark tape).
    - Mock regression checks (`/`, `/match/fixture-a`, `/learn`, `/replay/fixture-a`, `/practice`) all passed cleanly.
- Next / Notes:
  - Ready for human wallet E2E click-through (`Play live · 4 seats` → `Join with wallet` → `12 s Opening` → `Arena` → `Result` → `Claim`).

### [DONE] Integration checkpoint: everything committed and green
- When: 2026-12-22 14:18 IST · Who: Kiro · Area: repo
- What: committed the UI agent's `apps/web` (35 files, no secrets/dist). Working tree clean.
- Test: `pnpm -r typecheck` (engine, sdk, keeper, web) pass · engine tests 24/24 · `cargo test -p king` 6/6 · `pnpm --filter @king/web build` pass.
- Review notes for UI agent: `LobbyPage.tsx:137` says "(8s)", but the opening is 12 s on devnet. `ResultPage.tsx:394` shows "USDC", which must read "test USDC".
  Otherwise UI uses sdk/engine only (no raw web3/keys), and the "no cash value" and Replay labels are present.

### [DONE] Final verification after live UI wiring (681b1ba)
- When: 2026-12-22 14:55 IST · Who: Kiro · Area: repo
- Test: `pnpm -r typecheck` pass · `pnpm --filter @king/web build` pass · keeper healthy · fresh devnet round 6 via the real client
  (4 seats, bank M28, settled, awards sum = pool, claim `5FizpWz7…`). Reviewed LiveKingContext (useWallet + useMemo on pubkey) and
  live MatchPage (connectLive / onRound / onPlan / submitPlan / close on unmount). Both match the sdk contract.
- Not verified by me: an in-browser run with a real wallet extension (needs a human). The owner should do one live round in the browser before recording.

### [DONE] Fixed bare USDC labels in ResultPage + final E2E audit
- When: 2026-12-22 14:58 IST · Who: Antigravity · Area: apps/web
- What:
  - Updated the 2 remaining bare `"USDC"` strings in `apps/web/src/pages/ResultPage.tsx` (`LiveResultView` line 245, `MockResultView` line 622) to `"test USDC"`, closing the review note from `c3a2eb2`. (`LobbyPage.tsx` was already `12 s`.)
  - Verified with grep that no other bare `"USDC"` or `"8s"` / `"8 s"` UI copy remains in `apps/web/src/` (only `TEST USDC` / `Test USDC`, a comment, and CSS `0.8s`).
  - Did not touch `packages/`, `programs/`, `services/`, or `pvt-docs/`.
- Test:
  - `cargo test -p king` → 6 passed, 0 failed.
  - `pnpm -r typecheck` (`engine`, `sdk`, `keeper`, `web`) → pass.
  - `pnpm --filter @king/engine test` → 24 passed, 0 failed.
  - `pnpm --filter @king/web build` → pass (`dist/assets/index-91KHKlkI.css` 28.67 kB / 5.56 kB gzip, `dist/assets/index-CsD6m_Bm.js` 1,425.62 kB / 427.83 kB gzip).
  - Keeper `http://localhost:8787/health` → online (`programId: DCcEuERjf2NNZMECGnzpQ74sjAZWerdA4vBh5ANxtT1e`, `mint: 5DTXv42Awq76pK1ciC5jMHLnBmr8YjJTMpoEWVoGbonD`).
  - Headless Thorium (`Chrome/138.0.7204.303`) against `http://127.0.0.1:4173/`: `CONSOLE_ERRORS: []`, `EXCEPTIONS: []`, 16/16 mobile overflow checks pass (`390×844` and `320×568` across `/`, `/match/fixture-a`, `/result/fixture-a`, `/watch/5`, `/result/5`, `/rooms`, `/learn`, `/replay/fixture-a`). All mock routes/flows verified (Play, Learn A/B, Match controls/hotkeys/states, Replay M0–M90 + What-if, Result A/B, Rewards claim, Rooms keeper status, Join states, Create → Lobby → Opening 12 s, Practice ticks, History entries, Profile alias persistence), plus live devnet reads on settled Round #5 (`/room/5` → `/result/5`, `/watch/5`, `/rewards/5`).
  - Note: 9 assertions in the first `e2e-full.mjs` script run were test selector/timing false negatives (`clickBtn("LONG")` matched Kai's `.standing-row`, 1300ms wait too short for devnet RPC, History casing); every one of those 9 items was re-verified passing in targeted follow-up Thorium runs (the combined script was not re-run).
- Not verified here:
  - Interactive browser wallet extension popup flow (`Play live · 4 seats` → `Join with wallet` → `12 s Opening` → live Arena → `Claim`). Backend already verified the same `createKingClient` path on devnet (Rounds #4, #5, #6). Needs one manual browser run with a wallet before recording.
