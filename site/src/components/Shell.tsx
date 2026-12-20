import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, Outlet, useLocation } from "react-router-dom";
import { CHANNELS, EXTRAS, ORDER, pad } from "../channels";
import { useData } from "../data";
import { DataCtx, useChannel } from "./hooks";
import { NoSignal } from "./NoSignal";

/** Every inner page is a full-screen Broadcast segment; the shell only supplies the data
 *  and the channel guide. */
export function Shell() {
  const data = useData();
  return (
    <DataCtx.Provider value={data === "failed" ? null : data}>
      {data === "failed" ? <NoSignal /> : data ? <Outlet /> : <div className="bc"><p className="bc-loading">Tuning in…</p></div>}
      {data && data !== "failed" && <Nav />}
    </DataCtx.Provider>
  );
}

/** Keys that are someone else's: typing in a field, or a widget that uses arrows itself. */
const busy = (e: KeyboardEvent) =>
  e.altKey || e.ctrlKey || e.metaKey || !!(e.target as HTMLElement).closest?.("input, textarea, select, [role=slider], [role=tab]");

/** The remote control, on every page: G or M opens the guide, 0-7 tunes straight to a
 *  channel. On channel pages it also draws the Guide button and flips channels with the
 *  arrows (the homepage has its own arrows, for its days). */
export function Nav({ home = false }: { home?: boolean }) {
  const { pathname } = useLocation();
  const go = useChannel();
  const here = pathname.replace(/^\//, "");
  const extra = EXTRAS.find((x) => x.path === here);
  const i = ORDER.indexOf(here);
  const prev = extra ? `/${extra.back}` : i > 0 ? `/${ORDER[i - 1]}` : "/";
  // off-schedule pages aren't in the 00-07 loop, but the arrows still leave them: back to their channel, on to the forecast
  // and the last channel wraps round to the forecast
  const next = extra || i === ORDER.length - 1 ? "/" : `/${ORDER[i + 1]}`;
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  // once the page scrolls, the Guide button folds down to its 7 so it covers less of what's underneath;
  // the archive's lists reach that corner straight away, so there it starts folded
  const [small, setSmall] = useState(false);
  useEffect(() => {
    const onScroll = () => setSmall(window.scrollY > 40 || pathname === "/library");
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  // tuning to another page closes the guide
  const [openOn, setOpenOn] = useState(pathname);
  if (openOn !== pathname) { setOpenOn(pathname); setOpen(false); }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
        button.current?.focus();
        return;
      }
      if (busy(e)) return;
      const k = e.key.toLowerCase();
      if (k === "g" || k === "m") { e.preventDefault(); setOpen((o) => !o); return; }
      // 0-7 tunes in; the info page keeps its own 1-6 for the monitors
      if (/^[0-7]$/.test(e.key) && !(extra && !open)) {
        const to = e.key === "0" ? "/" : `/${ORDER[Number(e.key) - 1]}`;
        setOpen(false);
        if (to !== pathname) go(to);
        return;
      }
      if (open || home) return;
      if (e.key === "ArrowRight") go(next);
      if (e.key === "ArrowLeft") go(prev);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, next, prev, go, extra, home, pathname]);

  return (
    <>
      {home ? (
        // on the homepage the station logo is the way in: same corner as the Guide button elsewhere
        <button ref={button} className="rt-bug" aria-label="Channel guide" aria-expanded={open} aria-controls="guide" aria-keyshortcuts="G" onClick={() => setOpen((o) => !o)}>
          <b aria-hidden>7</b>
          <span>Whistle<br />Watch</span>
        </button>
      ) : (
        <button ref={button} className={`guide-btn${small && !open ? " small" : ""}`} aria-label={open ? "Close channel guide" : "Channel guide"} aria-expanded={open} aria-controls="guide" aria-keyshortcuts="G" title="Channel guide (G)" onClick={() => setOpen((o) => !o)}>
          <b aria-hidden>7</b>
          <span>{open ? "Close" : "Guide"}</span>
        </button>
      )}
      {/* portalled to <body>: the homepage's screen jitters with a transform, which would trap a fixed overlay */}
      {open && createPortal(<Guide here={here} close={() => setOpen(false)} />, document.body)}
    </>
  );
}

/** The TV guide: every channel with its segment and what's on. */
function Guide({ here, close }: { here: string; close: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    (box.current?.querySelector<HTMLElement>(".gd-row.on") ?? box.current?.querySelector<HTMLElement>(".gd-row"))?.focus({ preventScroll: true });
  }, []);
  const rows = [
    { path: "", n: "00", name: "Extended forecast", what: "This week's blown calls, day by day." },
    ...CHANNELS.map((c, j) => ({ path: c.path, n: pad(j + 1), name: c.show, what: c.what })),
  ];
  // ↑ ↓ (and Home / End) walk the entries, wrapping; Enter or Space tunes to the one lit
  const onKeyDown = (e: React.KeyboardEvent) => {
    const all = [...(box.current?.querySelectorAll<HTMLElement>(".gd-row, .gd-info") ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); all[(to + all.length) % all.length]?.focus(); }
    else if (e.key === " " && at >= 0) { e.preventDefault(); all[at].click(); }
  };
  return (
    <div className="gd-backdrop" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="gd" id="guide" role="dialog" aria-modal="true" aria-label="Channel guide" ref={box} onKeyDown={onKeyDown}>
        <header className="gd-head">
          <p><b>7</b> Whistle Watch</p>
          <h2>Channel guide</h2>
        </header>
        <ol className="gd-list">
          {rows.map((r) => (
            <li key={r.n}>
              <Link to={`/${r.path}`} className={`gd-row${r.path === here ? " on" : ""}`} aria-current={r.path === here ? "page" : undefined} onClick={close}>
                <span className="gd-n">CH {r.n}</span>
                <span className="gd-name">{r.name}</span>
                <span className="gd-what">{r.what}</span>
              </Link>
            </li>
          ))}
        </ol>
        <footer className="gd-foot">
          {EXTRAS.map((x) => (
            <Link key={x.path} to={`/${x.path}`} className={`gd-info${x.path === here ? " on" : ""}`} onClick={close} aria-current={x.path === here ? "page" : undefined}>
              <b>i</b>{x.nav}
            </Link>
          ))}
          <span className="gd-keys"><kbd>G</kbd> guide <kbd>◄</kbd><kbd>►</kbd> flip</span>
        </footer>
      </div>
    </div>
  );
}
