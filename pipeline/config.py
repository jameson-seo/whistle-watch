"""Paths and constants shared by every pipeline step."""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
RAW = DATA / "raw"

# Raw inputs (each source gets its own folder so caches never collide)
L2M_ARCHIVE_CSV = RAW / "l2m" / "L2M_stats_nba.csv"  # parsed reports 2015-2025, MIT, atlhawksfanatic/L2M
L2M_JSON_DIR = RAW / "l2m_json"  # one cached JSON per game from official.nba.com
BBREF_DIR = RAW / "bbref"  # cached Basketball-Reference pages
L2M_PDF_DIR = RAW / "l2m_pdf"  # the league's original PDF reports (2015-2019), for the archive audit only

WAREHOUSE = DATA / "warehouse.duckdb"
SITE_DATA = ROOT / "site" / "public" / "data"  # JSON the front end reads

# Seasons are labelled by the year they END in (2025-26 -> 2026), matching the archive.
ARCHIVE_LAST_SEASON = 2025
API_SEASONS = [2026, 2027]

USER_AGENT = "whistle-watch-research/0.1 (student analytics project)"

# Basketball-Reference asks for a 3 second crawl delay (robots.txt).
BBREF_DELAY_S = 3.5
NBA_OFFICIAL_DELAY_S = 0.6
NBA_PDF_DELAY_S = 1.5  # PDFs are bigger and only needed once, so go slower

# NBA abbreviations -> Basketball-Reference abbreviations where they differ.
NBA_TO_BBREF = {"BKN": "BRK", "CHA": "CHO", "PHX": "PHO"}
