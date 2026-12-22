---
version: alpha
name: King
description: A minimalist competitive market game with warm paper, bold black typography, blush pink and vivid orange.
colors:
  primary: "#171412"
  secondary: "#F5A6CB"
  tertiary: "#FF8749"
  neutral: "#F7F4ED"
  surface: "#FFFDFC"
  surface-muted: "#EFEAE2"
  text-secondary: "#625C57"
  border-subtle: "#D8D0C6"
  border-control: "#8B8179"
  chart-grid: "#E4DED5"
  crown: "#FF8749"
  crown-ink: "#9C350B"
  rank-next: "#F5A6CB"
  rank-ink: "#942A5C"
  positive: "#226341"
  negative: "#A62B3B"
  focus: "#942A5C"
  on-accent: "#171412"
typography:
  display:
    fontFamily: Space Grotesk
    fontSize: 64px
    fontWeight: 700
    lineHeight: 0.98
    letterSpacing: -0.045em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 36px
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: -0.035em
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 22px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.02em
  number-lg:
    fontFamily: Space Grotesk
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1
    fontFeature: '"tnum" 1'
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.42
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.2
  data-sm:
    fontFamily: IBM Plex Mono
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.25
    fontFeature: '"tnum" 1'
  sm:
    display:
      fontFamily: Space Grotesk
      fontSize: 40px
      fontWeight: 700
      lineHeight: 1
      letterSpacing: -0.04em
    number-lg:
      fontFamily: Space Grotesk
      fontSize: 32px
      fontWeight: 700
      lineHeight: 1
      fontFeature: '"tnum" 1'
rounded:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  section: 64px
  sm-screen:
    margin: 16px
    gutter: 12px
    columns: 4
  lg-screen:
    margin: 40px
    gutter: 24px
    columns: 12
  control-height: 48px
motion:
  state-change:
    duration: 110ms
    timingFunction: ease-out
  rank-change:
    duration: 180ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 220ms
    timingFunction: ease-out
  surface-exit:
    duration: 140ms
    timingFunction: ease-in
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: 16px
  button-crown:
    backgroundColor: "{colors.crown}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.md}"
    padding: 16px
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    rounded: "{rounded.md}"
    padding: 16px
---

# King · Visual identity

## Overview

Design a premium competitive trading game for people who normally play games with friends or follow live markets. The attitude is confident, light, precise and subtly playful. Think contemporary sports event posters, a beautifully typeset scorecard and the restraint of a good editorial website. The product is an accessible 90-second multiplayer game. Its chart is the playing field and its ranks are the opponents.

The visual hook is a **finish line that moves on the chart**. Two price levels show the current route to an overtake. In the hero, show this mechanic instead of decorative artwork. Make the prize, position and timer feel like an event scorecard. Keep the presentation bright and tactile, with black typography, uncoated-paper neutrals, solid pink and orange graphic accents and generous negative space.

This is the single preferred art direction. It replaces the earlier navy, gold, lime and blue color scheme in the project notes. Preserve all prior product behavior.

## Colors

- **Ink** {colors.primary} carries primary typography, the live price trace, default primary buttons and the restrained dark version of the wordmark. Use it for a sense of authority and visual clarity.
- **Paper** {colors.neutral} is the full app canvas. **Surface** {colors.surface} is reserved for a compact form, sheet, or chart when a boundary is useful. Avoid stacks of boxed panels.
- **Orange** {colors.tertiary} is the crown, first-place target, and explicitly selected crown action. Use small orange #1 tabs and a solid orange celebration stamp. Use the darker {colors.crown-ink} for thin chart lines or orange text on paper.
- **Pink** {colors.secondary} marks the next attainable place, a secondary rank target and the supporting playful identity. Use {colors.rank-ink} for thin pink lines and text. It must never be mistaken for a negative trade.
- Quiet grids, separators and disabled surfaces use the neutral tones. Control boundaries use {colors.border-control} where the edge carries interactive meaning.
- Profit and loss use signed figures plus an explicit label or arrow. Deep green and deep red may support those semantics in small doses. A Long or Short position is not necessarily profitable. Use neutral direction controls and a clear selected state.
- Keep the approximate visual balance 80% paper/ink and 20% color, usually less during live trading. No gradient connecting the accents. Flat opaque color has more character here.
- Text on pink and orange is Ink. Use dark ink variants for text and thin lines on paper. Preserve at least 4.5:1 contrast for normal text and 3:1 for meaningful non-text elements. Never use color alone to tell states apart.

