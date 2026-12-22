# King · MVP architecture (Solana Devnet + MagicBlock PER)

Status: **v0.1 draft for owner review** · 22 Dec 2026 · author: Kiro (backend owner)

This document turns the product specs in `pvt-docs/` into a buildable hackathon MVP. The specs stay the
source of truth for **game behavior** (01), **screens** (02, DESIGN.md, STITCH-BRIEF.md). This file is the
source of truth for **what we build, where state lives, and how it is enforced**. Where they disagree,
section 3 lists every deliberate deviation and why.

---

## 1 · Decision in one paragraph

Use a **Private Ephemeral Rollup (PER) on `devnet-tee`** for the 90-second match. One public `Round`
account is delegated to the TEE validator. Each seat gets a **private `SeatPlan`** (queued direction, rank
target, armed order) that only that player can read. A **Hydra crank** calls `tick` about five times per second.
`tick` takes at most one official mark per clock second from the **MagicBlock Pricing Oracle (SOL/USD,
read on the ER)**, scores every seat, fires rank orders and accrues time weights, all from a single
snapshot. At M90 the program computes prize entitlements. A keeper then closes private state and
commits and undelegates `Round` to Solana. Players claim **test USDC** from a program-owned base-layer vault.
The browser gets a **round-scoped session key** at join, so gameplay needs no wallet popups. Practice mode
runs the same rules as a pure TypeScript engine in the browser.

MagicBlock features used, each for a reason the judges can see:

| Feature | Why King needs it |
|---|---|
| Ephemeral Rollup + delegation / commit / undelegate | Several writes per second for 6 players. The ER has zero fees and ~10 ms slots, and the result settles once to Solana |
| Private ER (TEE) + `EphemeralPermission` | Rivals must not see your queued side or your armed "Bank at #k" order |
| Ephemeral accounts (ER-only) | Private plans never touch the base layer, so nothing secret is committed |
| Pricing Oracle on ER | One shared, verifiable SOL/USD mark for everyone. No client or host picks the price |
| Hydra crank | The program marks every second on its own. Nobody's browser chooses the tick |
| VRF (stretch only) | Market draw from a frozen list. Skipped for single-feed rooms, as 01 already allows |

---

## 2 · Hackathon context

- **Event:** Solana Blitz v11 by MagicBlock, a one-week online edition. Kickoff livestream was 15 Dec 2026, 10:00 UTC.
  Theme: **"Play the Market: Entertainment Finance"**, real ownership with game mechanics on top.
  Prizes: $500 / $250 / $150 USDC plus a $100 "Wizardio's Choice". Build with anything in the MagicBlock stack.
  Submit at `https://build.magicblock.app/?stage=blitz#submit`. Source: <https://luma.com/9psgd8hp>.
- **Exact submission deadline: not published on the pages I could read.** One week from kickoff
  points to roughly 22–23 Dec. **The owner must confirm it.** Scope tiers in §4 are cut for it.
- **Fit:** the Luma brief names the V10 winner PNL Royale (a trading battle royale). The organizer's
  "Chart Rider" prompt asks players to flip and cash out on a live chart. King's hook is an exit
  condition that depends on rivals' P&L ("Bank at #1"). That is new in the public V11 sample reviewed in
  `pvt-docs/King.md`.

---

## 3 · Review of `pvt-docs/` · findings and deviations

### 3.1 What holds up

- **Rules are precise and testable.** I re-implemented the scoring, bank and payout rules independently and
  replayed the 03 §6 fixture. **Every expected vector matches:** M30 / M60 / M87–M90 scores, M87 time
  rewards, and all four award vectors (A/B × bank/hold). The 25-mark tape in STITCH-BRIEF also matches the
  03 fixture's M65–M90. The fixture is in `packages/engine/fixtures/canonical-round.json`. One detail the
  docs leave implicit: in **B-bank**, Leo's time reward is **1.35**, because he leads exposed at M90. His
  24.95 total is correct.
- **The threshold formula is right.** Against an opposite side you need `floor(gap/2)+1` ticks, against
  Flat `gap+1`, and a same-side gap never closes. It reproduces $99.96 / $99.94.
- **The authority split is sound.** The browser, host and DB never pick prices, fills or payouts.

### 3.2 Issues found and what we do instead

