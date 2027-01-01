"""Download Last Two Minute reports for seasons the archive does not cover.

official.nba.com serves one JSON per game at /l2m/json/<gameId>.json. Games
that were not close have no report (the server answers 403), so the pipeline walks every
game id of a season and keep what exists.

Game ids: 002YY##### = regular season, 004YY00RSG = playoffs (round, series, game),
where YY is the year the season STARTS in.
"""

import json

from .config import API_SEASONS, L2M_JSON_DIR, NBA_OFFICIAL_DELAY_S
from .http import cached_fetch

URL = "https://official.nba.com/l2m/json/{}.json"
MAX_REGULAR_GAMES = 1230
STOP_AFTER_MISSES = 60  # this many missing reports in a row = past today's games
RECHECK_RECENT = 40  # reports appear a day late: re-ask for the newest misses
# The league holds back the last game numbers for games it schedules late (the December
# NBA Cup week): 2026-27's games of 12/4-12/11 are 1201-1230. They are played mid-season,
# so the in-order walk above, which stops at today's games, would not reach them until spring.
HELD_BACK = range(1201, MAX_REGULAR_GAMES + 1)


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
    reports published since the last run get picked up. The held-back numbers are left out
    of the search: they are played early, so counting them would put the frontier at ~1230."""
    found = [i for i, g in enumerate(ids[: HELD_BACK[0] - 1]) if _path(g).exists()]
    if not found:
        return
    last = found[-1]
    for g in ids[max(0, last - RECHECK_RECENT) : last + STOP_AFTER_MISSES + 1]:
        m = _path(g).with_suffix(".json.missing")
        m.unlink(missing_ok=True)


def _held_back(ids: list[str]) -> list[str]:
    """The season in progress's held-back game numbers, with their 'missing' markers dropped:
    those games are spread over weeks, so a number with no report yet is asked again nightly."""
    held = [ids[n - 1] for n in HELD_BACK]
    for g in held:
        _path(g).with_suffix(".json.missing").unlink(missing_ok=True)
    return held


def fetch_season(season: int, in_progress: bool) -> int:
    got = 0
    ids = regular_ids(season)
    if in_progress:
        _forget_recent_misses(ids)
    misses, walked = 0, 0
    for gid in ids:
        walked += 1
        body = cached_fetch(URL.format(gid), _path(gid), NBA_OFFICIAL_DELAY_S)
        if body is None:
            misses += 1
            if misses >= STOP_AFTER_MISSES:
                break
            continue
        misses = 0
        json.loads(body)  # fail loudly on a malformed file
        got += 1
    if in_progress:
        for gid in _held_back(ids)[max(0, walked - HELD_BACK[0] + 1) :]:  # skip any the walk already reached
            body = cached_fetch(URL.format(gid), _path(gid), NBA_OFFICIAL_DELAY_S)
            if body is not None:
                json.loads(body)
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
