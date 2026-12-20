import { useEffect, useState, type ReactNode } from "react";
import { Broadcast, Checked, Reveal, Story, useGlitch } from "../components/Broadcast";
import { useChannel } from "../components/ChannelChange";
import { useD } from "../components/Shell";
import { num, pct, type AllData } from "../data";
import "./method.css";

const DWELL = 4500; // how long the switcher holds each monitor before cutting to the next

/** The next nightly run, 11:00 UTC. */
function untilRun(now: Date) {
  const t = new Date(now); t.setUTCHours(11, 0, 0, 0);
  if (t <= now) t.setUTCDate(t.getUTCDate() + 1);
  const s = Math.floor((t.getTime() - now.getTime()) / 1000);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((v) => String(v).padStart(2, "0")).join(":");
}
const mdy = (iso: string) => { const [y, m, dd] = iso.split("-"); return `${+m}/${+dd}/${y.slice(2)}`; };

type Step = { name: string; tag: string; line: string; tools: string[]; pic: (d: AllData, now: Date) => ReactNode };

const STEPS: Step[] = [
  {
    name: "Collect", tag: "Reports in",
    line: "Every Last Two Minute report since 2015 from a public archive, plus each new one from the league overnight, and who reffed each game.",
    tools: ["Python", "requests", "PDF parsing"],
    pic: (d) => (
      <div className="mp mp-collect">
        <i /><i /><i />
        <p><b>{num(d.overview.games)}</b>reports · last {mdy(d.overview.last_game_date)}</p>
      </div>
    ),
  },
  {
    name: "Clean", tag: "Names matched",
    line: "The same player or ref is spelled differently across sources (accents, initials). Every name is matched to one person.",
    tools: ["pandas", "name matching"],
    pic: () => (
      <ul className="mp mp-clean">
        <li>Nikola Jokić <em>►</em> JOKIC <b>✓</b></li>
        <li>Luka Dončić <em>►</em> DONCIC <b>✓</b></li>
        <li>S. Foster <em>►</em> SCOTT FOSTER <b>✓</b></li>
      </ul>
    ),
  },
  {
    name: "Store", tag: "Warehouse",
    line: "Plays, games and officials go into one DuckDB file, a small database built for exactly this kind of counting and grouping.",
    tools: ["DuckDB", "SQL"],
    pic: (d) => (
      <div className="mp mp-store">
        <p><span>PLAYS</span><i style={{ "--w": "100%" } as React.CSSProperties} /><b>{num(d.overview.graded_plays)}</b></p>
        <p><span>GAMES</span><i style={{ "--w": "46%" } as React.CSSProperties} /><b>{num(d.overview.games)}</b></p>
        <p><span>REFS</span><i style={{ "--w": "14%" } as React.CSSProperties} /><b>{d.overview.refs}</b></p>
      </div>
    ),
  },
  {
    name: "Test", tag: "Checks",
    line: "Before any number reaches this site, tests check the data: no repeated plays, only real grades, two to four refs a game. One failure stops the update.",
    tools: ["pytest"],
    pic: () => (
      <ul className="mp mp-test">
        <li>No repeat plays<b>✓</b></li>
        <li>Known grades only<b>✓</b></li>
        <li>2–4 refs a game<b>✓</b></li>
        <li className="pass">All passed</li>
      </ul>
    ),
  },
  {
    name: "Analyse", tag: "The maths",
    line: "Rates with a range on every one, comparisons that hold the season and kind of call fixed, and ref and team numbers with luck taken out.",
    tools: ["statsmodels", "scipy"],
    pic: (d) => {
      const reg = d.seasons.filter((r) => !r.playoff);
      const top = Math.max(...reg.map((r) => r.rate));
      return (
        <div className="mp mp-bars">
          {reg.map((r, i) => <i key={r.season} style={{ "--h": `${(r.rate / top) * 100}%`, animationDelay: `${i * 0.08}s` } as React.CSSProperties} />)}
        </div>
      );
    },
  },
  {
    name: "Publish", tag: "On air",
    line: "The results are written as small data files this site reads. A scheduled job reruns the whole chain every night at 11:00 UTC.",
    tools: ["React", "GitHub Actions"],
    pic: (d, now) => (
      <div className="mp mp-air">
        <p className="mp-onair">● On air</p>
        <p><span>Next update</span><b>{untilRun(now)}</b></p>
        <p><span>Last built</span>{mdy(d.overview.built)}</p>
      </div>
    ),
  },
];

/** INFO · Station info: how the numbers are made, as the station's master control room. Six
 *  monitors, one per step of the nightly pipeline; the switcher cuts between them on its own,
 *  or pick one (or press 1–6). */
