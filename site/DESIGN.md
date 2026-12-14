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
- **Big Shoulders Display**: condensed, uppercase, for headlines, claims, scores.
- **Newsreader**: serif body, with italics for the league's own words.
- **JetBrains Mono**: data, labels and timestamps only.

## Layout
- No top navigation. A fixed bottom **score bug** carries the sections. On phones,
  inactive sections collapse to numbers.
- The landing page goes clock, headline, stat strip, CTA, then the replay monitor,
  then a docket of six challenges as full-width rows.
- Each claim page goes kicker, claim, ruling lower-third, then panels, then a
  back/up-next pager.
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
