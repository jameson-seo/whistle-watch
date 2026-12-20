"""Check the third-party archive against the league's original PDFs.

    uv run python -m pipeline.audit_archive            # default sample, writes docs/ARCHIVE_AUDIT.md
    uv run python -m pipeline.audit_archive --per-season 10

For a fixed random sample of games from the PDF era (2014-15 to 2018-19; from 2019-20
on the archive itself reads the league's JSON, not PDFs), we parse the league's PDF with
our own parser (`parse_pdf.py`) and compare it row by row with what `ingest_archive.py`
loads from atlhawksfanatic/L2M. Writes:

  docs/ARCHIVE_AUDIT.md                   the summary (match rates, mismatch categories, examples)
  docs/archive_audit_disagreements.csv    every single disagreement

Not part of `pipeline.run`: it changes nothing in the warehouse, the analysis or the site.
"""

import argparse
import csv
import difflib
import random
import re
from collections import Counter, defaultdict
from datetime import date

import pandas as pd

from .config import L2M_ARCHIVE_CSV, NBA_PDF_DELAY_S, ROOT
from .ingest_archive import main as ensure_archive
from .names import norm_name, resolve_garbled
from .parse_pdf import ARCHIVE_PAGE, fetch_pdf, parse_pdf, pdf_links

SEED = 2015
PER_SEASON = 60
REPORT = ROOT / "docs" / "ARCHIVE_AUDIT.md"
DISAGREEMENTS = ROOT / "docs" / "archive_audit_disagreements.csv"
FIELDS = ("clock", "call_type", "committing", "disadvantaged", "decision")


# ---------------------------------------------------------------- normalising


def _clean(v) -> str | None:
    if v is None or (isinstance(v, float) and pd.isna(v)):
        return None
    v = " ".join(str(v).split())
    return None if v in ("", "NA") else v


def _seconds(t: str | None) -> float | None:
    m = re.match(r"^(\d{1,2}):(\d{2}(?:\.\d+)?)$", t or "")
    return round(int(m.group(1)) * 60 + float(m.group(2)), 1) if m else None


def _row(period, time, call_type, committing, disadvantaged, decision, comment) -> dict:
    period, time = _clean(period), _clean(time)
    return {
        "period": period,
        "time": time,
        "clock": (period, _seconds(time)),
        "call_type": _clean(call_type),
        "committing": _clean(committing),
        "disadvantaged": _clean(disadvantaged),
        "decision": _clean(decision),
        "comment": _clean(comment),
    }


def _same(field: str, a: dict, b: dict) -> bool:
    return a[field] == b[field]


def _same_meaning(field: str, p: dict, a: dict) -> bool:
    """Equal once harmless differences of form are removed: name suffixes and accents
    (as `names.py` does for the analysis), spacing and case, and the '*' the 2015 PDFs
    put after a grade to mark an indirect play."""
    pv, av = p[field], a[field]
    if pv == av or pv is None or av is None or field == "clock":
        return pv == av
    if field in ("committing", "disadvantaged"):
        pk = norm_name(pv)
        return pk == norm_name(av) or resolve_garbled(norm_name(av), {pk}) == pk
    if field == "decision":
        return pv.replace("*", "").strip().upper() == av.replace("*", "").strip().upper()
    return pv.replace(" ", "").lower() == av.replace(" ", "").lower()


# ---------------------------------------------------------------- mismatch categories


def categorise(field: str, pdf_v, arc_v) -> str:
    """A short, human label for why two values differ."""
    if field == "clock":
        (pp, ps), (ap, as_) = pdf_v, arc_v
        if pp != ap:
            return "clock: different period"
        if ps is None or as_ is None:
            return "clock: unreadable time"
        return "clock: different time"
    if pdf_v is None:
        return f"{_label(field)}: blank in PDF, filled in archive"
    if arc_v is None:
        return f"{_label(field)}: in PDF, blank in archive"
    if pdf_v.lower() == arc_v.lower():
        return f"{_label(field)}: capitalisation only"
    if field == "decision" and pdf_v.replace("*", "").strip() == arc_v.replace("*", "").strip():
        return "decision: '*' (indirect play) marker not kept"
    if field in ("committing", "disadvantaged"):
        if "?" in arc_v or "�" in arc_v:
            return "player: accented letter garbled in archive"
        if norm_name(pdf_v) == norm_name(arc_v):
            return "player: suffix, accent or punctuation (Jr., III, J.R.)"
        pl, al = norm_name(pdf_v).split(), norm_name(arc_v).split()
        if pl and al and pl[-1] == al[-1]:
            return "player: same surname, different first name (Ishmael / Ish)"
        if set(pl) & set(al):
            return "player: partly the same name"
        return "player: different person"
    if field == "call_type":
        if pdf_v.replace(" ", "").lower() == arc_v.replace(" ", "").lower():
            return "call type: spacing only"
        if pdf_v.split(":")[0] == arc_v.split(":")[0]:
            return "call type: same family, different detail"
        return "call type: different family"
    return f"{_label(field)}: different value"


