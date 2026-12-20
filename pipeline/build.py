"""Turn the raw sources into three clean tables in data/warehouse.duckdb:

  plays      one row per graded play (the unit of analysis)
  games      one row per game that has a report
  officials  one row per (game, referee)
  players    season stats used to tag 'stars'

Run order: ingest_l2m_api -> build -> ingest_officials -> build (see run.py).
"""

import html
import json
import re

import duckdb
import pandas as pd

from .config import (
    ARCHIVE_LAST_SEASON,
    BBREF_DIR,
    L2M_ARCHIVE_CSV,
    L2M_JSON_DIR,
    NBA_TO_BBREF,
    WAREHOUSE,
)
from .names import last_name, norm_name, resolve_garbled

GRADES = {"CC", "CNC", "IC", "INC"}
STAR_TOP_N = 25  # a 'star' = top 25 in points per game that season


# ---------------------------------------------------------------- helpers


def clock_to_seconds(t: str | None) -> float | None:
    """'01:52.0' -> 112.0 seconds left in the period."""
    if not isinstance(t, str) or ":" not in t:
        return None
    m, s = t.split(":", 1)
    try:
        secs = int(m) * 60 + float(s)
    except ValueError:
        return None
    # Reports cover the last 2:00 of Q4 and overtime (5:00). A handful of archive
    # rows carry impossible clocks (e.g. 12:00); treat them as unknown.
    return secs if 0 <= secs <= 300 else None


def split_call(call_type: str | None) -> tuple[str | None, str | None]:
    if not isinstance(call_type, str) or call_type in ("", "NA"):
        return None, None
    fam, _, sub = call_type.partition(":")
    return fam.strip(), (sub.strip() or None)


def _na(v):
    return None if v in (None, "", "NA") or (isinstance(v, float) and pd.isna(v)) else v


# ---------------------------------------------------------------- archive


def load_archive() -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    raw = pd.read_csv(L2M_ARCHIVE_CSV, dtype=str, keep_default_na=False)
    raw = raw[raw["season"].astype(int) <= ARCHIVE_LAST_SEASON]

    plays = pd.DataFrame(
        {
            "game_id": raw["gid"],
            "period": raw["period"],
            "clock_s": raw["time"].map(clock_to_seconds),
            "call_type": raw["call_type"].map(_na),
            "committing": raw["committing"].map(_na),
            "disadvantaged": raw["disadvantaged"].map(_na),
            "committing_side": raw["committing_side"].map(_na),
            "disadvantaged_side": raw["disadvantaged_side"].map(_na),
            "decision": raw["decision"].map(_na),
            "difficulty": raw["Difficulty"].map(_na),
            # the archive keeps the web pages' HTML escapes (Kuzma&apos;s); the live feed is decoded the same way below
            "comment": raw["comments"].map(lambda v: html.unescape(v) if _na(v) else None),
            "source": "archive",
        }
    )

    g = raw.drop_duplicates("gid")
    tv = g["national_tv"].map(_na)
    games = pd.DataFrame(
        {
            "game_id": g["gid"],
            "season": g["season"].astype(int),
            "playoff": g["playoff"].eq("TRUE"),
            "game_date": g["date"],
            "home": g["home"],
            "away": g["away"],
            "home_score": pd.to_numeric(g["home_score"], errors="coerce"),
            "away_score": pd.to_numeric(g["away_score"], errors="coerce"),
            "national_tv": tv.map(lambda v: None if v is None else v != "no"),
            "network": tv.map(lambda v: None if v in (None, "no") else v),
        }
    )

    refs = []
    for _, r in g.iterrows():
        for slot in (1, 2, 3):  # slot 1 is the crew chief
            name = _na(r.get(f"OFFICIAL_{slot}"))
            if name:
                refs.append({"game_id": r["gid"], "official": name.strip(), "slot": slot})
    return plays, games, pd.DataFrame(refs)


# ---------------------------------------------------------------- official.nba.com JSON

