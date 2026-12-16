"""Our own parser for the league's original Last Two Minute report PDFs (2015-2019).

The pipeline does not use this to build the warehouse: the plays still come from the
atlhawksfanatic/L2M archive. This module exists so we can *check* that archive against
the league's originals (see `pipeline/audit_archive.py` and `docs/ARCHIVE_AUDIT.md`).

How it works
------------
A report page is a table drawn as loose text, so plain text extraction loses the column
boundaries: "Foul: Shooting Josh Smith Kevin Love CNC" could split several ways. Instead we
read every character with its position (pypdfium2), then

1. glue characters into words, and words into lines (same height on the page),
2. find the header line ("Period  Time  Call Type  Committing Player ...") and take the
   centre of each header label as that column's anchor,
3. split each line into cells wherever there is a wide horizontal gap, and give each cell
   to the column whose anchor is nearest,
4. a line whose Period cell looks like `Q4` and whose Time cell looks like a clock is a
   play; the lines under it, up to the next play, are its comment.

PDF links come from the league's own archive page, never from guessed URLs.
"""

import re
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urljoin

import pypdfium2 as pdfium

from .config import L2M_PDF_DIR, NBA_PDF_DELAY_S
from .http import cached_fetch

ARCHIVE_PAGE = "https://official.nba.com/nba-officiating-last-two-minute-reports-archive/"

COLUMNS = ("period", "time", "call_type", "committing", "disadvantaged", "decision", "video")
# Header labels, in page order. Each tuple is the run of words that names one column.
_HEADER = {
    "period": ("Period",),
    "time": ("Time",),
    "call_type": ("Call", "Type"),
    "committing": ("Committing", "Player"),
    "disadvantaged": ("Disadvantaged", "Player"),
    "decision": ("Review", "Decision"),
    "video": ("Video",),
}

_PERIOD = re.compile(r"^(Q\d|OT\d?)$")
_CLOCK = re.compile(r"^\d{1,2}:\d{2}(\.\d)?$")
_SEPARATOR = re.compile(r"^\d{2}:\d{2}\.\d( To)? \d{2}:\d{2}\.\d$")  # '02:00.7 To 01:39.4' possession bands
_FOOTER = re.compile(
    r"^(Common (Play|Camera) Abbreviations|For more information|Event Assessments|"
    r"\(CC = Correct Call|other information|\d+$|\d{2}/\d{2}/\d{4} \d{2}:\d{2})"
)

CHAR_TOLERANCE = 3.5  # points: a bigger vertical jump between two characters starts a new word
LINE_TOLERANCE = 6.0  # points: words this close to the top of a line join it. Some reports print the
# period and grade ~4.5 pt below the clock; a play's comment starts 10+ pt lower.
WORD_GAP = 2.0  # points: a wider gap between two characters starts a new word
CELL_GAP = 8.0  # points: a wider gap between two words starts a new table cell


@dataclass
class Word:
    text: str
    x0: float
    x1: float
    y: float  # vertical centre, PDF units (larger = higher on the page)


# ---------------------------------------------------------------- finding and fetching PDFs


def pdf_links() -> dict[str, str]:
    """Every L2M PDF linked from the league's archive page, keyed by file name.
    The page itself is cached like any other download."""
    body = cached_fetch(ARCHIVE_PAGE, L2M_PDF_DIR / "index" / "archive.html", NBA_PDF_DELAY_S)
    if body is None:
        raise RuntimeError(f"archive page not found: {ARCHIVE_PAGE}")
    html = body.decode("utf-8", errors="replace")
    links: dict[str, str] = {}
    for href in re.findall(r'href="([^"]+\.pdf)"', html, flags=re.I):
        url = urljoin(ARCHIVE_PAGE, href)
        name = url.rsplit("/", 1)[1]
        if name.upper().startswith("L2M"):
            links.setdefault(name, url)
    return links


def fetch_pdf(url: str) -> Path | None:
    """Download one report through the polite cache. None if the league no longer serves it."""
    path = L2M_PDF_DIR / "pdf" / url.rsplit("/", 1)[1]
    return path if cached_fetch(url, path, NBA_PDF_DELAY_S) is not None else None


# ---------------------------------------------------------------- page geometry


