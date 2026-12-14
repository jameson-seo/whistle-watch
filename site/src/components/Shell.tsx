import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { CLAIMS, NAV, ORDER, type Claim, type Ruling } from "../claims";
import { useData, type AllData } from "../data";
import { CourtLines, Mark } from "./Decor";

const DataCtx = createContext<AllData | null>(null);
export const useD = () => useContext(DataCtx)!;

export function Shell() {
  const data = useData();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <DataCtx.Provider value={data}>
      <a className="skip" href="#content">Skip to content</a>
      <header className="masthead">
        <Link to="/" className="wordmark" aria-label="Whistle Audit, home">
          <Mark />
          <span>Whistle Audit</span>
        </Link>
        {data && <span className="masthead-meta">L2M reports · through {data.overview.last_game_date}</span>}
      </header>
      <main id="content">{data ? <Outlet /> : <p className="loading">Pulling the reports…</p>}</main>
      {data && pathname !== "/" && (
        <footer className="foot">
          Reports: official.nba.com and the{" "}
          <a href="https://github.com/atlhawksfanatic/L2M">atlhawksfanatic/L2M</a> archive (MIT). Player stats and some crews:
          Basketball-Reference. Not affiliated with the NBA.
        </footer>
      )}
      <ScoreBug />
    </DataCtx.Provider>
  );
}

/** Fixed bottom navigation, styled like a broadcast score bug. */
function ScoreBug() {
  const { pathname } = useLocation();
  const list = useRef<HTMLOListElement>(null);
  // On narrow screens the list scrolls sideways: keep the current section in view.
  useEffect(() => {
    list.current?.querySelector(".on")?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [pathname]);
  return (
    <nav className="bug" aria-label="Sections">
      <NavLink to="/" end className={({ isActive }) => `bug-home${isActive ? " on" : ""}`} aria-label="Home">
        <Mark />
      </NavLink>
      <ol className="bug-list" ref={list}>
        {NAV.map((n, i) => (
          <li key={n.path}>
            <NavLink to={`/${n.path}`} className={({ isActive }) => `bug-seg${isActive ? " on" : ""}`}>
              <span className="bug-n">{i < CLAIMS.length ? String(i + 1).padStart(2, "0") : i === CLAIMS.length ? "RX" : "M"}</span>
              <span className="bug-name">{n.nav}</span>
            </NavLink>
          </li>
        ))}
      </ol>
    </nav>
  );
}

const RULING_TEXT: Record<Ruling, string> = {
  Incorrect: "Overturned",
  Correct: "Call stands",
  "Under review": "Under review",
};

export function Stamp({ ruling, big = false }: { ruling: Ruling; big?: boolean }) {
  const cls = ruling === "Incorrect" ? "no" : ruling === "Correct" ? "yes" : "maybe";
  return (
    <span className={`ruling ${cls}${big ? " big" : ""}`}>
      {big && <span className="ruling-label">Ruling on the floor</span>}
      <span className="ruling-text">{RULING_TEXT[ruling]}</span>
    </span>
  );
}

/** Frame for every claim page: the challenge, its ruling, the body, and the pager. */
export function ClaimPage({ claim, lede, wide, children }: { claim: Claim; lede: ReactNode; wide?: ReactNode; children: ReactNode }) {
  const d = useD();
  const n = CLAIMS.indexOf(claim) + 1;
  return (
    <article className="page claim-page">
      <div className="claim-main">
        <header className="claim-head">
          <CourtLines className="head-court" />
          <p className="kicker">Fan challenge {n} of {CLAIMS.length}</p>
          <h1>{claim.claim}</h1>
          <Stamp ruling={claim.ruling(d)} big />
          <p className="lede">{lede}</p>
        </header>
        <div className="claim-body">{children}</div>
      </div>
      {wide && <div className="claim-wide">{wide}</div>}
      <Pager here={claim.path} />
    </article>
  );
}

export function PlainPage({ path, title, lede, children }: { path: string; title: string; lede: ReactNode; children: ReactNode }) {
  return (
    <article className="page">
      <header className="claim-head plain">
        <CourtLines className="head-court" />
        <h1>{title}</h1>
        <p className="lede solo">{lede}</p>
      </header>
      {children}
      <Pager here={path} />
    </article>
  );
}

function label(path: string) {
  return NAV.find((n) => n.path === path)?.nav ?? "Start";
}

export function Pager({ here }: { here: string }) {
  const i = ORDER.indexOf(here);
  const prev = i > 0 ? ORDER[i - 1] : "";
  const next = i < ORDER.length - 1 ? ORDER[i + 1] : "";
  const claim = CLAIMS.find((c) => c.path === next);
  return (
    <nav className="pager" aria-label="Next and previous">
      <Link to={`/${prev}`} className="pager-prev">
        <span className="pager-dir">Back</span>
        <span className="pager-to">{label(prev)}</span>
      </Link>
      <Link to={`/${next}`} className="pager-next">
        <span className="pager-dir">{next ? `Up next: ${label(next)}` : "Full time"}</span>
        <span className="pager-to">{claim ? claim.claim : next ? label(next) : "Back to the start"}</span>
      </Link>
    </nav>
  );
}