| # | Issue in pvt-docs | Evidence | MVP decision |
|---|---|---|---|
| D1 | **Stale versions.** 03 says the public TEE runs validator 1.1.1 and to pin SDK 0.18.x | `getVersion` on devnet-tee today: `core 2.1.3`. npm/crates `latest` = `0.20.2` | Use the **2.x line**: Rust `ephemeral-rollups-sdk 0.20.x` + `anchor-lang 1.2.x`, TS `@magicblock-labs/ephemeral-rollups-sdk 0.20.x`. Fallback is 0.18.x + Anchor 1.0.2 if the build fails |
| D2 | **Privacy over-specified.** The program would compute a private level table per seat | 03 itself notes that public scores reveal positions from their slopes | **Current sides are public** in `Round`. **Queued plans and armed targets stay private** in `SeatPlan`. Clients compute lines locally from public state + their own plan. This is the same secret set the docs promise ("only future decisions and untriggered targets are secret") with far less on-chain work |
| D3 | **Brittle timing rule.** It requires the oracle publish second to equal the scheduled second | On TEE, `publish_time` advances about once per second but the price changes several times inside one publish second. A missed match would pause or void the round | Mark *m* is due at `clock ≥ t0 + m`. Take the first valid sample in that second: feed age ≤ 3 s and `publish_time` not decreasing. No sample for 5 s means **Void** (§7.3) |
| D4 | **Wrong oracle exponent** if read from the account | Stored exponent is `+8` on the live feed | Hard-code feed-list exponent **−8** for SOL/USD. Price ticks = $0.0001 (03 already suggests this). The fixture stays in cents |
| D5 | **Pause/resume recovery** (15 s re-anchor, re-entry window) | A lot of logic and test surface for a rare event | **P2.** MVP voids on a stale feed (01 allows void). Pause/resume can come later |
| D6 | **Off-chain stack too large:** PostgreSQL, SIWS, web sessions, CSRF, profiles/handles, history DB, host ops page, seat-hold service | Not needed to prove the game | **No database.** The wallet signs the on-chain `join_round` tx, which proves ownership. Room list and history come from chain reads. Profile = local alias/avatar. SIWS, handles and history DB are P2 |
| D7 | **Device-key authorization** left open (session-keys program vs custom) | The gum session token must also be readable on the TEE, which adds one more dependency | **Program-native round-scoped session key.** `join_round` stores `session_key` in the seat. The program accepts it only for this round and only for gameplay instructions. It cannot claim, configure or touch funds |
| D8 | **Reserve → Authorize → Ready** as three steps with a 60 s off-chain hold | Needs a backend reservation service | **One wallet tx = take seat + authorize session key = ready.** Leave is allowed before lock. Lock happens when the room is full, or when the host starts with ≥ 2 seats filled in practice rooms |
| D9 | **Crank liveness on TEE unverified** | Router `getRoutes` lists only as/eu/us. The Hydra program is deployed on TEE, but public cranker coverage of TEE is unknown | Spike S1. **Fallback:** the keeper runs the Hydra cranker or calls `tick` itself with the `config.keeper` key. Integrity is unchanged because `tick` output depends only on program state + oracle |
| D10 | **Palette conflict.** 02 says navy/gold/lime, DESIGN.md says paper/ink/pink/orange | DESIGN.md says it replaces the earlier scheme | **DESIGN.md wins** for all UI work |
| D11 | **VRF multi-market draw** | Only useful with several verified feeds | **P2 stretch.** SOL/USD only, no draw (01 §3 already allows this) |
| D12 | **Bots only in local solo practice** | A lone judge cannot fill a 4-seat devnet room | **Keeper-driven bot seats in on-chain practice rooms** (prize must be 0). Bots use only public past marks, as 03 requires. Sponsored rooms stay humans-only |
| D13 | **Fee-sponsored claim API** | Needs a co-signing backend with instruction allowlists | **P1.** In MVP the player pays the devnet claim fee. P1 adds a keeper fee-payer endpoint that only co-signs a `claim` tx it built itself |

### 3.3 Open questions for the owner (they affect scope, not the design)

1. **Deadline?** It decides whether P1 items ship.
2. **Missing opening choice:** 01 says cancel the start for everyone. For demo reliability I'd rather start
   the missing seat **Flat**, which is not a random trade. Default for now: **follow 01 (void)**.