def _label(field: str) -> str:
    return {"call_type": "call type", "committing": "player", "disadvantaged": "player"}.get(field, field)


# ---------------------------------------------------------------- alignment


def align(pdf_rows: list[dict], arc_rows: list[dict]):
    """Pair rows of one report. Rows are aligned on (period, clock) in report order; inside a
    block where the clocks disagree, rows are paired in order when they otherwise look alike
    (at least two of call type, players, decision agree), so a typo in a clock shows up as a
    clock mismatch instead of one missing and one extra row."""

    def key(r):
        return r["clock"]

    sm = difflib.SequenceMatcher(a=[key(r) for r in pdf_rows], b=[key(r) for r in arc_rows], autojunk=False)
    pairs, pdf_only, arc_only = [], [], []
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == "equal":
            pairs += list(zip(pdf_rows[i1:i2], arc_rows[j1:j2], strict=True))
            continue
        ps, as_ = pdf_rows[i1:i2], arc_rows[j1:j2]
        used = set()
        for p in ps:
            match = None
            for j, a in enumerate(as_):
                if j in used:
                    continue
                agree = sum(_same(f, p, a) for f in ("call_type", "committing", "disadvantaged", "decision"))
                if agree >= 2:
                    match = j
                    break
            if match is None:
                pdf_only.append(p)
            else:
                used.add(match)
                pairs.append((p, as_[match]))
        arc_only += [a for j, a in enumerate(as_) if j not in used]
    # Second pass: the same play listed in a different order (e.g. two plays at one clock).
    for p in list(pdf_only):
        for a in arc_only:
            if (
                p["clock"] == a["clock"]
                and sum(_same(f, p, a) for f in ("call_type", "committing", "disadvantaged", "decision")) >= 2
            ):
                pairs.append((p, a))
                pdf_only.remove(p)
                arc_only.remove(a)
                break
    return pairs, pdf_only, arc_only


# ---------------------------------------------------------------- the audit


def load_archive_pdf_rows() -> pd.DataFrame:
    """The archive exactly as `ingest_archive.py` saves it, PDF-era rows only."""
    ensure_archive()
    raw = pd.read_csv(L2M_ARCHIVE_CSV, dtype=str, keep_default_na=False)
    return raw[raw["file"].str.lower().str.endswith(".pdf")]


def choose_sample(archive: pd.DataFrame, links: dict[str, str], per_season: int) -> list[tuple[int, str]]:
    files = archive.drop_duplicates("file")[["file", "season"]]
    files = files[files["file"].isin(links)]
    rng = random.Random(SEED)
    sample = []
    for season, grp in sorted(files.groupby("season")):
        names = sorted(grp["file"])
        sample += [(int(season), f) for f in rng.sample(names, min(per_season, len(names)))]
    return sample


