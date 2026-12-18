"""Checks on the small helpers behind the site's numbers."""

from analysis.findings import latest_run


def test_latest_run_skips_a_gap_to_find_seven_days_in_a_row():
    dates = ["2026-11-25"] + [f"2026-11-{d}" for d in range(27, 31)] + [f"2026-12-0{d}" for d in range(1, 4)] + ["2026-12-12"]
    assert latest_run(dates, 7) == ["2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"]


def test_latest_run_falls_back_to_the_last_dates_without_a_full_week():
    dates = ["2026-10-21", "2026-10-23", "2026-10-25"]
    assert latest_run(dates, 7) == dates