3. **Prize mint:** our own devnet "test USDC" mint (default, unlimited, clearly labeled) or Circle devnet
   USDC (faucet-limited)?

---

## 4 · Scope tiers

**P0: must work end-to-end on devnet (the demo)**
- Solo practice and the interactive "Try the finish" tutorial, both on the TS engine (live price stream or the fixture tape).
- On-chain room, capacity 2–6. Create → join (wallet + session key) → lock + delegate to TEE → private
  opening → 90 marks by crank → rank orders → time rewards → end → close private state → commit + undelegate
  → finalize → claim test USDC. Bots allowed in prize-0 rooms.
- Spectator view (public `Round` read from TEE, no wallet).
- Result screen with the bank-vs-hold "What if" computed by the engine from the public tape.
- Devnet setup scripts (mint, config, funding) and a keeper service.

**P1: if time allows**
- Fee-sponsored claim (keeper fee payer), void refund to sponsor, rewards list from chain reads.
- Replay page from the on-chain tape stored in `Round`.
- Rematch (new round with the same roster invite).

**P2: post-hackathon**
- Pause/resume on feed loss, VRF market draw, SIWS + profiles/handles/history DB, host ops page,
  device takeover, undelegation-request recovery after a stuck validator.

---

## 5 · System overview

```
 Browser (apps/web, UI agent)            Keeper (services/keeper, Node)          Solana devnet (base)
 ┌─────────────────────────────┐        ┌──────────────────────────────┐        ┌──────────────────────┐
 │ engine (practice, previews) │        │ lifecycle driver (permission-│  base  │ king program         │
 │ sdk: base + TEE connections │        │  less steps), crank fallback,│ ─────► │ Config, Round (when  │
 │ wallet: create/join/claim   │        │  bots, tiny HTTP API         │        │  not delegated),     │
 │ session key: opening/plans  │        └──────────────┬───────────────┘        │ prize vault (ATA)    │
 └──────┬──────────────┬───────┘                       │ TEE (token)            └──────────▲───────────┘
        │ base tx      │ TEE tx/ws (token)             ▼                                   │ commit +
        │              │                ┌───────────────────────────────────┐              │ undelegate
        │              └──────────────► │ MagicBlock PER · devnet-tee       │ ─────────────┘
        └──────────────────────────────►│ Round (delegated, public)         │
                                        │ SeatPlan × N (ephemeral, private) │
                                        │ Hydra crank → tick ~5×/s          │
                                        │ Oracle SOL/USD (ER copy)          │
                                        └───────────────────────────────────┘
```

**No component can change a locked roster, the price source, a fill or an award.** The keeper is a
convenience: every lifecycle step it runs is permissionless or limited to `tick`, and anyone can run
another keeper. Practice rooms with bots trust the keeper to play its bot seats fairly. That is
labeled in the UI.

---

## 6 · Live environment facts (measured 22 Dec 2026, re-check before deploy)

| Fact | Value |
|---|---|
| TEE endpoint / validator identity | `https://devnet-tee.magicblock.app` / `MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo` |
| TEE validator version | `core 2.1.3` (as/us 2.1.3, eu 2.2.0) |
| TEE slot rate | ~106 slots/s (≈ 9.4 ms) |
| TEE block time vs real UTC | within ~1 s |
| Unauthenticated reads of public accounts on TEE | **work** (oracle feed read without a token) |
| SOL/USD feed account | `ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu`, owner `PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd`, present and fresh on TEE |
| Feed behavior | `publish_time` +1 about every second. Price changes inside a publish second. `conf = 0`. Stored exponent `+8` (wrong, use −8) |
| Base-layer feed copy | stale (owner = Delegation Program, price 0). **Never read it** |
| Programs present on TEE | Hydra ephemeral `eHyd5BU8…`, Permission `ACLseo…`, VRF `Vrf1RN…`, Session `KeyspM…` |
| Service status (status API) | devnet asia/europe/usa/tee: er, oracle, vrf all up |
| Local tools | solana-cli 3.0.0, anchor-cli 1.2.2 (also 1.0.2), rustc 1.100, node 26, pnpm 12, docker, psql |
| Deployer wallet | `FdZLtcw7…rfbB`, ~5.4 devnet SOL |

---

## 7 · On-chain design (`programs/king`)

### 7.1 Accounts

