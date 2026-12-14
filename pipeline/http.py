"""A small, polite HTTP client: one request at a time, a fixed delay per host,
and a disk cache so nothing is ever downloaded twice."""

import time
from pathlib import Path
from urllib.parse import urlparse

import requests

from .config import USER_AGENT

_session = requests.Session()
_session.headers["User-Agent"] = USER_AGENT
_last_hit: dict[str, float] = {}


class NotFound(Exception):
    """The resource does not exist (e.g. no referee report for a game)."""


def fetch(url: str, delay_s: float, retries: int = 3) -> bytes:
    host = urlparse(url).netloc
    for attempt in range(retries):
        wait = _last_hit.get(host, 0) + delay_s - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        _last_hit[host] = time.monotonic()
        try:
            r = _session.get(url, timeout=30)
        except requests.RequestException:
            time.sleep(5 * (attempt + 1))
            continue
        if r.status_code in (403, 404):
            raise NotFound(url)
        if r.status_code == 429:  # rate limited: back off hard
            time.sleep(60 * (attempt + 1))
            continue
        r.raise_for_status()
        return r.content
    raise RuntimeError(f"giving up on {url}")


def cached_fetch(url: str, path: Path, delay_s: float) -> bytes | None:
    """Return cached bytes, else download and cache. Missing resources are
    cached as an empty `.missing` marker and return None."""
    missing = path.with_suffix(path.suffix + ".missing")
    if path.exists():
        return path.read_bytes()
    if missing.exists():
        return None
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        body = fetch(url, delay_s)
    except NotFound:
        missing.touch()
        return None
    path.write_bytes(body)
    return body
