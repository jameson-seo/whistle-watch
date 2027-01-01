"""Every number on the site comes from here. Reads data/warehouse.duckdb and
writes one JSON file per section to site/public/data/.

Statistical approach, in one place:
  * rates get Wilson 95% intervals (honest for small counts)
  * 'is there a bias?' questions use logistic regression with call-type and
    season fixed effects, reported as odds ratios with 95% CIs
  * per-referee rates use empirical-Bayes shrinkage (beta-binomial), so a ref
    with 40 graded plays is not ranked on noise
"""

import json
import math
import warnings
from datetime import date

import duckdb
import numpy as np
import pandas as pd
import statsmodels.formula.api as smf
from scipy import stats
from scipy.optimize import minimize
from scipy.special import betaln

from pipeline.config import SITE_DATA, WAREHOUSE

warnings.filterwarnings("ignore")
Z = 1.959964
MIN_REF_GAMES = 50


# ---------------------------------------------------------------- stats helpers


def wilson(k, n):
    if n == 0:
        return (None, None)
    p = k / n
    d = 1 + Z**2 / n
    c = (p + Z**2 / (2 * n)) / d
    h = Z * math.sqrt(p * (1 - p) / n + Z**2 / (4 * n * n)) / d
    return (c - h, c + h)


def rate_row(k, n, **extra):
    lo, hi = wilson(k, n)
    return {**extra, "n": int(n), "k": int(k), "rate": k / n if n else None, "lo": lo, "hi": hi}


def fit_beta_binomial(k: np.ndarray, n: np.ndarray) -> tuple[float, float]:
    """Maximum-likelihood prior (alpha, beta) shared by all referees."""

    def nll(params):
        a, b = np.exp(params)
        return -np.sum(betaln(k + a, n - k + b) - betaln(a, b))

    p0 = k.sum() / n.sum()
    res = minimize(nll, x0=np.log([p0 * 50, (1 - p0) * 50]), method="Nelder-Mead")
    return tuple(np.exp(res.x))


def shrink(df: pd.DataFrame, k: str, n: str) -> pd.DataFrame:
    a, b = fit_beta_binomial(df[k].to_numpy(float), df[n].to_numpy(float))
    post_a, post_b = a + df[k], b + df[n] - df[k]
    out = df.copy()
    out["raw_rate"] = df[k] / df[n]
    out["shrunk_rate"] = post_a / (post_a + post_b)
    out["lo"] = stats.beta.ppf(0.05, post_a, post_b)  # 90% credible interval
    out["hi"] = stats.beta.ppf(0.95, post_a, post_b)
    out.attrs["prior"] = {"alpha": a, "beta": b, "prior_mean": a / (a + b), "prior_strength": a + b}
    return out


def logit_or(df: pd.DataFrame, formula: str, term: str) -> dict:
    """Odds ratio for one term of a logistic regression, with a 95% CI."""
    df = df.dropna().astype(
        {
            c: "float64"
            for c in df.columns
            if df[c].dtype.kind in "biu" or str(df[c].dtype) in ("Int32", "Int64", "boolean")
        }
    )
    m = smf.logit(formula, data=df).fit(disp=0, maxiter=200)
    b, se = m.params[term], m.bse[term]
    return {
        "odds_ratio": float(np.exp(b)),
        "lo": float(np.exp(b - Z * se)),
        "hi": float(np.exp(b + Z * se)),
        "p_value": float(m.pvalues[term]),
        "n": int(m.nobs),
    }


# ---------------------------------------------------------------- sections


def overview(con):
    r = con.execute(
        """select count(distinct game_id), count(*) filter (where is_graded),
                  count(*) filter (where is_error), count(*) filter (where decision='INC'),
                  min(season), max(season), max(game_date)
           from plays"""
    ).fetchone()
    games, graded, errors, inc, s0, s1, last = r
    return {
        "games": games,
        "graded_plays": graded,
        "errors": errors,
        "error_rate": errors / graded,
        "missed_call_share": inc / errors,
        "first_season": s0,
        "last_season": s1,
        "last_game_date": str(last),
        "refs": con.execute("select count(distinct official) from officials").fetchone()[0],
        "built": date.today().isoformat(),
    }


