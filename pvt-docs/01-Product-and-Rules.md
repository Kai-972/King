# King
## Product and game rules · v1.0 · 22 December 2026

**Trade the leaderboard.** Six players trade one live chart for 90 seconds. Tap a rank to close your position automatically when you take that place in profit. The highest final P&L wins. Banking preserves a score but cannot protect a rank.

This is the implementation baseline. It supersedes the earlier research memo wherever rules differ. **01** owns behavior, **02** owns screens and interaction, **03** owns enforcement and acceptance tests. The visual guide illustrates the same four-player example used in all three. The files describe a design. They do not certify a deployed game.

### Product decisions

| Question | v1 decision |
|---|---|
| Who plays first? | Friends and Solana communities joining from a shared link. One host can start a four-person practice room. A solo visitor gets the same decisions immediately against labeled bots. |
| What is the memorable move? | See the price that would put you first. Queue **Bank at #1**. Watch the trade close, then discover whether exiting helped. |
| What counts as winning? | Highest total P&L at the bell. No elimination. Leading while exposed and profitable earns a separate time reward. |
| Where does value come from? | A sponsor prefunds one fixed prize per sponsored round. Entry is free. Positions are simulated. The Blitz build uses **Solana Devnet test USDC with no cash value**. |
| What keeps people playing? | A result that explains one consequential decision, an instant comparison with holding and a one-tap rematch invitation. New sponsored rounds require fresh funding and consent. |
| What stays out? | No deposits, player stakes, real leveraged orders, cash conversion, withdrawal address field, power-ups, shop, chat, referrals or global paid rankings. No price changes invented by the game. |

### 1 · Player journeys

**First visit.** Start with the interactive final three seconds in section 5. Let the visitor choose Bank or Hold without a wallet. Replay at teaching speed, explain the actual result in one sentence and offer the alternate ending. Allow Skip. Then offer a full 90-second practice round or return to the invite that brought them here. Never force a tutorial over an invited lobby.

**Returning visit.** In priority order, resume a live seat, continue the incoming invite, show a claimable or processing prize, then show Play. A visitor who changes wallets sees only data belonging to the selected identity. No full-screen promotion blocks recovery.

**Guest.** A random local guest ID, generated alias and preset avatar are enough for solo practice, invite practice and spectating. Solo works locally on a labeled replay if no feed is available. Store up to 20 local practice summaries. Clearing site data loses them. Guests cannot reserve sponsored seats, claim or appear as verified winners.

**Sign up and sign in are one flow.** Connect a supported Solana wallet, then sign a single-use login message. Connecting alone proves nothing. Explain the domain and purpose. On first verified sign-in create a profile with generated defaults. Handle and avatar editing are optional. Preserve the invite and offer to copy the guest alias and avatar once. Keep past guest scores local. Never merge verified histories across wallets. No passwords, email, recovery phrases or private key entry.

**Profile.** The private view shows alias, unique handle, preset avatar, abbreviated wallet with copy, network, settled starts, solo wins, shared wins, best finish, qualifying crown seconds, rewards and match history. Split practice, sponsored and voids. Only settled sponsored rounds count toward verified stats. Shared wins are separate, never double counted. Qualifying seconds count whole marked seconds with a positive score and an open position while leading, including ties. Prize share can be smaller. Avoid combining raw P&L across assets. Public profiles show alias, avatar and opted-in aggregate stats only. Explain that public chain records remain visible. Handle policy, privacy and session controls are in 02.

**Host.** Anyone can host a practice invite. Operations assigns a funded round to an approved sponsor host for the devnet event. Host chooses capacity and visibility before opening. Hosts can play using a normal seat. After lock they have no special powers over prices, orders, timers or payouts. Practice host departure transfers controls to the longest-present human, then closes an empty room. Sponsored rooms run automatically even if the host disconnects.

**Spectator.** Read-only, no wallet. See public standings, leader, clock, feed health and observed passes. Never show a private queue or a fictitious personalized target. Reserve interest in the next room without displacing a seated player. Private invites are unlisted. Possession of a link permits viewing subject to room policy. A private link cannot make chain data secret.

### 2 · Three playable modes

| Mode | Admission and start | Result |
|---|---|---|
| Solo | Guest plus three labeled bots. Tutorial is a separate short replay. Full practice uses live prices when available or an explicit recorded tape. | Local record, no rewards. |
| Friends | Unlisted link, four or six seats. Guests allowed. At least one human. Host may visibly fill vacant seats with bots before everyone readies. | Shared practice result, no prize. |
| Sponsored | Six humans in a public room or four or six humans by sponsor invite. One wallet per seat. No bots or late entrants. Exact test prize must already be funded. | Verified round, individual prize entitlements and claim receipts. |

Use 30 test USDC as the sample sponsored pool. Wait for actual funding before advertising it. No queue silently downgrades to practice. Public matchmaking fills one listed room at a time per region and capacity. Show seat count and elapsed time. After 20 seconds offer Share, Stay or Practice. Practice releases the current reservation after confirmation. No invented wait estimates or player counts.

