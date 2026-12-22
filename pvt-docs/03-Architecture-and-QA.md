# King · Architecture and verification
## v1.0 · Solana Devnet · Reference design for implementation

Use **01-Product-and-Rules.md** as the game contract and **02-UI-and-Flows.md** as the client contract. This design keeps price selection, scoring, closing orders and entitlements independent of the host, browser and web database. Technology choices and numeric thresholds below are proposed defaults. A deployment must pass the gates at the end.

## 1 · System boundary

Use a responsive React and TypeScript web app, a Node.js API with one worker process, PostgreSQL, a Solana program built in Rust with Anchor, a MagicBlock private execution environment and the sponsored token vault. Split services only if measured load warrants it. Use an immutable shared rules version and identical golden tests for the client preview and program. The preview never decides a fill.

| Boundary | Owns | Must never own |
|---|---|---|
| Browser | Guest practice, input, wallet bridge, restricted session signing, rendering and recovery | Canonical clock, fills, prize amounts, custody |
| API and database | Login, profile, invitations, seat holds, match discovery, rate limits, support | Unsealed sponsored orders or settlement authority |
| Coordinator and indexer | Admission tickets, deployment health, fee sponsorship, monitoring, public projections and transaction reconciliation | Ability to change a locked roster, feed, final price or claimant |
| Solana base layer | Sponsor deposit, immutable configuration, roster and authorizations before delegation, VRF result, finalized outcome, entitlements and claims | Per-tap user experience |
| MagicBlock PER | Private game inputs, official samples, position changes, rank tests, time-share weights and terminal report | Authority to transfer vault funds directly |
| Public stream and replay store | Versioned snapshots, observed positions after reveal, public marks and replay integrity check | Private queue, session material, settlement overrides |

### Round lifecycle

1. Operations creates a versioned room config. Sponsor funds the round vault in a single approved mint. Verify the actual transfer and finality before making a prize visible. Reserve transaction costs separately.
2. The backend issues short seat reservations. The original wallet authorizes the exact game, short-lived device key and immutable payout identity. Check seat capacity and duplicate wallet again on-chain. Ready requires a working private connection. Freeze the roster. Record a non-reusable round ID.
3. Resolve fixed market or request a single VRF draw against the frozen list. Verify callback program, authority, request, round, phase and single consumption. Use unbiased selection. No fallback draw. Delegate only the game state, action authorizations and projections to the selected validator. The vault stays on Solana.
4. Start the automated task, accept sealed opening choices and M0, then process M1 through M90. Publish an ordered stream of public results. Each player reads their own private status directly. An operator page observes health only.
5. At M90 close positions and seal a terminal report. Stop recurring tasks. Commit and undelegate the result using the supported MagicBlock path. Verify the program-owned account, round, expected delegation return, immutable inputs and terminal state on Solana. Reject arbitrary reports supplied by a client.
6. Any caller may request deterministic finalization once the report is available. Create entitlements atomically and mark the result final. An independent worker retries safely. Each wallet claims individually. An indexer may lag without changing eligibility.

### Two state machines

**Game.** Draft → Funded → Open → Locked → MarketReady → Opening → Countdown → Live → Ended → Committing → Settled. A live round may enter Paused and resume once. A pre-lock cancellation or a verified invalid round follows Voiding → Voided. Settled and Voided are mutually exclusive. Practice uses a separate namespace and skips token phases entirely.

**Claim.** No entitlement → Available → Awaiting wallet → Submitted → Confirmed → Finalized. Approval and transaction states are observations. Only an on-chain entitlement and claimed flag determine whether funds can move. Indeterminate attempts enter Reconciling. Failure returns to Available only after a fresh unclaimed read and a definitive failed or expired attempt. A player can win, settle and return days later.

## 2 · Storage model

