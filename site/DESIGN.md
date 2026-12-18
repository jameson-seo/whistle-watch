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
- Claim pages are one fixed screen each, like the homepage: nothing scrolls on a desktop
  (checked at 1440x900 and 1280x720). Kicker on top, the segment in the middle, "Next on
  Whistle Watch" and the VCR small print along the bottom (no footer on these screens).
  Sizes lean on vh so the screen fits.
  - Before the call, each challenge airs as a different local-news segment
    (`components/Formats.tsx`), built only from the homepage's parts: bevelled navy
    panels, the blue "glass" of the forecast days, yellow outlined headlines, red tags,
    VCR type and the grey buttons. No other colours.
    - CH 01 anchor desk: copy beside a monitor with the claim, question as a lower third.
    - CH 02 viewer poll: the quote, two briefing panels, three 1-900-555 phone buttons.
    - CH 03 scoreboard: HOME ? / AWAY ? glass boxes either side of the claim.
    - CH 04 Star Watch: a marquee ringed in chasing yellow bulbs, vote between two cards.
    - CH 05 game show: the sign, the host's card, three glass doors.
    - CH 06 7 On Your Side: a viewer's letter and a case file with yellow stamps.
  - After the call the screen switches to the ruling, "You said…" and the answer on the
    left, and the evidence on a monitor on the right, one graphic at a time with ◄ ►
    ("Graphic 1 of 3"). Small print (".aside") rides with the graphic before it. Long
    charts (all refs, all 30 teams, call types) size their rows from the window height.
  - Phones and short windows (under 900px wide or 560px tall) turn the screen into a
    normal scrolling page with everything stacked.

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
