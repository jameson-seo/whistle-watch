# Whistle Audit design notes

## Concept: Channel 7 Whistle Watch
A late-90s local-news broadcast on a worn tape. The homepage is the weather segment
(the extended whistle forecast); every inner page is another segment of the same
show. Each claim page puts one fan claim "under review". The visitor makes the call
first ("It's true" / "It's a myth" / "Somewhere in between"). Only then does the page
reveal its ruling as a news bulletin box: **Overturned** (red, the data says the claim
is wrong), **Call stands** (green), **Under review** (blue, a signal, not a verdict).
"Channel 7" is a made-up station: no real network's name, logo or look.

## Tokens
| Role | Value |
|---|---|
| Backdrop | blue gradient `#1c4fd8` → `#0d2b9a` → `#071660`, faint 48px grid |
| Monitor (charts, tables, boxes) | `#12297a` → `#0a1d5e`, bevel `#a9c8ff` / `#06195a`, hard black drop shadow |
| Text / secondary | `#ffffff` / `#c7d8ff`, with a black drop shadow |
| Title yellow (headlines, active channel, crawl) | `#ffe100` |
| Station red (logo, kicker, overturned) | `#d0001c` |
| Chart series 1 / 2 | `#c98a00` / `#2aa3dd` on `#0a1d5e` (dataviz validator, dark, all pass) |
| Diverging helped / hurt | `#2aa3dd` / `#e5582f` on `#0a1d5e` (all pass) |

Scanlines and a vignette sit over every page (`.tube`), like the homepage tape.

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
  channel: CH 00 the forecast, CH 01-08 the chapters, each with what's on (the claim
  itself for challenges), the current one in yellow and "✓ called" on challenges
  already guessed. Escape or a click outside closes it. Every page ends with a
  "Next on Whistle Watch" button, and the arrow keys still flip channels.
  The arrow keys work on the homepage too: right goes to CH 01 from the week; with a
  day open they flip between days.
- Claim pages: each challenge airs as a different 90s local-TV segment
  (`components/Formats.tsx`), so no two look alike. Every format shows the claim (h1),
  the two briefing notes (`brief` and `checked` in `claims.ts`, neither giving the
  answer away) and the three choices. After the call, the ruling, "You said…", the
  answer and the charts take the choices' place; the briefing stays.
  - CH 01 Accuracy, anchor desk: copy on the left, the claim on a monitor over the
    anchor's shoulder, the question as a red/white lower third with the buttons.
  - CH 02 Violations, viewer call-in poll: centred quote, three black 1-900-555 phone
    tiles ("Calls are free. It's a website.").
  - CH 03 Home court, arena scoreboard: black LED board, HOME ? / AWAY ?, the claim in
    amber dot type, amber outline buttons.
  - CH 04 Stars, "Star Watch" entertainment segment: red marquee with chasing bulbs,
    tilted white gossip cards either side of the vote.
  - CH 05 Referees, game show: tilted yellow sign, the host's lined cue card, three
    doors (red, blue, green) that swing slightly on hover.
  - CH 06 Teams, "7 On Your Side": a viewer's letter on lined paper and a manila case
    file; the choices are red rubber stamps.
  - Phones stack every format into one column.

## Motion
- Focal moment: the homepage forecast and its tape effects (CSS only).
- Changing pages is a quick VHS flicker (`components/ChannelChange.tsx`), about a third of
  a second because it plays on every page: a few frames of tape static and a tracking line,
  a hard cut, a few frames off the new page, and "CH 02" blinking in the top corner in the
  homepage's white VCR type. Tried and dropped: a CRT pinch with a green OSD, a full-screen
  news bumper wipe (hard on the eyes), a blue "up next" card (slow, looked modern). Every
  internal link, the guide, "Full report" and the arrow keys go through it; browser
  back/forward get the second half.
- Supporting motion (GSAP):
  - The claim page reveal: the ruling box wipes in, then the evidence rises in.
  - Chart bars grow once.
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