| Program record | Key and minimum fields | Invariant |
|---|---|---|
| RoundConfig | Unique round ID, version, creator, sponsor, allowed token program and mint, vault, pool in base units, capacity, roster, market list, expiration, phase | Freeze economics and parameters before advertising. Roster freezes at lock. |
| Seat | Round + seat index, original wallet, grant key, expiry, grant generation, control epoch, ready flag | One wallet per round. No editable payout address. |
| Market | Round, draw request ID, feed key and owner, scale, lot quantity, tick size, health policy, source | Same configuration for every seat. Never accept an arbitrary feed account. |
| Live state | Round, recovery epoch, next mark, schedule anchor, last source timestamp, last price, moved flag, sampled tape digest, per-seat score, side and integer time weights | One transition per epoch and mark. Bound every array to six seats and 90 scoring marks. |
| Private seat data | Round + seat, current target, next command, command revision, accepted receipt, last bank marker, expiry | Accessible only to the authorized owner and program under verified permissions. |
| Public projection | Round, sequence, market, status, remaining marks, public scores, shared leaders, leader side, permitted events and estimated amounts | Never serialize pending instructions or untriggered targets into this projection. |
| Terminal report | Round, rule version, roster reference, final scores, weights, valid mark count, moved flag, status, reason, public replay digest | Commit once. A valid paid result requires exactly 90 scoring marks and market movement. |
| Vault and award | Round vault owned by program authority. Round + wallet entitlement with time, finish, total and claimed flag | Amounts and recipients fixed at settlement. Sum of awards equals configured funded pool. |

Store private inputs separately from publicly returned state. Never grant everyone read access to a shared account containing sealed choices. Check permissions before **and after** commit. Remove transient private content through a supported private-state lifecycle before any public return. Inspect transaction history, logs and subscription visibility from another identity. Cleartext instruction arguments on a public transport defeat private storage. No sensitive input in URLs, analytics or backend request logs.

**Who can see the lines.** A table of exact public scores can reveal positions from their slopes. Only future decisions and untriggered targets are secret. Compute personalized levels inside the program using the complete snapshot, including conditional previews for each allowed side. Return the small level table only to its seat owner. The browser selects a preview locally without sending each hover. Publish only observed scores, leader side and public threat levels. The database never needs a private position feed.

**Practice isolation.** Solo runs the same pure transition rules locally. Friends use a server-authoritative practice worker and ordered websocket updates. Guest multiplayer seats use an expiring room credential. The server can see practice inputs. Label this difference. Bots choose directions solely from past marks and their own state, never future replay prices or queued human actions. Use one trend follower, one contrarian and one seeded occasional flipper, repeating with offsets for larger rooms. Include replay seed and rules version. Use separate identifiers and endpoints for practice so no practice record can enter the sponsored settlement path.

**PostgreSQL.** Profiles keyed by wallet and unique normalized handle. Challenges keyed by one-use nonce and expiry. Web sessions keyed by opaque session ID. Rooms by room ID with indexed status, region and capacity. Reservations by round and seat with unique active wallet. Use transaction-level concurrency control and expiry cleanup. Keep invite credentials as protected opaque values. Match summaries keyed by round and wallet. Public events keyed by round and sequence. Rewards indexed by round, wallet and cluster. Claim attempts store attempt ID, signature, status and block-height limit. Never store wallet secrets. A projection rebuild must not resend transactions. Store guest data on device only except temporary multiplayer participation.

## 3 · Access, API and live transport

**Identity.** Use Wallet Standard Sign In With Solana when supported. Otherwise verify a domain-bound, human-readable signed challenge with the same required fields. Bind wallet, requested site, URI, cluster, nonce, issued time and expiration. Expire in five minutes and consume once atomically. Issue a secure HttpOnly same-site app session, rotate after login and invalidate on sign-out. Check origin and enforce CSRF protection for writes. Store no wallet credentials. App login, private RPC authentication, game authorization and prize claim are separate permissions.

**Game authority.** Generate a fresh device signer per round. The wallet authorizes this program and a maximum ten-minute grant. Program checks restrict it further to the exact seat, round, epoch and permitted gameplay commands. Never permit transfer, approve, claim, configuration, funding or delegation changes with a game key. Use protected non-exportable storage where supported, otherwise memory-only with a clear recovery path. Keep private RPC tokens short-lived. Test challenge response and validator attestation against the actual endpoint. A verified game grant does not automatically grant private read access. If device transfer is supported, the original wallet rotates the active controller and private permission together, invalidating the old epoch. Otherwise provide watch-only recovery. Never store reusable plaintext signing keys in web storage.

