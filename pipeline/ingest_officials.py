"""Basketball-Reference downloads: season per-game pages for every season, and
box scores (for the referee crew) of report games the archive has no crew for.
Reads the game list from the warehouse, so run build once before this."""

import time

import duckdb

from .config import API_SEASONS, BBREF_DIR, WAREHOUSE
from .ingest_bbref import BadPage, box_score_officials, per_game

FIRST_SEASON = 2015


def per_game_pages():
    """Season per-game pages (player stats, for the star list). The build reads them, so
    this runs before the first build; on a fresh machine nothing is cached yet."""
    # The season in progress changes daily: drop its cached page so the star list stays current,
    # but keep yesterday's copy in case the site is having a bad night.
    current = BBREF_DIR / "per_game" / f"{API_SEASONS[-1]}.html"
    yesterday = current.read_bytes() if current.exists() else None
    current.unlink(missing_ok=True)
    for s in range(FIRST_SEASON, API_SEASONS[-1] + 1):
        _per_game_with_retries(s, current, yesterday)
    print("per-game pages cached", flush=True)


def _per_game_with_retries(season, current, yesterday, tries=3, wait_s=60):
    for attempt in range(1, tries + 1):
        try:
            per_game(season)
            return
        except (BadPage, RuntimeError) as e:
            print(f"  season {season}: bad download ({e}), try {attempt}/{tries}", flush=True)
            if attempt < tries:
                time.sleep(wait_s * attempt)
    if season == API_SEASONS[-1] and yesterday is not None:
        current.write_bytes(yesterday)  # a day-old star list beats no refresh at all
        print(f"  season {season}: kept yesterday's page", flush=True)
        return
    raise RuntimeError(f"could not download the {season} per-game page")


def main():
    """Box scores for the referee crew of every report game that has none yet."""
    con = duckdb.connect(str(WAREHOUSE), read_only=True)
    todo = con.execute(
        """select game_id, game_date, home from games
           where game_id not in (select game_id from officials)
           order by game_date"""
    ).fetchall()
    con.close()
    print(f"{len(todo)} games need a referee crew", flush=True)
    missing = 0
    for i, (_gid, date, home) in enumerate(todo, 1):
        if not box_score_officials(date, home):
            missing += 1
        if i % 50 == 0:
            print(f"  {i}/{len(todo)}", flush=True)
    print(f"done; {missing} games still without a crew", flush=True)


if __name__ == "__main__":
    per_game_pages()
    main()