_TAGGED = re.compile(r"([A-Za-z'\.\-]+)\s*\(([A-Z]{2,3})\)")


def _side_from_comment(player: str | None, comment: str, home: str, away: str) -> str | None:
    """Comments read like 'Leonard (LAC) goes to, not through, Williams (DAL)...'.
    Find the team tag next to the player's last name."""
    ln = last_name(player)
    if not ln:
        return None
    for name, abbr in _TAGGED.findall(comment or ""):
        if norm_name(name) and norm_name(name).split()[-1] == ln:
            return "home" if abbr == home else "away" if abbr == away else None
    return None


def load_api() -> tuple[pd.DataFrame, pd.DataFrame]:
    plays, games = [], []
    for path in sorted(L2M_JSON_DIR.glob("*.json")):
        d = json.loads(path.read_text(encoding="utf-8"))
        if not d.get("game"):
            continue
        gm = d["game"][0]
        gid = gm["GameId"]
        yy = int(gid[3:5])
        home, away = gm["Home_team_abbr"], gm["Away_team_abbr"]
        games.append(
            {
                "game_id": gid,
                "season": 2000 + yy + 1,
                "playoff": gid.startswith("004"),
                "game_date": gm["GameDate"][:10],
                "home": home,
                "away": away,
                "home_score": gm.get("HomeTeamScore"),
                "away_score": gm.get("VisitorTeamScore"),
                "national_tv": None,
                "network": None,
            }
        )
        for p in d.get("l2m") or []:
            comment = html.unescape(p.get("Comment") or "")
            cs = _side_from_comment(p.get("CP"), comment, home, away)
            ds = _side_from_comment(p.get("DP"), comment, home, away)
            if cs is None and ds is not None:
                cs = "away" if ds == "home" else "home"
            if ds is None and cs is not None and p.get("DP"):
                ds = "away" if cs == "home" else "home"
            plays.append(
                {
                    "game_id": gid,
                    "period": p.get("PeriodName"),
                    "clock_s": clock_to_seconds(p.get("PCTime")),
                    "call_type": _na(p.get("CallType")),
                    "committing": _na(p.get("CP")),
                    "disadvantaged": _na(p.get("DP")),
                    "committing_side": cs,
                    "disadvantaged_side": ds,
                    "decision": _na(p.get("CallRatingName")),
                    "difficulty": _na(p.get("Difficulty")),
                    "comment": comment or None,
                    "source": "api",
                }
            )
    return pd.DataFrame(plays), pd.DataFrame(games)


# ---------------------------------------------------------------- officials from bbref cache


def load_bbref_officials(games: pd.DataFrame) -> pd.DataFrame:
    """Read crews from cached box scores (ingest_officials downloads them)."""
    from .ingest_bbref import _OFFICIALS, _REF_LINK

    rows = []
    for _, g in games.iterrows():
        code = g["game_date"].replace("-", "") + "0" + NBA_TO_BBREF.get(g["home"], g["home"])
        path = BBREF_DIR / "box" / f"{code}.html"
        if not path.exists():
            continue
        m = _OFFICIALS.search(path.read_text(encoding="utf-8", errors="replace"))
        for slot, name in enumerate(_REF_LINK.findall(m.group(0)) if m else [], start=1):
            rows.append({"game_id": g["game_id"], "official": name.strip(), "slot": slot})
    return pd.DataFrame(rows, columns=["game_id", "official", "slot"])


# ---------------------------------------------------------------- players / stars


def load_players(seasons) -> pd.DataFrame:
    from .ingest_bbref import per_game

    frames = []
    for s in seasons:
        if (BBREF_DIR / "per_game" / f"{s}.html").exists():
            frames.append(per_game(s))
    df = pd.concat(frames, ignore_index=True)
    df["name_key"] = df["player"].map(norm_name)
    # Rank only players who played at least half of the season's games so far.
    min_games = df.groupby("season")["games"].transform("max") * 0.5
    eligible = df["games"] >= min_games
    df["ppg_rank"] = df[eligible].groupby("season")["pts_per_game"].rank(ascending=False, method="first")
    df["is_star"] = df["ppg_rank"].le(STAR_TOP_N)
    df["is_all_star"] = df["awards"].astype(str).str.contains(r"\bAS\b", regex=True)
    return df