### 3 · From lobby to bell

| Stage | Player experience | Rule and recovery |
|---|---|---|
| Reserve | Inspect mode, seat count, prize, network, market policy and rules before joining. | Hold a seat for 60 seconds for authorization. Expiry frees it. Reopening the same link returns the same reservation while valid. |
| Ready | Accept rules and authorize a short-lived game session. Display the wallet prompts separately from login. | Verify the grant and private connection before Ready. Players may unready or leave before lock. A roster change removes stale reservations. Announced prize or rule changes require a new room. |
| Lock | Full roster ready. Show “Preparing match”. | Lock automatically. No more join, kick, restart or host cancel. Sponsored lobby expires unfilled after 5 minutes. Practice lobby expires after 15 minutes idle. |
| Market | SOL/USD by default. With a verified multi-feed deployment, draw one market by MagicBlock VRF from a frozen healthy list after roster lock. | Show eligible list before Ready. No redraws, random scoring or surprise assets. Failure to initialize within 30 seconds voids the start. Single-feed rooms skip VRF. |
| Opening | Eight seconds to choose Long or Short privately. An accepted choice displays a check. | No Flat or rank order at opening. Last acknowledged choice before cutoff wins. Missing human choice cancels the start for everyone. No random auto-trade. |
| Countdown | Three seconds locked. Show the common opening price only once recorded. | A fresh shared mark M0 starts the clock. Nobody earns a reward at M0. If M0 is unavailable, cancel the opening and void the start. |
| Trading | Thirty windows of three scoring seconds. Each second marks all players together. | The clock counts 90 valid samples. Direction changes apply together every third mark. A late command cannot slip into a different window. |
| Bell | Freeze totals, reveal result and explain decisive trade. | M90 scores and closes everyone. Final standings are provisional until settlement. A device can leave now and return later. |
| Rematch | Preserve the group and preferences. | Always a new round ID, score, grant, opening choice and prize approval. If no new funded pool exists, offer clearly labeled practice. |

A single account can have one active seat. Spectating does not take a seat. A repeated no-show enters a short queue cooldown after two missed openings in ten minutes. Infrastructure failures do not count. A wallet is an identity signal and does not prove a unique human.

### 4 · The trading contract

**One unit of exposure.** In the SOL room every position represents one virtual SOL. Start at zero P&L. A move from $100.00 to $100.03 gives the long +3¢, the short −3¢ and Flat zero. On a flip, keep everything earned and change exposure for the next price move. No leverage slider, fees, spread, bankruptcy or liquidation. Equal starting exposure makes scores comparable. Configure the exact quantity and tick size per additional market before listing it.

**Two time horizons.** The current side is locked. The player edits one private instruction for the next three seconds. A tap on Long, Short or Flat replaces the queued side. Tapping a higher rank attaches a one-window automatic exit. If no side was selected, use the current exposed side. Flat must choose a side first. Selecting Flat clears the draft target. Changing direction clears the previous draft target so it cannot move to a different trade silently. A second tap on the selected target removes it. Clear removes the entire next instruction. Show the server-confirmed choice, the pending edit and the cutoff separately.

**No input** keeps the current side, including Flat. A target never renews automatically. If the current order banks, clear any already queued reopening instruction and show why. A fresh choice after the fill can re-enter at the next boundary. The final three seconds are visibly locked. There is no next window to queue. Explain this one window beforehand.

**Banking.** An order targets a place, independent of who holds it. At activation discard an already achieved or invalid target. On each of the next three official marks, including the boundary, bank only if P&L is strictly positive and the place is secured. Score that second first. Bank at the observed price, go Flat and freeze the score. Banking preserves neither rank nor future crown pay. A target that never qualifies expires. A crossing between official marks, or a chart animation through a level, has no effect.

**Ties.** Display competition rank, one plus the number strictly ahead. Equal scores share the same place, giving ranks 1, 1, 3. A target of k requires at most k−1 other players with scores greater than or equal to yours. A tie spilling beyond the target does not trigger. Two tied leaders can both be securely top two. A tied leader may arm #1 to seek sole first. Do not decide a scoring tie by wallet, ping or who clicked first.

**The lines.** Show what price would qualify with current positions unchanged. The binding order is the place. An opponent going Flat can move the line without a price tick. Draw a gold first-place line and at most one smaller pass line. A manual target replaces the smaller line. If the lines coincide, merge them. Never promise a fill at the preview price. A same-side player above you can block a place. In that case give a reason and the actual reachable place. A leader gets a warning at the nearest price that would take away sole first, distinguishing a tie from a loss. A flat leader may have threats in both directions.

### 5 · Canonical ending for onboarding, UI and QA

A four-person SOL invite has a 30 test USDC pool. With six seconds left you queue Short and Bank at #1. With three seconds left the order activates. Prices below are illustrative. The two endings share the same first 89 marks. The teaching example formats the exact cent values in two decimals. Live prices show every significant tick.

