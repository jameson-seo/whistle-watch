import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { CLAIMS, NAV, ORDER, type Claim, type Ruling } from "../claims";
import { useData, type AllData } from "../data";
import { ANSWER, GUESS_EVENT, GUESS_LABEL, loadGuesses, saveGuess, type Guess } from "../guesses";
import { Mark } from "./Decor";
import { WhistleHome } from "./WhistleHome";

gsap.registerPlugin(useGSAP);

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
      <main id="content" className={pathname === "/" ? "home" : undefined}>{data ? <Outlet /> : <p className="loading">Pulling the reports…</p>}</main>
      {data && pathname !== "/" && (
        <footer className="foot">
          Last Two Minute reports through {data.overview.last_game_date}, from official.nba.com and the{" "}
          <a href="https://github.com/atlhawksfanatic/L2M">atlhawksfanatic/L2M</a> archive (MIT). Player stats and some crews:
          Basketball-Reference. Not affiliated with the NBA.
        </footer>
      )}
      {data && <Rail />}
    </DataCtx.Provider>
  );
}

const labelOf = (path: string) => NAV.find((n) => n.path === path)?.nav ?? "Home";

/** The replay scrubber: a slim vertical track on the left edge (a strip across the
 *  top on phones). A whistle at the top goes home; ticks 01-08 are the sections, with
 *  a red playhead on the current one. Hovering a tick slides out its name. Names only,
 *  never rulings, so it can't spoil a guess; a small dot marks challenges already
 *  called. Left/right arrow keys also step between sections. */
function Rail() {
  const { pathname } = useLocation();
  const go = useNavigate();
  const here = pathname.replace(/^\//, "");
  const i = ORDER.indexOf(here); // -1 on the homepage
  const prev = i > 0 ? `/${ORDER[i - 1]}` : i === 0 ? "/" : null;
  const next = i < ORDER.length - 1 ? `/${ORDER[i + 1]}` : null;
  const [guessed, setGuessed] = useState(loadGuesses);

  useEffect(() => {
    const onGuess = () => setGuessed(loadGuesses());
    window.addEventListener(GUESS_EVENT, onGuess);
    return () => window.removeEventListener(GUESS_EVENT, onGuess);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.altKey || e.ctrlKey || e.metaKey || t.closest("input, textarea, select, button[role=radio]")) return;
      if (e.key === "ArrowRight" && next) go(next);
      if (e.key === "ArrowLeft" && prev) go(prev);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, go]);

  return (
    <nav className="rail" aria-label="Sections">
      <WhistleHome />
      <ol className="rail-list">
        {NAV.map((n, j) => {
          const on = n.path === here;
          const isClaim = CLAIMS.some((c) => c.path === n.path);
          return (
            <li key={n.path}>
              <Link to={`/${n.path}`} className={`rail-item${on ? " on" : ""}`} aria-current={on ? "page" : undefined}>
                <span className="rail-tick" aria-hidden />
                <span className="rail-n">{String(j + 1).padStart(2, "0")}</span>
                <span className="rail-label">
                  {n.nav}
                  {isClaim && guessed[n.path] && <span className="rail-called"> · called</span>}
                </span>
                {isClaim && guessed[n.path] && <i className="rail-dot" aria-hidden />}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The one place the name appears on inner pages: a broadcast-style slug above the
 *  headline ("Whistle Audit / Challenge 4 of 6") that also links home. */
function Kicker({ children }: { children: ReactNode }) {
  return (
    <p className="kicker">
      <Link to="/" className="kicker-brand" aria-label="Whistle Audit, home"><Mark /><span>Whistle Audit</span></Link>
      <span className="kicker-sep" aria-hidden>/</span>
      <span>{children}</span>
    </p>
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

/** Frame for every claim page. The visitor makes the call first; only then do the
 *  ruling, the explanation and the charts appear. */
export function ClaimPage({ claim, lede, wide, children }: { claim: Claim; lede: ReactNode; wide?: ReactNode; children: ReactNode }) {
  const d = useD();
  const page = useRef<HTMLElement>(null);
  const [guess, setGuess] = useState<Guess | null>(() => loadGuesses()[claim.path] ?? null);
  const [fresh, setFresh] = useState(false); // true right after guessing, to animate the reveal
  const ruling = claim.ruling(d);
  const right = guess === ANSWER[ruling];
  const n = CLAIMS.indexOf(claim) + 1;

  const choose = (g: Guess) => {
    saveGuess(claim.path, g);
    setFresh(true);
    setGuess(g);
  };

  useGSAP(() => {
    if (!guess || !fresh) return;
    page.current?.querySelector<HTMLElement>(".verdict-line")?.focus({ preventScroll: true });
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline()
        .from(".verdict-line", { opacity: 0, y: 10, duration: 0.4, ease: "power3.out" })
        .from(".claim-head .lede", { opacity: 0, y: 10, duration: 0.4, ease: "power3.out" }, 0.25)
        .from(".claim-body > *, .claim-wide", { opacity: 0, y: 24, duration: 0.6, stagger: 0.08, ease: "power3.out" }, 0.35);
    });
  }, { scope: page, dependencies: [guess, fresh] });

  return (
    <article className={`page claim-page${guess ? "" : " locked"}`} ref={page}>
      <div className="claim-main">
        <header className="claim-head">
          <Kicker>Challenge {n} of {CLAIMS.length}</Kicker>
          <h1>{claim.claim}</h1>
          {!guess ? (
            <div className="guess">
              <p className="guess-q">Make the call before you see the evidence.</p>
              <div className="guess-options" role="group" aria-label="Your call">
                {(Object.keys(GUESS_LABEL) as Guess[]).map((g) => (
                  <button key={g} className="guess-btn" onClick={() => choose(g)}>{GUESS_LABEL[g]}</button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="verdict-line" tabIndex={-1}>
                <Stamp ruling={ruling} big />
                <p className={`you-said ${right ? "right" : "wrong"}`}>
                  You said <em>{GUESS_LABEL[guess].toLowerCase()}</em>. {right ? "Good call." : "Not quite."}
                </p>
              </div>
              <p className="lede">{lede}</p>
            </>
          )}
        </header>
        {guess && <div className="claim-body">{children}</div>}
      </div>
      {guess && wide && <div className="claim-wide">{wide}</div>}
    </article>
  );
}

export function PlainPage({ path, title, lede, children }: { path?: string; title: string; lede: ReactNode; children: ReactNode }) {
  return (
    <article className="page">
      <header className="claim-head plain">
        <Kicker>{path ? labelOf(path) : "Extra"}</Kicker>
        <h1>{title}</h1>
        <p className="lede solo">{lede}</p>
      </header>
      {children}
    </article>
  );
}
