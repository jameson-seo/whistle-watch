# Study guide: how Whistle Audit works

Read this top to bottom once, then run each step yourself. By the end you should be able
to explain every number on the site, and defend every choice in an interview.

---

## 1. The data, and why it's special

The NBA publishes a **Last Two Minute (L2M) report** after every game that is close late.
For each notable play in the last 2:00 of the 4th quarter (and all of overtime) it lists:

| field | example |
|---|---|
| clock | `01:52.0` |
| call type | `Foul: Shooting` |
| committing / disadvantaged player | `Josh Smith` / `Kevin Love` |
| **grade** | `CC` correct call · `CNC` correct non-call · `IC` incorrect call · `INC` incorrect non-call |
| comment | "Smith (HOU) does not make contact with Love (CLE)…" |

Most sports-ref arguments have no ground truth. This does. It's the league's own grading,
which is both the strength (official, consistent) and the main limitation (the league grades
itself, and only the plays it decides are notable).

**Sources** (see `pipeline/config.py`):

1. `atlhawksfanatic/L2M` on GitHub (MIT licence): someone already parsed every report from
   2015 to May 2025, including the old PDFs. Reusing it is a legitimate, credited choice;
   the analysis is our contribution.
2. `official.nba.com/l2m/json/<gameId>.json`: the league's own JSON for newer games. We walk
   every game id of a season; games without a report answer 403.
3. Basketball-Reference: season per-game stats (to define "stars") and box scores (to get
   the referee crew where the archive lacks it). We follow its `robots.txt` (3 s crawl delay).

## 2. The pipeline (`pipeline/`)

```
ingest_archive  ─┐
ingest_l2m_api  ─┼─> build ─> ingest_officials ─> build ─> analysis/findings ─> site/public/data/*.json
                 │      (DuckDB warehouse)
```

`uv run python -m pipeline.run` does all of it. Things worth knowing:

* **`http.py`: polite, cached fetching.** Every download is written to `data/raw/…` and never
  fetched again. A missing report is cached as a `.missing` marker. One request at a time, with a
  per-host delay. This is why the nightly job is cheap: it only fetches new games.
* **`build.py`: one clean table.** Both sources are mapped to the same columns. The
  interesting derived fields are written in SQL at the bottom so they're easy to audit:
  * `is_error = decision in ('IC','INC')`
  * `benefit_side`: who gained from a mistake. For a **missed** call (INC), the team that
    committed the foul gained. For a **wrong** call (IC), the other team gained.
  * `committing_star`: is the player a top-25 scorer that season?
* **`names.py`: entity resolution.** `Nikola Jokić` vs `Nikola Jokic`, `Jaren Jackson Jr.` vs
  `Jaren Jackson`, archive rows where accents became `?` (`Jakob P?ltl`). Match rate on fouls
  is above 97%, and a test enforces it.
* **New-season JSON has no team on each play.** We recover it by parsing the comment text:
  "Leonard (**LAC**) goes to…".

## 3. Data-quality tests (`tests/test_warehouse.py`)

`uv run pytest`. These caught two real problems during the build:

* 5 archive plays had impossible clocks (`12:00` left in a *last-two-minutes* report). They're now
  treated as unknown.
* One 2016 game listed only two referees (a ref left injured). The test was wrong, not the data.

The nightly GitHub Action runs these **before** publishing, so bad data never reaches the site.
This is the same idea as the automated tests you wrote in your co-op, applied to data.

## 3b. Checking the archive we didn't build (`pipeline/parse_pdf.py`, `pipeline/audit_archive.py`)

Reusing someone else's parsed archive is fine, but "I trusted it" is a weak answer in an interview.
So we checked it against the league's originals with our own parser:

```
uv run python -m pipeline.audit_archive     # ~10 min the first time (polite downloads), seconds after
```

* **Where the PDFs come from.** The links are read from the league's own archive page, not
  guessed, and downloaded through `http.py` (cached, 1.5 s apart). Only 2015 to early 2019-20 has
  PDFs; after that the league publishes structured data, which the archive reads directly.
* **The parser** reads every character's position, finds the table header, and gives each piece of
  text to the nearest column. Plain text extraction can't do this: "Foul: Shooting Josh Smith Kevin
  Love" has no column breaks in it.
* **The comparison.** A fixed random sample of 301 games (60 per season), aligned play by play on
  period + clock, comparing clock, call type, both players and the grade.
* **The result** is in [`ARCHIVE_AUDIT.md`](ARCHIVE_AUDIT.md), with every disagreement in
  `archive_audit_disagreements.csv`. On 5,699 plays: 96.0% agree character for character, 98.7% once
  harmless differences of form are ignored (`Jr.`, accents, `Wes` vs `Wesley`), and **no grade was
  flipped**. The real problems were small: a few missing grades and names, and one scrambled game.