| Mark | SOL | Kai | Mia | You | Leo | What the player should understand |
|---|---:|---:|---:|---:|---:|---|
| 87 | $100.00 | +11¢ long | +9¢ flat | +4¢ short | +1¢ short | Third. Second at $99.96, sole first at $99.94. |
| 88 | $99.96 | +7¢ | +9¢ | +8¢ | +5¢ | You pass Kai. Mia leads. At $99.95 you would only tie her. |
| 89 | $99.94 | +5¢ | +9¢ | **+10¢** | +7¢ | First. Earn this second, bank and go Flat. |
| 90 A | $99.97 | +8¢ | +9¢ | **+10¢** | +4¢ | You win by 1¢. Holding would have scored +7¢. |
| 90 B | $99.90 | +1¢ | +9¢ | +10¢ | **+11¢** | Leo wins by 1¢. Holding would have scored +14¢. |

In the tutorial pause before activation to let the visitor decide. Use the same first 89 prices, hold every rival's actions fixed and vary only the chosen order. In the regular game keep the clock running. Replays label hypothetical outcomes and never change a real result.

### 6 · Payout, claim and cash-out

| Intent | Action | Effect |
|---|---|---|
| Stop exposure manually | Queue Flat | Close at the next boundary. Marked P&L can still change before then. |
| Protect a pass | Bank at #k | Close automatically at a qualifying official mark. No tokens move. |
| Leave early | Leave view | Exposure and accepted commands continue. A seat cannot be sold, replaced or cashed out mid-round. |
| Receive a settled prize | Claim to wallet | Transfer the full entitlement for that round from its vault to the original wallet's token account. |
| Convert to a bank balance | Unavailable | Test USDC has no cash value. No fiat withdrawal or swap screen. |

**Distribution.** At least 70% is reserved for the final winner group. Allocate at most 30% across the 90 seconds. A 30 test USDC pool can release 0.10 per second. Split each slice among everyone tied for first, then credit only the shares of positive, non-flat leaders. An exposed leader tied with a flat leader earns 0.05. The remaining 0.05 returns to the finish pool. An active tied leader never receives the flat player's unused portion. All unearned time pay goes to the finish pool. Tied champions split that pool. No bonus for repeated crossings. A moving round may have a negative winning score. An entirely unchanged market voids the round.

**Example A.** The full trajectory in 03 yields 6.30 total time rewards and 23.70 for the finish. Your 1.20 time reward plus 23.70 equals **24.90 test USDC**. Mia receives 2.75, Kai 1.10 and Leo 1.25. Your +10¢ virtual score never gets added to the transfer. In B you still receive 1.20 and Leo receives 24.95.

**Cash-out after a future mainnet launch.** The intended withdrawal boundary remains the original Solana wallet. A real sponsored USDC payout would require a separately reviewed and funded mainnet deployment. Never migrate test entitlements into real awards. Never treat test balances as money owed. No bank account, exchange or off-ramp is part of this product.

**Receipt.** Show provisional, settling, claimable, submitted, confirmed and finalized as distinct conditions. Pay the original wallet only. The operator covers approved transaction fees and token-account creation in the demo. If sponsorship fails, keep the claim available. Never silently charge the player. One claim per wallet and round. No partial or combined claims in v1. No in-app custodial balance. The prize page totals verified outstanding receipts by network and mint. A settled entitlement does not expire in v1.

### 7 · Failures and release boundaries

- **Player offline.** Keep executing accepted instructions. On return load an authoritative snapshot and outstanding receipts. Do not replay offline taps or pause everyone. A lost session can be replaced by the same original wallet where supported, otherwise enter watch-only mode. Explain the risk before Ready.
- **Shared feed interruption.** Freeze the whole room at the last good score. Clear orders and drafts. Flatten without another price move. Resume from a fresh price anchor after a common three-second choice period. A player who does nothing stays Flat. Keep earned time pay and remaining mark count. A missing mark is never invented. Void if recovery fails within 15 seconds or a second interruption occurs. See 03 for scheduling.
- **Void.** No prizes or competitive stats. Return the unused funded pool to its recorded sponsor only after a verified terminal void. Show the reason, refund status to the sponsor and a new-room option. A slow settlement is not a void.
- **Market launch.** Test with real participants before claiming retention. Measure second voluntary rounds, comprehension of Bank versus Claim and eventual claim success. A commercial pilot would sell sponsored sessions with a separate host fee. Mainnet funds, eligibility, abuse prevention, applicable jurisdictional review, incident response and independent program review are separate launch decisions. Do not implement a paid-entry switch in this build.

### 8 · Scope checkpoint

The first complete slice is one invited group, the real chart, private choices, a verifiable overtake, a settled test prize, wallet receipt and rematch. The demo must also work for a single judge through the labeled teaching replay. If the underlying private validator cannot support a feature, keep the affected mode disabled with a clear explanation. Never replace a missing live outcome with a recording and label it live.