| Account | Seeds / kind | Created on | Persistence | ER role | Privacy | Lifecycle |
|---|---|---|---|---|---|---|
| `Config` | `["config"]` | base, admin | base | read (cloned) | public | Admin sets TEE validator, feed key, keeper key, allowed mint |
| `Round` | `["round", round_id u64 LE]` | base, host | base-settled | **write (delegated)** | public | create → join → lock+delegate → live on TEE → commit+undelegate → finalize/claim on base |
| `SeatPlan` | `["plan", round, seat u8]` · **ephemeral account**, sponsor = `Round` | TEE | **ER-only, never settles** | write | **private**: members = seat wallet + session key | created at setup, closed before undelegation |
| Permission | `[PERMISSION_SEED, seat_plan]` under Permission program (use the SDK constant) | TEE | ER-only | — | members only | created with SeatPlan, closed with it |
| Hydra crank | `["crank", round, seed]` under Hydra ephemeral | TEE | ER-only | — | public | created at open, cancelled at end |
| `vault_authority` | `["vault", round]` PDA, holds no data | — | — | — | — | signs vault transfers on base |
| Prize vault | ATA(mint, `vault_authority`) | base, host | base | none | public | funded at create, paid out by claims, refunded on void |

`Round` is pre-funded with lamports at creation for the ephemeral rent of N SeatPlans, N permissions
and the crank. Leftovers return to the host on finalize (P1).

**`Round` layout** (fixed-size, ~1.9 KB, well under the 10 KB commit limit):
- header: `round_id`, `version` (rules version), `bump`, `phase`, `host`, `sponsor`, `mint`, `vault`,
  `pool` (base units), `capacity` (2–6), `seat_count`, `allow_bots`, `feed`, `crank`
- timing: `opening_deadline`, `t0` (M0 unix ts), `mark` (0–90), `last_publish_time`, `stale_since`
- market: `anchor_ticks`, `last_ticks`, `moved`, `tape: [i32; 91]` (price ticks relative to anchor, for public replay)
- `seats: [Seat; 6]` with `wallet`, `session_key`, `is_bot`, `side` (−1/0/+1, public current exposure),
  `score` (i64 ticks), `weight` (u32), `bank_mark` (last bank mark or 0), `exit_gen` (u16), `award` (u64), `claimed`
- result: `void_reason`, `winners_mask`

**`SeatPlan`** (private): `round`, `seat`, `opening_side`, `next_boundary`, `next_side`,
`next_target` (0 = none), `revision`, `armed_target`, `armed_until`, `seen_exit_gen`, `bump`.

### 7.2 Phases

`Open → Locked → Opening → Countdown → Live → Ended → Settled`, plus `Voided` from Open (host cancel),
Opening (missing opener) or Live (stale feed / flat tape). `Locked` means delegated but not yet set up.
`Settled` and `Voided` are terminal, and payouts and refunds only happen on base after undelegation.

### 7.3 Instructions and routing

| Instruction | Runtime | Signer | Preconditions | Effect |
|---|---|---|---|---|
| `init_config` / `update_config` | base | admin | — | TEE validator, feed, keeper, mint |
| `create_round(id, capacity, allow_bots, pool)` | base | host (+ sponsor ATA if pool > 0) | mint = config mint. `pool > 0` forbids bots | Round + vault. Transfers `pool` into the vault. Pre-funds rent |
| `join_round(seat, session_key)` | base | player wallet | Open, seat free, wallet not seated | seat filled. One wallet tx does it all |
| `leave_round(seat)` | base | that wallet | Open | seat cleared |
| `add_bot(seat, bot_key)` | base | host | Open, `allow_bots` | bot seat (key held by keeper) |
| `cancel_round` | base | host | Open | Voided. Vault refunded to sponsor |
| `lock_and_delegate` | base | anyone | full, or host with ≥ 2 seats when pool = 0 | phase Locked, then delegate Round to `config.validator` (same tx) |
| `setup_seat(seat)` | TEE | anyone | Locked | create SeatPlan + private permission. Idempotent |
| `open_round(seed)` | TEE | anyone | all seats set up | create Hydra crank (`tick` metas fixed), phase Opening, deadline = now + 8 s |
| `submit_opening(side)` | TEE | seat session key | Opening, before deadline, side ≠ Flat | `opening_side` |
| `submit_plan(boundary, side, target, revision, seen_exit_gen)` | TEE | seat session key | Live, `boundary` = next multiple of 3 after `mark`, `boundary ≤ 87`, newer revision, `seen_exit_gen` current | replaces the whole next plan. `side = None, target = 0` clears it |
| `tick` | TEE | Hydra crank of this round (`require_hydra_crank`, position 0) **or** `config.keeper` | — | state machine step, §7.4. No-op returns Ok |
| `close_seat(seat)` | TEE | anyone | Ended / Voided | close permission + ephemeral SeatPlan (rent → Round) |
| `settle_round` | TEE | anyone | all seats closed | cancel crank, `commit_and_undelegate(Round)` |
| `finalize` | base | anyone | Round back on base (owner = king), Ended | phase Settled (awards were fixed at M90). Checks vault ≥ Σ awards |
| `claim(seat)` | base | seat wallet (fee payer may be keeper in P1) | Settled, `!claimed`, `award > 0` | create ATA if needed, transfer, set `claimed` |
| `refund_void` | base | anyone | Voided on base | vault → sponsor ATA once |

