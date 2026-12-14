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
Few things per screen, lots of air. No boxes around charts; a hairline and a small
mono label head each one.
- Homepage: one full-screen jumbotron replaying real misses (huge LED scoreline,
  the league's words as a big quote). The pitch and the button sit in a broadcast
  lower-third with a timer bar. The brand is a small network bug, not a logo.
- Navigation: a small pill at the bottom centre (previous, current section, next).
  Clicking the middle opens a full-screen index of every section with its ruling.
  The left and right arrow keys also move between sections.
- Claim pages: the claim and its ruling stay pinned on the left while the evidence
  scrolls on the right. Wide content (player lists) runs full width below.

## Motion
- Focal moment: the jumbotron cutting between real plays.
- Supporting motion: the ruling wipes in, the button fills on hover, and chart bars grow once.
- With reduced motion on, every animation is removed and the final state shows
  immediately.