export function Method() {
  const d = useD();
  const glitch = useGlitch();
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const pick = (i: number) => { setAuto(false); setAt(i); glitch(); };

  useEffect(() => { const id = window.setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setAt((i) => (i + 1) % STEPS.length), DWELL);
    return () => clearTimeout(id);
  }, [auto, at]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const k = Number(e.key);
      if (k >= 1 && k <= STEPS.length) pick(k - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const s = STEPS[at];
  const pvw = (at + 1) % STEPS.length;

  return (
    <Broadcast
      className="mc-page"
      report={<Report d={d} />}
      kicker="Station info · Master control"
      dek={<>How <b>{num(d.overview.graded_plays)}</b> graded calls from <b>{num(d.overview.games)}</b> reports become this site, every night. Pick a monitor, or press 1–6.</>}
    >
      <section className="mc" aria-label="Master control: the nightly pipeline">
        <div className="mc-wall">
          {STEPS.map((x, i) => (
            <button key={x.name} className={`mc-mon${i === at ? " pgm" : ""}${i === pvw && auto ? " pvw" : ""}`} onClick={() => pick(i)}
              aria-pressed={i === at} aria-label={`Step ${i + 1}: ${x.name}`}>
              <span className="mc-tally vcr">{i === at ? "PGM" : i === pvw && auto ? "PVW" : ""}</span>
              <span className="mc-screen">{x.pic(d, now)}<em className="mc-tag vcr">{x.tag}</em></span>
              <span className="mc-plate"><b>{i + 1}</b>{x.name}</span>
            </button>
          ))}
        </div>

        <div className="mc-pgm">
          <p className="mc-pgm-head vcr"><span>Program</span><span>{now.toTimeString().slice(0, 8)}</span></p>
          <ol className="mc-chain vcr" aria-hidden>
            {STEPS.map((x, i) => <li key={x.name} className={i === at ? "on" : i < at ? "done" : ""}>{x.name}</li>)}
          </ol>
          <div className="mc-pgm-pic" key={at}>{s.pic(d, now)}</div>
          <div className="mc-lower" key={`l${at}`}>
            <p className="mc-live"><b>● Live</b><span className="vcr">Step {at + 1} of {STEPS.length} · {s.tag}</span></p>
            <h2>{s.name}</h2>
            <p className="mc-line">{s.line}</p>
            <p className="mc-tools">{s.tools.map((t) => <span key={t} className="vcr">{t}</span>)}</p>
          </div>
        </div>

        <div className="mc-strip">
          <span className="vcr">Switcher</span>
          <div className="mc-bus">
            {STEPS.map((x, i) => (
              <button key={x.name} className={`${i === at ? "pgm" : ""}${i === pvw && auto ? " pvw" : ""}`} onClick={() => pick(i)} aria-label={x.name}>{i + 1}</button>
            ))}
          </div>
          <button className={`mc-auto${auto ? " on" : ""}`} onClick={() => { setAuto(!auto); glitch(); }}>{auto ? "■ Auto" : "► Auto"}</button>
          {auto && <i className="mc-timer" key={at} style={{ animationDuration: `${DWELL}ms` }} />}
        </div>
      </section>
    </Broadcast>
  );
}

function Report({ d }: { d: AllData }) {
  const go = useChannel();
  const o = d.overview;
  const reg = d.seasons.filter((r) => !r.playoff);
  const h = d.home_bias;
  const odd = d.referees.credibly_better + d.referees.credibly_worse;
  const answers: { ch: string; path: string; q: string; a: string; test: string }[] = [
    { ch: "01", path: "accuracy", q: "Are refs getting worse?", a: `No. Wrong calls fell from ${pct(reg[0].rate)} to about 5%.`, test: "Season rates, Wilson intervals" },
    { ch: "02", path: "calls", q: "Which calls get away?", a: `No-calls: ${pct(o.missed_call_share, 0)} of mistakes. Turnovers are blown far more than fouls.`, test: "Rates by call type and time left" },
    { ch: "03", path: "home-court", q: "Do home teams get the calls?", a: `Not in the regular season (${pct(h.regular_season.rate)}). A lean in the playoffs (${pct(h.playoffs.rate)}).`, test: "Binomial tests, logistic regression" },
    { ch: "04", path: "refs", q: "Does your ref matter?", a: odd === 0 ? `No. None of the ${d.referees.refs.length} regular refs stand out once luck is taken out.` : `Barely. ${odd} of ${d.referees.refs.length} regular refs stand out once luck is taken out.`, test: "Observed vs expected, empirical Bayes" },
    { ch: "05", path: "teams", q: "Do refs have it out for a team?", a: `${d.teams.beyond_2sd} teams sit past luck (about ${d.teams.expected_beyond_2sd_by_chance.toFixed(1)} expected), but luck doesn't carry over.`, test: "Z-scores against a coin-flip model" },
    { ch: "06", path: "misses", q: "What gets missed at the buzzer?", a: `The ${d.worst_misses.length} latest blown calls in the final 30 seconds of one-possession games, in the league's words.`, test: "Filtered on time left and margin" },
    { ch: "07", path: "library", q: "Can I check one call myself?", a: `Yes. All ${num(o.errors)} blown calls are on file by player, team, ref and game.`, test: "Every row straight from the reports" },
  ];
  return (
    <>
      <Reveal as="section" className="tt-answers bc-panel">
        <p className="bc-strip"><b>Seven questions, answered</b><span>tap one to watch the segment</span></p>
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
