# apps/web · King frontend (UI agent area)

Owner: UI agent (Codex / Antigravity). Read `/AGENTS.md` first.

## Stack (fixed so the packages fit together)
- Vite + React + TypeScript (strict). Package name **`@king/web`**. Scaffold it in this folder.
- Solana wallet adapter (`@solana/wallet-adapter-react` + `-react-ui` + Phantom/Solflare/Backpack via Wallet Standard).
- Game data and actions **only** via `@king/sdk` and `@king/engine` (`workspace:*` deps). See `docs/INTERFACES.md`.
- Visual system: `pvt-docs/DESIGN.md` (paper/ink/pink/orange, Space Grotesk / Inter / IBM Plex Mono).
  It overrides the colors in `pvt-docs/02-UI-and-Flows.md`.
- Screens and states: `pvt-docs/02-UI-and-Flows.md` (U01–U18) and `pvt-docs/STITCH-BRIEF.md` (arena variants, fixture copy).

## Build order for the UI
1. Until the real client exists, use `createMockKingClient({ scenario: "fixture-A" })`: arena (U09) at M84–M90, result (U11), tutorial (U02).
2. Play (U01) → Join/Room (U05/U07) → Opening (U08) → Live (U09) → Result (U11) → Rewards/Receipt (U13/U14) → Watch (U10).
3. Swap the mock for `createKingClient` once backend logs `[DONE]` for the matching SDK call in PROGRESS.

## Scope for the hackathon (from docs/ARCHITECTURE.md §4)
P0: U01, U02, U05, U07, U08, U09, U10, U11, U14 (claim). P1: U12 replay, U13 list, rematch.
P2 (skip): U04 sponsor options beyond capacity/bots, U15 history DB, U16 public profiles, U17 settings depth, U18 host ops.
Profile = local alias + preset avatar in localStorage.