# ---------------------------------------------------------------- assemble


def build():
    a_plays, a_games, a_refs = load_archive()
    p_plays, p_games = load_api()
    # The API copy wins for any game present in both (newer, cleaner fields).
    a_games = a_games[~a_games["game_id"].isin(p_games.get("game_id", []))]
    a_plays = a_plays[a_plays["game_id"].isin(a_games["game_id"])]

    games = pd.concat([a_games, p_games], ignore_index=True)
    plays = pd.concat([a_plays, p_plays], ignore_index=True)

    # Crews: archive first, then box scores for whatever is still missing.
    refs = a_refs[a_refs["game_id"].isin(games["game_id"])]
    need = games[~games["game_id"].isin(refs["game_id"])]
    refs = pd.concat([refs, load_bbref_officials(need)], ignore_index=True)

    plays.insert(0, "play_id", range(1, len(plays) + 1))
    fam_sub = plays["call_type"].map(split_call)
    plays["call_family"] = fam_sub.str[0]
    plays["call_subtype"] = fam_sub.str[1]
    players = load_players(sorted(games["season"].unique()))
    season_of = plays["game_id"].map(games.set_index("game_id")["season"])
    names_by_season = players.groupby("season")["name_key"].agg(set).to_dict()
    for col in ("committing", "disadvantaged"):
        keys = plays[col].map(norm_name)
        plays[f"{col}_key"] = [
            resolve_garbled(k, names_by_season.get(s, set())) for k, s in zip(keys, season_of, strict=True)
        ]

    con = duckdb.connect(str(WAREHOUSE))
    for name, df in (("raw_plays", plays), ("games", games), ("officials", refs), ("players", players)):
        con.register("df", df)
        con.execute(f"create or replace table {name} as select * from df")
        con.unregister("df")

    # Derived fields live in SQL so they are easy to read and audit.
    con.execute(
        """
        create or replace table plays as
        select
            p.* exclude (committing_key, disadvantaged_key),
            g.season, g.playoff, g.game_date, g.home, g.away, g.national_tv,
            p.decision in ('IC', 'INC')                          as is_error,
            p.decision in ('CC', 'CNC', 'IC', 'INC')             as is_graded,
            -- who gained from the mistake:
            --   incorrect non-call -> the player who got away with it
            --   incorrect call     -> the other team
            case
                when p.decision = 'INC' then p.committing_side
                when p.decision = 'IC' and p.committing_side = 'home' then 'away'
                when p.decision = 'IC' and p.committing_side = 'away' then 'home'
            end                                                  as benefit_side,
            case when p.committing_side = 'home' then g.home
                 when p.committing_side = 'away' then g.away end as committing_team,
            case when p.disadvantaged_side = 'home' then g.home
                 when p.disadvantaged_side = 'away' then g.away end as disadvantaged_team,
            coalesce(cs.is_star, false)                          as committing_star,
            coalesce(ds.is_star, false)                          as disadvantaged_star,
            coalesce(cs.is_all_star, false)                      as committing_all_star,
            coalesce(ds.is_all_star, false)                      as disadvantaged_all_star,
            cs.name_key is not null                              as committing_matched,
            ds.name_key is not null                              as disadvantaged_matched
        from raw_plays p
        join games g using (game_id)
        left join players cs on cs.season = g.season and cs.name_key = p.committing_key
        left join players ds on ds.season = g.season and ds.name_key = p.disadvantaged_key
        """
    )
    con.execute("drop table raw_plays")
    n = con.execute("select count(*), count(distinct game_id) from plays").fetchone()
    r = con.execute("select count(distinct game_id) from officials").fetchone()[0]
    print(f"plays: {n[0]:,} across {n[1]:,} games; crews known for {r:,} games")
    con.close()


if __name__ == "__main__":
    build()