def by_season(con):
    df = con.execute(
        """select season, playoff, count(*) filter (where is_graded) n,
                  count(*) filter (where is_error) k,
                  count(*) filter (where decision='INC') inc,
                  count(*) filter (where decision='IC') ic,
                  count(distinct game_id) games
           from plays group by all order by season, playoff"""
    ).df()
    # the game with the most blown calls in each season, for the season quote board
    worst = con.execute(
        """select season, playoff, game_id, any_value(game_date) d, any_value(away) away, any_value(home) home,
                  count(*) filter (where is_error) k
           from plays group by season, playoff, game_id
           qualify row_number() over (partition by season, playoff order by k desc, d) = 1"""
    ).df()
    worst = {(int(w.season), bool(w.playoff)): w for w in worst.itertuples()}
    rows = []
    for r in df.itertuples():
        row = rate_row(r.k, r.n, season=int(r.season), playoff=bool(r.playoff), games=int(r.games))
        row["missed_calls"], row["bad_calls"] = int(r.inc), int(r.ic)
        row["errors_per_game"] = r.k / r.games
        w = worst[(int(r.season), bool(r.playoff))]
        row["worst_game"] = {"k": int(w.k), "date": str(w.d), "away": w.away, "home": w.home}
        rows.append(row)
    return rows


def index_daily(con, window: int = 30):
    """The Whistle Index as a daily price: for every game day, the share of graded
    calls marked wrong over the trailing `window` game days (regular season and
    playoffs). Also each day's own counts, shown as volume."""
    df = con.execute(
        """select g.game_date d, count(*) filter (where p.is_graded) n, count(*) filter (where p.is_error) k
           from plays p join games g using (game_id)
           group by 1 having count(*) filter (where p.is_graded) > 0 order by 1"""
    ).df()
    n = df.n.rolling(window, min_periods=10).sum()
    k = df.k.rolling(window, min_periods=10).sum()
    df["r"] = k / n
    df = df.dropna(subset=["r"])
    return {"window": window, "days": [{"d": r.d, "r": r.r, "n": int(r.n), "k": int(r.k)} for r in df.itertuples()]}


def by_call_type(con):
    df = con.execute(
        """select call_family, call_subtype, count(*) filter (where is_graded) n,
                  count(*) filter (where is_error) k,
                  count(*) filter (where decision='INC') inc,
                  count(*) filter (where decision='IC') ic
           from plays where call_family is not null and is_graded
           group by all having count(*) >= 150 order by k*1.0/n desc, call_family, call_subtype"""
    ).df()
    out = []
    for r in df.itertuples():
        row = rate_row(r.k, r.n, family=r.call_family, subtype=r.call_subtype)
        row["missed_calls"], row["bad_calls"] = int(r.inc), int(r.ic)
        out.append(row)
    return out


def by_clock(con):
    df = con.execute(
        """select least(floor(clock_s / 15) * 15, 105)::int bucket,
                  count(*) n, count(*) filter (where is_error) k
           from plays where is_graded and period = 'Q4' and clock_s <= 120
           group by 1 order by 1"""
    ).df()
    return [rate_row(r.k, r.n, seconds_left=int(r.bucket)) for r in df.itertuples()]


