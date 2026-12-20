"""Our PDF parser on two of the league's original reports, kept in tests/fixtures/l2m_pdf/.

The expected values were read off the PDFs by eye, not taken from the archive, so these
tests check the parser on its own. They need no network and no warehouse."""

from pathlib import Path

import pytest

from pipeline.audit_archive import _row, _same_meaning, align, categorise
from pipeline.parse_pdf import parse_pdf

FIXTURES = Path(__file__).parent / "fixtures" / "l2m_pdf"


@pytest.fixture(scope="module")
def cle_hou():
    """Cavaliers @ Rockets, 1 Mar 2015: the first report layout, overtime, two pages."""
    return parse_pdf(FIXTURES / "L2M-CLE-HOU-3-1-15.pdf")


@pytest.fixture(scope="module")
def orl_lal():
    """Magic @ Lakers, 25 Nov 2018: the later layout with possession bands between plays."""
    return parse_pdf(FIXTURES / "L2M-ORL-LAL-11-25-2018.pdf")


def cols(play):
    return tuple(play[k] for k in ("period", "time", "call_type", "committing", "disadvantaged", "decision"))


def test_2015_layout(cle_hou):
    assert len(cle_hou) == 21  # 18 plays on page 1, 3 on page 2
    assert cols(cle_hou[0]) == ("Q4", "01:52.0", "Foul: Shooting", "Josh Smith", "Kevin Love", "CNC")
    assert cle_hou[0]["comment"] == "Smith (HOU) does not make contact with Love (CLE) as he attempts the layup."
    assert cols(cle_hou[1])[3] == "J.R. Smith"
    # overtime is Q5; a play with no players leaves both player cells empty
    assert cols(cle_hou[7]) == ("Q5", "04:34.0", "Instant Replay: Support Ruling", None, None, "CC")
    # 'Turnover: 24 Second Violation ,' : the stray comma is dropped, not taken for a player
    assert cols(cle_hou[15]) == ("Q5", "00:55.9", "Turnover: 24 Second Violation", None, None, "CC")
    # last play is on page 2, after a repeated header
    assert cols(cle_hou[-1])[:2] == ("Q5", "00:00.3") and cle_hou[-1]["page"] == 2
    assert {p["decision"] for p in cle_hou} == {"CC", "CNC", "INC"}


def test_2018_layout(orl_lal):
    assert len(orl_lal) == 17
    assert cols(orl_lal[0]) == ("Q4", "02:00.0", "Foul: Shooting", "Tyson Chandler", "Terrence Ross", "CNC")
    assert cols(orl_lal[3]) == ("Q4", "01:23.9", "Foul: Personal", "Kentavious Caldwell-Pope", "Evan Fournier", "CC")
    assert cols(orl_lal[9]) == ("Q4", "00:55.9", "Foul: Personal", "Evan Fournier", "Brandon Ingram", "INC")
    # possession bands ('01:23.9 To 01:16.1') are not plays and do not leak into comments
    assert all(" To " not in (p["comment"] or "") for p in orl_lal)
    assert all(p["comment"] for p in orl_lal)


def test_reconciliation_logic():
    pdf = [
        _row("Q4", "01:46", "Foul: Shooting", "Glenn Robinson III", "Joe Harris", "CNC*", None),
        _row("Q4", "00:30.0", "Foul: Personal", "Ish Smith", None, "CC", None),
    ]
    arc = [
        _row("Q4", "01:46.0", "Foul: Shooting", "Glenn Robinson", "Joe Harris", "CNC", None),
        _row("Q4", "00:31.0", "Foul: Personal", "Ish Smith", "NA", "CC", None),
    ]
    pairs, pdf_only, arc_only = align(pdf, arc)
    assert len(pairs) == 2 and not pdf_only and not arc_only  # a wrong clock still pairs the play
    (p0, a0), (p1, a1) = pairs
    assert p0["clock"] == a0["clock"]  # '01:46' == '01:46.0'
    assert p0["committing"] != a0["committing"] and _same_meaning("committing", p0, a0)
    assert _same_meaning("decision", p0, a0)
    assert categorise("clock", p1["clock"], a1["clock"]) == "clock: different time"
    assert categorise("committing", "Ishmael Smith", "Ish Smith").startswith("player: same surname")
    assert not _same_meaning(
        "decision",
        _row("Q4", "1:00.0", None, None, None, "IC", None),
        _row("Q4", "1:00.0", None, None, None, "CC", None),
    )


def test_period_printed_below_the_clock():
    """Bucks @ Hawks, 9 Dec 2016: here 'Q4' and the grade sit ~4.5 pt below the clock.
    An early version of the parser dropped those rows (found by the archive audit)."""
    plays = parse_pdf(FIXTURES / "L2M-ATL-MIL-12-9-16.pdf")
    assert len(plays) == 15
    assert [p["time"] for p in plays[8:11]] == ["00:28.7", "00:27.6", "00:22.2"]
    assert cols(plays[10]) == ("Q4", "00:22.2", "Foul: Personal", "Matthew Dellavedova", "Dennis Schroder", "CNC")
    assert cols(plays[11]) == ("Q4", "00:12.0", "Violation: Jump Ball", "Greg Monroe", "Kyle Korver", "INC")


def test_legend_on_the_header_line():
    """Pelicans @ Mavericks, 26 Dec 2018: on page 2 the grade legend shares a line with the
    header. An early version lost the Committing column and glued names onto the call type."""
    plays = parse_pdf(FIXTURES / "L2M-NOP-DAL-12-26-2018.pdf")
    by_time = {p["time"]: p for p in plays}
    assert cols(by_time["00:11.1"]) == ("Q4", "00:11.1", "Foul: Loose Ball", "E'Twaun Moore", "Wesley Matthews", "CNC")
    assert all(":" in (p["call_type"] or ":") and " Randle" not in (p["call_type"] or "") for p in plays)
