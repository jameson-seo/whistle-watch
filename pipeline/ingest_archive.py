"""Fetch the parsed 2015-2025 report archive (MIT licence) if it is not on disk.
Source: https://github.com/atlhawksfanatic/L2M (1-tidy/L2M/L2M_stats_nba.csv)."""

from .config import L2M_ARCHIVE_CSV
from .http import fetch

URL = "https://raw.githubusercontent.com/atlhawksfanatic/L2M/master/1-tidy/L2M/L2M_stats_nba.csv"


def main():
    if L2M_ARCHIVE_CSV.exists():
        return
    L2M_ARCHIVE_CSV.parent.mkdir(parents=True, exist_ok=True)
    L2M_ARCHIVE_CSV.write_bytes(fetch(URL, delay_s=0))
    print(f"archive downloaded to {L2M_ARCHIVE_CSV}")


if __name__ == "__main__":
    main()
