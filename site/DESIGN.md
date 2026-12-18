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
- Homepage: a late-90s local-news "extended forecast", played off a worn tape
  (`src/home/`). Full screen, outside the site frame, one button in ("Full report").
  - The seven days are the latest full week: the most recent seven days in a row that
    all have graded games (`recent_days.json`), so the days are always consecutive and
    the board moves forward as the nightly refresh runs. Each day shows its blown-call
    count as the "temperature", a condition (Sunny, Partly cloudy, Rain,
    Thunderstorms) and its games.
  - Weather is ranked within the week: the day with the fewest blown calls is Sunny,
    the most is Thunderstorms, and the days between go Partly cloudy then Rain by where
    they fall in that range. The small icons beside each game go by that game alone
    (0 sunny, 1 partly cloudy, 2 rain, 3+ thunderstorm). Raindrops fall, clouds drift,
    the bolt flashes and the storm day's box flickers with it.
  - 90s broadcast look: blue backdrop with swooshes, yellow italic title with a heavy
    black outline, raised bevelled boxes, clip-art icons (a smiling sun), Arial for
    small text, a yellow crawl of the week's real blown calls, a made-up "Channel 7
    Whistle Watch" logo. Tape effects: scanlines, a rolling tracking band, an
    occasional jump, a VHS "PLAY" counter.
  - The crawl spells call types out in plain words ("missed shooting foul",
    "kicked ball violation called wrongly").
  - Small print, bottom left, as one line of VCR on-screen text under the crawl: the
    data source, that Channel 7 is fictional, and not NBA-affiliated.
  - Phones: title on top, the days scroll sideways.
- Navigation: a manila file tag on a string, top-right ("WHISTLE AUDIT · FILE /
  NO. 04 STARS"), with a punched hole and the whistle in ink. Pressing it drops a
  typed index card (blue rules, red margin line, "Contents" in marker; chapters 01-08,
  a red handwritten "called" on challenges already guessed). Inner pages also get a
  tiny pip scrubber at the bottom centre. The arrow keys step between chapters.
- Claim pages: the claim and its ruling stay pinned on the left while the evidence
  scrolls on the right. Wide content (player lists) runs full width below.

## Motion
- Focal moment: the homepage forecast and its tape effects (CSS only).
- Supporting motion (GSAP):
  - The whistle blows.
  - Index rows stagger in.
  - The ruling wipes in and chart bars grow once.
- Everything is wrapped in `gsap.matchMedia` / `prefers-reduced-motion` so it turns off cleanly.
- With reduced motion on, every animation is removed and the final state shows
  immediately.

## Coming up (not built yet)
- **About / how we did it, for non-fans.** The method page covers this for now. It should become a plain-language explainer:
  what a Last Two Minute report is, what "incorrect non-call" means, and how the
  data was gathered and checked, without assuming the reader follows basketball.
- **Stats explorer.** Once a visitor has been through the six myths there is little
  reason to stay. A self-serve bank of metrics fixes that: look up a referee, team,
  player, season or call type, and browse standout numbers from the warehouse.
