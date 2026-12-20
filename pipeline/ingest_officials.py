"""Basketball-Reference downloads: season per-game pages for every season, and
box scores (for the referee crew) of report games the archive has no crew for.
Reads the game list from the warehouse, so run build once before this."""

import duckdb

from .config import API_SEASONS, BBREF_DIR, WAREHOUSE
from .ingest_bbref import box_score_officials, per_game

FIRST_SEASON = 2015


def per_game_pages():
    """Season per-game pages (player stats, for the star list). The build reads them, so
    this runs before the first build; on a fresh machine nothing is cached yet."""
    # The season in progress changes daily: drop its cached page so the star list stays current.
    (BBREF_DIR / "per_game" / f"{API_SEASONS[-1]}.html").unlink(missing_ok=True)
    for s in range(FIRST_SEASON, API_SEASONS[-1] + 1):
        per_game(s)
    print("per-game pages cached", flush=True)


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