def home_bias(con):
    err = con.execute(
        """select season, playoff, benefit_side from plays
           where is_error and benefit_side is not null"""
    ).df()
    k = int((err.benefit_side == "home").sum())
    n = len(err)
    test = stats.binomtest(k, n, 0.5)
    seasons = [
        rate_row(int((g.benefit_side == "home").sum()), len(g), season=int(s))
        for s, g in err[~err.playoff].groupby("season")
    ]
    po = err[err.playoff]
    rs = err[~err.playoff]
    po_k = int((po.benefit_side == "home").sum())
    rs_k = int((rs.benefit_side == "home").sum())
    # two-proportion test: is the playoff home share different from the regular season?
    p_pool = (po_k + rs_k) / (len(po) + len(rs))
    z_diff = (po_k / len(po) - rs_k / len(rs)) / math.sqrt(p_pool * (1 - p_pool) * (1 / len(po) + 1 / len(rs)))
    # Model: on graded plays, does the committing team being at home change
    # the odds of a missed call in its favour? Controls: call subtype + season.
    graded = con.execute(
        """select (decision='INC')::int missed, (committing_side='home')::int home,
                  coalesce(call_subtype, 'other') subtype, season::varchar season
           from plays
           where is_graded and committing_side is not null and call_family = 'Foul'"""
    ).df()
    common = graded.subtype.value_counts()
    graded = graded[graded.subtype.isin(common[common >= 200].index)]
    model = logit_or(graded, "missed ~ home + C(subtype) + C(season)", "home")
    # Robustness: playoff home teams are usually the better team. Split by
    # whether the home team went on to win; the playoff edge should survive
    # inside both groups if it is not just 'better teams get the calls'.
    strata = con.execute(
        """select p.playoff, g.home_score > g.away_score home_won,
                  count(*) n, count(*) filter (where benefit_side = 'home') k
           from plays p join games g using (game_id)
           where is_error and benefit_side is not null group by all order by all"""
    ).df()
    robustness = [rate_row(r.k, r.n, playoff=bool(r.playoff), home_won=bool(r.home_won)) for r in strata.itertuples()]
    return {
        "robustness_by_result": robustness,
        "errors_with_side": n,
        "home_share": k / n,
        "ci": wilson(k, n),
        "p_value": test.pvalue,
        # smallest home share that could be told apart from 50% (80% power)
        "detectable_share": 0.5 + 2.8 * math.sqrt(0.25 / n),
        "regular_season": rate_row(rs_k, len(rs)),
        "playoffs": {
            **rate_row(po_k, len(po)),
            "p_value": stats.binomtest(po_k, len(po), 0.5).pvalue,
            "p_value_vs_regular": 2 * stats.norm.sf(abs(z_diff)),
        },
        "by_season": seasons,
        "model_missed_foul_home": model,
    }


def star_effect(con):
    df = con.execute(
        """select (decision='INC')::int missed,
                  committing_star::int c_star, disadvantaged_star::int d_star,
                  (committing_side='home')::int home,
                  coalesce(call_subtype, 'other') subtype, season::varchar season
           from plays
           where is_graded and call_family = 'Foul' and committing_matched
                 and committing_side is not null"""
    ).df()
    common = df.subtype.value_counts()
    df = df[df.subtype.isin(common[common >= 200].index)]
    f = "missed ~ c_star + d_star + home + C(subtype) + C(season)"

    def rates(col):
        return [rate_row(int(g.missed.sum()), len(g), star=bool(v)) for v, g in df.groupby(col)]

    top = list(df.subtype.value_counts().index[:4])

    def lanes(col):
        """The foul-type mix: how each group's fouls split across call types, and the
        miss rate inside each type. Smaller types fold into 'Other'."""
        g = df.assign(lane=df.subtype.where(df.subtype.isin(top), "Other"))
        out = []
        for lane in [*top, "Other"]:
            row = {"lane": lane}
            for flag, key in ((1, "star"), (0, "rest")):
                x = g[(g.lane == lane) & (g[col] == flag)]
                row[f"n_{key}"] = len(x)
                row[f"rate_{key}"] = round(float(x.missed.mean()), 5) if len(x) else None
            row["rate"] = round(float(g[g.lane == lane].missed.mean()), 5)
            out.append(row)
        return out

    return {
        "definition": "Top 25 in points per game that season (min. half the season's games).",
        "committing": {"rates": rates("c_star"), "model": logit_or(df, f, "c_star"), "lanes": lanes("c_star")},
        "disadvantaged": {"rates": rates("d_star"), "model": logit_or(df, f, "d_star"), "lanes": lanes("d_star")},
    }


