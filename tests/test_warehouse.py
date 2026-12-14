"""Data-quality checks on the built warehouse. Run after the pipeline:

    uv run pytest

If any of these fail, the site would show wrong numbers, so the nightly job
stops before publishing."""

import duckdb
import pytest

from pipeline.build import clock_to_seconds, split_call
from pipeline.config import WAREHOUSE
from pipeline.names import norm_name, resolve_garbled


@pytest.fixture(scope="module")
def con():
    c = duckdb.connect(str(WAREHOUSE), read_only=True)
    yield c
    c.close()


def one(con, sql):
    return con.execute(sql).fetchone()[0]


# ---------------------------------------------------------------- unit tests


def test_clock_parsing():
    assert clock_to_seconds("01:52.0") == 112.0
    assert clock_to_seconds("00:00.3") == pytest.approx(0.3)
    assert clock_to_seconds("NA") is None
    assert clock_to_seconds("12:00.0") is None  # impossible in a last-two-minutes report


def test_split_call():
    assert split_call("Foul: Shooting") == ("Foul", "Shooting")
    assert split_call("Turnover: 3 Second Violation") == ("Turnover", "3 Second Violation")
    assert split_call(None) == (None, None)


def test_name_normalisation():
    assert norm_name("Nikola Jokić") == norm_name("Nikola Jokic")
    assert norm_name("Jaren Jackson Jr.") == "jaren jackson"
    assert norm_name("Ömer Aşık") == "omer asik"
    assert resolve_garbled(norm_name("Jakob P?ltl"), {"jakob poltl", "jakob smith"}) == "jakob poltl"


# ---------------------------------------------------------------- warehouse checks


def test_enough_data(con):
    assert one(con, "select count(*) from plays") > 90_000
    assert one(con, "select count(distinct season) from plays") >= 12


def test_play_ids_unique(con):
    assert one(con, "select count(*) - count(distinct play_id) from plays") == 0


def test_every_play_has_a_game(con):
    assert one(con, "select count(*) from plays where season is null") == 0


def test_grades_are_known(con):
    bad = one(con, "select count(*) from plays where decision is not null and decision not in ('CC','CNC','IC','INC')")
    assert bad == 0


def test_errors_have_a_beneficiary(con):
    share = one(con, "select avg((benefit_side is not null)::int) from plays where is_error")
    assert share > 0.95, f"only {share:.1%} of errors have a known beneficiary"


def test_clock_in_range(con):
    # Reports cover the last two minutes of Q4 and all of overtime (5 minutes).
    assert one(con, "select count(*) from plays where clock_s < 0 or clock_s > 300") == 0


def test_error_rate_plausible(con):
    rate = one(con, "select avg(is_error::int) from plays where is_graded")
    assert 0.03 < rate < 0.15


def test_player_match_rate(con):
    rate = one(
        con,
        """select avg(committing_matched::int) from plays
           where call_family = 'Foul' and committing like '% %'""",
    )
    assert rate > 0.95, f"only {rate:.1%} of fouling players matched to season stats"


def test_crews_have_two_to_four_refs(con):
    # 3 is normal; 2 happens when a ref leaves injured; 4 = playoff alternate listed.
    odd = one(con, "select count(*) from (select game_id from officials group by 1 having count(*) not between 2 and 4)")
    assert odd == 0


def test_crew_coverage(con):
    cov = one(con, "select avg((game_id in (select game_id from officials))::int) from games")
    assert cov > 0.85, f"crews known for only {cov:.1%} of games"


def test_stars_per_season(con):
    bad = one(con, "select count(*) from (select season, sum(is_star::int) n from players group by 1 having n <> 25)")
    assert bad == 0
