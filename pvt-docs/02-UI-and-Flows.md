# King · Screen and interaction specification
## v1.0 · Mobile web first · Controls and copy for design handoff

Read **01-Product-and-Rules.md** for game decisions and **03-Architecture-and-QA.md** for authoritative events and fixtures. The companion **King-UX.pdf** gives visual composition. Design each row below as a frame or component variant. Routes are proposed web paths.

## 1 · App structure

The product opens on a playable chart. The persistent mobile navigation outside a match is **Play · History · Rewards · Profile**. Desktop uses the same destinations across the top. Rooms, tutorial, wallet sheets and the arena are focused routes. Keep the visible network badge on every page involving tokens. Show one main action per screen. Deep links must survive wallet handoff and refresh.

| ID and location | Layout in reading order | Primary path and alternatives |
|---|---|---|
| U01 · /play | Wordmark, mode badge, one-line pitch, playable miniature with a real decision, practice and room choices. Signed-in players see resume or a pending receipt above discovery. | Try the finish, Play practice, Join room, Create room. Never require a wallet for the first action. |
| U02 · /learn | Freeze the four-seat example before the final lock. Label Replay. Explain Short in one line. Offer Bank at #1 or Hold. Advance through three official marks. | Show result, “You would have …”, alternate path, full practice. Back returns to the preserved invite. |
| U03 · /rooms | Public sponsored rooms show funded amount, network, region, market rule, occupancy and estimated connection quality. Separate practice invites and code entry. | Join, paste link or code, open details, Watch. Empty list offers practice and sharing. |
| U04 · /create | Practice default. Four or six seats, unlisted link, market, visible bot permission. Only an approved host sees assigned sponsored slots. | Create lobby then Copy invite. Sponsor parameters are read-only. No paid-entry control. |
| U05 · /join/:code | Resolve the room before prompting. Show host, active humans versus bots, mode, actual prize, no entry fee, rules summary and expiry. | Reserve or Watch. An invalid, full, expired, in-progress or completed room leads to an explicit state rather than a blank lobby. |
| U06 · /access | Return URL restricted to this app. Connect sheet, verify message sheet, optional profile setup. Distinguish disconnected, connected and verified. | Continue with wallet, choose another wallet or continue as guest where allowed. Declining is safe. |
| U07 · /room/:id | Room code and share, seat grid, roster check marks, market policy, rewards and rules drawer, network/permissions, reservation timer. | Authorize play, then Ready. Unready or leave before lock. Show exactly who is missing without disclosing their opening choices. |
| U08 · /room/:id/open | Market draw or fixed asset, opening timer, plain direction explanation, common entry notice. | Long or Short, then “Opening choice saved”. Last accepted choice remains highlighted. No Flat. Countdown replaces controls after cutoff. |
| U09 · /match/:id | Live arena as specified below. | Edit next direction and target. Show terminal lock and feed interruptions in place. |
| U10 · /watch/:id | Shared price and leader threat levels, public standings, event strip, match timer, spectator count only if measured. | Copy watch link, join next lobby, view results. No trade buttons or private state. |
| U11 · /result/:id | Finish, personal outcome, time and finish reward breakdown, status, top decisive moment, standings and settlement proof. | Review claim if ready. While settling, offer replay and return to lobby. After receipt, surface rematch. |
| U12 · /replay/:id | Playback bar, official marker timestamps, observed events, optional alternate ending, actual result card pinned. | Replay last move or full match, share, return to result. Missing data disables the alternate ending only. |
| U13 · /rewards | Network, test-token notice, claimable amount, pending and received tabs, one row per receipt. | Select a round, inspect or resume claim. No aggregated Withdraw button. |
| U14 · /rewards/:id | Amount, asset, network, round, receiving wallet, fee payer, status, signature link and recovery actions. | Claim, approve in wallet, inspect progress, View receipt. Wrong wallet shows Switch wallet. |
| U15 · /history | Sponsored, Practice, Voided filters. Date, market, finish / seats, virtual score, bank event, prize status. | Open result or replay. Private history requires login. Local guest history is device-specific. |
| U16 · /me and /p/:handle | Avatar, name, abbreviated wallet privately, stats split by mode, recent matches privately, edit and settings. | Edit, copy profile link, switch wallet. Unpublished profile returns a neutral unavailable page. |
| U17 · /settings | Accessibility, feedback, privacy, handle and avatar, active devices, game permissions, help, sign out. | Revoke grant, clear local practice, request deletion, open issue form. Each destructive action states exactly what remains. |
| U18 · /host | Allowlisted operations only. Assigned prize, vault status, capacity, market list, invite, roster, settlement and refund reference. | Fund via authorized sponsor wallet, verify funding, publish. Before lock cancel if permitted. After lock monitoring only. No manual winner or reroll. |

### Entry states that must be designed