def fit_gamma_poisson(o: np.ndarray, e: np.ndarray) -> tuple[float, float]:
    """Prior Gamma(a, b) on each ref's error ratio (observed / expected), fitted
    by maximum marginal (negative-binomial) likelihood."""
    from scipy.special import gammaln

    def nll(params):
        a, b = np.exp(params)
        return -np.sum(gammaln(a + o) - gammaln(a) + a * np.log(b / (b + e)) + o * np.log(e / (b + e)))

    res = minimize(nll, x0=np.log([20.0, 20.0]), method="Nelder-Mead")
    return tuple(np.exp(res.x))


def referees(con):
    """Refs worked different eras (error rates fell by half since 2015) and
    different mixes of plays, so raw error rates are not comparable. For each
    graded play the model predicts the chance of an error from season, call type and
    playoff status alone; a ref's score is observed errors / expected errors,
    shrunk toward 1.0 with a gamma-Poisson prior.

    Caveat: an error is charged to the whole 3-person crew, since reports do not
    say which official missed it.
    """
    plays = con.execute(
        """select play_id, game_id, is_error::int err, season::varchar season, playoff::int po,
                  coalesce(call_family || ': ' || call_subtype, 'other') ct,
                  benefit_side
           from plays where is_graded"""
    ).df()
    common = plays.ct.value_counts()
    plays["ct"] = plays.ct.where(plays.ct.isin(common[common >= 200].index), "other")
    m = smf.logit("err ~ C(season) + C(ct) + po", data=plays).fit(disp=0, maxiter=200)
    plays["expected"] = m.predict(plays)

    crew = con.execute("select distinct game_id, official, slot from officials").df()
    j = crew.merge(plays, on="game_id")
    j["home_err"] = (j.err.astype(bool) & (j.benefit_side == "home")).astype(int)
    j["side_err"] = (j.err.astype(bool) & j.benefit_side.notna()).astype(int)
    df = (
        j.groupby("official")
        .agg(
            games=("game_id", "nunique"),
            n=("err", "size"),
            k=("err", "sum"),
            e=("expected", "sum"),
            home_k=("home_err", "sum"),
            side_n=("side_err", "sum"),
            first_season=("season", "min"),
            last_season=("season", "max"),
        )
        .reset_index()
    )
    chief = crew[crew.slot == 1].groupby("official").game_id.nunique()
    df["chief_games"] = df.official.map(chief).fillna(0)
    df = df[df.games >= MIN_REF_GAMES].reset_index(drop=True)

    a, b = fit_gamma_poisson(df.k.to_numpy(float), df.e.to_numpy(float))
    pa, pb = a + df.k, b + df.e
    df["ratio"] = pa / pb
    df["lo"] = stats.gamma.ppf(0.05, pa, scale=1 / pb)
    df["hi"] = stats.gamma.ppf(0.95, pa, scale=1 / pb)

    # each ref's most-blown kinds of call, for the card under their name
    def kind(fam, sub):
        sub = sub if isinstance(sub, str) and sub else "Other"
        special = {
            "Defense 3 Second": "defensive 3 seconds",
            "Away from Play": "away-from-play fouls",
            "Out-of-Bounds": "out-of-bounds calls",
            "Traveling": "traveling",
            "Loose Ball": "loose-ball fouls",
        }
        if sub in special:
            return special[sub]
        if fam == "Foul":
            return f"{sub.lower()} fouls"
        if fam == "Violation":
            return f"{sub.lower()} violations"
        return sub.lower() + ("s" if sub.endswith("Violation") else "")

    errs = con.execute(
        """select o.official, p.call_family fam, p.call_subtype sub, count(*) k
           from plays p join (select distinct game_id, official from officials) o using (game_id)
           where p.is_error group by all"""
    ).df()
    errs["kind"] = [kind(f, s_) for f, s_ in zip(errs.fam, errs["sub"], strict=True)]
    errs = errs.groupby(["official", "kind"], as_index=False).k.sum()
    top_kinds = {
        o: [[r.kind, int(r.k)] for r in g.sort_values(["k", "kind"], ascending=[False, True]).head(3).itertuples()]
        for o, g in errs.groupby("official")
    }

    hb = shrink(df.rename(columns={"home_k": "hk", "side_n": "hn"}), "hk", "hn")
    league_home = df.home_k.sum() / df.side_n.sum()

    out = []
    for i, r in df.iterrows():
        out.append(
            {
                "official": r.official,
                "games": int(r.games),
                "chief_games": int(r.chief_games),
                "graded": int(r.n),
                "errors": int(r.k),
                "expected": float(r.e),
                "raw_rate": r.k / r.n,
                "ratio": r.ratio,
                "lo": r.lo,
                "hi": r.hi,
                "home_raw": r.home_k / r.side_n if r.side_n else None,
                "home_share": hb.loc[i, "shrunk_rate"],
                "home_lo": hb.loc[i, "lo"],
                "home_hi": hb.loc[i, "hi"],
                "home_n": int(r.side_n),
                "seasons": [int(r.first_season), int(r.last_season)],
                "most_missed": top_kinds.get(r.official, []),
            }
        )
    return {
        "min_games": MIN_REF_GAMES,
        "league_rate": float(plays.err.mean()),
        # a + b is how many 'expected errors' of evidence the prior is worth.
        "prior": {"a": a, "b": b, "sd_of_true_ratios": math.sqrt(a) / b},
        "credibly_better": int((df.hi < 1).sum()),
        "credibly_worse": int((df.lo > 1).sum()),
        "league_home_share": league_home,
        "home_prior_strength": hb.attrs["prior"]["prior_strength"],
        "home_outliers": int(((hb.lo > league_home) | (hb.hi < league_home)).sum()),
        "refs": sorted(out, key=lambda x: x["ratio"]),
    }


