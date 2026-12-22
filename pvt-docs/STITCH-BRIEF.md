# King · Stitch project brief

Create a high-fidelity, interactive web application design for **King**, a competitive, real-time trading game. This brief is the product and interaction context for your design canvas. Import **DESIGN.md** as the visual system. If import is unavailable, use it as project context. Do not code a backend, blockchain integration or real wallet connection at this stage.

## Creative direction

Make the interface distinctive enough to recognize from a single screenshot. The desired aesthetic is contemporary sports editorial and premium consumer software with playful geometric accents. Use warm ivory paper (#F7F4ED), jet ink (#171412), blush pink (#F5A6CB) and vivid orange (#FF8749), with the primary visual hierarchy in black. Think a sophisticated sporting event scorecard with a clean live chart in the center. The pink and orange geometry creates personality without dominating the interface. Use the darker pink and orange ink variants in DESIGN.md for thin lines and text.

Minimalism is essential. Avoid dark blue sci-fi themes, cosmic visuals, neon, glass effects, purple gradients, heavy card walls, stock finance imagery, gambling aesthetics and generic exchange terminals. Use flat colors, original geometric accents, strong typographic composition and a small number of purposeful controls. The **chart and rank levels are the game**.

Design the live arena as the visual flagship. Build a cohesive design system and reusable component variants around it. Use informative content rather than filler.

## What the game does

Six people trade one live market for 90 seconds. Four-person invite rooms are also supported. Everyone starts with equal fixed virtual exposure. Players choose Long, Short or Flat for the next three-second decision window. Each shared price mark updates standings once per second. The highest cumulative virtual P&L at the bell wins.

The main innovation is a **rank order**. A trader can attach “Bank at #1” or another higher place to their next decision. The chart displays conditional price levels at which that place would be reached. On an official mark, a valid order automatically closes the position when the rank is secured and P&L is positive. The player becomes Flat and their score stops changing until they trade again. Other players keep trading and may pass the banked score. Rank targets change when rivals change their positions. A tie that fails to secure a place does not trigger a bank.

- A virtual trade can close without paying out money.
- Time rewards accumulate only when the player leads with positive P&L and a non-flat exposure.
- Sponsored rewards use a prefunded 30 test USDC pool in the example. At least 70% goes to final winners, and up to 30% to qualifying time. Unused time allocation goes to final winners.
- The demo is on Solana Devnet. Test USDC has no cash value. Prize entry is free. Actual token transfers occur only after settlement to the originally seated wallet.
- MagicBlock manages rapidly changing game state, hidden future decisions, regular scoring and settlement. A verified multiple-market room can use VRF to select the market after seating. Single-market rooms show SOL/USD without a draw.
- No battle armies, leverage slider, invented market shocks, randomized bonuses, eliminations, pay-to-win purchases, deposits, paid entry or order book.

The user must comprehend the game simply by looking at the chart and the changing ranks.

## Design and prototype sequence

Create the following screens as linked artboards, in the listed stages. Start with stage 1 so the distinctive trading UI can be evaluated before expanding the rest. Use the same component library and palette across all stages. Keep state names in the canvas or export filenames instead of placing design instructions on the rendered UI.

Desktop frames should be approximately 1440 × 900 and mobile frames approximately 390 × 844. For every primary screen, produce a mobile counterpart. Make 320px and large-text states usable. Use actual copy and numbers from the fixture below.

### Stage 1 · The product's defining three screens

**1. Live match (both breakpoints).** This is the flagship design. Show the exact fixture at six seconds remaining with Short active and an optional Bank at #1 plan for the final window. A large, well-spaced price chart takes center stage, with a slim right rail of standings on desktop. Orange and pink horizontal rank target lines provide the unique graphical identity. On mobile the standings and order controls are directly below the chart. Include the match timer, place, virtual P&L, current side, estimated time reward and next-window cutoff. Show one clear next action. Create a variant with the order selected and another with a pending acknowledgment.

**2. First visit (Play).** Create an editorial landing composition that feels like the entrance to a playable sports event. Use an oversized, tactile headline, “Trade the leaderboard”, a short supporting line and a working miniature of the final-three-second chart. Include “Try the finish” and visible routes to practice, join and create a room. A small original pink/orange geometric brand motif can sit in the heading area, without occupying the chart. Login is optional for the first interaction. Below the hero, show only useful current room options and a concise explanation of the three-second decision if needed. No invented testimonials or inflated metrics.

**3. Result (victory and loss).** Create a beautiful, restrained, poster-like finish with very large rank and score-margin typography. Use orange and pink in one simple graphic stamp or oversized ordinal. Show the actual outcome, how banking mattered, a separate prize breakdown, and replay/rematch. The fixture's reversal variant wins by 1¢. The continuation variant loses by 1¢ even after banking. Both should feel like legitimate game results, never a fake victory or an invitation to Chase Losses.

Generate and compare two compositions of the live arena within the same identity. One should be especially spacious and typographic, the other a compact match scorecard for competitive play. Maintain the same controls, color semantics and data in both. Choose the clearer arena as the component foundation.

### Stage 2 · Guest-to-match flow

| Frame / route | Purpose and visible information | Main action |
|---|---|---|
| U01 · Play | Interactive miniature; one-click solo practice; returning player's resume or outstanding receipt above room discovery. | Try the finish |
| U02 · Learn | Recorded teaching scenario. Explain that Short earns score as the price falls. Show the two rank lines. Pause until a Bank or Hold choice, then play three marks. | Bank at #1 or Hold my short |
| U03 · Rooms | Sponsored public rooms and practice invites. Show measured occupancy, prize, capacity, region, market and exact room state. Empty state supports practice or sharing. | Join room or Watch |
| U04 · Create | Practice is the default. Four/six players, fixed market, invite visibility and permission to fill vacant seats with labeled bots. Approved sponsor host sees assigned funded round. | Create room |
| U05 · Invite | Show host, seats, readiness, mode, funded prize, free entry, rules, expiry and Devnet label before wallet. The sample invite has 3 of 4 seats. | Reserve seat or Watch |
| U06 · Wallet access | Connect, verify ownership through signed message, optionally choose handle/avatar. Preserve invitation while the wallet is open. Guest practice remains available. | Sign in with wallet |
| U07 · Lobby | Four or six seat slots; host and each readiness status; share invite; inspect market and reward; authorize one game session and only then Ready. | Authorize play, then Ready |
| U08 · Opening | If supported, the single verified market draw. Otherwise fixed SOL/USD. Eight seconds for opening Long or Short privately. Confirm saved choice, then lock and three-second countdown. No Flat at opening. | Choose Long or Short |
| U09 · Live | The flagship arena with all state variants below. | Queue direction and Bank target |
| U10 · Watch | Read-only chart, public scores, time, leader and observed pass events. No private targets or controls. | Join next room |

Build a clickable flow from Play → Learn → Result, and another from Invite → Wallet → Lobby → Opening → Live → Result. Keep login, read access and game permission separate. Explain the signature purpose and whether funds move. In the prototype, simulate wallet approval in a clearly labeled sheet. Never collect a private key, seed phrase or real wallet authorization.

### Stage 3 · Retention and user account

| Frame / route | Purpose and visible information | Main action |
|---|---|---|
| U11 · Result | Final/shared/void result, virtual score, settlement status, prize breakdown, standings, best moment and rematch. | Review claim or Replay |
| U12 · Replay | Actual official marks, timeline and bank event. Compare one final-window hold with the real choice, clearly labeling a hypothetical. | Play replay or Try alternate |
| U13 · Rewards | Claimable, pending and received records per round. Outstanding test-token entitlements only. | Open receipt |
| U14 · Receipt | Exact test amount, cluster, original wallet, sponsored fee, transaction reference and submitted/confirmed/finalized status. | Claim to wallet or View receipt |
| U15 · History | Sponsored, Practice and Voided filters; date, rank, score, bank event and prize status. | Open match |
| U16 · Profile | Original geometric avatar, handle, private abbreviated wallet, settled starts, solo/shared wins, best finish, crown time and prize record. Practice stats remain separate. | Edit profile |
| U17 · Settings | Public profile opt-in, text/motion/sound controls, wallet permissions, active devices and help. | Save or Revoke permission |
| U18 · Host | Restricted operations view with sponsor funding status, immutable pool and capacity, room controls before lock, monitoring and verified refund receipts. | Fund/publish or Monitor |

Navigation outside a match is Play, History, Rewards and Profile. Use the profile layout as the entry to settings. Rematch always means a new round with fresh consent. A practice rematch is clearly labeled and has no prize.

## Exact data for the arena and prototype

Use this **illustrative recorded scenario** so the artboards tell one coherent story. Never imply it is the current SOL price. Four seats are present in this invite. The default public room may still support six.

| Field | Sample |
|---|---|
| Market | SOL / USD |
| Pool | 30 test USDC · Devnet |
| Room | V7K4, Friday close |
| Player aliases | Kai, Mia, Nova (You), Leo |
| State just before final lock | 00:06 remaining, mark 84/90, $100.00, +4¢ virtual P&L, Short |
| Scores | Kai +11¢; Mia +9¢; You +4¢; Leo +1¢ |
| Rank | You are #3 of 4 |
| Estimated time reward | 1.10 test USDC |
| Next decision | Short plus Bank at #1, accepted for final interval |
| Next pass line (pink) | #2 at $99.96 |
| Crown line (orange) | #1 at $99.94 |

At the same time, Kai is Long, Mia is Flat and Leo is Short. The real live interface can reveal the leader's current side and the player's own side. Do not expose rivals' private next plans or untriggered orders. These fixture positions explain the math for the designer. They do not all need to appear on the screen.

Plot an honest tape using these actual cent offsets for M65 through M90 relative to $100.00:

4, 3, 2, 1, 0, -1, -2, -3, -1, 1, 3, 2, 1, 0, 1, 1, 2, 1, 1, 0, 0, 0, 0, -4, -6, -3.

Use the following official snapshots to implement the connected prototype:

| Time left | SOL | Kai | Mia | You | Leo | UI event |
|---|---:|---:|---:|---:|---:|---|
| 00:03 | $100.00 | +11¢ | +9¢ | +4¢ | +1¢ | Final window. Bank at #1 becomes Armed. |
| 00:02 | $99.96 | +7¢ | +9¢ | +8¢ | +5¢ | You rise to #2. Crown line remains $99.94. |
| 00:01 | $99.94 | +5¢ | +9¢ | +10¢ | +7¢ | You take sole first. Actual bank occurs. Go Flat. Time reward becomes 1.20 test USDC. |
| Bell A | $99.97 | +8¢ | +9¢ | +10¢ | +4¢ | You win by 1¢. |
| Bell B | $99.90 | +1¢ | +9¢ | +10¢ | +11¢ | Leo wins by 1¢ if you banked. |

The prototype's main path follows Ending A. In it, the prize breaks down as **23.70 finish award + 1.20 time reward = 24.90 test USDC**. Keep “+10¢ virtual P&L” visibly separate. From result, connect Review claim → exact amount and seated wallet confirmation → Submitted → Confirmed → Finalized → return to group.

A What if control can replay the same prices with Hold instead of Bank. In A, holding produces +7¢ and third place, with Mia winning. In B, holding produces +14¢ and first. Only the hypothetical score and rank change in a replay overlay. Never change the actual payout. If the canvas cannot calculate transitions, use the listed static snapshots as linked keyframes. Make the playthrough useful rather than pretending it has a real-time oracle or funds.

## Required variants of the flagship arena

Design a component state board adjacent to the primary artboards. These are meaningful state changes, not entirely different screen designs.

- **Editable.** Current Short is still live. “Next move · in 3s.” Queue a side, select an eligible rank or Clear. Show precise conditional targets.
- **Pending.** The button says Sending. The last acknowledged plan remains distinguishable. No optimistic fill or exposure change.
- **Queued.** Short + Bank at #1 is confirmed for the next boundary. Indicate which decision this applies to.
- **Missed cutoff.** Show a concise rejected action and preserve the last accepted plan. Never carry a late tap into a different window.
- **Armed.** The first-place exit is active for the current interval. A separate next-window plan can be edited only before final lock.
- **Unreachable.** When another trader on the same side is out of reach, hide that target line and say “Same side · gap fixed”. Show another attainable place if any.
- **Tied.** Use competition rankings such as #1, #1, #3. Distinguish equality from a secured first place. Do not show lone winner or trigger an invalid order.
- **Banked.** At the actual mark, show “Banked +10¢ · Flat”. Remove untriggered targets and any pre-bank reopening plan. The player may still be overtaken. New choice possible only at a later allowed boundary.
- **Locked.** Last three seconds. Keep current exposure, active order, standings and clock. Disable editing. No forced popup.
- **Reconnecting.** Player disconnected. The last verified score is visible with its age. Controls disabled and Rejoin offered. The current accepted position can continue moving.
- **Market paused.** Whole room paused. Freeze the clock, clear pending decisions and show recovery. A terminal void has an explicit reason.
- **Spectator.** Read-only version with no wallet or private control area.

Include design variants of wallet denied, room expired or full, claim pending, wrong connected wallet, no receipt, already claimed, shared first and practice with no prize. Use concise recoverable error states rather than a generic toast that disappears.

## Prototype acceptance

- Every core navigation action should reach a corresponding frame. No decorative button should pretend to do something unsupported.
- A new visitor can enter a useful tutorial or practice without a wallet.
- At a glance, the player can identify the price needed to take first, their current position, the next queued action, timing, rank and score.
- The next plan and current position never appear as one ambiguous selection.
- The chart labels show exact prices, avoid clipping and never cover moving price data. Use restrained motion and no glowing effects.
- Guest, sponsored, replay and live states are visually distinguishable. Private intentions stay private.
- Claim to wallet is visibly separate from Bank/Flat during exposure. The display states test USDC has no cash value.
- The arena still works on small mobile screens with readable numbers and 44px touch targets.
- Preserve one cohesive, recognizable style from landing to claim receipt. Export reusable artboards, source, assets and the final design system once approved.

The project already has a complete technical and rules specification. Treat this brief as the visual and product-facing handoff. Match logic, privacy, payouts and timing should remain unchanged while exploring the layout.
