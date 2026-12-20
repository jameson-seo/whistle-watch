import { useEffect, useState, type CSSProperties } from "react";
import { Broadcast, useGlitch, useInView } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, type AllData, type CallTypeRow } from "../data";
import "./calls.css";

/** "Shooting foul", "Traveling", "Lane violation": what a call type is called out loud. */
export const callName = (r: { family: string; subtype: string }) =>
  r.family === "Foul" ? `${r.subtype} foul` : r.family === "Violation" ? `${r.subtype} violation` : r.subtype;

type Mode = "rate" | "count";
const MODES: { id: Mode; label: string; wall: string }[] = [
  { id: "rate", label: "Most likely to get away", wall: "% of the time it was blown" },
  { id: "count", label: "Most blown calls", wall: "blown calls since 2015" },
];

/** CH 02, Crime watch. Its own layout: the title centred over a full-width lineup room,
 *  call types standing as silhouettes against the height wall, and the picked suspect's
 *  file printing across the bottom like a teletype. Below it, a police blotter. */
export function Calls() {
  const d = useD();
  const glitch = useGlitch();
  const [mode, setMode] = useState<Mode>("rate");
  const [pick, setPick] = useState(0);
  const pool = d.call_types.filter((r) => r.n >= 150);
  const lineup = [...pool].sort((a, b) => (mode === "rate" ? b.rate - a.rate : b.k - a.k)).slice(0, 6);
  const val = (r: CallTypeRow) => (mode === "rate" ? r.rate : r.k);
  // leave headroom above the tallest suspect so its head and number stay on the wall
  const step = mode === "rate" ? 0.1 : 400;
  const top = Math.ceil((val(lineup[0]) * 1.2) / step) * step;
  const lines = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const sel = lineup[Math.min(pick, lineup.length - 1)];

  const change = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    setPick(0);
    glitch();
  };

  return (
    <Broadcast className="cw-page" report={<Blotter d={d} />}
      dek={<>The late-game calls refs blow, lined up from the league's own grades. <b>Pick a suspect</b> to print its file.</>}>
      <div className="cw">

        <section className="cw-room" aria-label="The lineup">
          <div className="cw-tabs" role="radiogroup" aria-label="Line them up by">
            {MODES.map((m) => (
              <button key={m.id} role="radio" aria-checked={mode === m.id} onClick={() => change(m.id)}>{m.label}</button>
            ))}
          </div>
          <Timecode />
          <div className="cw-wall">
            {lines.map((v, i) => (
              <p key={i} className="cw-line" style={{ bottom: `${(v / top) * 100}%` }}>
                <span>{mode === "rate" ? `${Math.round(v * 100)}%` : num(Math.round(v))}</span>
              </p>
            ))}
            <p className="cw-unit">{MODES.find((m) => m.id === mode)!.wall}</p>
            <ol className="cw-row" key={mode}>
              {lineup.map((r, i) => (
                <li key={r.family + r.subtype} style={{ "--i": i } as CSSProperties}>
                  <button className={`cw-suspect${i === pick ? " on" : " off"}`} aria-pressed={i === pick} onClick={() => setPick(i)}
                    aria-label={`Number ${i + 1}: ${callName(r)}, ${mode === "rate" ? pct(r.rate, 0) + " blown" : num(r.k) + " blown calls"}`}>
                    <span className="cw-fig" style={{ height: `${Math.max(8, (val(r) / top) * 100)}%` }}>
                      <span className="cw-val">{mode === "rate" ? pct(r.rate, 0) : num(r.k)}</span>
                      <span className="cw-sprite"><i className="cw-headd" /><i className="cw-body" /></span>
                    </span>
                    <span className="cw-card"><b>{i + 1}</b>{callName(r)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <File r={sel} n={lineup.indexOf(sel) + 1} pool={pool} avg={d.overview.errors / d.overview.graded_plays}
          totalK={d.call_types.reduce((a, x) => a + x.k, 0)} key={sel.family + sel.subtype + mode} />
      </div>
    </Broadcast>
  );
}

/** The surveillance tape's counter in the corner of the room: hours:minutes:seconds:frames. */
function Timecode() {
  const [t, setT] = useState(() => 14 * 60 + 22);
  const [f, setF] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const el = (performance.now() - t0) / 1000;
      setT(14 * 60 + 22 + Math.floor(el));
      setF(Math.floor((el % 1) * 30));
    }, 50);
    return () => clearInterval(id);
  }, []);
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    <p className="cw-tc" aria-hidden>
      <span>CAM 2 ▶ PLAY</span>
      <b>00:{p(Math.floor(t / 60) % 60)}:{p(t % 60)}:{p(f)}</b>
    </p>
  );
}

/** Text that prints itself a few characters at a time, like a teletype. */
function Typed({ text, delay = 0, speed = 18 }: { text: string; delay?: number; speed?: number }) {
  const calm = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [n, setN] = useState(calm ? text.length : 0);
  useEffect(() => {
    if (calm) return;
    let id = 0;
    const start = window.setTimeout(() => {
      id = window.setInterval(() => setN((x) => { if (x >= text.length) { clearInterval(id); return x; } return x + 2; }), speed);
    }, delay);
    return () => { clearTimeout(start); clearInterval(id); };
  }, [text, delay, speed, calm]);
  return <span aria-label={text}><span aria-hidden>{text.slice(0, n)}</span>{n < text.length && <i className="cw-caret" aria-hidden />}</span>;
}