**Grant lifecycle.** Only admit a player whose grant covers the remaining lobby deadline plus the maximum expected round time and a safety margin. Require at least 210 seconds beyond the lobby deadline. Verify again before locking. Expiry mid-match disables input without changing position or award. Once live, require original-wallet authorization against the current controller record on the executing environment for a takeover. Do not rely solely on a record changed on the base layer while its delegated copy is active. Delete local device credentials on revocation or terminal state.

**Web API.** Proposed operations below define behavior rather than SDK method names. Validate operation ownership server-side. Use a request ID on every write. Do not let the API accept sponsored trade directions.

| Request or subscription | Input | Return or handling |
|---|---|---|
| Create challenge, verify, logout | Wallet, domain-bound signed payload, nonce | Session identity, profile and safe return route. Wrong domain, expired and replayed requests fail. |
| Read/update profile, preferences | Authenticated identity, allowed fields and revision | Public projection or owner-only record, uniqueness conflict, optimistic revision check |
| List, create or resolve room | Visibility, capacity, mode, sponsor assignment or invite | Room phase, roster summary, funding evidence and eligibility. Never expose a bearer invite in telemetry. |
| Reserve, release, ready, resume | Round ID, seat ticket, funding/config reference, device status | Seat and expiration or current authoritative state. Repeated calls return the existing reservation. |
| Build sponsored transaction | Exact action and round, wallet, request ID | Validated transaction with expected program, accounts, mint and fee payer. Never cosign arbitrary client instructions. |
| Public snapshot and subscribe | Round and last sequence | Snapshot followed by ordered events. Duplicate events ignored. Gap forces reload. |
| Read receipt or status | Round, authorized wallet and optional signature | Entitlement, claimed flag, correct cluster and transaction progress |
| Fetch replay | Round and sharing permission | Public tape, version, digest and available alternate-play segment. Mismatch disables replay. |

**Private instructions.** Submit opening choice, replace next plan or clear directly through an authenticated private connection. Each carries round, seat, control epoch, recovery epoch, intended window, monotonically increasing revision, action ID and complete desired state. A plan also references the last observed automatic-exit generation. Reject stale generations to prevent a delayed reopening after a bank. A duplicate ID returns its recorded outcome. Old or wrong-window requests cannot overwrite state. Never trust a browser timestamp. Acknowledgment includes accepted revision, applicable window and reason on rejection. Use the last acknowledged plan after any ambiguous edit.

**Public events.** RoomLocked, MarketSelected, OpeningLocked, MarkApplied, BankFilled, FeedPaused, Resumed, RoundEnded, ResultCommitted, Settled, Voided and ClaimFinalized describe observed transitions. Attach round, rules version, recovery epoch, sequence and effective mark. Report an automatic fill only after execution. Group events from the same sample atomically. Accepted plans and rejection reasons remain private. Keep a public rolling digest of canonical observations. Publish actual per-mark exposures for replay only after completion, with a separate terminal digest if required. Never reveal unused rank choices. Use direct RPC reads to recover when the web stream lags.

**Client recovery.** Disable edits on a lost authenticated channel or missing sequence. Snapshot includes the current mark, deadline, control owner, exposure, active order, latest accepted revision, next plan, live status and receipt reference as permitted. Reconnect with bounded backoff. Discard speculative offline changes. Recover a pending claim from its signature and entitlement even if the game session is gone.

## 4 · Deterministic market engine

### Time and source

Use one scheduled program task per room with all seat accounts available to the same transition. Validate the expected scheduler and task identity. No user-selected prices, client timers or host-signed scoring messages. Schedule checks several times per second when supported. Count **one** official score per scheduled second. The UI may animate more frequently. For the unscored opening anchor, wait at most three seconds for an eligible M0 and otherwise void before any scored play. The task's ability to inspect all protected accounts, reliably schedule and reach its feed on the chosen private validator is a required integration test.

For a conservative whole-second implementation, take M0 in a designated validator clock second. Each next mark has a distinct scheduled second. Accept the first valid scheduled observation in that second whose verified source publication second matches the scheduled second, is strictly newer than the prior consumed observation and is not in the future. Verify clock units against the deployed feed. A price may repeat with a new timestamp. If the deployed feed or clock cannot support this policy, disable sponsored play until another explicitly versioned policy is tested. A host cannot supply a substitute.