def teams(con):
    df = con.execute(
        """with e as (
             select season, home team, (benefit_side='home')::int fav, (benefit_side='away')::int ag, game_id
             from plays where is_error and benefit_side is not null and not playoff
             union all
             select season, away, (benefit_side='away')::int, (benefit_side='home')::int, game_id
             from plays where is_error and benefit_side is not null and not playoff)
           select team, season, sum(fav) for_, sum(ag) against, count(distinct game_id) games
           from e group by all order by season, team"""
    ).df()
    g = con.execute(
        """select team, season, count(*) report_games from (
                 select home team, season, game_id from games where not playoff
                 union all select away, season, game_id from games where not playoff)
               group by all"""
    ).df()
    df = df.drop(columns="games").merge(g, on=["team", "season"], how="right").fillna(0)
    df = df.sort_values(["season", "team"]).reset_index(drop=True)
    df["net"] = df.for_ - df.against
    seasons = [
        {
            "team": r.team,
            "season": int(r.season),
            "for": int(r.for_),
            "against": int(r.against),
            "net": int(r.net),
            "games": int(r.report_games),
        }
        for r in df.itertuples()
    ]
    tot = df.groupby("team")[["for_", "against", "net", "report_games"]].sum().reset_index()
    total = [
        {
            "team": r.team,
            "for": int(r.for_),
            "against": int(r.against),
            "net": int(r.net),
            "games": int(r.report_games),
            "net_per_100": 100 * r.net / r.report_games,
            # if every error were a coin flip, net would be ~N(0, sqrt(errors))
            "z": r.net / math.sqrt(r.for_ + r.against),
        }
        for r in tot.sort_values(["net", "team"], ascending=[False, True]).itertuples()
    ]
    beyond2 = sum(abs(t["z"]) > 2 for t in total)
    return {
        "total": total,
        "by_season": seasons,
        "beyond_2sd": beyond2,
        "expected_beyond_2sd_by_chance": round(len(total) * 0.0455, 1),
    }


