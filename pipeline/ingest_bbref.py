"""Basketball-Reference: season per-game stats (to define 'stars') and the
referee crew from box scores (for games the archive has no crew for).

Respects robots.txt: these paths are allowed, with a 3.5 s wait between hits.
"""

import re
from io import StringIO

import pandas as pd

from .config import BBREF_DELAY_S, BBREF_DIR, NBA_TO_BBREF
from .http import cached_fetch

BASE = "https://www.basketball-reference.com"


class BadPage(Exception):
    """The site answered, but not with the page that was asked for (an error or busy page)."""


def per_game(season: int) -> pd.DataFrame:
    url = f"{BASE}/leagues/NBA_{season}_per_game.html"
    path = BBREF_DIR / "per_game" / f"{season}.html"
    html = cached_fetch(url, path, BBREF_DELAY_S)
    if html is None or b'id="per_game_stats"' not in html:
        path.unlink(missing_ok=True)  # never keep a bad page in the cache
        path.with_suffix(".html.missing").unlink(missing_ok=True)
        raise BadPage(url)
    df = pd.read_html(StringIO(html.decode("utf-8")), attrs={"id": "per_game_stats"}, flavor="bs4")[0]
    df = df[df["Player"] != "Player"]  # repeated header rows
    team_col = "Team" if "Team" in df.columns else "Tm"
    # A traded player has one row per team plus a total row listed first; keep the first.
    df = df.drop_duplicates("Player", keep="first")
    out = pd.DataFrame(
        {
            "season": season,
            "player": df["Player"].str.replace("*", "", regex=False).str.strip(),
            "team": df[team_col],
            "games": pd.to_numeric(df["G"], errors="coerce"),
            "pts_per_game": pd.to_numeric(df["PTS"], errors="coerce"),
            "min_per_game": pd.to_numeric(df["MP"], errors="coerce"),
            "awards": df["Awards"].fillna("") if "Awards" in df.columns else "",
        }
    )
    return out.dropna(subset=["games"])


_OFFICIALS = re.compile(r"Officials:.*?</div>", re.S)
_REF_LINK = re.compile(r"<a href=['\"]/referees/[^'\"]+['\"]>([^<]+)</a>")


def box_score_officials(game_date: str, home_nba_abbr: str) -> list[str] | None:
    """game_date as YYYY-MM-DD. Returns referee names, or None if no page."""
    home = NBA_TO_BBREF.get(home_nba_abbr, home_nba_abbr)
    code = game_date.replace("-", "") + "0" + home
    html = cached_fetch(f"{BASE}/boxscores/{code}.html", BBREF_DIR / "box" / f"{code}.html", BBREF_DELAY_S)
    if html is None:
        return None
    m = _OFFICIALS.search(html.decode("utf-8", errors="replace"))
    return _REF_LINK.findall(m.group(0)) if m else []
