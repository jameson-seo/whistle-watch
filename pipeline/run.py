"""One command for the whole pipeline:

    uv run python -m pipeline.run

1. download the 2015-25 archive once, then new referee reports (official.nba.com, cached per game),
   and season player stats             (Basketball-Reference, cached, 3.5 s apart; the build needs them)
2. build the warehouse                (so step 3 knows which games lack a crew)
3. download missing referee crews     (Basketball-Reference box scores)
4. rebuild with the new crews
5. write the site's JSON findings
"""

from analysis import findings

from . import build, ingest_archive, ingest_l2m_api, ingest_officials


def main():
    print("== 1/5 referee reports", flush=True)
    ingest_archive.main()
    ingest_l2m_api.main()
    ingest_officials.per_game_pages()
    print("== 2/5 build", flush=True)
    build.build()
    print("== 3/5 referee crews", flush=True)
    ingest_officials.main()
    print("== 4/5 rebuild", flush=True)
    build.build()
    print("== 5/5 findings", flush=True)
    findings.main()


if __name__ == "__main__":
    main()