- **New guest** sees a generated identity and a guest badge, never a wallet-shaped balance. Practice examples say “Recorded market” whenever the tape is recorded.
- **Direct invite** shows seat and funding status first. The room remains visible behind the wallet sheet. Reserve for 60 seconds. After wallet return re-resolve state before trying to take the seat. If the hold expired, offer a fresh reservation. Never start a different round automatically.
- **Wallet access** uses three distinct explanations. Login says “Prove you own this wallet. No transfer.” A private connection says “Allow this device to read your game state.” Game approval says “Allow gameplay in this round for up to 10 minutes. No withdrawals.” Clearly identify any transaction, rent and fee payer. Never label a transaction as a login message.
- **Mobile interruption** preserves only the local destination and opaque attempt ID across wallet switches. Restore state from the service. An unsupported browser gets a compatible-wallet option, copy link and guest practice. Do not send a request twice merely because the app resumed.
- **Profile editing** offers a generated unique handle or 3–18 lowercase letters, digits and underscores. Show immediate syntax feedback, confirm uniqueness on save and preserve input on collision. Use twelve preset avatars plus color-independent initials. Default public stats off. A room alias is always visible to participants. No public wallet lookup by default.
- **Safety and privacy** let users hide another alias locally, report a room with its ID, mute feedback, revoke a grant and request removal of off-chain profile data. Warn that public records and saved receipts may persist. Do not put profile editing in a timed match.

## 2 · Arena layout

### Mobile

Design at 390 × 844 CSS pixels, then test 320 × 568 and 430 × 932. Use the safe viewport height, not a fixed canvas. Keep the score, plot, current side, timer and next action visible together. The in-match screen replaces global navigation.

| Order | Region | Required content |
|---|---|---|
| 1 | Score strip | Market ticker, feed state, remaining seconds, room info. Timer follows the authoritative mark. Show “Syncing” instead of zero while waiting on data. |
| 2 | Personal state | Rank out of seats, virtual P&L with sign and unit, exposed side or Flat, accrued time prize marked Est. Group leaders share a crown. Keep the numbers stable in width. |
| 3 | Price plot | Approximately 35–42% of usable height. One current-price trace, up to two target levels, exact prices, last official dot and visible bank marker. No six-line P&L chart. |
| 4 | Standings | Compact rank strip for up to six people. Tapping an eligible rank selects that place. Expand for exact totals. Do not reorder under a finger. Capture the rank at pointer down and reject a stale selection. |
| 5 | Controls | Current exposure and order on one row. Separate “Next in 2s” row, Long / Flat / Short, Bank at #1 and next reachable place, Clear. Feedback lives beside the control. |
| 6 | Footer | Connection and system message. Support safe-area inset. Never cover actions with a toast, chat or wallet popup. |

For short screens collapse expanded standings, shorten supporting copy, keep touch targets at least 44 × 44 CSS pixels and let secondary details scroll. Desktop uses a wide chart with persistent standings on the right and an order tray below. Never change the order semantics between layouts. Landscape phones can use a two-column compact version. No forced rotation.

### Interaction contract

| Player action | Immediate display | Accepted or rejected outcome |
|---|---|---|
| Tap Short while Long | Current still reads Long. The next tile is outlined and says Sending. | Only the round acknowledgment changes the tile to “Queued · Short”. A rejection restores the last accepted tile. |
| Tap a place | Select an ordinal label, e.g. “Bank at #2”. Preview the conditional price using the planned side with everyone else held fixed. | Confirm the queued order. The level can move at activation. A Flat player without a queued side sees “Choose Long or Short first”. |
| Tap Flat | Clear the draft target and preview “Close at next mark boundary”. | Show remaining time. No immediate prize or exposure change. On activation show Flat with score intact. |
| Change or cancel | Replace the complete next plan. Show the latest acknowledged plan underneath until confirmed. | Older acknowledgments never overwrite newer ones. A clear that missed cutoff cannot undo a locked action. |
| Do nothing | Show “Keep Short” or “Stay Flat”. | Current order expires at the end of its interval. No automatic renewal. |
| Target activates | Label the line “Armed · #1” with remaining valid marks. | If no longer eligible say “Already reached · order expired”. An active unreachable line may become reachable if someone banks. |
| Target fills | Stamp “Banked +10¢ · Flat” at the observed dot. Hold for about one second. | Clear any pre-fill reopening plan and say “Next order cleared”. Resume editing for the next boundary if one exists. |
| Final lock | Replace next controls with “Final 3s · choices locked”. Keep the active target and live scores. | Show the final mark before results. Never animate a win ahead of the last mark. |

**Line behavior.** Label the live levels as conditional. A dotted preview may replace the second line during editing and must say “If unchanged”. Use accurate tick precision, even when the market header is rounded. A target can be off-screen, impossible, split by a tie, already met or superseded. Show “Same side · gap fixed”, “Tie here · one more tick”, or distance at an edge instead of inventing a line. When two levels cluster, separate the labels and connect them back to their exact values. Do not let a smooth interpolated chart trigger effects or rewards. On a gap animate one jump to the actual official mark.