/** The suspect's file, printed across the bottom of the room. */
function File({ r, n, pool, avg, totalK }: { r: CallTypeRow; n: number; pool: CallTypeRow[]; avg: number; totalK: number }) {
  const missed = r.missed_calls / Math.max(1, r.k);
  const rank = [...pool].sort((a, b) => b.rate - a.rate).indexOf(r) + 1;
  const times = r.rate / avg;
  const facts: [string, string][] = [
    ["Times graded", num(r.n)],
    ["Blown", num(r.k)],
    ["Most-missed rank", `#${rank} of ${pool.length}`],
    ["Of all blown calls", pct(r.k / totalK)],
    [times >= 1 ? "Blown vs average call" : "Blown less than avg", times >= 1 ? `${times.toFixed(1)}×` : `${(1 / times).toFixed(1)}×`],
  ];
  return (
    <section className="cw-file" aria-live="polite">
      <div className="cw-id">
        <p className="cw-no">#{n}</p>
        <div>
          <p className="cw-fam">{r.family} · file</p>
          <h2><Typed text={callName(r)} /></h2>
        </div>
      </div>
      <p className="cw-rate"><b>{Math.round(r.rate * 100)}</b><span>in 100<br />graded<br />wrong</span></p>
      <dl className="cw-facts">
        {facts.map(([k, v], i) => (
          <div key={k}><dt>{k}</dt><dd><Typed text={v} delay={200 + i * 90} /></dd></div>
        ))}
      </dl>
      <div className="cw-how">
        <p className="cw-how-k">How it gets blown</p>
        <div className="cw-split" aria-label={`${pct(missed, 0)} no whistle, ${pct(1 - missed, 0)} wrong whistle`}>
          <span style={{ flexGrow: Math.max(r.missed_calls, 0.001) }} />
          <span style={{ flexGrow: r.bad_calls }} />
        </div>
        <p className="cw-key"><i className="y" />No whistle {pct(missed, 0)}<i className="r" />Wrong whistle {pct(1 - missed, 0)}</p>
      </div>
    </section>
  );
}

/** Below the screen: the police blotter. Every kind of call, one row each, worst first. */
function Blotter({ d }: { d: AllData }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const famName: Record<string, string> = { Foul: "Fouls", Turnover: "Turnovers", Violation: "Violations", Stoppage: "Stoppages", "Instant Replay": "Replay reviews" };
  const fams = Object.values(d.call_types.reduce<Record<string, { family: string; n: number; k: number; inc: number }>>((acc, r) => {
    const f = (acc[r.family] ??= { family: r.family, n: 0, k: 0, inc: 0 });
    f.n += r.n; f.k += r.k; f.inc += r.missed_calls;
    return acc;
  }, {})).map((f) => ({ ...f, rate: f.k / f.n })).sort((a, b) => b.rate - a.rate);
  const max = fams[0].rate;
  const foul = fams.find((f) => f.family === "Foul")!;
  const turnover = fams.find((f) => f.family === "Turnover")!;
  const replay = fams.find((f) => f.family === "Instant Replay");
  const year = d.overview.last_game_date.slice(0, 4);
  return (
    <section ref={ref} className={`cw-blotter${seen ? " in" : ""}`}>
      <header className="cw-bl-head">
        <p className="cw-bl-case">{seen ? <Typed text={`Police blotter · Case 02-${year} · ${num(d.overview.graded_plays)} calls on file`} speed={22} /> : "\u00a0"}</p>
        <h2>Fouls are graded best. <em>Turnovers get away.</em></h2>
        <p className="cw-bl-dek">
          <b>{pct(d.overview.missed_call_share, 0)}</b> of all blown calls are no-calls: something happened and nobody whistled it.
          Fouls make up most late-game calls and only {pct(foul.rate)} are wrong. Travels, three-seconds and other turnovers
          are blown <b>{pct(turnover.rate)}</b> of the time, almost always by a whistle that never came.
          {replay ? <> Calls checked on replay are nearly never wrong ({pct(replay.rate)}).</> : null}
        </p>
      </header>

      <div className="cw-table-wrap">
      <i className="cw-lamp" aria-hidden />
      <table className="cw-table">
        <thead>
          <tr><th>Kind of call</th><th>Graded</th><th>Blown</th><th className="cw-th-bar">Share blown</th><th>No whistle</th></tr>
        </thead>
        <tbody>
          {fams.map((f, i) => (
            <tr key={f.family} style={{ "--i": i } as CSSProperties} className={i === 0 ? "worst" : ""}>
              <th scope="row">{famName[f.family] ?? f.family}{i === 0 && <span className="cw-stamp">Most wanted</span>}</th>
              <td>{num(f.n)}</td>
              <td>{num(f.k)}</td>
              <td className="cw-td-bar"><div><span className="cw-track"><span style={{ width: seen ? `${(f.rate / max) * 100}%` : 0 }} /></span><b>{pct(f.rate)}</b></div></td>
              <td>{f.k ? pct(f.inc / f.k, 0) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <p className="cw-bl-foot">Source: the league's Last Two Minute reports, every graded call since 2015. "No whistle" is the share of blown calls that were missed calls rather than wrong calls.</p>
    </section>
  );
}