def players(con):
    q = """select {col} player, count(*) filter (where is_graded) involved,
                  count(*) filter (where decision='INC') missed
           from plays where call_family = 'Foul' and {col} is not null and {col}_matched
           group by 1 having count(*) filter (where is_graded) >= 60"""
    out = {}
    for role, col in (("got_away_with", "committing"), ("didnt_get_the_call", "disadvantaged")):
        df = con.execute(q.format(col=col)).df()
        df["rate"] = df.missed / df.involved
        df = df.sort_values(["missed", "involved", "player"], ascending=[False, True, True]).head(25)
        out[role] = [
            {"player": r.player, "involved": int(r.involved), "missed": int(r.missed), "rate": r.rate}
            for r in df.itertuples()
        ]
    return out


def player_lookup(con):
    """Every player's fouls by season, both sides of the foul, for the player lookup.
    Each season row is [season, committed graded, committed missed, fouled graded,
    fouled missed, star that season (0/1)]. Players with fewer than 10 graded fouls in
    total are left out."""
    q = """select {col} player, season, count(*) filter (where is_graded) n,
                  count(*) filter (where decision='INC') k, bool_or({col}_star) star
           from plays where call_family = 'Foul' and {col} is not null and {col}_matched
           group by 1, 2"""
    c = con.execute(q.format(col="committing")).df()
    d = con.execute(q.format(col="disadvantaged")).df()
    m = c.merge(d, on=["player", "season"], how="outer", suffixes=("_c", "_d"))
    for col in ("n_c", "k_c", "n_d", "k_d"):
        m[col] = m[col].fillna(0).astype(int)
    m["star"] = (m.star_c.fillna(False).astype(bool) | m.star_d.fillna(False).astype(bool)).astype(int)
    tot = m.groupby("player")[["n_c", "n_d"]].sum().sum(axis=1)
    m = m[m.player.isin(tot[tot >= 10].index)].sort_values(["player", "season"])
    return {
        "fields": ["season", "committed", "committed_missed", "fouled", "fouled_missed", "star"],
        "players": [
            {
                "name": name,
                "seasons": [[int(r.season), r.n_c, r.k_c, r.n_d, r.k_d, int(r.star)] for r in g.itertuples()],
            }
            for name, g in m.groupby("player", sort=True)
        ],
    }


def national_tv(con):
    df = con.execute(
        """select national_tv, count(*) filter (where is_graded) n, count(*) filter (where is_error) k
           from plays where national_tv is not null group by 1 order by 1"""
    ).df()
    rows = [rate_row(r.k, r.n, national_tv=bool(r.national_tv)) for r in df.itertuples()]
    m = con.execute(
        """select is_error::int err, national_tv::int ntv, coalesce(call_subtype,'other') subtype,
                  season::varchar season
           from plays where is_graded and national_tv is not null"""
    ).df()
    common = m.subtype.value_counts()
    m = m[m.subtype.isin(common[common >= 200].index)]
    return {"rates": rows, "model": logit_or(m, "err ~ ntv + C(subtype) + C(season)", "ntv")}


def worst_misses(con):
    """Recent missed calls in one-possession endings, for the 'feed' page."""
    df = con.execute(
        """select p.game_date, g.away || ' @ ' || g.home matchup, g.home_score, g.away_score,
                  p.period, p.clock_s, p.call_type, p.decision, p.committing, p.disadvantaged,
                  p.committing_team, p.benefit_side, p.comment, p.season
           from plays p join games g using (game_id)
           where p.is_error and p.clock_s <= 30 and abs(g.home_score - g.away_score) <= 3
                 and p.comment is not null
           order by p.game_date desc, g.game_id, p.period desc, p.clock_s, p.play_id limit 60"""
    ).df()
    df["game_date"] = df.game_date.astype(str)
    return json.loads(df.to_json(orient="records"))


