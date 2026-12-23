"""The nightly fetch must re-ask about the newest games, even after held-back (NBA Cup) reports exist."""

from pipeline import ingest_l2m_api as l2m


def test_frontier_ignores_held_back_games(tmp_path, monkeypatch):
    monkeypatch.setattr(l2m, "L2M_JSON_DIR", tmp_path)
    ids = l2m.regular_ids(2027)
    for n in range(1, 101):  # games 1-100 have reports
        (tmp_path / f"{ids[n - 1]}.json").write_text("{}")
    (tmp_path / f"{ids[1224]}.json").write_text("{}")  # a held-back game, number 1225, also has one
    stale = tmp_path / f"{ids[105]}.json.missing"  # game 106: no report yet at the last run
    stale.touch()
    l2m._forget_recent_misses(ids)
    assert not stale.exists()
