"""A bad download from Basketball-Reference must not break the nightly run or stay in the cache."""

import pytest

from pipeline import ingest_bbref, ingest_officials


def test_bad_page_is_not_cached(tmp_path, monkeypatch):
    monkeypatch.setattr(ingest_bbref, "BBREF_DIR", tmp_path)
    monkeypatch.setattr(ingest_bbref, "cached_fetch", _fake_cached_fetch(b"<html>busy</html>"))
    with pytest.raises(ingest_bbref.BadPage):
        ingest_bbref.per_game(2027)
    assert not (tmp_path / "per_game" / "2027.html").exists()


def test_current_season_falls_back_to_yesterday(tmp_path, monkeypatch):
    def always_bad(season):
        raise ingest_bbref.BadPage("busy")

    monkeypatch.setattr(ingest_officials, "per_game", always_bad)
    current = tmp_path / "2027.html"
    ingest_officials._per_game_with_retries(2027, current, b"yesterday", tries=2, wait_s=0)
    assert current.read_bytes() == b"yesterday"
    with pytest.raises(RuntimeError):  # an older season has no fallback
        ingest_officials._per_game_with_retries(2020, tmp_path / "2020.html", None, tries=1, wait_s=0)


def _fake_cached_fetch(body):
    def fake(url, path, delay):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(body)
        return body

    return fake