Client connection rule (enforced in `packages/sdk`): if `Round` is owned by the Delegation Program on
base, read and write through **TEE**. Otherwise use **base**. Never send delegate/finalize/claim to the TEE.

### 7.4 `tick` state machine (one call = at most one transition)

- **Opening:** if `now ≥ opening_deadline`, check every human seat has `opening_side`. If one is missing → Voided
  (per 01; see open question 2). Otherwise phase Countdown, `countdown_end = now + 3`.
- **Countdown:** if `now ≥ countdown_end` and a valid sample exists → **M0**: `anchor`, `t0 = now`,
  `side = opening_side` for all, phase Live. No reward at M0. No valid sample within 3 s → Voided.
- **Live:** let `m = mark + 1`. If `now < t0 + m` → no-op. Else read the sample (rules below). If invalid →
  no-op, and once `now − last_good ≥ 5 s` → Voided. If valid, run the **mark procedure** (03 §4):
  1. `Δ = ticks − last_ticks`. `score[i] += side[i] × Δ` for every seat. `moved |= Δ ≠ 0`. Write `tape[m]`.
  2. Standings from this snapshot. If max score > 0, each tied leader with `side ≠ 0` gets `60 / L` weight.
  3. All armed orders evaluated together: fire if `side ≠ 0`, `score > 0` and `#{j ≠ i : score[j] ≥ score[i]} ≤ k − 1`.
     Fired seats → `side = 0`, `bank_mark = m`, `exit_gen += 1`, clear their next plan. No cascade.
  4. If `m = 90`: compute awards (§7.5), phase Ended (or Voided if `!moved`).
  5. Else if `m % 3 = 0`: expire armed orders. Apply each SeatPlan whose `next_boundary = m`
     (side → `side`; a target on a non-flat side that is not already secured becomes armed until `m + 3`).
     Clear the applied plans. No plan keeps the post-fill side.
  6. `mark = m`, `last_ticks = ticks`.
- A late crank does **not** extend deadlines. The plan cutoff is the mark index, never the wall clock, so a
  plan can never land in a different window than the one it named.

**Sample validity:** feed key = config feed, owner = `PriCems…`, decode with
`PriceUpdateV2::try_deserialize_unchecked`, `posted_slot > 0`, `price > 0`,
`publish_time ≤ now + 1`, `now − publish_time ≤ 3`, `publish_time ≥ last_publish_time`.
Normalize: `ticks = (raw + 5_000) / 10_000` (exponent −8 → $0.0001 tick, half-up). All math checked i64.

### 7.5 Awards (integer, exactly as 01 §6 / 03 §5)

`time[i] = floor(pool × 30 × weight[i] / 540_000)` (u128). `finish = pool − Σ time`, split equally among
max-score seats. Remainder units go one each in ascending seat order. `award[i] = time[i] + finish share`.
`Σ award = pool` is asserted. A void sets every award to 0 and enables `refund_void`.

### 7.6 Privacy model (what is actually private)

- **Private:** `opening_side` before M0, the next plan (side, target, revision), the armed target, and
  whether you have one at all. These live only in the ephemeral `SeatPlan` with permission
  `is_private = true` and members `[wallet, session_key]` (flags `TX_LOGS | TX_MESSAGE | TX_BALANCES`). No
  plan data is ever written to `Round`, logged with `msg!`, or committed to base.