def report_sheets(con):
    """Whole report pages for the homepage: recent close games with at least two
    errors, each with every graded call from its last two minutes, in order."""
    games = con.execute(
        """select g.game_id, any_value(p.game_date) game_date, g.away, g.home,
                  g.away_score, g.home_score, count(*) n, sum(p.is_error::int) errs
           from plays p join games g using (game_id)
           where p.is_graded and p.period = 'Q4' and abs(g.home_score - g.away_score) <= 4
           group by all having count(*) between 11 and 14 and sum(p.is_error::int) between 2 and 3
           order by game_date desc limit 8"""
    ).df()
    out = []
    for g in games.itertuples():
        rows = con.execute(
            """select period, clock_s, call_type, committing, disadvantaged, decision, comment
               from plays where game_id = ? and is_graded and period = 'Q4'
               order by clock_s desc""",
            [g.game_id],
        ).df()
        out.append(
            {
                "game_date": str(g.game_date)[:10],
                "away": g.away,
                "home": g.home,
                "away_score": int(g.away_score),
                "home_score": int(g.home_score),
                "rows": json.loads(rows.to_json(orient="records")),
            }
        )
    return out


MAX_SPAN_DAYS = 13  # seven game days must fit inside two weeks


def latest_run(dates: list[str], days: int) -> list[str]:
    """The most recent `days` dates in `dates` (ISO strings) that fit inside two weeks.
    Nights with no games (Christmas Eve, the All-Star break) are simply skipped, but a
    longer hole, such as reports the league has not posted yet, is not papered over.
    Falls back to the last `days` dates if there is no such run yet (early in a season)."""
    have = sorted(set(dates))
    for i in range(len(have) - days, -1, -1):
        run = have[i : i + days]
        if (date.fromisoformat(run[-1]) - date.fromisoformat(run[0])).days <= MAX_SPAN_DAYS:
            return run
    return have[-days:]


def recent_days(con, days: int = 7):
    """The latest week of games: the most recent 7 days with graded reports (see latest_run),
    each with its games and their errors. Moves forward as the pipeline runs. Feeds the
    homepage forecast."""
    dates = latest_run(
        [
            r[0]
            for r in con.execute(
                """select distinct game_date from games g
           where exists (select 1 from plays p where p.game_id = g.game_id and p.is_graded)"""
            ).fetchall()
        ],
        days,
    )
    out = []
    for dte in dates:
        games = con.execute(
            """select g.game_id, g.away, g.home, g.away_score, g.home_score,
                      count(*) filter (where p.is_graded) graded,
                      count(*) filter (where p.is_error) errors
               from games g join plays p using (game_id)
               where g.game_date = ? group by all order by errors desc, g.home""",
            [dte],
        ).df()
        rows = []
        for gm in games.itertuples():
            errs = con.execute(
                """select period, clock_s, call_type, decision, committing from plays
                   where game_id = ? and is_error order by period desc, clock_s desc""",
                [gm.game_id],
            ).df()
            rows.append(
                {
                    "away": gm.away,
                    "home": gm.home,
                    "away_score": int(gm.away_score),
                    "home_score": int(gm.home_score),
                    "graded": int(gm.graded),
                    "errors": int(gm.errors),
                    "calls": json.loads(errs.to_json(orient="records")),
                }
            )
        out.append({"date": dte, "games": rows})
    return out


# ---------------------------------------------------------------- main


