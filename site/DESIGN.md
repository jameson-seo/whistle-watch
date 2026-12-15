# Whistle Audit design notes

## Concept: the replay booth
Late-night broadcast. Each page puts one fan claim "under review". The visitor makes
the call first ("It's true" / "It's a myth" / "Somewhere in between"). Only then does
the page reveal its ruling in replay language: **Overturned** (the data says the claim is wrong), **Call stands**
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
- Homepage: a full court in perspective, faintly drawn in amber on the dark, with the
  replay-review monitor centred on it. A whiteboard-style game runs on the floor
  (`components/Play.tsx`): O's and X's, a striped ref and an orange ball. The team with
  the ball runs one of four sets (pick and roll, swing to the corner, post up, drive
  and kick) for two to four possessions, at jogging pace (players move in feet per second, so a full-court break takes several seconds). The layer is dimmed to about half opacity: a backdrop, not the show. Then a defensive rebound, a make or a steal
  sends a fast break to the other end. Spots, mirroring, makes and misses are random.
- No top-left logo. The name appears as a broadcast bug in the monitor's top bar on
  the homepage, and as the first part of each inner page's slug
  ("Whistle Audit / Challenge 4 of 6"), which also links home.
- The start button is a camera viewfinder: four amber corner brackets around the
  label. On hover they pull in and lock on with a small overshoot, a REC dot turns red
  and blinks, and the label turns amber. No pills, no boxes. The monitor cycles through real misses, with
  the score, a red LED shot clock and the league's words. The headline sits above it,
  and one button and one line sit below. The brand is a small network bug, not a logo.
- Navigation: a replay scrubber on the left edge. A whistle at the top links home
  (it blows when pressed). Below it, ticks 01-08 for the sections, with a red playhead
  on the current one. Hovering a tick slides its name out. It shows names only, never
  rulings, and a small green dot marks challenges already called. On phones it
  becomes a strip across the top. The left and right arrow keys still step between
  sections.
- Claim pages: the claim and its ruling stay pinned on the left while the evidence
  scrolls on the right. Wide content (player lists) runs full width below.

## Motion
- Focal moment: the replay monitor cutting between real plays.
- Supporting motion (GSAP):
  - On the homepage, the dots, court, headline and monitor drift by different amounts
    as the mouse moves (`quickTo`, fine pointers only).
  - The whistle blows.
  - Index rows stagger in.
  - The ruling wipes in and chart bars grow once.
- Everything is wrapped in `gsap.matchMedia` / `prefers-reduced-motion` so it turns off cleanly.
- With reduced motion on, every animation is removed and the final state shows
  immediately.