- **Public:** roster, current sides (revealed when they take effect), scores, ranks, weights, tape, bank events
  (after they fire), awards.
- **Spike S2 must prove from a second identity** (anonymous RPC, another player's token, websocket,
  `getSignaturesForAddress`, `getTransaction`) that plan contents and `submit_plan` arguments are not readable.
  Until it passes, the UI says "sealed on a private validator" and makes no stronger claim.

### 7.7 Session key

The browser generates a keypair per round. `join_round` registers it. TEE auth: the session key signs the
TEE challenge itself (`getAuthToken`), so after the join there are no wallet popups. Storage: memory plus
`sessionStorage` for refresh within the tab. It is round-scoped and worthless after the round.
Gameplay instructions require `signer == seats[seat].session_key`. Money-moving instructions require the
wallet. Spike S3 checks whether an unfunded key can pay ER fees. Fallback: `join_round` moves 0.001 SOL to it.

---

## 8 · Off-chain components

### 8.1 `packages/engine` (pure TypeScript, zero deps)
The same rules as the Rust `rules.rs`: mark procedure, standings with competition ranks, bank evaluation,
boundary application, awards, **thresholds/lines** (§4 of 03), "what if" re-simulation from a public
tape, and the bot policies (trend, contrarian, seeded flipper). **Golden tests:** the canonical fixture must
pass in both Rust and TS. The fixture JSON is the cross-language contract.

### 8.2 `packages/sdk` (TypeScript, web3.js 1.x + Anchor TS 0.32 + MagicBlock SDK 0.20)
Program ID, PDAs, IDL types, account decoders → normalized `RoundView`/`PlanView`, base and TEE
connections (token handling, owner-based routing), tx builders, subscriptions, error mapping, and a **mock
driver** that replays the fixture through the same interface so the UI can be built before devnet works.
The public API is specified in `docs/INTERFACES.md`.

### 8.3 `services/keeper` (Node, TypeScript)
- Watches rounds (base `getProgramAccounts` + tracked delegated rounds) and runs the permissionless lifecycle:
  `lock_and_delegate` when full → `setup_seat` × N → `open_round` → (fallback `tick` if crank stalls) →
  `close_seat` × N → `settle_round` → `finalize`.
- Plays bot seats (policies from `engine`, using only the public `Round`).
- Tiny HTTP API: `GET /health`, `GET /rounds` (cached list), `POST /practice-room` (keeper-hosted prize-0
  room with bots for solo judges), and P1 `POST /claim-tx` (fee-payer co-sign).
- Keys from env/files outside the repo. Logs never include session keys or plan contents.

### 8.4 `apps/web` (UI agent)
Vite + React + TypeScript, Solana wallet adapter, following DESIGN.md. It consumes `@king/engine` and `@king/sdk` only.
It never builds raw program instructions itself.

---

## 9 · End-to-end sequence (P0 demo)

1. `scripts/setup-devnet`: create the test USDC mint, `init_config`, fund the sponsor and keeper.
2. Host creates a room (base). Players open `/join/<code>` and connect a wallet. `join_round` registers the session key.
3. Room full → keeper `lock_and_delegate` (base) → waits for router/ER ownership → `setup_seat` × N → `open_round` (TEE).
4. Players get TEE tokens with their session keys. Opening choice → countdown → M0 → 90 marks by crank.
5. Clients subscribe to `Round` (public) and their own `SeatPlan` (token) on TEE. UI lines come from the engine.
6. M90 → awards fixed (provisional) → keeper closes seats → `settle_round` → commit lands on base → `finalize`.
7. Winner claims on base. The receipt shows the signature on the devnet explorer.

---

## 10 · Validation plan

| Claim | Environment | Pass signal |
|---|---|---|
| Rules = spec | Rust unit + TS vitest on `canonical-round.json` | all 4 endings + checkpoints match in both languages |
| Instruction auth & lifecycle | MagicSVM (Rust, in-process) | wrong signer / wrong window / stale revision / non-crank tick rejected. Full lifecycle passes |
| **S1** crank + oracle on TEE | devnet-tee | `tick` runs ≥ 5×/s from Hydra (or keeper fallback). Marks advance once per second with fresh oracle samples |
| **S2** private plans on TEE | devnet-tee, second identity | plan account + `submit_plan` tx unreadable to others, readable to owner |
| **S3** session-key fee payer | devnet-tee | unfunded keypair can submit ER tx (or fallback funded) |
| **S4** settle path | devnet | commit + undelegate lands. `finalize` + `claim` move test USDC. Σ awards = pool |
| E2E | devnet | 2 humans + 2 bots full round with a real bank event, claim confirmed, signatures logged in PROGRESS |
| UI contract | mock driver | UI runs the M84–M90 fixture on two screens. Only the owner sees their target |