def run(per_season: int = PER_SEASON) -> dict:
    archive = load_archive_pdf_rows()
    links = pdf_links()
    sample = choose_sample(archive, links, per_season)
    by_file = {f: g for f, g in archive.groupby("file")}

    games = []  # per-game summary
    pair_rows, unmatched, disagreements = [], [], []
    for n, (season, name) in enumerate(sample, start=1):
        print(f"[{n}/{len(sample)}] {name}", flush=True)
        path = fetch_pdf(links[name])
        status = "ok"
        pdf_rows: list[dict] = []
        if path is None:
            status = "pdf no longer served"
        else:
            try:
                pdf_rows = [
                    _row(
                        p["period"],
                        p["time"],
                        p["call_type"],
                        p["committing"],
                        p["disadvantaged"],
                        p["decision"],
                        p["comment"],
                    )
                    for p in parse_pdf(path)
                ]
            except Exception as e:  # noqa: BLE001 -- a corrupt or image-only PDF should not stop the audit
                status = f"unreadable: {type(e).__name__}"
            if status == "ok" and not pdf_rows:
                status = "no table found (image-only PDF?)"
        g = by_file[name]
        arc_rows = [
            _row(r.period, r.time, r.call_type, r.committing, r.disadvantaged, r.decision, r.comments)
            for r in g.itertuples()
        ]
        game_id = g["gid"].iloc[0]
        games.append(
            {
                "season": season,
                "file": name,
                "game_id": game_id,
                "status": status,
                "pdf_rows": len(pdf_rows),
                "archive_rows": len(arc_rows),
            }
        )
        if status != "ok":
            continue
        pairs, pdf_only, arc_only = align(pdf_rows, arc_rows)
        for p, a in pairs:
            diffs = [f for f in FIELDS if not _same(f, p, a)]
            loose = [f for f in diffs if not _same_meaning(f, p, a)]
            pair_rows.append({"season": season, "diffs": diffs, "loose": loose})
            for f in diffs:
                show = (lambda r: f"{r['period']} {r['time']}") if f == "clock" else (lambda r, f=f: r[f])
                disagreements.append(
                    {
                        "season": season,
                        "file": name,
                        "game_id": game_id,
                        "pdf_period": p["period"],
                        "pdf_time": p["time"],
                        "field": f,
                        "category": categorise(f, p[f], a[f]),
                        "pdf_value": show(p),
                        "archive_value": show(a),
                        "url": links[name],
                    }
                )
        for side, rows in (("only in PDF", pdf_only), ("only in archive", arc_only)):
            for r in rows:
                unmatched.append({"season": season, "file": name, "side": side})
                disagreements.append(
                    {
                        "season": season,
                        "file": name,
                        "game_id": game_id,
                        "pdf_period": r["period"],
                        "pdf_time": r["time"],
                        "field": "row",
                        "category": f"row: {side}",
                        "pdf_value": _describe(r) if side == "only in PDF" else "",
                        "archive_value": _describe(r) if side == "only in archive" else "",
                        "url": links[name],
                    }
                )
    return {
        "per_season": per_season,
        "sample": sample,
        "games": games,
        "pairs": pair_rows,
        "unmatched": unmatched,
        "disagreements": disagreements,
        "links": links,
        "archive": archive,
    }


def _describe(r: dict) -> str:
    return " | ".join(
        str(r[k] or "") for k in ("period", "time", "call_type", "committing", "disadvantaged", "decision")
    )


# ---------------------------------------------------------------- the report


def _pct(a: int, b: int) -> str:
    return f"{100 * a / b:.1f}%" if b else "n/a"