**Feedback order.** Feed pause or invalid session outranks fill, fill outranks plan confirmation, and confirmation outranks social activity. Announce bank and exposure change once. Vibration and sound are optional and off by default. Keep a compact event history in the details drawer.

### Screen-reader and keyboard flow

Announce a complete match update with market, remaining time, side, rank, score and nearest pass on user request. Let focus stay on a stable control even as ranks reorder. Keyboard users tab through direction, target and Clear, then confirm with Enter or Space. Escape closes an overlay without canceling an accepted plan. A nonvisual bank notification includes trigger price, new score and Flat status. The lock countdown must have a text equivalent. Do not use sound alone for any warning.

### Visual direction

Use a dark navy arena (#102237), warm gold for the crown (#FFE586), pale blue for the next pass (#A7C5FF) and lime for confirmed actions (#C7FF78). Use near-black text on bright controls. Neutral screens can use warm white (#F6F6F2) with dark ink (#142336). Long and Short get arrow icons and explicit words. Use signs and labels in addition to color. Use a wide geometric display face for the timer and headings, a readable sans for controls and tabular digits for live values. Keep the visual emphasis on the price that changes the leader.

Design focus, hover, active, pressed, sending, queued, locked, rejected, offline and disabled variants. Use keyboard equivalents with visible focus, no global hotkeys when typing, accessible names for place and side, and a text summary beside the chart. Announce ranking changes sparingly. Support reduced motion, scalable text, high contrast and no flashing. Do not read every tick aloud.

## 3 · Results, claim and return

**Result A hierarchy.** “You won by 1¢” then “Banked at $99.94”. Show +10¢ virtual P&L distinct from **24.90 test USDC**. Explain 23.70 finish + 1.20 time. The example is the actual fixture from 03. On B show “Leo passed you by 1¢” and the 1.20 time award. A shared finish shows all co-winners and personal split. If the pool is zero, hide reward controls and explain practice mode. Never hide time pay just because someone lost.

| Receipt condition | Headline and key detail | Action |
|---|---|---|
| Waiting on result | Settling · your estimate can change | Leave safely, view status |
| Eligible | 24.90 test USDC available · no cash value | Review claim |
| Review | Original wallet, Devnet, amount, test mint, fees covered, no app deduction | Claim to wallet |
| Wallet open | Waiting for approval | Return to wallet or dismiss the sheet |
| Declined | Claim still available | Try again after confirming no submission |
| Broadcast | Submitted · checking network | View transaction. No second claim button |
| Confirmed | Confirmed · waiting for finality | Leave safely |
| Finalized | Received · 24.90 test USDC | Copy signature, explorer, return to group |
| Uncertain | Still checking the original transaction | Check status. Do not create a new payment |
| Definitive failure | Prize remains available if unclaimed | Refresh entitlement and retry |
| Different wallet | Claim belongs to the originally seated wallet | Switch wallet. No destination editing |
| Void or zero | State reason, retain match detail | Return to group |

Claims remain visible after dismissal or reinstall once the same wallet signs in. Show amounts trimmed to a sensible display precision with exact token units in Details. Do not render a positive micro-amount as zero. Rewards are outstanding entitlements, never a spendable app balance. A transaction link must use the correct cluster.

**Replay.** Default to the last decisive event with Play, pause, step and a visible “Illustration” or “Recorded match” label. If the player banked, compare holding through the next boundary using the same prices and observed rival actions. Only compare to the bell when it was the last window. Label counterfactual results **What if**. Never recompute a payable amount. Share cards omit wallet, untriggered actions, secret room codes and private links. Share only on explicit user action.

## 4 · Recovery and handoff checks

- **Network loss.** Keep the last official score with age and “Reconnecting · your position may still move”. Disable edits, offer Rejoin and discard unsent taps. Restore from the latest accepted state. A game-wide pause says “Market paused for everyone” and freezes the clock.
- **Account change.** Immediately remove private data and stop signing. Show Watch and Reconnect original wallet. Signing out of the app does not flatten a trade. An active grant needs its own revocation confirmation.
- **Two devices.** Show the second as read-only with Take control. Switch only after the original wallet authorizes replacement. Notify the first device. A control transfer never changes the payout wallet.
- **Support.** The receipt menu offers Copy round ID, Copy public signature and Report issue. No request asks for a seed phrase, session token or full private payload. On service failure keep identifiers accessible.
- **Designer acceptance.** Prototype guest to replay, invite to signed-in ready, last six seconds with queue and bank, a missed cutoff, disconnect and restore, a tied finish, the two endings, pending settlement, wallet refusal and eventual claim. Verify all can be navigated back without losing a claim or firing another command.
