# King

**Solana Blitz V11 · Product decision and stress test · 22 December 2026**

## Trade the leaderboard

**Six players trade the same live chart for 90 seconds. Tap a rank to automatically close your trade when you reach it in profit. Highest P&L at the bell wins.**

Call the order **Bank at #1** when it targets the crown. You can take the lead for a second and preserve that score through a reversal. If the move continues, a trader you just passed can beat your frozen score. You choose whether to keep going. No card or random multiplier makes the decision for you.

A single shared market makes this easy to read. With equal position sizes, the game can translate a gap in P&L into a price on the chart. The line moves when a rival changes sides or banks. A spectator can understand the entire contest from one sentence, “If SOL drops another two cents, she takes first.”

### The moment to show a judge

Start a labeled replay with three seconds left. Four traders are shown for clarity. SOL is $100.00. Everyone trades one virtual SOL. Kai is long at +11¢, Mia is flat at +9¢, you are short at +4¢ and Leo is short at +1¢. You have armed **Bank at #1**.

| Official mark | Kai | Mia | You | Leo | What happens |
|---|---:|---:|---:|---:|---|
| $100.00 | +11¢ | +9¢ | +4¢ | +1¢ | You are third. |
| $99.96 | +7¢ | +9¢ | +8¢ | +5¢ | You pass Kai. Mia still leads. |
| $99.94 | +5¢ | +9¢ | **+10¢** | +7¢ | You take first. Your short closes. |
| A · $99.97 | +8¢ | +9¢ | **+10¢** | +4¢ | You win. Staying short would have left you at +7¢. |
| B · $99.90 | +1¢ | +9¢ | +10¢ | **+11¢** | Leo wins. Staying short would have won at +14¢. |

A and B are alternative endings. At $99.95 you would tie Mia. The next cent is what matters. Reveal the order only after it fires. Let a judge choose whether to bank, then show the same trade with the other choice. The companion **Crown-Order.pdf** illustrates this sequence.

## The rules to ship

1. **Start together.** Default to six seats, allow four for invite rooms. Everyone chooses Long or Short for the opening. Use the same fixed quantity for everyone, with no selectable leverage, fees per flip, liquidations or eliminations. All positions are virtual. The prize is separate.
2. **Change direction every three seconds.** Queue Long, Short or Flat at any time for the next boundary. Keep the current position by default. Seal the queue and use one common fresh oracle mark for all changes. Never let someone act on a displayed quote and fill retroactively at that quote.
3. **Tap a rank.** Attach an optional target to the next interval. Show #1 and the next place you can take. A player may tap a different higher rank on the standings. Use ordinal place, even if the person holding it changes. An already achieved target expires at the boundary. Once activated it lasts one interval and fires only at an official mark, with positive total P&L and a clear pass at the target rank. The result is Flat until the next direction change. No re-entry within the interval. No charge, boost or bounty.
4. **Settle once.** Score all 90 one-second marks. Total P&L includes closed and open trades. The highest final score is champion. A tied finish splits the championship share. A missed input never forfeits a score. An entirely motionless feed earns no prizes. A valid moving round can have a winner below zero. Show that score honestly.

**Crown pay.** Reserve 70% for the finish. Each second releases at most 1/90 of the other 30%. Split that slice equally across all tied leaders, crediting only positive, exposed leaders. Unused amounts return to the championship share. Score that second before applying an exit. A player who banks can still win but stops collecting time pay while flat. Never pay per lead change. At a 30 USDC sponsored prize, a solo qualifying second earns 0.10 USDC. A 20-second run earns 2 USDC even if the trader later loses. Use integer accounting and distribute rounding dust at settlement.

**The one screen.** One chart, a gold line for first, a lighter line for the next pass and the player's rank, P&L and accrued reward. A small countdown distinguishes live exposure from queued changes. Show the leader's side after the lock. Let the leader see the price where a challenger overtakes. If the player cannot catch a higher long while also long, say **Same side · gap fixed**. If their target is distant, show distance at the chart edge. Never manufacture a reachable line. Keep challengers' queued actions and untriggered orders private.

