import { useEffect, useState, type ReactNode } from "react";
import { Broadcast, useGlitch } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, type AllData } from "../data";

const ROTATE = 12000;

type Page = { n: number; key: string; name: string; body: (d: AllData) => ReactNode };

const PAGES: Page[] = [
  {
    n: 801, key: "red", name: "Sources",
    body: (d) => (
      <>
        <div className="tt-stats">
          <p><b>{num(d.overview.games)}</b>reports</p>
          <p><b>{num(d.overview.graded_plays)}</b>graded calls</p>
          <p><b>{d.overview.refs}</b>referees</p>
        </div>
        <ul className="tt-list">
          <li><b>{d.overview.first_season}–25</b> Public archive of every Last Two Minute report, PDF and web</li>
          <li><b>NOW</b> New reports pulled from the league each night</li>
          <li><b>CREWS</b> Who reffed each game, from box scores</li>
          <li><b>STARS</b> Top 25 scorers each season</li>
        </ul>
      </>
    ),
  },
  {
    n: 802, key: "yellow", name: "Grades",
    body: () => (
      <>
        <div className="tt-grades">
          <p className="ok"><b>CC</b>Correct call</p>
          <p className="ok"><b>CNC</b>Correct non-call</p>
          <p className="bad"><b>IC</b>Incorrect call</p>
          <p className="bad"><b>INC</b>Incorrect non-call</p>
        </div>
        <p className="tt-text">A blown call is an IC or INC. It helps whoever gained: for a missed call, the team that did it; for a wrong call, the other team.</p>
      </>
    ),
  },
  {
    n: 803, key: "blue", name: "Pipeline",
    body: () => (
      <>
        <ol className="tt-pipe">
          <li>Reports</li><li>Parse</li><li>Join crews</li><li>Test</li><li>Ch 7</li>
        </ol>
        <p className="tt-text">Runs every night at 11:00 UTC. Python reads the reports, joins referee crews and players, fits the models, and writes the numbers this site shows.</p>
      </>
    ),
  },
  {
    n: 804, key: "white", name: "Models",
    body: () => (
      <ul className="tt-list">
        <li><b>RANGES</b> Every rate carries a 95% range (Wilson)</li>
        <li><b>BIAS</b> Logistic regression, holding call type and season fixed</li>
        <li><b>REFS</b> Blown vs expected calls, with luck shrunk out (gamma-Poisson)</li>
        <li><b>TEAMS</b> Net calls against what chance alone would give</li>
      </ul>
    ),
  },
  {
    n: 805, key: "red", name: "Limits",
    body: () => (
      <ul className="tt-list warn">
        <li><b>!</b> Only the last two minutes of close games</li>
        <li><b>!</b> Only plays the league thinks are notable</li>
        <li><b>!</b> The league grades itself</li>
        <li><b>!</b> Reports don't say which ref made the call</li>
        <li><b>!</b> Many questions tested: treat one borderline result with care</li>
      </ul>
    ),
  },
];

/** CH 08, Teletext: the station's text service. Five pages on how the numbers were made;
 *  it flips through them on its own like the real thing, or press 1–5 or a coloured key. */
export function Method() {
  const d = useD();
  const glitch = useGlitch();
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const go = (i: number) => { setAuto(false); setAt(i); glitch(); };

  useEffect(() => { const id = window.setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setAt((i) => (i + 1) % PAGES.length), ROTATE);
    return () => clearTimeout(id);
  }, [auto, at]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const k = Number(e.key);
      if (k >= 1 && k <= PAGES.length) go(k - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const p = PAGES[at];
  const t = now.toTimeString().slice(0, 8);
  const day = now.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" });

  return (
    <Broadcast
      title="How we checked"
      kicker="Teletext · Station info"
      dek={`${num(d.overview.graded_plays)} graded calls from ${num(d.overview.games)} reports. Press 1–5 to change page.`}
      crawl={[
        `Data refreshed ${d.overview.built}`,
        `Latest game ${d.overview.last_game_date}`,
        "Ch 7 Whistle Watch is fictional and not affiliated with the NBA",
      ]}
      osd={<>TEXT ►<br /><span>P{p.n}</span></>}
    >
      <section className="tt" aria-label={`Teletext page ${p.n}: ${p.name}`}>
        <header className="tt-head vcr">
          <span>P{p.n}</span>
          <span className="tt-brand">WHISTLE TEXT</span>
          <span>{day}</span>
          <span className="tt-time">{t}</span>
        </header>
        <div className="tt-page" key={p.n}>
          <h2><span>{p.name}</span><em className="vcr">{at + 1}/{PAGES.length}</em></h2>
          <div className="tt-body">{p.body(d)}</div>
        </div>
        {auto && <i className="tt-timer" key={at} style={{ animationDuration: `${ROTATE}ms` }} />}
        <nav className="tt-keys" aria-label="Teletext pages">
          {PAGES.map((x, i) => (
            <button key={x.n} className={`tt-key ${x.key}${i === at ? " on" : ""}`} onClick={() => go(i)} aria-current={i === at ? "page" : undefined}>
              <b>{i + 1}</b>{x.name}
            </button>
          ))}
        </nav>
      </section>
    </Broadcast>
  );
}
