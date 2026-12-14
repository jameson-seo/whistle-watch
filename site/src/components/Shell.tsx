import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { CLAIMS, NAV, ORDER, type Claim, type Ruling } from "../claims";
import { useData, type AllData } from "../data";
import { Chevron, Mark } from "./Decor";
import { WhistleButton } from "./WhistleButton";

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
      {pathname !== "/" && (
        <header className="masthead">
          <Link to="/" className="netbug" aria-label="Whistle Audit, home">
            <Mark />
            <span>Whistle Audit</span>
          </Link>
          <span className="live"><i className="rec" aria-hidden /> Under review</span>
        </header>
      )}
      <main id="content" className={pathname === "/" ? "home" : undefined}>{data ? <Outlet /> : <p className="loading">Pulling the reports…</p>}</main>
      {data && pathname !== "/" && (
        <footer className="foot">
          Last Two Minute reports through {data.overview.last_game_date}, from official.nba.com and the{" "}
          <a href="https://github.com/atlhawksfanatic/L2M">atlhawksfanatic/L2M</a> archive (MIT). Player stats and some crews:
          Basketball-Reference. Not affiliated with the NBA.
        </footer>
      )}
      {data && <Navigator />}
    </DataCtx.Provider>
  );
}

const labelOf = (path: string) => NAV.find((n) => n.path === path)?.nav ?? "Home";

/** Top-right controls: previous / where you are / next, and the whistle that opens the index.
 *  Arrow keys also move between sections. */
function Navigator() {
  const { pathname } = useLocation();
  const go = useNavigate();
  const [open, setOpen] = useState(false);
  const here = pathname.replace(/^\//, "");
  const i = ORDER.indexOf(here); // -1 on the homepage
  const prev = i > 0 ? `/${ORDER[i - 1]}` : i === 0 ? "/" : null;
  const next = i < ORDER.length - 1 ? `/${ORDER[i + 1]}` : null;

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (open || e.altKey || e.ctrlKey || e.metaKey || t.closest("input, textarea, select, button[role=radio]")) return;
      if (e.key === "ArrowRight" && next) go(next);
      if (e.key === "ArrowLeft" && prev) go(prev);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, next, prev, go]);

  return (
    <>
      <nav className="topnav" aria-label="Sections">
        {i >= 0 && (
          <span className="stepper">
            {prev !== null && <Link to={prev} className="step-btn" aria-label={`Previous: ${labelOf(prev.slice(1))}`}><Chevron dir="left" /></Link>}
            <span className="step-n">{String(i + 1).padStart(2, "0")} / {String(ORDER.length).padStart(2, "0")}</span>
            {next !== null && <Link to={next} className="step-btn" aria-label={`Next: ${labelOf(next.slice(1))}`}><Chevron dir="right" /></Link>}
          </span>
        )}
        <WhistleButton onBlow={() => setOpen((o) => !o)} expanded={open} />
      </nav>
      {open && <IndexSheet here={here} onClose={() => setOpen(false)} />}
    </>
  );
}

function IndexSheet({ here, onClose }: { here: string; onClose: () => void }) {
  const d = useD();
  const box = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(".sheet-row", { y: 18, opacity: 0, duration: 0.45, stagger: 0.035, ease: "power3.out" });
    });
  }, { scope: box });
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>(".sheet-row")?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && box.current) { // keep focus inside the sheet
        const f = [...box.current.querySelectorAll<HTMLElement>("a, button")];
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      back?.focus();
    };
  }, [onClose]);

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="All sections" ref={box} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet-inner">
        <div className="sheet-top">
          <Link to="/" className="sheet-home">Home</Link>
        </div>
        <ol className="sheet-list">
          {NAV.map((n, j) => {
            const c = CLAIMS.find((x) => x.path === n.path);
            return (
              <li key={n.path}>
                <Link to={`/${n.path}`} className={`sheet-row${n.path === here ? " on" : ""}`} aria-current={n.path === here ? "page" : undefined}>
                  <span className="sheet-n">{String(j + 1).padStart(2, "0")}</span>
                  <span className="sheet-title">{c ? c.claim : n.nav}</span>
                  {c ? <Stamp ruling={c.ruling(d)} /> : <span className="sheet-extra">{n.path === "misses" ? "The receipts" : "Method"}</span>}
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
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
      <span className="ruling-text">{RULING_TEXT[ruling]}</span>
    </span>
  );
}

/** Frame for every claim page: the claim and its ruling beside the evidence. */
export function ClaimPage({ claim, lede, wide, children }: { claim: Claim; lede: ReactNode; wide?: ReactNode; children: ReactNode }) {
  const d = useD();
  return (
    <article className="page claim-page">
      <div className="claim-main">
        <header className="claim-head">
          <h1>{claim.claim}</h1>
          <Stamp ruling={claim.ruling(d)} big />
          <p className="lede">{lede}</p>
        </header>
        <div className="claim-body">{children}</div>
      </div>
      {wide && <div className="claim-wide">{wide}</div>}
    </article>
  );
}

export function PlainPage({ title, lede, children }: { path?: string; title: string; lede: ReactNode; children: ReactNode }) {
  return (
    <article className="page">
      <header className="claim-head plain">
        <h1>{title}</h1>
        <p className="lede solo">{lede}</p>
      </header>
      {children}
    </article>
  );
}
