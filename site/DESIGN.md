# Whistle Audit design notes

## Concept: Channel 7 Whistle Watch
A late-90s local-news broadcast on a worn tape. The homepage is the weather segment
(the extended whistle forecast); every inner page is another segment of the same
show, and each one is a different kind of 90s news segment (market report, crime watch,
election night...). The headline is the finding in plain words; the segment's graphic is
the evidence, and you play with it to see why.
"Channel 7" is a made-up station: no real network's name, logo or look.

## Tokens
| Role | Value |
|---|---|
| Backdrop | blue gradient `#1c4fd8` → `#0d2b9a` → `#071660`, faint 48px grid |
| Monitor (charts, tables, boxes) | `#12297a` → `#0a1d5e`, bevel `#a9c8ff` / `#06195a`, hard black drop shadow |
| Text / secondary | `#ffffff` / `#c7d8ff`, with a black drop shadow |
| Title yellow (headlines, active channel, crawl) | `#ffe100` |
| Station red (logo, crawl tag, alerts) | `#d0001c` |
| Glass box (the forecast's day boxes) | `#3f7bf0` → `#1a45b8` → `#102f8c`, same bevel |
| Two sides (home/away, helped/hurt, up/down) | yellow `#ffe100` / sky `#2aa3dd`, always with a label or sign |

Inner pages share the homepage's backdrop and fine scanlines, but not its tape furniture
(crawl, tracking band, VCR display).

## Type
- **Archivo**, black italic, uppercase: headlines in yellow with a heavy black
  outline and drop shadow; box titles; the station logo.
- **Arial**: body text and labels, bold for ledes, like 90s broadcast graphics.
- **VT323**: VCR on-screen text: channel numbers, chart axes and values, clocks, the
  small print.

## Layout
Every chart, table and note sits in a raised bevelled "monitor" box with a
yellow-ruled title bar, like the forecast's day boxes.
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
  - Each day box is clickable. Hovering lifts it slightly and a glare sweeps across
    the glass. Clicking slides the week up and away and that day's "Local whistle
    forecast" up from below (so "▲ Back to 7-day" points the way the week went), with a tape glitch as the picture changes: the day's
    weather on the left, and every game (score, weather icon, blown count) with each
    blown call (clock, plain-words call, player) on the right. "Back to 7-day",
    ◄ ► for the neighbouring days, and Escape. The open day is in the URL
    (`#/?day=2026-11-29`), so links work and the browser's Back button closes it.
  - The crawl spells call types out in plain words ("missed shooting foul",
    "kicked ball violation called wrongly").
  - Small print, bottom left, as one line of VCR on-screen text under the crawl: the
    data source, that Channel 7 is fictional, and not NBA-affiliated.
  - Phones: title on top, the days scroll sideways.
- Navigation stays hidden: one "7 Guide" button, bottom right, styled like the station
  bug. It opens a full-screen TV guide (it switches on like an old CRT) listing every
  channel: CH 00 the forecast, CH 01-08 the segments, each with what's on, and the
  current one in yellow. Escape or a click outside closes it. Every page ends with a
  "Coming up" card, and the arrow keys still flip channels.
  The arrow keys work on the homepage too: right goes to CH 01 from the week; with a
  day open they flip between days.
- Inner channels (`components/Broadcast.tsx` with the shared `broadcast.css`; each page keeps
  its own stylesheet beside it, e.g. `pages/teams.css`) are the same station as the
  homepage (blue sky with swooshes, yellow outlined headlines, glass boxes, grey buttons,
  VT323) but not a copy of it: no crawl, no bottom bar, no VCR display. Each page scrolls:
  - **The segment** (first screen): CH number and segment name, a headline that states the
    finding, one sentence, and the interactive graphic. "▼ The full report" at the bottom.
  - **The report**: four stat tiles that roll up, one or two stories (a headline, a few
    short paragraphs with real numbers, and a second graphic beside them), then "How we
    checked" next to "Keep in mind" (method and caveats). Blocks slide in as they scroll
    into view; bars grow, dots travel.
  - **Coming up**: a card for the next segment with ◄ previous / Watch ► and the small print.

  | CH | Segment | The graphic you play with | The report's second graphic |
  |---|---|---|---|
  | 01 | Market watch | "Whistle Index" stock chart; flips to a by-season view | Six stats for the season picked |
  | 02 | Crime watch | Call types in a police lineup; rank two ways, pick a suspect | Error rate by kind of call; by time left in the 4th |
  | 03 | Decision desk | Election board HOME vs AWAY; switch regular season / playoffs | Home share split by who won; odds a home foul goes uncalled |
  | 04 | Tonight's draw | Lottery drum of refs; draw one, card shows blown vs an average ref | Player lookup: the leaderboard and each player's calls |
  | 05 | Sports desk | Luck standings by conference, season stepper, team bug | Lucky one year, back to earth the next (scoreboard + list) |
  | 06 | Caught on tape | TV on a VCR: the 60 latest late blown calls, draggable tape | The final 30 seconds: a countdown clock dropping each call in |
  | 07 | The archive | Card catalogue: search, drawers, index cards, open file | (none: the search is the page) |
  | INFO | Master control (a button in the guide, not a channel) | Six monitors, one per pipeline step; the switcher cuts between them, program monitor with lower third | Seven questions answered (table); four keep-in-mind advisory cards |

  Every number in the copy comes from the data at render time, so the nightly refresh keeps
  the words true. Phones (under 760px) stack everything.

## Motion
- Focal moment: the homepage forecast and its tape effects (CSS only).
- Changing pages is a quick VHS flicker (`components/ChannelChange.tsx`), about a third of
  a second because it plays on every page: a few frames of tape static and a tracking line,
  a hard cut, a few frames off the new page, and "CH 02" blinking in the top corner in the
  homepage's white VCR type. Tried and dropped: a CRT pinch with a green OSD, a full-screen
  news bumper wipe (hard on the eyes), a blue "up next" card (slow, looked modern). Every
  internal link, the guide, "Full report" and the arrow keys go through it; browser
  back/forward get the second half.
- Supporting motion: each segment's graphic builds in once (bars rise, the line trades, the
  drum spins), key numbers roll (`useRoll`), and changing what's on screen flashes the
  tape glitch (`useGlitch`).
- Everything respects `prefers-reduced-motion` so it turns off cleanly.
- With reduced motion on, every animation is removed and the final state shows
  immediately.

## Coming up (not built yet)
- **About / how we did it, for non-fans.** The method page covers this for now. It should become a plain-language explainer:
  what a Last Two Minute report is, what "incorrect non-call" means, and how the
  data was gathered and checked, without assuming the reader follows basketball.
- **Stats explorer.** Once a visitor has been through the six myths there is little
  reason to stay. A self-serve bank of metrics fixes that: look up a referee, team,
  player, season or call type, and browse standout numbers from the warehouse.
