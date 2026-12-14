"""Download Last Two Minute reports for seasons the archive does not cover.

official.nba.com serves one JSON per game at /l2m/json/<gameId>.json. Games
that were not close have no report (the server answers 403), so we walk every
game id of a season and keep what exists.

Game ids: 002YY##### = regular season, 004YY00RSG = playoffs (round, series, game),
where YY is the year the season STARTS in.
"""

import json

from .config import API_SEASONS, L2M_JSON_DIR, NBA_OFFICIAL_DELAY_S
from .http import cached_fetch

URL = "https://official.nba.com/l2m/json/{}.json"
MAX_REGULAR_GAMES = 1230
STOP_AFTER_MISSES = 60  # this many missing reports in a row = we passed today's games
RECHECK_RECENT = 40  # reports appear a day late: re-ask for the newest misses


def regular_ids(season: int):
    yy = (season - 1) % 100
    return [f"002{yy:02d}{n:05d}" for n in range(1, MAX_REGULAR_GAMES + 1)]


def playoff_ids(season: int):
    yy = (season - 1) % 100
    ids = []
    for rnd, series in ((1, 8), (2, 4), (3, 2), (4, 1)):
        for s in range(series):
            for g in range(1, 8):
                ids.append(f"004{yy:02d}00{rnd}{s}{g}")
    return ids


def _path(game_id: str):
    return L2M_JSON_DIR / f"{game_id}.json"


def _forget_recent_misses(ids: list[str]):
    """For the season in progress, drop 'missing' markers near the frontier so
    reports published since the last run get picked up."""
    found = [i for i, g in enumerate(ids) if _path(g).exists()]
    if not found:
        return
    last = found[-1]
    for g in ids[max(0, last - RECHECK_RECENT): last + STOP_AFTER_MISSES + 1]:
        m = _path(g).with_suffix(".json.missing")
        m.unlink(missing_ok=True)


def fetch_season(season: int, in_progress: bool) -> int:
    got = 0
    ids = regular_ids(season)
    if in_progress:
        _forget_recent_misses(ids)
    misses = 0
    for gid in ids:
        body = cached_fetch(URL.format(gid), _path(gid), NBA_OFFICIAL_DELAY_S)
        if body is None:
            misses += 1
            if misses >= STOP_AFTER_MISSES:
                break
            continue
        misses = 0
        json.loads(body)  # fail loudly on a malformed file
        got += 1
    if not in_progress:
        for gid in playoff_ids(season):
            if cached_fetch(URL.format(gid), _path(gid), NBA_OFFICIAL_DELAY_S) is not None:
                got += 1
    return got


def main():
    for i, season in enumerate(API_SEASONS):
        in_progress = i == len(API_SEASONS) - 1
        n = fetch_season(season, in_progress)
        print(f"season {season}: {n} reports cached", flush=True)


if __name__ == "__main__":
    main()
