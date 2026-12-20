<div align="center">

# 📺 Whistle Watch

**Every NBA Last Two Minute report since 2015, scraped, tested and analysed,<br>then broadcast as a late-90s local news show.**

[![Live site](https://img.shields.io/badge/▶_watch_live-whistlewatchtv.vercel.app-d0001c?style=for-the-badge)](https://whistlewatchtv.vercel.app)

[![Nightly refresh](https://github.com/jameson-seo/whistle-watch/actions/workflows/refresh.yml/badge.svg)](https://github.com/jameson-seo/whistle-watch/actions/workflows/refresh.yml) ![Python](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white) ![DuckDB](https://img.shields.io/badge/DuckDB-warehouse-FFF000?logo=duckdb&logoColor=black) ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white) ![Tests](https://img.shields.io/badge/data_tests-23_passing-2aa3dd) [![License: MIT](https://img.shields.io/badge/license-MIT-ffe100)](LICENSE)

<img src="docs/img/channel-surf.gif" alt="Flipping through the seven channels of Whistle Watch" width="860">

</div>

---

## 🏀 What is this?

After every close game the NBA publishes a **Last Two Minute (L2M) report**: each notable call and
non-call in the final two minutes, graded right or wrong by the league's own officiating office.

Whistle Watch collects **every one of those reports since 2015** (98,595 graded plays from 5,025 games),
joins them to referee crews and player data, and tests the arguments fans have every night:

> *Are refs getting worse? Do home teams get the calls? Does it matter which ref you get? Is my team cursed?*

The answers are presented as **Channel 7 Whistle Watch**, a fictional 90s local station. The homepage is the
weather forecast, every page after it is another segment of the show, and the whole thing **rebuilds itself
every night** when the league posts new reports.

## 🔎 What the data says

<sub>As of games through Dec 18, 2026. The live site recalculates these every night.</sub>

| | Question | Answer |
|---|---|---|
| 📉 | **Are refs getting worse?** | **No.** Wrong calls fell from **13.7%** in 2014–15 to **5.1%** in 2025–26, with an all-time low of **4.6%** in 2024–25. A close game went from 1.8 blown calls to about 1. |
| 🙈 | **What do they miss?** | **No-calls are 87% of all mistakes.** Turnovers (travels, three seconds) are blown about **4× as often as fouls** (22.7% vs 5.7%). Lane violations are missed more often than not. |
| 🏠 | **Is there home cooking?** | **Not in the regular season** (50.3% of mistakes help the home team, a coin flip). **In the playoffs, a lean:** 56.4% (p ≈ 0.01). |
| 🎱 | **Does the ref matter?** | **No.** Once season and call mix are accounted for, **none of the 85 regular refs** is credibly better or worse than average. |
| 🍀 | **Is my team cursed?** | **4 teams** sit beyond what luck explains (about 1.4 would by chance alone), **but it doesn't carry over** from one season to the next. |

## 📡 The channels

Each page answers one question, with an interactive graphic up top and a written report below.

<table>
<tr>
<td width="50%"><img src="docs/img/home.jpg" alt="Homepage: the extended whistle forecast"><br><b>Homepage · The Extended Whistle Forecast</b><br>The last week of games as a 7-day forecast: blown calls become the weather.</td>
<td width="50%"><img src="docs/img/day.jpg" alt="One day opened up as a local forecast"><br><b>Homepage · Local forecast</b><br>Open any day to see every game and every blown call, in the league's words.</td>
</tr>
<tr>
<td><img src="docs/img/accuracy.jpg" alt="CH 01 Market Watch: the error rate as a stock ticker"><br><b>CH 01 · Market Watch</b><br>The league's error rate traded like a stock, daily since 2015. Lower is better.</td>
<td><img src="docs/img/calls.jpg" alt="CH 02 Crime Watch: a police lineup of the most-missed calls"><br><b>CH 02 · Crime Watch</b><br>A police lineup of the calls most likely to get away.</td>
</tr>
<tr>
<td><img src="docs/img/home-court.jpg" alt="CH 03 Decision Desk: home vs away as an election night"><br><b>CH 03 · Decision Desk</b><br>Election night: every blown call is a vote for the team it helped.</td>
<td><img src="docs/img/refs.jpg" alt="CH 04 Tonight's Draw: a lottery drum of referees"><br><b>CH 04 · Tonight's Draw</b><br>A lottery drum of 85 refs. Draw one and compare them with an average ref.</td>
</tr>
<tr>
<td><img src="docs/img/teams.jpg" alt="CH 05 Sports Desk: luck standings for all 30 teams"><br><b>CH 05 · Sports Desk</b><br>Luck standings: calls that went each team's way, minus calls that hurt them.</td>
<td><img src="docs/img/misses.jpg" alt="CH 06 Caught on Tape: the latest blown calls in crunch time"><br><b>CH 06 · Caught on Tape</b><br>The 60 latest blown calls in the final 30 seconds of one-possession games.</td>
</tr>
<tr>
<td><img src="docs/img/library.jpg" alt="CH 07 The Archive: every blown call searchable"><br><b>CH 07 · The Archive</b><br>All 6,752 blown calls, searchable by player, team, ref, call type or date.</td>
<td><img src="docs/img/method.jpg" alt="Station info: the nightly pipeline as a TV master control room"><br><b>Station Info · Master Control</b><br>How it's built, shown as a TV control room with one monitor per pipeline step.</td>
</tr>
</table>

<details>
<summary><b>📖 Every channel also has a written report underneath</b></summary>
<br>
<img src="docs/img/report.jpg" alt="The written report under CH 01" width="860">
</details>

<details>
<summary><b>📱 It works on phones too</b></summary>
<br>
<p align="center">
<img src="docs/img/phone-home.jpg" alt="Homepage on a phone" width="260">
<img src="docs/img/phone-refs.jpg" alt="CH 04 on a phone" width="260">
<img src="docs/img/phone-misses.jpg" alt="CH 06 on a phone" width="260">
</p>
</details>

## ⚙️ How it works

```mermaid
flowchart LR
    A["🏀 official.nba.com<br>L2M reports"] --> D
    B["🗄️ L2M archive<br>2015–2025"] --> D
    C["📊 Basketball-Reference<br>players · ref crews"] --> D
    D["🧹 Clean & match names<br>Python"] --> E[("🦆 DuckDB<br>warehouse")]
    E --> F["✅ Data tests<br>pytest"]
    F --> G["📐 Statistics<br>statsmodels · scipy"]
    G --> H["📦 JSON"]
    H --> I["📺 React site<br>Vercel"]
```

Every night at 11:00 UTC a **GitHub Actions** job lints the code, fetches the new reports, rebuilds the
warehouse, runs the data tests, recomputes every number and commits the results. **Vercel** sees the commit
and redeploys. If a test fails, nothing ships.

| Step | What happens | Where |
|---|---|---|
| 📥 **Collect** | Polite scraping with per-host rate limits and an on-disk cache. Pulls the newest reports from the league, including late-numbered games a simple scan would miss. | `pipeline/ingest_*.py` |
| 🧹 **Clean** | Matches player and referee names across three sources, including garbled accents (`P?ltl` → `Pöltl`). | `pipeline/names.py` |
| 🦆 **Store** | One DuckDB file. Derived fields (who benefited, missed vs wrong call) are computed in SQL. | `pipeline/build.py` |
| ✅ **Test** | 23 pytest checks on the built warehouse: no repeated plays, only known grades, 2–4 refs a game, no missing days in a season. | `tests/` |
| 📐 **Analyse** | Wilson intervals, logistic regression with fixed effects, an expected-error model and empirical-Bayes shrinkage for refs. | `analysis/findings.py` |
| 📺 **Publish** | React 19 + TypeScript + Vite, with hand-built SVG charts and no chart library. | `site/` |

## 🔬 Can the data be trusted?

The 2015–2025 reports come from a community archive, so I **audited it against the league's original PDFs**.
I wrote my own PDF parser (`pipeline/parse_pdf.py`), read **301 randomly sampled games**, and compared them
row by row with the archive:

- ✅ **98.7%** of plays agree on all five fields once differences of form (like `Jr.` suffixes) are ignored
- ✅ **100%** of the plays in the PDFs were found in the archive
- ✅ Every disagreement was checked by hand. Full write-up: [`docs/ARCHIVE_AUDIT.md`](docs/ARCHIVE_AUDIT.md)

## 🛠️ Run it yourself

You need [uv](https://docs.astral.sh/uv/) and Node 20+.

```bash
uv sync                              # Python dependencies
uv run python -m pipeline.run        # first run downloads everything (~1 hr, rate-limited); later runs only fetch new games
uv run pytest -q                     # data-quality checks
cd site && npm install && npm run dev
```

Lint with `uv run ruff check .` and `cd site && npm run lint`. Both run in CI and must be clean.

<details>
<summary><b>📁 Project layout</b></summary>

```
whistle-watch/
├── pipeline/         # scraping, PDF parsing, name matching, warehouse build
├── analysis/         # statistics → site/public/data/*.json
├── tests/            # data-quality checks on the warehouse
├── site/             # the React site (one folder per page, shared broadcast components)
├── docs/             # study guide, archive audit, screenshots
└── .github/workflows # the nightly refresh
```

</details>

**New here?** [`docs/GUIDE.md`](docs/GUIDE.md) walks through every step and every statistical choice.

## ⚠️ Limits

- Reports only cover the **last two minutes of close games**, and only plays the league thinks are notable.
- **The league grades itself.**
- Reports don't say *which* official missed a call, so mistakes are charged to the whole crew.
- Several questions are tested at once, so treat any single p-value near 0.05 with caution.

## 🙏 Credits

- 2015–2025 parsed reports: [atlhawksfanatic/L2M](https://github.com/atlhawksfanatic/L2M) (MIT)
- Newer reports: [official.nba.com](https://official.nba.com/)
- Player data and some referee crews: [Basketball-Reference](https://www.basketball-reference.com/), fetched within its `robots.txt` crawl delay

## 📄 License

The code is [MIT licensed](LICENSE). The data is not: L2M reports belong to the NBA, player data to
Basketball-Reference, and the 2015–2025 archive keeps its own MIT license.

<div align="center">
<sub>Channel 7 is fictional. Not affiliated with or endorsed by the NBA.</sub>
</div>
