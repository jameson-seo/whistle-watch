import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { CLAIMS, NAV, ORDER, type Claim, type Ruling } from "../claims";
import { useData, type AllData } from "../data";
import { useChannel } from "./ChannelChange";
import { ANSWER, GUESS_EVENT, GUESS_LABEL, loadGuesses, saveGuess, type Guess } from "../guesses";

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
      <main id="content">{data ? <><Outlet /><NextUp /></> : <p className="loading">Pulling the reports…</p>}</main>
      <div className="tube" aria-hidden />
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

/** Navigation stays out of the way: one "Guide" button, bottom right, styled like the
 *  station bug. It opens a full-screen TV guide listing every channel (chapter) with
 *  what's on; pick one to jump there. Escape or a click outside closes it. The arrow keys
 *  still flip channels, and each page ends with a "next on" link. */
function Nav() {
  const { pathname } = useLocation();
  const go = useChannel();
  const here = pathname.replace(/^\//, "");
  const i = ORDER.indexOf(here);
  const prev = i > 0 ? `/${ORDER[i - 1]}` : "/";
  const next = i < ORDER.length - 1 ? `/${ORDER[i + 1]}` : null;
  const [open, setOpen] = useState(false);
  const [guessed, setGuessed] = useState(loadGuesses);
  const button = useRef<HTMLButtonElement>(null);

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
        button.current?.focus();
        return;
      }
      const t = e.target as HTMLElement;
      if (open || e.altKey || e.ctrlKey || e.metaKey || t.closest?.("input, textarea, select, button[role=radio], [role=tab]")) return;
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
      {open && <Guide here={here} guessed={guessed} close={() => setOpen(false)} />}
    </>
  );
}

/** The TV guide: every channel with its title and what's on. */
function Guide({ here, guessed, close }: { here: string; guessed: Record<string, Guess>; close: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    (box.current?.querySelector<HTMLElement>(".gd-row.on") ?? box.current?.querySelector<HTMLElement>(".gd-row"))?.focus({ preventScroll: true });
  }, []);
  const rows = [
    { path: "", n: "00", name: "Extended forecast", what: "This week's blown calls, day by day." },
    ...NAV.map((n, j) => {
      const c = CLAIMS.find((x) => x.path === n.path);
      return { path: n.path, n: pad(j + 1), name: n.nav, what: c ? `"${c.claim}"` : n.path === "misses" ? "The latest late-game mistakes, in the league's own words." : "Where the data comes from and how it was tested." };
    }),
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
                <span className="gd-name">{r.name}{guessed[r.path] && <i className="gd-called"> ✓ called</i>}</span>
                <span className="gd-what">{r.what}</span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="gd-foot">◄ ► on your keyboard flips channels · Esc closes</p>
      </div>
    </div>
  );
}

/** "Next on Whistle Watch": the way forward at the end of every page. */
function NextUp() {
  const { pathname } = useLocation();
  const i = ORDER.indexOf(pathname.replace(/^\//, ""));
  if (i < 0) return null;
  const n = i + 1 < ORDER.length ? { path: `/${ORDER[i + 1]}`, label: `CH ${pad(i + 2)} ${labelOf(ORDER[i + 1])}` } : { path: "/", label: "CH 00 Extended forecast" };
  return (
    <div className="next-up">
      <span>Next on Whistle Watch</span>
      <Link to={n.path} className="btn next-btn">{n.label} ►</Link>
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
        .from(".claim-body > *", { opacity: 0, y: 18, duration: 0.5, stagger: 0.08, ease: "power3.out" })
        .from(".claim-wide", { opacity: 0, y: 24, duration: 0.6, ease: "power3.out" }, 0.3);
    });
  }, { scope: page, dependencies: [guess, fresh] });

  return (
    <article className={`page claim-page${guess ? "" : " locked"}`} ref={page}>
      <div className="claim-main">
        <header className="claim-head">
          <Kicker>CH {pad(n)} · Challenge {n} of {CLAIMS.length}</Kicker>
          <h1>{claim.claim}</h1>
          <div className="brief">
            <h2>The word on the street</h2>
            <p>{claim.brief}</p>
            <h2>How we checked</h2>
            <p>{claim.checked}</p>
          </div>
        </header>
        <div className="claim-body">
          {!guess ? (
            <section className="guess" aria-label="Make your call">
              <h2 className="panel-title">Your call</h2>
              <p className="guess-q">True, myth, or somewhere in between?</p>
              <div className="guess-options" role="group" aria-label="Your call">
                {(Object.keys(GUESS_LABEL) as Guess[]).map((g) => (
                  <button key={g} className="guess-btn" onClick={() => choose(g)}>{GUESS_LABEL[g]}</button>
                ))}
              </div>
              <div className="standby" aria-hidden>
                <i /><i /><i /><i /><i /><i /><i />
                <p>Please stand by<br /><span>The evidence airs after your call</span></p>
              </div>
            </section>
          ) : (
            <>
              <div className="verdict-line" tabIndex={-1}>
                <Stamp ruling={ruling} big />
                <p className={`you-said ${right ? "right" : "wrong"}`}>
                  You said <em>{GUESS_LABEL[guess].toLowerCase()}</em>. {right ? "Good call." : "Not quite."}
                </p>
              </div>
              <p className="lede">{lede}</p>
              {children}
            </>
          )}
        </div>
      </div>
      {guess && wide && <div className="claim-wide">{wide}</div>}
    </article>
  );
}

export function PlainPage({ path, title, lede, children }: { path?: string; title: string; lede: ReactNode; children: ReactNode }) {
  return (
    <article className="page">
      <header className="claim-head plain">
        <Kicker>{path ? `CH ${pad(ORDER.indexOf(path) + 1)} · ${labelOf(path)}` : "Extra"}</Kicker>
        <h1>{title}</h1>
        <p className="lede solo">{lede}</p>
      </header>
      {children}
    </article>
  );
}