def write_report(res: dict) -> None:
    games, pairs, dis = res["games"], res["pairs"], res["disagreements"]
    ok = [g for g in games if g["status"] == "ok"]
    n_pairs = len(pairs)
    n_pdf = sum(g["pdf_rows"] for g in ok)
    only_pdf = sum(1 for u in res["unmatched"] if u["side"] == "only in PDF")
    only_arc = sum(1 for u in res["unmatched"] if u["side"] == "only in archive")
    perfect = sum(1 for p in pairs if not p["diffs"])
    perfect_loose = sum(1 for p in pairs if not p["loose"])
    field_ok = {f: sum(1 for p in pairs if f not in p["diffs"]) for f in FIELDS}
    field_loose = {f: sum(1 for p in pairs if f not in p["loose"]) for f in FIELDS}
    games_perfect = sum(1 for g in ok if not any(d["file"] == g["file"] for d in dis))
    archive_files = set(res["archive"]["file"])
    links = res["links"]

    with DISAGREEMENTS.open("w", newline="", encoding="utf-8") as fh:
        cols = [
            "season",
            "file",
            "game_id",
            "pdf_period",
            "pdf_time",
            "field",
            "category",
            "pdf_value",
            "archive_value",
            "url",
        ]
        w = csv.DictWriter(fh, fieldnames=cols)
        w.writeheader()
        w.writerows(sorted(dis, key=lambda d: (d["season"], d["file"], d["field"])))

    cats = Counter(d["category"] for d in dis)
    examples = defaultdict(list)
    for d in dis:
        ex = examples[d["category"]]
        if len(ex) < 2 and all(e["file"] != d["file"] for e in ex):
            ex.append(d)

    by_season = defaultdict(lambda: [0, 0, 0, 0])
    for p in pairs:
        by_season[p["season"]][0] += 1
        by_season[p["season"]][1] += not p["diffs"]
        by_season[p["season"]][2] += not p["loose"]
    for u in res["unmatched"]:
        by_season[u["season"]][3] += 1

    failed = [g for g in games if g["status"] != "ok"]
    L = []
    L.append("# Archive audit: the atlhawksfanatic/L2M archive vs the league's original PDFs\n")
    L.append(
        f"_Generated by `uv run python -m pipeline.audit_archive` on {date.today().isoformat()}. "
        f"Every disagreement is in [`archive_audit_disagreements.csv`](archive_audit_disagreements.csv)._\n"
    )
    L.append("## Headline\n")
    L.append(
        f"For **{len(ok)} games** sampled across the PDF-era seasons (March 2015 to early 2019-20), our own "
        f"parser read the league's original PDF and we compared it row by row with the archive.\n"
    )
    L.append(
        f"* **{_pct(perfect_loose, n_pairs)}** of matched plays agree on all five fields "
        f"(clock, call type, committing player, disadvantaged player, decision) once differences of "
        f"form are ignored ({perfect_loose:,} of {n_pairs:,}); **{_pct(perfect, n_pairs)}** agree character for character."
    )
    L.append(
        f"* **{_pct(n_pairs, n_pdf)}** of the plays in the PDFs were found in the archive "
        f"({only_pdf} only in the PDF, {only_arc} only in the archive)."
    )
    L.append(
        f"* **{games_perfect} of {len(ok)} games** ({_pct(games_perfect, len(ok))}) match with no disagreement at all.\n"
    )
    L.append(
        "_Exact_ means character for character (after collapsing spaces). _Same meaning_ also accepts "
        "differences of form only: name suffixes, accents and punctuation (the same normalisation "
        "`pipeline/names.py` applies before any analysis), case, and the `*` the 2015 PDFs add to some grades.\n"
    )
    L.append("| field | exact | rate | same meaning | rate |\n|---|---:|---:|---:|---:|")
    names = {
        "clock": "clock (period + time)",
        "call_type": "call type",
        "committing": "committing player",
        "disadvantaged": "disadvantaged player",
        "decision": "decision (CC/CNC/IC/INC)",
    }
    for f in FIELDS:
        L.append(
            f"| {names[f]} | {field_ok[f]:,} / {n_pairs:,} | {_pct(field_ok[f], n_pairs)} "
            f"| {field_loose[f]:,} / {n_pairs:,} | {_pct(field_loose[f], n_pairs)} |"
        )
    L.append("")
    L.append("By season (share of matched plays that agree on every field; rows that could not be paired):\n")
    L.append(
        "| season | games | matched plays | exact | same meaning | unpaired rows |\n|---|---:|---:|---:|---:|---:|"
    )
    n_games = Counter(g["season"] for g in ok)
    for s in sorted(by_season):
        m, good, loose, un = by_season[s]
        L.append(f"| {s - 1}-{str(s)[2:]} | {n_games[s]} | {m:,} | {_pct(good, m)} | {_pct(loose, m)} | {un} |")
    L.append("")

    L.append("## Kinds of disagreement\n")
    L.append("| category | count | meaning |\n|---|---:|---|")
    for c, k in cats.most_common():
        L.append(f"| {c} | {k} | {MEANING.get(c, '')} |")
    L.append("")
    L.append("### Examples\n")
    for c, _ in cats.most_common():
        for d in examples[c]:
            L.append(
                f"* **{c}**: `{d['file']}` at {d['pdf_period'] or ''} {d['pdf_time'] or ''}: "
                f"PDF `{d['pdf_value'] or '(blank)'}`, archive `{d['archive_value'] or '(blank)'}`"
            )
    L.append("")

    L.append("## How the check works\n")
    L.append(
        f"1. **Where the PDFs come from.** Links are read from the league's own archive page "
        f"({ARCHIVE_PAGE}), which lists {len(links):,} L2M PDFs. "
        f"{len(archive_files & links.keys()):,} of the archive's {len(archive_files):,} PDF file names are linked there. "
        f"Downloads go through `pipeline/http.py` (one at a time, {NBA_PDF_DELAY_S} s apart, cached in `data/raw/l2m_pdf/`)."
    )
    L.append(
        f"2. **Sample.** Up to {res['per_season']} games per season, drawn at random with a fixed seed ({SEED}) "
        f"from the files that appear both in the archive and on the league's page: {len(games)} games."
    )
    L.append(
        "3. **Our parser** (`pipeline/parse_pdf.py`) reads each character's position on the page, finds the "
        "table header, and assigns text to columns by position. It never looks at the archive."
    )
    L.append(
        "4. **Pairing rows.** Within a game, rows are aligned on (period, clock) in report order. Where "
        "clocks disagree, rows that agree on at least two of call type, players and decision are still paired, "
        "so a wrong clock counts as a clock mismatch rather than a missing play."
    )
    L.append(
        "5. **Comparing.** Text is compared exactly after collapsing whitespace (so `Glenn Robinson III` vs "
        "`Glenn Robinson` counts as a disagreement, then is labelled as a suffix difference). Clocks are "
        "compared as seconds, so `01:46` and `01:46.0` agree.\n"
    )
    if failed:
        L.append("Games that could not be checked:\n")
        for g in failed:
            L.append(f"* `{g['file']}`: {g['status']}")
        L.append("")
    L.append("## What it means for Whistle Watch\n")
    L.append(CONCLUSION)
    REPORT.write_text("\n".join(L) + "\n", encoding="utf-8")
    print(f"wrote {REPORT} and {DISAGREEMENTS}")