## Typography

Space Grotesk gives the brand a sharp, slightly sporty geometric voice. Inter supports all controls, nouns and explanatory content. IBM Plex Mono is reserved for prices, tiny time markers and transaction references. Use tabular numerals for all changing scores and clocks so widths remain stable. A system sans is an acceptable fallback.

The hierarchy is deliberate. Landing headline 56–64px desktop and 38–42px mobile, with compact tracking and a clear line break. In-game headings shrink. Personal P&L and remaining time use 32–40px, with a 12–14px descriptor. Body 14–16px. Only secondary chart metadata uses 12px. Avoid uppercase paragraphs, unnecessary tracking and tiny gray text. Use large left-aligned typography, and right-align comparable amounts in standings.

The wordmark is simply **king** set as a compact single-word lockup. An optional custom sign is made from a short price line, a stepped rise and a horizontal finishing bar. Avoid royal crests, ornate crowns, metallic gold and medieval imagery. The crown remains a simple two-dimensional marker tied to the leading rank.

## Layout

Use a responsive grid, four columns on mobile and twelve on desktop. Give general content breathing space, and keep interactive trading views compact. On desktop the playing field is roughly 70% of the main row and standings roughly 30%, with a continuous shared baseline. Prefer one composed arena on the main canvas rather than nested cards. A single subtle rule separates the right rail. A focused action strip below the chart accommodates direction, bank target and cutoff. The player's score and timer anchor the top.

On mobile build at 390 × 844, then verify the layout at 320 × 568 and 430 × 932. Match screen order is top status bar, personal score/place and countdown, chart, compact focusable standings, order tray and state feedback. Keep controls reachable with one hand. Replace the general bottom navigation during a live match. Charts should occupy roughly 35–42% of usable view height. At reduced height collapse expanded standings before shrinking controls or data to unreadable sizes. Touch targets should be at least 44 × 44px. Preserve safe areas and support larger text.

Discover, history, rewards and profile share the same navigation. Desktop page margins are generous, with a max content width of approximately 1360px. Prefer text, dividers and alignment for grouping. Center onboarding, wallet and receipt details in a single calm composition.

## Elevation & Depth

Use flat opaque surfaces. Most objects live at the same level with quiet dividing rules. A bottom sheet or critical modal can have a thin boundary and a very soft shadow. Avoid shadows on every panel, floating card grids, raised glass, gradients, blur and fake depth. No visual element should feel like a gambling machine.

## Shapes

Use crisp, low-radius geometry with occasional expressive forms.

- The recognizable brand shapes are a half-disc, a stepped rectangular tab and a narrow diagonal cut. Use at most one or two flat shapes on large headings, empty states or the win summary. A small pink disc clipped by an orange geometric corner makes a distinctive brand motif. Keep these away from chart data and controls.
- Use a 4–8px radius on tiny chart tags, 12px on buttons and 16px on sheets. Pills are limited to actual short status labels.
- Create 12 original preset avatars from ink, paper, pink and orange geometry. Make each silhouette and initial distinct without relying on color.
- Use one consistent line icon family with simple strokes. Directions use arrow plus text. Provide a visible outline for selected, focused or disabled controls as required.
- Treat the chart as actual data. Do not make its lines decorative paths, and never use illustrations that look like real price movement.

## Motion & Micro-interactions

Motion communicates gameplay. Controls press subtly, pending state appears immediately and confirmed selection has a crisp check. Rank changes interpolate positions briefly after the authoritative mark, without stealing focus. A target fill earns one short solid-color stamp at the actual price dot and a clear change to Flat. All prospective target lines remain conditional and move only when the underlying state demands it.

