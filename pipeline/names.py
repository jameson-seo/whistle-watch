"""Player-name normalisation so 'Nikola Jokić' (bbref) matches 'Nikola Jokic'
(NBA reports) and 'Jaren Jackson Jr.' matches 'Jaren Jackson'."""

import re
import unicodedata

_SUFFIX = re.compile(r"\b(jr|sr|ii|iii|iv|v)\b\.?")
_NON_ALPHA = re.compile(r"[^a-z_ ]")

# Spellings that differ between the NBA and Basketball-Reference beyond accents.
ALIASES = {
    "moe harkless": "maurice harkless",
    "nene hilario": "nene",
    "kj martin": "kenyon martin",
    "herb jones": "herbert jones",
    "cam reddish": "cameron reddish",
    "nic claxton": "nicolas claxton",
    "alexandre sarr": "alex sarr",
    "carlton carrington": "bub carrington",
    "ronald holland": "ron holland",
}


def norm_name(name: str | None) -> str | None:
    if not isinstance(name, str) or not name or name == "NA":
        return None
    # the dotless i (Turkish names) is meant; '?' and U+FFFD are garbled accents in the archive
    name = name.replace("ı", "i").replace("?", "_").replace("\ufffd", "_")  # noqa: RUF001
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    s = s.replace(".", "").replace("'", "").replace("-", " ")
    s = _SUFFIX.sub("", s)
    s = _NON_ALPHA.sub("", s)
    s = " ".join(s.split())
    return ALIASES.get(s, s)


def last_name(name: str | None) -> str | None:
    n = norm_name(name)
    return n.split()[-1] if n else None


def resolve_garbled(key: str | None, candidates: set[str]) -> str | None:
    """The archive lost some accents as '?', kept here as '_'. Match '_' to any
    single letter (or none) against the season's real names."""
    if not isinstance(key, str) or "_" not in key:
        return key
    pat = re.compile("^" + re.escape(key).replace("_", "[a-z]?") + "$")
    hits = [c for c in candidates if pat.match(c)]
    return hits[0] if len(hits) == 1 else key
