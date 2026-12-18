import { useEffect, useState, type ReactNode } from "react";
import { Broadcast, Checked, Reveal, Stats, Story, useGlitch } from "../components/Broadcast";
import { useChannel } from "../components/ChannelChange";
import { useD } from "../components/Shell";
import { num, pct, type AllData } from "../data";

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
      report={<Report d={d} />}
      title="How we checked"
      kicker="Teletext · Station info"
      dek={`${num(d.overview.graded_plays)} graded calls from ${num(d.overview.games)} reports. Press 1–5 to change page.`}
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

function Report({ d }: { d: AllData }) {
  const go = useChannel();
  const o = d.overview;
  const reg = d.seasons.filter((r) => !r.playoff);
  const h = d.home_bias;
  const answers: { ch: string; path: string; q: string; a: string; test: string }[] = [
    { ch: "01", path: "accuracy", q: "Are refs getting worse?", a: `No. Wrong calls fell from ${pct(reg[0].rate)} to about 5%.`, test: "Season rates, Wilson intervals" },
    { ch: "02", path: "calls", q: "Which calls get away?", a: `No-calls: ${pct(o.missed_call_share, 0)} of mistakes. Turnovers are blown far more than fouls.`, test: "Rates by call type and time left" },
    { ch: "03", path: "home-court", q: "Do home teams get the calls?", a: `Not in the regular season (${pct(h.regular_season.rate)}). A lean in the playoffs (${pct(h.playoffs.rate)}).`, test: "Binomial tests, logistic regression" },
    { ch: "04", path: "stars", q: "Do stars get the whistle?", a: "No, once the same fouls in the same seasons are compared.", test: "Logistic regression, fixed effects" },
    { ch: "05", path: "refs", q: "Does your ref matter?", a: `Barely. ${d.referees.credibly_better + d.referees.credibly_worse} of ${d.referees.refs.length} refs stand out.`, test: "Observed vs expected, empirical Bayes" },
    { ch: "06", path: "teams", q: "Do refs have it out for a team?", a: `${d.teams.beyond_2sd} teams sit past luck (about ${d.teams.expected_beyond_2sd_by_chance.toFixed(1)} expected), but luck doesn't carry over.`, test: "Z-scores against a coin-flip model" },
  ];
  return (
    <>
      <Stats items={[
        { value: o.games, format: (v) => num(Math.round(v)), label: "Reports read", note: "Every Last Two Minute report since March 2015." },
        { value: o.graded_plays, format: (v) => num(Math.round(v)), label: "Graded calls", note: "Each one marked right or wrong by the league." },
        { value: o.refs, format: (v) => `${Math.round(v)}`, label: "Referees matched", note: "From box-score crews, with backups when missing." },
        { value: o.last_season - o.first_season + 1, format: (v) => `${Math.round(v)}`, label: "Seasons", note: `Through ${o.last_game_date}, refreshed nightly.` },
      ]} />

      <Reveal as="section" className="tt-answers bc-panel">
        <p className="bc-strip"><b>Six questions, answered</b><span>tap one to watch the segment</span></p>
        <table>
          <thead><tr><th>CH</th><th>The question</th><th>What the data says</th><th>How it was tested</th></tr></thead>
          <tbody>
            {answers.map((r) => (
              <tr key={r.ch} onClick={() => go(`/${r.path}`)}>
                <td><button className="tt-ch" onClick={(e) => { e.stopPropagation(); go(`/${r.path}`); }}>{r.ch}</button></td>
                <th scope="row">{r.q}</th>
                <td>{r.a}</td>
                <td className="tt-test">{r.test}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Reveal>

      <Story kicker="Under the hood" title="From PDF to finding, every night"
        figure={
          <ol className="tt-flow">
            <li><b>Collect</b>League report feed (new games) · public archive of every older report · referee crews from box scores, Basketball-Reference as backup</li>
            <li><b>Clean</b>Parse old PDF reports, match player and referee names across sources (accents and spellings differ)</li>
            <li><b>Store</b>One DuckDB warehouse: plays, games, officials, with derived fields built in SQL</li>
            <li><b>Test</b>pytest checks on the built data: no duplicate plays, only known grades, crews of two to four refs, enough players matched</li>
            <li><b>Analyse</b>statsmodels and scipy: rates, regressions, shrinkage. Results written as JSON</li>
            <li><b>Publish</b>This React site reads the JSON. A GitHub Action reruns it all at 11:00 UTC</li>
          </ol>
        }>
        <p>The whole project is a Python pipeline. It pulls each new report from the league, combines it with an archive of every older report, works out which referees and players were involved, and loads everything into a small database.</p>
        <p>Data tests run before any number reaches this site. If a check fails, the nightly update stops and the site keeps the last good numbers.</p>
        <p>The analysis is built to answer fan arguments fairly: compare like with like (same season, same kind of call), put a range on every number, and say plainly when something could be luck.</p>
      </Story>

      <Checked
        how={<>
          <p><b>Ranges:</b> 95% Wilson intervals on every rate. <b>Bias questions:</b> logistic regression with call type and season held fixed. <b>Referees:</b> observed over expected mistakes, shrunk with a gamma-Poisson prior fitted across all refs. <b>Teams:</b> net calls against a coin-flip model.</p>
        </>}
        limits={[
          "Reports cover only the last two minutes and overtime of close games, and only plays the league thinks are notable.",
          "The league grades itself.",
          "Reports don't say which official made a call, so mistakes are charged to the whole crew.",
          "Many questions are tested here, so treat any single borderline result with care.",
        ]}
      />
    </>
  );
}