* **It checked us too.** The first run flagged rows our parser had dropped and a column it had lost.
  Both are fixed and are now tests (`tests/test_parse_pdf.py`, on PDFs kept in `tests/fixtures/`).
  When two sources disagree, either one can be wrong. Expect to be asked how you knew which.

The audit isn't part of `pipeline.run` and changes nothing in the warehouse or the site. Its value
is the sentence you can now say: *"I checked the archive against the league's original PDFs."*

## 4. The statistics (`analysis/findings.py`)

### Wilson interval: "how sure are we about a rate?"
A rate like 37% of travels missed comes with a 95% interval. Wilson is used instead of
`p ± 1.96·√(p(1−p)/n)` because the simple version breaks for small `n` or rates near 0 or 1.

### Logistic regression with fixed effects: "is it the star, or the kind of foul?"
Raw numbers say fouls on stars go uncalled *less* often (4.3% vs 5.1%). But stars get fouled
differently (more shooting fouls, fewer loose-ball fouls), and call types have very different miss
rates. So we fit:

```
missed ~ star_committing + star_fouled + home + C(call_type) + C(season)
```

`C(...)` gives every call type and season its own baseline ("fixed effects"). The star coefficient
then answers: *for the same kind of foul in the same season, does being a star change the odds?*
The odds ratio is ~1.0 with an interval spanning 1, so no. **This is confounding**, the most
common interview topic in applied stats. Be ready to explain it with this example.

### Expected errors: "comparing refs fairly"
Error rates fell from ~14% (2015) to ~5% (2025). A ref who retired in 2018 looks bad simply
because of when they worked. So for every graded play we predict P(error) from
season + call type + playoffs only (no ref info), sum those per ref to get **expected errors**,
and compare: `score = observed / expected`. 1.0 = exactly as expected.

### Empirical Bayes shrinkage: "don't rank noise"
A ref with 60 games might show 1.3× by luck. We assume every ref's true score comes from a shared
distribution, Gamma(a, b), estimate `a, b` from **all refs at once** (maximum marginal likelihood),
then each ref's estimate is pulled toward 1.0 in proportion to how little data they have:

```
posterior = Gamma(a + observed, b + expected)
```

The fitted prior is itself a finding: its standard deviation (~3.6%) is the best estimate of how much
refs *truly* differ. It's small. On the site, hollow dots are raw scores and solid dots are shrunk.
Watching them collapse toward 1.0 is the whole idea in one picture. (Same model family as
batting-average shrinkage in baseball; search "empirical Bayes baseball" if you want the classic example.)

### Testing the playoff home edge, and checking it
* Regular season: 50.3% of mistakes favour the home team, a coin flip with a tight interval.
* Playoffs: ~56%. A two-proportion z-test says the difference is unlikely to be chance (p ≈ 0.01).
* **Robustness**: mistakes tend to favour the team that ends up *losing* (they are part of why it
  stayed close), and better teams play at home in the playoffs. So we compare each playoff group
  with the *same* regular-season group (home team won vs lost). The playoff edge is there in both,
  but smaller and within noise for home teams that won.
* **Multiple testing**: we ran several tests; one p ≈ 0.01 among them is a lead, not proof.
  The site says so. Saying this out loud in an interview is a strong signal.

## 5. The site (`site/`)

React + TypeScript + Vite, with charts drawn by hand in SVG (no chart library), so every pixel is
explainable. `src/charts/core.tsx` has the shared pieces (scales, ticks, tooltip). Every headline
on the page is computed from the JSON, so the text stays true after each nightly refresh.

```
cd site
npm install
npm run dev        # http://localhost:5173
```

## 6. Things to try next (good extensions to talk about)

1. **Crew-chief model.** Fit the score for crew chiefs only, or a model with one effect per ref
   in each game (a mixed model) so errors are not just split evenly across the crew.
2. **Score-state control.** Join play-by-play to know who was *leading* at each play, which is a
   cleaner control for the home-edge question than the final result.
3. **Betting angle.** Do teams that "benefited" from errors cover the spread more often? Are
   closing lines moved by which ref crew is assigned?
4. **Live season page.** Ref and team ledgers for the current season only.

## 7. Interview cheat sheet

* *"What's the most interesting thing you found?"* The refs-barely-differ result. Raw rates
  suggest 2× differences; after adjusting for era and shrinking, true spread is ~3–4%.
* *"How do you know it's not just noise?"* Intervals everywhere; shrinkage for small samples;
  robustness splits; I flag multiple testing.
* *"What's the weakest part?"* The league grades itself and only grades "notable" plays, and
  errors are charged to the whole crew. These are limits of the data, stated on the site.
* *"What did you build vs. reuse?"* Reused a parsed archive for 2015–25 (credited); built the
  ingestion for new seasons, entity resolution, the warehouse, tests, models, nightly CI and the site.