## What the stress test changed

I ran 15,000 synthetic 90-second paths in matched pairs. Each pair used the same market, seat policies and random inputs. With rank orders enabled, eligible seats attempted an order half the time and chose uniformly from better ranks. The benchmark used identical controls with orders off. The modeled order is queued before each interval. The final mark of an interval cannot benefit from a new automatic exit, so the model counts only earlier fills.

| Test in six-player rooms | Observed | Decision |
|---|---|---|
| Three-second windows, no automatic exits | A player trading from behind had a mathematical route to sole first in **21.39%** of eligible windows. They could pass someone in **83.56%**. Actual passes occurred in **13.12%**. | Display the next pass. A crown-only view often leaves most of the room waiting. |
| Three-second windows, rank orders enabled | **72.9%** of rooms saw an exit. The set of winners changed in **6.95%** of rooms relative to orders off. **25.2%** of player seats triggered at least once. | Sell the chart and the decision. An individual player can finish a round without triggering an order. |
| Five-second windows, same policies | Winner set changed in **9.30%**. Final ties rose from **9.5%** at three seconds to **12.4%**. Ten-second windows with first-only orders produced a median of just one change of sole leader. | Use three seconds for responsiveness. Five is the fallback if people struggle to read and queue. |
| One designated seat always tries for first, three seconds | Out of 15,000 paired rounds, its championship share improved in **123**, worsened in **133**, and otherwise stayed equal. | Leave the order off by default. Blind use showed no clear advantage. |
| Winner versus time, three seconds, no orders | In **28.3%** of rounds the final winner set and the leaders in qualifying time had no overlap. | One champion. Reward time separately. |
| Charging three synthetic ticks per unit of position change | Combined win share of the two passive directional seats rose from **41.9% to 63.4%**. | Remove per-action costs from scoring. |

**Risk that remains.** In 21.2% of rooms using three-second decisions and optional rank orders, no switch between distinct sole leaders occurred, including rounds dominated by ties. Six players choosing directions independently instead reduced that to 7.7%. The results depend heavily on behavior. A stronger demo uses the reproducible two-ending replay alongside a live room. Never present a selected path as live.

**Method and limits.** NumPy seeds 22122026 for price paths, 114 for seat choices, 5656 for order activation and 2323 for rank selection. Five equally weighted regimes use rounded Gaussian one-second changes with standard deviation eight synthetic ticks. Variants add no drift, ±3 ticks of drift, ±4 reversing halfway, 85% zero moves, or alternating ±8. Seats are always long, always short, five-second momentum, contrarian, prior sole leader follower and a trader who goes flat after their first profitable boundary. The follower uses its opening side when leadership is tied. Opening directions for the four adaptive seats are random. Equal winners split win credit. Comparisons measure mechanics under artificial behavior. They cannot establish player retention, trading skill or demand.

