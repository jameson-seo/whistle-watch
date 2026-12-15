import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { CLAIMS, NAV, ORDER, type Claim, type Ruling } from "../claims";
import { useData, type AllData } from "../data";
import { ANSWER, GUESS_LABEL, loadGuesses, saveGuess, type Guess } from "../guesses";
import { Chevron, Mark } from "./Decor";
import { WhistleButton } from "./WhistleButton";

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
      {data && <Navigator />}
    </DataCtx.Provider>
  );
}

const labelOf = (path: string) => NAV.find((n) => n.path === path)?.nav ?? "Home";

/** Top-right controls: previous / where you are / next, and the whistle that opens the
 *  index dropdown. Arrow keys also move between sections. */
function Navigator() {
  const { pathname } = useLocation();
  const go = useNavigate();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLElement>(null);
  const here = pathname.replace(/^\//, "");
  const i = ORDER.indexOf(here); // -1 on the homepage
  const prev = i > 0 ? `/${ORDER[i - 1]}` : i === 0 ? "/" : null;
  const next = i < ORDER.length - 1 ? `/${ORDER[i + 1]}` : null;

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
        wrap.current?.querySelector<HTMLElement>(".whistle-btn")?.focus();
        return;
      }
      const t = e.target as HTMLElement;
      if (open || e.altKey || e.ctrlKey || e.metaKey || t.closest("input, textarea, select, button[role=radio]")) return;
      if (e.key === "ArrowRight" && next) go(next);
      if (e.key === "ArrowLeft" && prev) go(prev);
    };
    // close when clicking anywhere outside the controls
    const onDown = (e: PointerEvent) => {
      if (open && !wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open, next, prev, go]);

  return (
    <nav className="topnav" aria-label="Sections" ref={wrap}>
      {i >= 0 && (
        <span className="stepper">
          {prev !== null && <Link to={prev} className="step-btn" aria-label={`Previous: ${labelOf(prev.slice(1))}`}><Chevron dir="left" /></Link>}
          <span className="step-n">{String(i + 1).padStart(2, "0")} / {String(ORDER.length).padStart(2, "0")}</span>
          {next !== null && <Link to={next} className="step-btn" aria-label={`Next: ${labelOf(next.slice(1))}`}><Chevron dir="right" /></Link>}
        </span>
      )}
      <WhistleButton onBlow={() => setOpen((o) => !o)} expanded={open} />
      {open && <IndexMenu here={here} />}
    </nav>
  );
}

/** A compact dropdown under the whistle. Shows only names and the claim text: never
 *  the ruling, so it can't spoil a guess. A check marks challenges already guessed. */
function IndexMenu({ here }: { here: string }) {
  const box = useRef<HTMLDivElement>(null);
  const guessed = loadGuesses();
  useGSAP(() => {
    box.current?.querySelector<HTMLElement>(".menu-row")?.focus({ preventScroll: true });
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline()
        .from(box.current, { opacity: 0, y: -8, scale: 0.97, transformOrigin: "100% 0%", duration: 0.28, ease: "power3.out" })
        .from(".menu-row", { opacity: 0, x: 10, duration: 0.3, stagger: 0.03, ease: "power3.out" }, 0.05);
    });
  }, { scope: box });

  return (
    <div className="menu" id="index-menu" ref={box} role="menu" aria-label="All sections">
      <Link to="/" className="menu-home" role="menuitem">Home</Link>
      <ol className="menu-list">
        {NAV.map((n, j) => {
          const c = CLAIMS.find((x) => x.path === n.path);
          return (
            <li key={n.path} role="none">
              <Link to={`/${n.path}`} role="menuitem" className={`menu-row${n.path === here ? " on" : ""}`} aria-current={n.path === here ? "page" : undefined}>
                <span className="menu-n">{String(j + 1).padStart(2, "0")}</span>
                <span className="menu-text">
                  <span className="menu-name">{n.nav}</span>
                  {c && <span className="menu-claim">{c.claim}</span>}
                </span>
                {c && guessed[n.path] && <span className="menu-done">Called</span>}
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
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