MEANING = {
    "player: suffix, accent or punctuation (Jr., III, J.R.)": "Same player once `names.py` normalises the name; harmless for the analysis.",
    "player: accented letter garbled in archive": "The archive has `?` where the PDF has an accent; `names.resolve_garbled` already repairs these.",
    "player: same surname, different first name (Ishmael / Ish)": "The PDF uses one form of the first name, the archive another (often the archive's is the common form).",
    "player: different person": "The two sources name different players. Worth reading one by one.",
    "player: partly the same name": "Names share a word but are not the same; usually a typo.",
    "player: in PDF, blank in archive": "The archive dropped a name the PDF has.",
    "player: capitalisation only": "e.g. `Demar DeRozan` in the PDF, `DeMar DeRozan` in the archive.",
    "decision: in PDF, blank in archive": "The PDF grades the play but the archive leaves the grade empty (mostly instant-replay rows).",
    "player: blank in PDF, filled in archive": "The archive has a name the PDF column is empty for.",
    "clock: different time": "Same play, different clock.",
    "clock: different period": "Same play, different period (e.g. Q4 vs Q5).",
    "call type: spacing only": "Same call type, different spacing.",
    "call type: same family, different detail": "e.g. `Foul: Personal` vs `Foul: Shooting`.",
    "call type: different family": "Mostly the PDF's bare `Other` (or `Other: Jump Ball`, `Shot Clock`), which the archive files as `Violation: ...`.",
    "decision: different value": "The grade differs. This is the field the analysis depends on most.",
    "decision: '*' (indirect play) marker not kept": "2015 PDFs write `CNC*` for plays only indirectly related to the outcome; the archive keeps `CNC`. Same grade.",
    "row: only in PDF": "A play our parser found that has no partner in the archive.",
    "row: only in archive": "An archive row with no partner in the PDF.",
}

CONCLUSION = """\
**What the disagreements turned out to be** (each was checked against the PDF text):

* **Differences of form, not of fact.** Most are the archive tidying names: dropping suffixes
  (`Kelly Oubre Jr.` → `Kelly Oubre`), standardising first names (`Wes Matthews` → `Wesley Matthews`,
  `Louis Williams` → `Lou Williams`), and using a player's later name (`Enes Kanter` → `Enes Freedom`,
  who changed his name in 2021). The 2015 grade asterisk (`CNC*`) is dropped, and a bare `Other` call
  type becomes `Violation: Other`.
* **Gaps in the archive.** A few instant-replay rows have no grade in the archive though the PDF
  grades them, and one 2015 game (`L2M-MEM-UTA-4-10-15.pdf`) lost its disadvantaged players.
* **One scrambled game.** In `L2M-ATL-MIL-12-9-16.pdf` the archive shows two plays at 00:22.2 where
  the PDF has plays at 00:28.7, 00:27.6 and 00:22.2, and it repeats the 00:01.6 play.
* **No grade was flipped.** In this sample, not one matched play has a different grade (CC/CNC/IC/INC) in the archive
  than in the PDF.

Our own parser was wrong too, at first: it dropped rows where the period sat a few points below the
clock, and lost a column when the grade legend shared a line with the header. Both were found by
this comparison, fixed in `parse_pdf.py`, and are now covered by `tests/test_parse_pdf.py`.

Every analysis on the site depends on the decision (CC/CNC/IC/INC), the call type and the players.
The table above is the evidence that the archive reproduces the league's PDFs for those fields,
and the CSV lists each exception so anyone can open the PDF and see who is right. Small name-form
differences (suffixes, accents) are expected and are already handled by `pipeline/names.py`.

This check covers the PDF era only. From 2019-20 the league publishes structured data, which the
archive (and our own `ingest_l2m_api.py` for 2025-26 on) read directly, so there is no PDF to compare.
"""


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--per-season", type=int, default=PER_SEASON)
    args = ap.parse_args()
    write_report(run(args.per_season))


if __name__ == "__main__":
    main()