For a change at M3, the instruction must be recorded before the validator second scheduled for M3. Use M3 to score the old position, then open the new position at M3. Accept edits for the following window only once the current transition has completed. This prevents using a known price retroactively. A delayed crank cannot extend the deadline. Never use local receipt time as the market time.

Use the verified ER feed account. Check address, program owner, market identity, supported data layout, positive price, configured exponent and tick conversion. The official feed guide warns that the account exponent may be inappropriate. Use the pinned feed-list scale. Never use an old base-layer copy. Normalize once into integer ticks using a published rounding rule, nearest with half up for positive prices. Demo examples use one cent and one virtual SOL. For live SOL use $0.0001 per tick if verified supported, display four decimals for actionable prices and preserve exact score precision. Do not round to cents before comparison. Disable an asset if its normalized price, multiplier or accumulator bounds fail validation.

**Interruption.** If an entire scheduled second lacks a valid sample, freeze after the previous good mark. Do not score a stale interval. Clear exposure, all pending plans and targets, invalidate old epochs and preserve scores, weights and remaining count. On the first outage allow at most 15 seconds total to recover, including a three-second common re-entry period. Start from a fresh unscored anchor. Resume at the next missing logical mark one second later. Re-entry allows Long, Short or Flat, no rank order. No response means Flat. Subsequent boundaries stay at the original logical multiples of three. No credit for the price gap. A second interruption, failed recovery or an unavailable opening anchor after its grace period voids the round. If scheduling itself stops, a permissionless timeout path may record the objectively missed deadline but never choose a replacement price. A nonresponsive validator requires recovery of the delegated state. Never unlock the vault by web timeout alone.

### Order of operations for each official mark

1. Verify phase, round, epoch, scheduled invocation, market and next mark. Idempotently reject repeats. Record the accepted sample.
2. For each player add the signed position held over the interval times the common price change to cumulative P&L. Long is +1, Flat 0 and Short −1 in normalized units. Score includes all closed and open gains. A close adds no second payment.
3. Compute all standings from this single snapshot. Determine the highest score and all co-leaders. Accrue time weights using the exposure **before** any closing order.
4. Evaluate every active rank order simultaneously. Require positive P&L and fewer than k opponents with score at least the player's score. Set all triggered sides Flat together. Clear their queued plans, increment their exit generations and invalidate in-flight older commands. Mark the trigger at the observed price. No cascade at the same price.
5. At M90 freeze the result and stop. Otherwise at each multiple of three expire old targets, then apply remaining sealed direction changes simultaneously. No input preserves the post-fill side. Activate only valid higher-place targets on non-flat positions, dropping a target already secured. A new order can fire only on subsequent marks. Each is valid for three marks including the closing boundary.
6. Recompute levels and publish the completed transition. Increment the logical mark once. The last edit cutoff is M87. Show final results only after M90.

The earlier simulation measured automatic closes before interval end. This implementation also honors a qualifying close on the boundary to avoid missed orders. It cancels old queued re-entry. Earlier aggregate simulation rates are directional evidence only.

### Conditional threshold and tied places

For an exposed player consider favorable price distance in whole ticks. For each opponent use the current score gap, opponent minus player. A negative gap is already passed. A nonnegative gap against the same side cannot be overcome while both sides hold. Against Flat the first strict pass needs gap + 1 favorable ticks. Against the opposite side it needs floor(gap / 2) + 1. For k in a room of N, sort those N−1 distances and take the (N−k)th smallest, counting from one with already-passed distances at zero. Require enough additional ticks for strictly positive P&L to display an executable Bank threshold. A plain next-pass preview can omit that profit floor only if labeled as a pass. Check the price domain, hide impossible or out-of-bounds levels and recompute after each transition.

For a leader, compare each opponent's projected score to the leader's in both price directions. Show the closest first tie or overtaking threshold with the correct label. A flat leader can be attacked from either direction. Never imply solitary leadership while tied. No preview is settlement evidence.

## 5 · Accounting and custody

Use integer token base units. With at most six players a weight of 60 divides evenly among all possible leader counts. For each mark, if the highest P&L is positive, let L include all tied leaders. Give each exposed member 60 / L units and each Flat member zero. Across a round total weights cannot exceed 5,400. Using wide checked arithmetic, each time award is the floor of pool × 30 × player weight divided by 540,000. The finish pool is the original pool minus the sum of all rounded time awards. Split it equally among the maximum-score wallets. Assign any last indivisible base units in ascending immutable seat order, at most one per recipient. Seat order never affects the rank or champion list.

