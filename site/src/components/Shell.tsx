import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { CLAIMS, NAV, ORDER, type Claim, type Ruling } from "../claims";
import { useData, type AllData } from "../data";
import { ANSWER, GUESS_EVENT, GUESS_LABEL, loadGuesses, saveGuess, type Guess } from "../guesses";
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
      <main id="content">{data ? <Outlet /> : <p className="loading">Pulling the reports…</p>}</main>
      {data && (
        <footer className="foot">
          Last Two Minute reports through {data.overview.last_game_date}, from official.nba.com and the{" "}
          <a href="https://github.com/atlhawksfanatic/L2M">atlhawksfanatic/L2M</a> archive (MIT). Player stats and some crews:
          Basketball-Reference. Not affiliated with the NBA.
        </footer>
      )}
      {data && <Nav />}
    </DataCtx.Provider>
  );
}

const labelOf = (path: string) => NAV.find((n) => n.path === path)?.nav ?? "Home";

const pad = (n: number) => String(n).padStart(2, "0");

/** Navigation that takes almost no room. A manila file tag hangs top-right
 *  ("WHISTLE AUDIT · FILE / NO. 04 STARS"); pressing it drops an index card of chapters. Inner pages
 *  also get a tiny pip scrubber at the bottom. Names only, never rulings. Arrow keys
 *  step between chapters; Escape closes the drawer. */
function Nav() {
  const { pathname } = useLocation();
  const go = useNavigate();
  const here = pathname.replace(/^\//, "");
  const i = ORDER.indexOf(here); // -1 on the homepage
  const prev = i > 0 ? `/${ORDER[i - 1]}` : i === 0 ? "/" : null;
  const next = i < ORDER.length - 1 ? `/${ORDER[i + 1]}` : null;
  const [open, setOpen] = useState(false);
  const [guessed, setGuessed] = useState(loadGuesses);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onGuess = () => setGuessed(loadGuesses());
    window.addEventListener(GUESS_EVENT, onGuess);
    return () => window.removeEventListener(GUESS_EVENT, onGuess);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
        wrap.current?.querySelector<HTMLElement>(".bug-toggle")?.focus();
        return;
      }
      const t = e.target as HTMLElement;
      if (open || e.altKey || e.ctrlKey || e.metaKey || t.closest("input, textarea, select, button[role=radio], [role=tab]")) return;
      if (e.key === "ArrowRight" && next) go(next);
      if (e.key === "ArrowLeft" && prev) go(prev);
    };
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
    <>
      <div className="bug" ref={wrap}>
        <div className="bug-face">
          <WhistleHome />
          <button className="bug-toggle" aria-expanded={open} aria-controls="chapters" onClick={() => setOpen((o) => !o)}>
            <span className="bug-text">
              <span className="bug-name">Whistle Audit · File</span>
              <span className="bug-here">{i >= 0 ? <><b>No. {pad(i + 1)}</b> {NAV[i].nav}</> : <><b>No. 00</b> The report</>}</span>
            </span>
            <span className={`bug-caret${open ? " up" : ""}`} aria-hidden>▾</span>
          </button>
        </div>
        {open && <Drawer here={here} guessed={guessed} />}
      </div>
      {i >= 0 && (
        <nav className="scrub" aria-label="Chapters">
          {prev !== null && <Link to={prev} className="scrub-step" aria-label={prev === "/" ? "Home" : `Previous: ${labelOf(prev.slice(1))}`}>‹</Link>}
          <span className="scrub-pips">
            {NAV.map((n, j) => (
              <Link key={n.path} to={`/${n.path}`} className={`scrub-pip${j === i ? " on" : ""}${j < i ? " past" : ""}`} aria-label={`${pad(j + 1)} ${n.nav}`} aria-current={j === i ? "page" : undefined} />
            ))}
          </span>
          {next !== null && <Link to={next} className="scrub-step" aria-label={`Next: ${labelOf(next.slice(1))}`}>›</Link>}
        </nav>
      )}
    </>
  );
}

/** The chapter list that drops out of the file tag: a typed index card. */
function Drawer({ here, guessed }: { here: string; guessed: Record<string, Guess> }) {
  const box = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    box.current?.querySelector<HTMLElement>(".drawer-row")?.focus({ preventScroll: true });
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline()
        .from(box.current, { clipPath: "inset(0 0 100% 0)", duration: 0.32, ease: "power3.out" })
        .from(".drawer-row", { opacity: 0, x: 12, duration: 0.28, stagger: 0.03, ease: "power3.out" }, 0.08);
    });
  }, { scope: box });

  return (
    <div className="drawer" id="chapters" ref={box}>
      <p className="drawer-head">Contents</p>
      <ol className="drawer-list">
        {NAV.map((n, j) => {
          const isClaim = CLAIMS.some((c) => c.path === n.path);
          return (
            <li key={n.path}>
              <Link to={`/${n.path}`} className={`drawer-row${n.path === here ? " on" : ""}`} aria-current={n.path === here ? "page" : undefined}>
                <span className="drawer-n">{pad(j + 1)}</span>
                <span className="drawer-name">{n.nav}</span>
                {isClaim && guessed[n.path] && <span className="drawer-called">✓ called</span>}
              </Link>
            </li>
          );
        })}
      </ol>
      <Link to="/" className="drawer-home">00 · Back to the report</Link>
    </div>
  );
}

/** Small mono slug above each headline ("Challenge 4 of 6"). */
function Kicker({ children }: { children: ReactNode }) {
  return (
    <p className="kicker">{children}</p>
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