def library(con):
    """CH 07's archive: every game, every blown call (with the league's caption), and the
    referees, players and call types they point to. Rows are arrays, not objects, and
    names are stored once and referred to by position, to keep the file small."""
    games = con.execute("""
        select g.game_id, g.game_date, g.home, g.away, g.home_score, g.away_score, g.playoff,
               count(p.play_id) filter (where p.is_graded) as graded
        from games g left join plays p using (game_id)
        group by all order by g.game_date desc, g.game_id desc""").df()
    crews = con.execute("select game_id, official from officials order by game_id, slot").df()
    calls = con.execute("""
        select game_id, period, clock_s, coalesce(call_type, 'Unlisted') as call_type, decision, committing, disadvantaged,
               committing_team, disadvantaged_team,
               case benefit_side when 'home' then home when 'away' then away end as benefit_team,
               coalesce(comment, '') as comment
        from plays where is_error
        order by game_date desc, game_id desc, period desc, clock_s asc""").df()
    involved = con.execute("""
        select player, count(*) as graded from (
            select committing as player from plays where is_graded and committing is not null
            union all
            select disadvantaged from plays where is_graded and disadvantaged is not null)
        group by 1""").df()

    refs = sorted(crews.official.unique())
    ref_at = {r: i for i, r in enumerate(refs)}
    in_calls = set(calls.committing.dropna()) | set(calls.disadvantaged.dropna())
    players = involved[involved.player.isin(in_calls)].sort_values("player")
    player_at = {p: i for i, p in enumerate(players.player)}
    types = sorted(calls.call_type.unique())
    type_at = {t: i for i, t in enumerate(types)}
    game_at = {g: i for i, g in enumerate(games.game_id)}
    crew_of = crews.groupby("game_id").official.apply(lambda s: [ref_at[r] for r in s]).to_dict()

    def idx(m, v):
        return m.get(v, -1) if isinstance(v, str) else -1

    return {
        "refs": refs,
        "players": [[p, int(n)] for p, n in zip(players.player, players.graded, strict=True)],
        "types": types,
        "games": [
            [
                r.game_id,
                r.game_date,
                r.home,
                r.away,
                int(r.home_score),
                int(r.away_score),
                int(r.playoff),
                int(r.graded),
                crew_of.get(r.game_id, []),
            ]
            for r in games.itertuples()
        ],
        "calls": [
            [
                game_at[r.game_id],
                int(r.period[1:]),
                round(float(r.clock_s), 1),
                type_at[r.call_type],
                int(r.decision == "INC"),
                idx(player_at, r.committing),
                idx(player_at, r.disadvantaged),
                r.committing_team if isinstance(r.committing_team, str) else None,
                r.disadvantaged_team if isinstance(r.disadvantaged_team, str) else None,
                r.benefit_team,
                r.comment,
            ]
            for r in calls.itertuples()
        ],
    }


SECTIONS = {
    "overview": overview,
    "seasons": by_season,
    "index_daily": index_daily,
    "call_types": by_call_type,
    "clock": by_clock,
    "home_bias": home_bias,
    "stars": star_effect,
    "referees": referees,
    "teams": teams,
    "players": players,
    "player_lookup": player_lookup,
    "national_tv": national_tv,
    "worst_misses": worst_misses,
    "report_sheets": report_sheets,
    "recent_days": recent_days,
    "library": library,
}


def _clean(o):
    if isinstance(o, dict):
        return {k: _clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [_clean(v) for v in o]
    if isinstance(o, (np.floating, float)):
        return None if not np.isfinite(o) else round(float(o), 5)
    if isinstance(o, np.integer):
        return int(o)
    if isinstance(o, np.bool_):
        return bool(o)
    return o


def main():
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect(str(WAREHOUSE), read_only=True)
    for name, fn in SECTIONS.items():
        data = _clean(fn(con))
        # the lookup is big and only read by the site: write it compact
        dump = (
            json.dumps(data, separators=(",", ":"))
            if name in ("player_lookup", "library")
            else json.dumps(data, indent=1)
        )
        (SITE_DATA / f"{name}.json").write_text(dump, encoding="utf-8")
        print(f"wrote {name}.json")
    con.close()


if __name__ == "__main__":
    main()