**Claim flow.** Read the finalized award, verify original wallet and network, build a constrained transaction and present exact amount and destination. Require the original wallet signature. Atomically create the correct associated token account if needed, verify wallet, mint and token program, set the claimed flag and transfer the exact award from the program-owned vault. A failed transaction leaves the award intact. The app's fee payer covers approved network fees and account rent separately. Restrict fee sponsorship by action, programs, instruction data, compute budget, amounts, accounts and rate limits. Do not rely on a web flag for duplicate prevention.

Save the signature and validity bound before awaiting confirmation where possible. On RPC timeout recheck signature status and the entitlement on a healthy RPC. Rebroadcast the same signed transaction while valid if appropriate. Construct a new transaction only after definitive failure or expiry and an unclaimed read. A previously claimed award resolves to its receipt. Confirmed and finalized are different screens. Never require the game session to access a prize. No sweep of outstanding positive balances. Close vault state only after every award is satisfied, keeping a durable receipt or tombstone.

**Sponsor recovery.** Before lock, funding may return only through a cancellation that prevents future play. After lock, require an authenticated returned terminal void report, or a provable initialization timeout before delegation with no start possible. Invalidate the round before refunding once to the original sponsor account. A delayed commit, lost indexer or disputed result is a pending incident. Reconcile delegation and chain state, preserve the vault and show an incident ID. Do not issue a second payment or mark the match void merely because an RPC did not respond.

## 6 · Full reproducible test round

This synthetic fixture uses integer cents, an opening price of $100.00, a 30,000,000-unit pool with six decimals, four participants and no fees. The base fixture supplies the match balances in the visual guide. Room codes and abbreviated wallet addresses are illustrative. A real devnet match uses its actual marks.

For marks 0, 3, 6, …, 87 add the following signed cent offsets to $100.00 in order.

> 0, 2, −1, 3, −3, 0, 4, 1, −1, −4, 2, 3, 5, 4, 6, −3, −4, −2, 0, −1, 2, 6, 3, 0, −3, 3, 0, 2, 0, 0

Interpolate the two internal marks of each three-second span at one third and two thirds, rounding to the nearest whole cent. M88 is $99.96, M89 is $99.94, M90 is $99.97 in A or $99.90 in B. Use the following effective sides starting at M0, M3, …, M87. Each letter covers the next three price changes. L means Long, S Short and F Flat. Spaces only separate groups of five. Your #1 order activates at M87 and overrides the final interval after its fill. No other rank order is armed.

| Seat | Windows 1–5 | 6–10 | 11–15 | 16–20 | 21–25 | 26–30 |
|---|---|---|---|---|---|---|
| Kai | SSFFS | SSSLL | LLSFF | LLSFF | FFFLL | SSSLL |
| Mia | LLSSL | LLFFF | FFFLF | FFLLS | LLSLL | LLLFF |
| You | SSSSS | SSSSS | SLFLS | SSSSS | SSSSS | FLLSS |
| Leo | SLLLL | FFFFL | FSSSS | SLLSS | SFFLS | SLLSS |

Score vectors below use Kai, Mia, You, Leo. All prize vectors use test USDC in the same order.

| Check | Expected |
|---|---|
| M30 / M60 | Scores in cents [2, 5, −2, 2] / [5, 5, 5, 11] |
| M87 | Scores [11, 9, 4, 1]. Time rewards [1.10, 2.75, 1.10, 1.25]. |
| M88 / M89 | Scores [7, 9, 8, 5] / [5, 9, 10, 7]. Your order banks on M89. |
| A, bank | Scores [8, 9, 10, 4]. Awards [1.10, 2.75, 24.90, 1.25]. |
| A, hold | Scores [8, 9, 7, 4]. Awards [1.10, 26.45, 1.20, 1.25]. |
| B, bank | Scores [1, 9, 10, 11]. Awards [1.10, 2.75, 1.20, 24.95]. |
| B, hold | Scores [1, 9, 14, 11]. Awards [1.10, 2.75, 24.90, 1.25]. |

## 7 · Integration gates and release checks

