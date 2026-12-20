import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { CHANNELS, EXTRAS, ORDER, pad } from "../channels";
import { useData, type AllData } from "../data";
import { useChannel } from "./ChannelChange";

const DataCtx = createContext<AllData | null>(null);
export const useD = () => useContext(DataCtx)!;

/** Every inner page is a full-screen Broadcast segment; the shell only supplies the data
 *  and the channel guide. */
export function Shell() {
  const data = useData();
  return (
    <DataCtx.Provider value={data}>
      {data ? <Outlet /> : <div className="bc"><p className="bc-loading">Tuning in…</p></div>}
      {data && <Nav />}
    </DataCtx.Provider>
  );
}

/** One "Guide" button where the station bug sits. It opens a full-screen TV guide; the
 *  arrow keys flip channels. */
function Nav() {
  const { pathname } = useLocation();
  const go = useChannel();
  const here = pathname.replace(/^\//, "");
  const extra = EXTRAS.find((x) => x.path === here);
  const i = ORDER.indexOf(here);
  const prev = extra ? `/${extra.back}` : i > 0 ? `/${ORDER[i - 1]}` : "/";
  // off-schedule pages aren't in the 00-07 loop, but the arrows still leave them: back to their channel, on to the forecast
  const next = extra ? "/" : i < ORDER.length - 1 ? `/${ORDER[i + 1]}` : null;
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
        button.current?.focus();
        return;
      }
      const t = e.target as HTMLElement;
      if (open || e.altKey || e.ctrlKey || e.metaKey || t.closest?.("input, textarea, select, [role=slider], [role=tab]")) return;
      if (e.key === "ArrowRight" && next) go(next);
      if (e.key === "ArrowLeft") go(prev);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, next, prev, go]);

  return (
    <>
      <button ref={button} className="guide-btn" aria-expanded={open} aria-controls="guide" onClick={() => setOpen((o) => !o)}>
        <b aria-hidden>7</b>
        <span>{open ? "Close" : "Guide"}</span>
      </button>
      {open && <Guide here={here} close={() => setOpen(false)} />}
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
  return (
    <div className="gd-backdrop" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="gd" id="guide" role="dialog" aria-modal="true" aria-label="Channel guide" ref={box}>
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
          <span>◄ ► flips channels · Esc closes</span>
        </footer>
      </div>
    </div>
  );
}
