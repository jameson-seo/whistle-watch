# Whistle Audit design notes

## Concept: the replay booth
Late-night broadcast. Each page puts one fan claim "under review" and rules on it in
replay language: **Overturned** (the data says the claim is wrong), **Call stands**
(it holds up), **Under review** (there's a signal, not a verdict).

## Tokens
| Role | Value |
|---|---|
| Arena dark (page) | `#0f100e` |
| Panel | `#161714`, raised rows `#1f201c`, hairlines `#34352f` |
| Bone text / secondary | `#ece6d8` / `#a39d90` |
| LED amber (clock, active, links) | `#f2a81d` |
| Shot-clock red (overturned, buzzer only) | `#ff4a36` |
| Chart series 1 / 2 | `#d08f1f` / `#3d9cc4` (dataviz validator, dark, all pass) |
| Diverging helped / hurt | `#4a95e8` / `#e8503f` (all pass) |

No gradients, no rounded cards, no drop shadows on content. Structure comes from
hairlines and full-bleed rows, like a broadcast graphics package.

## Type
- **Newsreader**: headlines at medium weight in sentence case (no all-caps bold), body, and italics for the league's own words.
- **Big Shoulders Display**: only for scoreboard numbers (game clock, scores, tile numbers).
- **JetBrains Mono**: data, labels and timestamps only.

## Layout
- No top navigation. A fixed bottom **score bug** carries the sections. On phones,
  inactive sections collapse to numbers.
- The landing page fits one screen on desktop: clock, headline, CTA and stats next to
  the replay monitor, then the six challenges as a strip of tiles.
- Claim pages use two columns on desktop. The claim, ruling and lede stay pinned on
  the left while the charts scroll on the right. Wide content (player lists) and the
  pager run full width below.
- Court lines (a half court drawn to scale) are the only decoration, at 6–7% opacity.

## Motion
- Focal moment: the game clock runs 2:00 → 0:00.0, then buzzes red.
- Supporting motion:
  - The ruling wipes in like a lower-third.
  - Rows wipe on hover.
  - The monitor "cuts" between plays.
  - Chart bars grow once.
- With reduced motion on, every animation is removed and the final state shows
  immediately.