Show a discreet three-segment timing indicator only when editing the next decision. It belongs to the actual cutoff, not the decorative header. During the final three-second lock retain the clock and active order but remove the editing interaction. The finish should feel like a decisive sports result through typography and a simple graphic reveal, avoiding confetti showers or flashing. Respect reduced motion, keep sound and vibration optional and use written feedback for every outcome. Visual motion never advances the authoritative game or fires a trade.

## Voice & Content Strategy

Short, human and direct. Use sentence case. Every label explains an action or a real piece of state. Suitable examples are “Trade the leaderboard”, “Next move”, “Bank at #1”, “Same side · gap fixed”, “Final 3s · locked” and “You won by 1¢”.

Distinguish the virtual P&L, estimated time reward, settled prize and received wallet transfer. Always label recorded examples as Replay, and Devnet rewards as test USDC with no cash value. Display the real precision used by the price feed. Do not invent yields, balances, social proof, token returns or wait times. Error copy identifies the actual condition and the available recovery. Keep tiny tool explanations adjacent to their controls or in a details sheet.

## Components

### Rank target and price chart

The chart is the hero. Draw one dark, crisp price trace on sparse warm-gray grid lines, an official current-point dot, and at most two meaningful conditional target lines. The #1 rail uses a dark orange dashed line with an orange rectangular tag. The next place rail uses dark pink and a pink tag. The labels show place and exact price at the right edge, such as “#1  $99.94”. Include an area-free chart by default. No gradients beneath the trace. Use price-axis labels, distinguish an off-screen level and never place a target on an impossible crossing.

When banking fires, replace the active order with a stamped “Banked +10¢ · Flat” beside the observed point. Keep enough temporal context to understand the reversal. A preview marker is visually distinct from an activated order. Show a tied-place condition in text.

### Standings and order controls

Standings are horizontal scorecard rows with a large ordinal, original geometric avatar, alias and right-aligned signed P&L. The crown sits next to the verified leader. A user's own row has a subtle ink outline, a “You” label and a stable focus target. No rainbow per-player charts.

Keep **Current position** and **Next move** clearly separate. Use three equally sized Long, Flat and Short choices in a single grouped control. Display the selected actual side in text and separately acknowledge the pending or queued next side. A Bank at #1 control may use solid orange when selected, and Bank at #2 uses pink when selected. Pending uses an outline with a progress indicator. Disabled, expired and unreachable states use explanatory text rather than invisible actions.

### Navigation, profiles and lobbies

Use compact navigation with an obvious active destination and sufficient tap area. A lobby reads like a match invitation with numbered seats, presence and readiness. A profile reads like a sports record with a typographic headline, avatar, key stats and an honest history list. Use separators instead of a dozen bordered stat cards.

### Result, rewards and receipts

Give the winner a large rank and margin, followed by the virtual score and the actual test prize amount in separate regions. Show finish and time allocations as clean ledger rows. A receipt is a simple structured record with amount, status, network, original wallet and transaction reference. Keep the claim action distinct from banking during a game. Status chips are legible text and are not decorative.

## Do's and Don'ts

- Do build a recognizable game through the target rails, score typography, expressive but sparse geometry and the moment of banking.
- Do preserve continuity across screens through the paper background, a single wordmark, consistent components and restrained color.
- Do keep the next action obvious at a glance, even for a first-time market user.
- Do use real content and design states, including waiting, tie, pending, disconnected, claimable and finalized.
- Do use original visual assets. Simple decorative geometry is enough.
- Avoid cosmic imagery, stars, planets, purple-blue space gradients, glowing neon, holograms and sci-fi panels.
- Avoid casino imagery, roulette wheels, coins raining down, slot-machine visuals, speculative finance hype and leaderboard fireworks.
- Avoid generic SaaS card dashboards, dense exchange terminals, glassmorphism, over-rounded everything, ornamental overlines, huge navigation sidebars and unnecessary illustrations.
- Avoid stock hero photos, fake charts, unnecessary widgets, decorative numbers, false awards and invented public metrics.
- Avoid redesigning the user's game rules to fit an attractive screen. Use the supplied Stitch brief for the flow and content.
