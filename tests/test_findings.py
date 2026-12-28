"""Checks on the small helpers behind the site's numbers."""

from analysis.findings import latest_run


def test_latest_run_skips_a_long_hole_in_the_reports():
    dates = (
        ["2026-11-25"]
        + [f"2026-11-{d}" for d in range(27, 31)]
        + [f"2026-12-0{d}" for d in range(1, 4)]
        + ["2026-12-12"]
    )
    assert latest_run(dates, 7) == [
        "2026-11-27",
        "2026-11-28",
        "2026-11-29",
        "2026-11-30",
        "2026-12-01",
        "2026-12-02",
        "2026-12-03",
    ]


def test_latest_run_steps_over_nights_without_games():
    # No games on Christmas Eve and no close game on Christmas Day: the week still moves on.
    have = [f"2026-12-{d}" for d in range(17, 24)] + ["2026-12-26"]
    assert latest_run(have, 7) == [f"2026-12-{d}" for d in range(18, 24)] + ["2026-12-26"]


def test_latest_run_falls_back_to_the_last_dates_without_a_full_week():
    dates = ["2026-10-21", "2026-10-23", "2026-10-25"]
    assert latest_run(dates, 7) == dates


def test_latest_run_moves_forward_once_a_new_week_fills_in():
    # Reports through 2026-12-17 (Dec 4-11 missing): still the old week, since Dec 12-17 is only six days.
    have = (
        ["2026-11-25"]
        + [f"2026-11-{d}" for d in range(27, 31)]
        + [f"2026-12-0{d}" for d in range(1, 4)]
        + [f"2026-12-{d}" for d in range(12, 18)]
    )
    assert latest_run(have, 7)[0] == "2026-11-27"
    # One more night of reports and the homepage week jumps to Dec 12-18 on its own.
    assert latest_run([*have, "2026-12-18"], 7) == [f"2026-12-{d}" for d in range(12, 19)]