**Independent checks.** I compared the threshold calculation with exhaustive tick-by-tick scoring on 100,000 generated six-seat standings, including ties, with zero mismatches. I also replayed four short windows from a [public BTC and ETH tick log](https://github.com/harshitshah-hub/quant-developer-dashboard/blob/036b34b3aab0f8e845ec6c71d06b913aebc3a8a6/data/ticks_2025-11-04T10-24-59.033Z.ndjson). I used the last observation per second, two successive 90-second windows per asset from 10:20:19 UTC on 4 November 2025, each with 512 seat draws. The three-second mixed-order winner set changed in 31.01% of these reruns. Those are only four correlated paths from a third-party file. They are useful for testing fills and unsuitable as a market-wide estimate or proof of Pyth behavior.

## Why this has a chance

[MagicBlock's V11 brief](https://luma.com/9psgd8hp) pairs game mechanics with asset ownership. The organizer's Chart Rider prompt already asks players to flip and cash out on a live chart. The design adds an exit condition that only exists because other people are playing. [V10 results](https://x.com/magicblock/status/2128127068764504276) put PNL Royale first, BlowUp second and Mid-Rip third. My reading of those games is that the most memorable actions are easy to describe, including surviving a cut, passing the bomb and selling an unopened remainder. **Bank when I take first** is the action to remember here.

I used the December 21 review of 95 publicly signaled V11 product groups as a starting point and checked additional public repositories. This is a focused comparison. Public intent does not establish submission, deployment or judging status. The links pin the inspected revisions.

| Product | Closest overlap and design consequence |
|---|---|
| [PNL Royale](https://github.com/ArgyPorgy/pnl-royale/blob/52a4eedd6459466d69ba5bbb3efb1f3705c7c869/README.md) · [program](https://github.com/ArgyPorgy/pnl-royale/blob/52a4eedd6459466d69ba5bbb3efb1f3705c7c869/programs/royale/src/game.rs) | Periodic cuts and survivor payouts. Leave everyone able to trade to the bell. |
| [TickArena](https://github.com/sdwous/tickarena/blob/1737c61261e89421cd97aaa83a9ef0eff8f2a038/README.md) · [program](https://github.com/sdwous/tickarena/blob/1737c61261e89421cd97aaa83a9ef0eff8f2a038/program/tickarena/src/lib.rs) | One live chart, 90 seconds, hidden positions and flips. This is the closest overlap. A crown badge alone would be cosmetic. |
| [BOXED](https://github.com/toufiqfarhan0/b-v11/blob/606153ac1b381e96252426724da23827b7b7c3fa/README.md) · [program](https://github.com/toufiqfarhan0/b-v11/blob/606153ac1b381e96252426724da23827b7b7c3fa/programs/boxed/src/lib.rs) | Narrowest surviving price range. Here the other players change your target even when the market stands still. |
| [LineFi](https://github.com/Ashar20/linefi-solana/blob/4a2ddf7476e2e204cb90cad1f3b079fd2cd6f809/README.md) · [program](https://github.com/Ashar20/linefi-solana/blob/4a2ddf7476e2e204cb90cad1f3b079fd2cd6f809/linefi/programs/linefi/src/lib.rs) | A drawn line becomes a sequence of scored calls. A gesture should issue a meaningful order. |
| [Sweep or Sleep](https://github.com/CheynaX/sweep-or-sleep/blob/6c164d6267c9447329486b5cb93a535d11c8b584/README.md) · [program](https://github.com/CheynaX/sweep-or-sleep/blob/6c164d6267c9447329486b5cb93a535d11c8b584/programs/sweep-or-sleep/src/lib.rs) | A single level and the reversal around it make a legible spectacle. Our level comes from rivals’ P&L. |
| [Trading Pit](https://github.com/akxmaks/trading-pit/blob/7eff2b2577198b0af504d967d0dd23e82ff0fc96/README.md) · [program](https://github.com/akxmaks/trading-pit/blob/7eff2b2577198b0af504d967d0dd23e82ff0fc96/programs/trading-pit/src/lib.rs) | An open-outcry pit makes trading social. One-click rematches are enough for the first version. |
| [DarkPool Bluff](https://github.com/mahofmahof/darkpool-bluff/blob/11d9f56a8f1a09e41ebf0090bf51619e951eb788/README.md) · [program](https://github.com/mahofmahof/darkpool-bluff/blob/11d9f56a8f1a09e41ebf0090bf51619e951eb788/programs/darkpool-bluff/src/lib.rs) | Private predictions against a SOL closing price. Privacy needs a consequence here too. Opponents can see the threat without knowing if you will bank. |
| [Dive](https://github.com/sakshamuniyal/dive/blob/5befe07a1c57732b477e64e8f4ae71ec1a009be7/README.md) | Players can short themselves in a climbing race. Its memorable action is a useful test of whether our pitch is clear. |
| [TapeDuel](https://github.com/Emnirex/tapeduel/blob/b87f57a9bd7b4d33b5860d5de389e815a306fa13/README.md) | Fast trading with boosts. Keep the scoring rule stable so the viewer can explain the outcome. |

**Outside Blitz.** [Rivals](https://rivalstrading.com/help/getting-started/how-does-a-game-work) already pairs ordinary take-profits with final profit rankings. [PERPDUEL](https://github.com/debojyoti10CC/perpduel) uses live Hyperliquid quotes for virtual duels. [Hyperdash](https://hyperdash.com/learn/hyperliquid-whale-tracker) makes positions and liquidation levels watchable. [Monad’s luck.fun](https://github.com/kpj2006/luck.fun) centers on cash-out timing. [StonkLeague on SKALE](https://www.skale.space/blog/skale-x-stonkleague) is earlier fantasy-trading work. I could not verify a directly relevant Scalar game. The specific distinction in this sample is using another trader's changing score to execute your own exit. This is a scoped comparison, with no claim of a world first.

## Why MagicBlock matters

- **Private orders.** A [Private Ephemeral Rollup](https://docs.magicblock.gg/pages/private-ephemeral-rollups-pers/introduction/onchain-privacy) can restrict who reads the pending directions and target ranks. Publish only the necessary derived levels, crown state and each player's private preview. A level can reveal information about positions. Promise sealed intentions only. Verify access from a second wallet.
- **Shared execution.** Use [MagicBlock's Pyth Lazer feed](https://docs.magicblock.gg/pages/tools/oracle/introduction) and a [scheduled task](https://github.com/magicblock-labs/hydra) to mark every seat before applying any automatic close. No browser gets to choose the tick or close first. Compute all triggers from that one snapshot and apply them together. A crossing between official samples does not count. On a jump, use the observed price. Reject repeated sequence numbers and stale or out-of-order source timestamps. Pause everyone on feed failure, expire unfired orders and flatten at the last valid mark before resuming together. Void the round on a prolonged failure under a preannounced timeout.
- **Randomness and settlement.** After seats lock, [MagicBlock VRF](https://github.com/magicblock-labs/solana-vrf) can choose from a published list of healthy liquid feeds before opening choices. With SOL alone, skip the draw. Commit the result and use a prefunded Solana prize vault with a single settlement per round. Test feed access and scheduled execution on the selected private validator before claiming an end-to-end deployment. No deployment was tested for this report.

**Calculation.** In integer ticks, each trader's future score is current total P&L plus signed position times the price change. Long uses +1, short −1 and flat 0. For a long or short, examine ticks in its favorable direction. A gap of four ticks against an opposite position requires three ticks to pass. Against a flat position it requires five. Same-side gaps stay constant. To bank at rank k, at most k−1 opponents may have scores equal to or above yours, and your score must be positive. Recompute on every fill or direction change. The displayed price is conditional. The binding instruction is the rank.

## First customer and go/no-go test

Start with Solana trading communities whose hosts can fill one room from an invite. Let spectators enter the next round from the replay. Keep the replay honest by changing only the selected exit and freezing the other orders. Label it as a hypothetical. For the hackathon use virtual positions and a clearly labeled devnet prize. A real sponsor could fund a fixed prize separately from the host fee after appropriate review. No player deposits are necessary for the pilot.

**Commercial hypothesis.** A sponsor paying 40 USDC for a session with a 30 USDC prize leaves 10 USDC before infrastructure, moderation and acquisition costs. That is an example budget. [Solana's Frontier Traders](https://solana.com/uk/news/introducing-frontier-traders) shows that trading campaigns exist. It does not establish willingness to fund this game. Measure cost per returning player and ask whether the host books a second session.

**Kill test.** Run four six-person groups. Counterbalance two formats, a plain P&L race and the same race with the rank line and order. Keep the markets, incentives and timers matched. Predefine a directional bar of 18 of 24 people explaining why banking can lose, and 15 of 24 voluntarily choosing the rank version for a prize-free rematch. If people use the line but misunderstand the exit, retain the line and simplify to Bank at #1. If they only return for prizes, the entertainment thesis remains weak. These are proposed thresholds. No human playtest has taken place.