def _words(page) -> list[Word]:
    tp = page.get_textpage()
    words: list[Word] = []
    cur: list | None = None  # [text, x0, x1, y]
    for i in range(tp.count_chars()):
        ch = tp.get_text_range(i, 1)
        if not ch or ch.isspace():
            if cur:
                words.append(Word(*cur))
                cur = None
            continue
        left, bottom, right, top = tp.get_charbox(i)
        yc = (bottom + top) / 2
        if cur and (left - cur[2] > WORD_GAP or abs(yc - cur[3]) > CHAR_TOLERANCE or left < cur[1]):
            words.append(Word(*cur))
            cur = None
        if cur:
            cur[0] += ch
            cur[2] = max(cur[2], right)
        else:
            cur = [ch, left, right, yc]
    if cur:
        words.append(Word(*cur))
    tp.close()
    return words


def _lines(words: list[Word]) -> list[list[Word]]:
    """Group words into lines, top of the page first, each line left to right."""
    lines: list[list[Word]] = []
    for w in sorted(words, key=lambda w: -w.y):
        if lines and abs(lines[-1][0].y - w.y) <= LINE_TOLERANCE:
            lines[-1].append(w)
        else:
            lines.append([w])
    return [sorted(line, key=lambda w: w.x0) for line in lines]


def _text(line: list[Word]) -> str:
    return " ".join(w.text for w in line)


def _anchors(line: list[Word]) -> dict[str, float] | None:
    """Column centres from the header line, or None if this is not the header."""
    texts = [w.text for w in line]
    if "Period" not in texts or "Decision" not in texts:
        return None
    # Some reports print the grade legend ('(CC = Correct Call, ...') at the same height as the
    # header, interleaving its words with the labels. Keep only the header's own words.
    vocabulary = {word for label in _HEADER.values() for word in label}
    line = [w for w in line if w.text in vocabulary]
    texts = [w.text for w in line]
    anchors, start = {}, 0
    for col, label in _HEADER.items():
        for i in range(start, len(line) - len(label) + 1):
            if tuple(texts[i : i + len(label)]) == label:
                span = line[i : i + len(label)]
                anchors[col] = (span[0].x0 + span[-1].x1) / 2
                start = i + len(label)
                break
    return anchors if {"period", "time", "call_type", "decision"} <= anchors.keys() else None


def _cells(line: list[Word]) -> list[tuple[str, float]]:
    """Split a line into (text, centre-x) cells at wide gaps."""
    cells, run = [], [line[0]]
    for w in line[1:]:
        if w.x0 - run[-1].x1 > CELL_GAP:
            cells.append(run)
            run = [w]
        else:
            run.append(w)
    cells.append(run)
    return [(_text(c), (c[0].x0 + c[-1].x1) / 2) for c in cells]


def _assign(line: list[Word], anchors: dict[str, float]) -> dict[str, str]:
    out: dict[str, list[str]] = {}
    for text, xc in _cells(line):
        if not re.search(r"\w", text):  # stray punctuation, e.g. the ',' in '24 Second Violation ,'
            continue
        col = min(anchors, key=lambda c: abs(anchors[c] - xc))
        out.setdefault(col, []).append(text)
    return {c: " ".join(v) for c, v in out.items()}


# ---------------------------------------------------------------- the parser


def parse_pdf(path: str | Path) -> list[dict]:
    """One dict per graded play, in report order:
    period, time, call_type, committing, disadvantaged, decision, comment, page.
    Empty cells are None. Pages without a table header (cover notes) are skipped."""
    plays: list[dict] = []
    anchors: dict[str, float] | None = None
    pdf = pdfium.PdfDocument(str(path))
    try:
        for page_no, page in enumerate(pdf, start=1):
            current: dict | None = None
            for line in _lines(_words(page)):
                found = _anchors(line)
                if found:
                    anchors = found
                    continue
                if anchors is None:
                    continue
                cells = _assign(line, anchors)
                if _PERIOD.match(cells.get("period", "")) and _CLOCK.match(cells.get("time", "")):
                    current = {
                        "period": cells["period"],
                        "time": cells["time"],
                        "call_type": cells.get("call_type"),
                        "committing": cells.get("committing"),
                        "disadvantaged": cells.get("disadvantaged"),
                        "decision": cells.get("decision"),
                        "comment": [],
                        "page": page_no,
                    }
                    plays.append(current)
                    continue
                text = _text(line)
                if current is None or _FOOTER.match(text) or _SEPARATOR.match(text):
                    continue
                words = [w for w in text.split() if w not in ("Comment:", "Video")]
                if words:
                    current["comment"].append(" ".join(words))
            page.close()
    finally:
        pdf.close()
    for p in plays:
        p["comment"] = " ".join(p["comment"]) or None
    return plays


if __name__ == "__main__":
    import sys

    for arg in sys.argv[1:]:
        for play in parse_pdf(arg):
            print(play)