**Delivery split.** The UI owner implements U01–U18 against the fixture, the public snapshot and private plan receipts. The program owner verifies private scheduling, deterministic scoring, terminal commit and claims. Freeze shared identifiers and order semantics before work diverges. First joint checkpoint is the same M87–M90 sequence on two screens with different identities, only one of which may see the active target. Second is a real devnet receipt reconciled after a refresh.

**Build order.** First prove an authenticated private action, a scheduled read of a fresh feed on the same validator, a public projection and a verifiable commit to Solana. In parallel the UI can use the deterministic fixture. Then complete practice, lobby, queue, live room and recovery. Only after custody and failure-path tests enable funded Devnet play. Add more markets with VRF last. A degraded build can offer practice and a clearly marked replay. Do not expose a funded mode with silent local scoring.

| Test | Blocking expectation |
|---|---|
| Identity | Replayed nonce, wrong domain, wrong wallet, expired session and revoked grant all fail. A game key cannot claim or change configuration. |
| Roster | Concurrent joins never double-fill a seat. Missing human opener cancels. Once locked, host departure has no effect. |
| Privacy | Another player, anonymous RPC, websocket, transaction history, backend logs and replay cannot read future intentions. Validate visibility before and after undelegation. |
| Timing | Check just-before and just-after boundary, reordered acknowledgments, lost clear, repeated scheduled task and late draft after bank. No double mark or retroactive fill. |
| Scoring | Both canonical endings match. Same-side gaps, tied first, tied cutoff, two simultaneous banks, negative winner, jump through target and zero-price rejection pass. |
| Market integrity | Reject wrong owner, wrong feed, stale publication, wrong scale and malformed samples. Fresh unchanged prices count. Entirely flat tape voids. Pause, re-anchor and second-failure void work. |
| Claims | Two simultaneous claims produce one transfer. Verify wrong mint, alternate recipient, missing account, declined signature, expired blockhash, fee outage and recovery on another device. |
| Liveness | Kill browser, host, stream, indexer and worker separately. Seats recover from snapshot. A pending commit cannot trigger refund. Restarting a worker does not duplicate settlement. |
| Accounting | Sum of awards equals funded pool for every settled case. Void returns funding once. Claimed plus outstanding equals allocated. Test one-unit dust, all-tie and partial claims. |
| Usability | Test 320px phone, wallet return, text enlargement, reduced motion, screen reader, packet loss and keyboard. A player can distinguish actual exposure, queued plan, virtual P&L and claimable funds. |

Track clock drift, mark age, gaps, accepted-plan latency, rejected command reasons, permission failures, task health, pending commit age, claimed versus outstanding units and sponsor fee balance. Alert on stale rounds and any accounting discrepancy. Disable new sponsored starts on unhealthy dependencies. Preserve reads and existing claim recovery. Exclude raw secrets, unexecuted plans and personal wallet data from product analytics. Measure guest completion, first correct bank explanation, voluntary rematch and claim completion separately.

### Primary implementation references

- [MagicBlock private rollup quickstart](https://docs.magicblock.gg/pages/private-ephemeral-rollups-pers/how-to-guide/quickstart) and [authorization](https://docs.magicblock.gg/pages/tools/tee/authorization). The reviewed quickstart calls for SDK 0.18.x with access control on public TEE endpoints running validator 1.1.1. Confirm the actual endpoint before locking dependencies.
- [Oracle integration](https://docs.magicblock.gg/pages/tools/oracle/implementation), [price feed overview](https://docs.magicblock.gg/pages/tools/oracle/introduction), [scheduled instructions](https://docs.magicblock.gg/pages/tools/crank/introduction), [session keys](https://docs.magicblock.gg/pages/tools/session-keys/introduction) and [VRF](https://docs.magicblock.gg/pages/verifiable-randomness-functions-vrfs/introduction/solana-vrf). Individual product support does not verify the complete combination.
- [Sign In With Solana](https://github.com/phantom/sign-in-with-solana), [token accounts](https://solana.com/developers/docs/tokens/basics/create-token-account), [fee sponsorship](https://solana.com/developers/cookbook/transactions/fee-sponsorship), [transaction expiry](https://solana.com/developers/cookbook/transactions/confirmation) and [Circle token addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses). Verify cluster, mint, decimals and active token program at deployment.
