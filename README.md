# Whistle Audit

**What the NBA's own referee grades say, 2015 to today.**

Since 2015 the NBA has published a *Last Two Minute report* for every close game: each notable call
and non-call in the final two minutes, graded right or wrong by the league. This project collects
every report (~100,000 graded plays from ~5,000 games), joins them to referee crews and player stats,
and tests the arguments fans have every night: are refs getting worse, do stars get the whistle,
is there home cooking, and does it matter which ref you get?

## Findings

1. **Refs are getting it right more often.** The share of graded late-game plays marked wrong fell
   from 13.7% in 2014–15 to about 5% in 2024–26.
2. **Violations, not fouls, are where the whistle goes quiet.** Fouls are graded wrong ~6% of the time;
   reviewed travels ~37%, defensive three-seconds ~42%, lane violations ~51%.
3. **No home cooking in the regular season, but a tilt in the playoffs.** Regular-season mistakes favour
   the home team 50.3% of the time (a coin flip); in the playoffs ~56% (p ≈ 0.01 for the difference).
   It holds when comparing like-for-like game outcomes, but it's one of several tests. A lead, not a verdict.
4. **Stars don't get special treatment, and neither do national-TV games.** Stars *appear* to get more calls
   (4.3% vs 5.1% of fouls on them missed), but that's the mix of fouls they draw. With call type and
   season held fixed, the effect is ~0.
5. **Which ref you get barely matters.** Raw error rates differ by 2× between refs, mostly because of
   the era they worked in. Adjusted for season and call mix and shrunk with empirical Bayes, the true
   spread between refs is ~3–4%, with essentially none credibly better or worse than average.

## How it works

```
official.nba.com JSON ─┐
L2M archive (2015–25) ─┼─> DuckDB warehouse ─> tests ─> analysis (statsmodels/scipy) ─> JSON ─> React site
Basketball-Reference ──┘
```

| Part | Tech |
|---|---|
| Ingestion | Python, `requests`, per-host rate limits, on-disk cache (`pipeline/`) |
| Warehouse | DuckDB; derived fields in SQL (`pipeline/build.py`) |
| Entity resolution | Name normalisation across sources, incl. garbled accents (`pipeline/names.py`) |
| Data tests | pytest checks on the built warehouse (`tests/`) |
| Statistics | Wilson intervals, logistic regression with fixed effects, expected-error model, gamma-Poisson empirical Bayes (`analysis/findings.py`) |
| Site | React + TypeScript + Vite, hand-built SVG charts, light/dark (`site/`) |
| Automation | GitHub Actions: nightly ingest, test, build, deploy to GitHub Pages (`.github/workflows/refresh.yml`) |

**New here? Read [`docs/GUIDE.md`](docs/GUIDE.md)**: a walkthrough of every step and every statistical choice.

## Run it

Requires [uv](https://docs.astral.sh/uv/) and Node 20+.

```bash
uv sync
uv run python -m pipeline.run     # first run downloads everything (~1 hr, polite rate limits); later runs only fetch new games
uv run pytest -q                  # data-quality checks
cd site && npm install && npm run dev
```

Each new season, add its end year to `API_SEASONS` in `pipeline/config.py`.

## Limits

* Reports cover only the last two minutes (and overtime) of close games, and only plays the league considers notable.
* The league grades itself.
* Reports don't say which official missed a call, so errors are charged to the whole crew.
* Several hypotheses are tested; treat any single p-value near 0.05 with scepticism.

## Credits

* 2015–2025 parsed reports: [atlhawksfanatic/L2M](https://github.com/atlhawksfanatic/L2M) (MIT).
* Newer reports: [official.nba.com](https://official.nba.com/).
* Player stats and some referee crews: [Basketball-Reference](https://www.basketball-reference.com/), fetched within its `robots.txt` crawl delay.