Spikes S1–S4 come **first**. Their results may flip D-decisions (e.g. ephemeral → delegated SeatPlan
scrubbed before undelegation, or crank → keeper ticks). Record every flip in PROGRESS as `[DECISION]`.

---

## 11 · Risks

| Risk | Likelihood | Mitigation |
|---|---|---|
| Public Hydra cranker does not serve TEE | medium | keeper runs the cranker or calls `tick` (`config.keeper`) |
| Ephemeral accounts or permission CPIs misbehave on TEE 2.x | medium | delegated SeatPlan PDAs, zeroed before undelegation (private-counter pattern) |
| SDK 0.20 / Anchor 1.2 compile issues | low–medium | 0.18.x + Anchor 1.0.2 (known-good examples) |
| TEE outage during demo | low | status API check. Practice + labeled fixture replay still demo the mechanic |
| Oracle stall voids rounds | low | 5 s tolerance. Measured feed updates every second |
| Deadline too close for P0 | unknown | cut order: bots → spectator → claim UI polish. Never fake a live result |

---

## 12 · Hackathon cut (22 Dec 13:30 IST, deadline 15:30 IST) · overrides §7 where they differ

| # | Change | Why |
|---|---|---|
| H1 | **Keeper `tick` is the primary path.** `Round.keeper` (copied from `Config.keeper` at create) must sign `tick`. Hydra crank is a stretch goal | Removes the S1 dependency. `tick` output depends only on program state + oracle |
| H2 | **`SeatPlan` = normal PDA** `["plan", round, seat]`, created by `join_round` on base, delegated to the TEE at lock, permission created on the ER, **scrubbed (zeroed) before commit+undelegate** (private-counter pattern). No ephemeral accounts | Lower risk than ER-only accounts on 2.x |
| H3 | **Missing opening choice → that seat starts Flat** (not void). Owner decision Q2 | Demo reliability. Not a random trade |
| H4 | **No `finalize`.** Awards are fixed at M90 in `tick`. `claim` works once `Round` is owned by the program again (phase Ended) | One instruction fewer |
| H5 | **Bots = keeper-owned wallets** that call `join_round` like anyone else. No `add_bot`. Bot rooms may carry a small keeper-funded prize, labeled "bots seated" | Solo-judge demo incl. claim |
| H6 | `join_round` sends **0.005 SOL to the session key** (ER fee payer) plus permission rent to the plan PDA | Removes S3 |
| H7 | Prize mint: **Circle devnet USDC** `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` when the sponsor holds it, else our own 6-decimal test mint (setup script decides). Pools of 1–2 USDC | Owner decision Q3 |
| H8 | Cut: refund_void, fee-sponsored claim, pause/resume, VRF, replay page, rematch | Time |

Instruction set (final for the hackathon): `init_config`, `create_round`, `join_round`, `leave_round`,
`lock_round`, `delegate_plan(seat)`, `delegate_round` (base) · `init_permission(seat)`, `start_round`,
`submit_opening`, `submit_plan`, `tick`, `close_permission(seat)` (scrubs plan), `settle_round`
(commit+undelegate Round + plans) (TEE) · `claim(seat)` (base).

## 13 · Versions (pin in manifests and re-check before changing)

Rust: `anchor-lang 1.2.x`, `anchor-spl 1.2.x`, `ephemeral-rollups-sdk 0.20.x` (features `anchor`,
`access-control`, `crank`), `hydra-api 0.2`. CLI: anchor 1.2.2 (Anchor.toml pins Agave 3.1.10
for `cargo-build-sbf`, platform-tools v1.57), solana-cli 3.0.0. **Verified building on 22 Dec 2026.**
TS: `@magicblock-labs/ephemeral-rollups-sdk 0.20.x`, `@coral-xyz/anchor 0.32.1`, `@solana/web3.js 1.98.x`,
`@solana/spl-token`. Node ≥ 22, pnpm workspaces.
