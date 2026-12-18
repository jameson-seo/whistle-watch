import { useState, type CSSProperties } from "react";
import { Bars, Broadcast, Story, useGlitch, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, type AllData, type CallTypeRow } from "../data";

/** "Shooting foul", "Traveling", "Lane violation": what a call type is called out loud. */
export const callName = (r: { family: string; subtype: string }) =>
  r.family === "Foul" ? `${r.subtype} foul` : r.family === "Violation" ? `${r.subtype} violation` : r.subtype;

type Mode = "rate" | "count";
const MODES: { id: Mode; label: string; wall: string }[] = [
  { id: "rate", label: "Most likely to get away", wall: "% of the time it was blown" },
  { id: "count", label: "Most blown calls", wall: "blown calls since 2015" },
];

/** CH 02, Crime watch: call types in a police lineup, standing against the height wall.
 *  Switch between the calls most likely to get away and the ones that got away most often;
 *  pick a suspect to read its rap sheet. */
export function Calls() {
  const d = useD();
  const glitch = useGlitch();
  const [mode, setMode] = useState<Mode>("rate");
  const [pick, setPick] = useState(0);
  const pool = d.call_types.filter((r) => r.n >= 150);
  const lineup = [...pool].sort((a, b) => (mode === "rate" ? b.rate - a.rate : b.k - a.k)).slice(0, 6);
  const val = (r: CallTypeRow) => (mode === "rate" ? r.rate : r.k);
  const top = mode === "rate" ? 0.6 : Math.ceil(val(lineup[0]) / 400) * 400;
  const lines = Array.from({ length: 7 }, (_, i) => (top / 6) * i);
  const sel = lineup[Math.min(pick, lineup.length - 1)];
  const [snap, setSnap] = useState(0);
  const choose = (i: number) => { if (i !== pick) { setPick(i); setSnap((x) => x + 1); } };

  const change = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    setPick(0);
    setSnap((x) => x + 1);
    glitch();
  };

  return (
    <Broadcast
      className="lu-page"
      report={<Report d={d} />}
      dek={<>A lineup of the late-game calls refs blow, from the league's own grades. <b>Pick a suspect</b> to pull its file.</>}
    >
      <div className="lu">
        <section className="lu-room bc-panel" aria-label="The lineup">
          <div className="lu-siren" aria-hidden><i /><i /></div>
          <header className="bc-strip lu-head">
            <b>Most wanted</b>
            <div className="lu-modes" role="radiogroup" aria-label="Rank the lineup by">
              {MODES.map((m) => (
                <button key={m.id} className="bb" role="radio" aria-checked={mode === m.id} onClick={() => change(m.id)}>{m.label}</button>
              ))}
            </div>
          </header>
          <div className="lu-search" aria-hidden />
          {snap > 0 && <div key={snap} className="lu-flash" aria-hidden />}
          <div className="lu-wall">
            {lines.map((v, i) => (
              <p key={i} className="lu-line" style={{ bottom: `${(i / 6) * 100}%` }}>
                <span>{mode === "rate" ? `${Math.round(v * 100)}%` : num(Math.round(v))}</span>
              </p>
            ))}
            <p className="lu-unit">{MODES.find((m) => m.id === mode)!.wall}</p>
            <ol className="lu-row" key={mode}>
              {lineup.map((r, i) => (
                <li key={r.family + r.subtype} style={{ "--i": i } as CSSProperties}>
                  <button className={`lu-suspect${i === pick ? " on" : ""}`} aria-pressed={i === pick} onClick={() => choose(i)}
                    aria-label={`Number ${i + 1}: ${callName(r)}, ${mode === "rate" ? pct(r.rate, 0) + " blown" : num(r.k) + " blown calls"}`}>
                    <span className="lu-val">{mode === "rate" ? pct(r.rate, 0) : num(r.k)}</span>
                    <span className="lu-body" style={{ height: `${(val(r) / top) * 100}%` }} />
                    <span className="lu-card"><b>{i + 1}</b>{callName(r)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <RapSheet r={sel} n={lineup.indexOf(sel) + 1} pool={pool} avg={d.overview.errors / d.overview.graded_plays} totalK={d.call_types.reduce((a, x) => a + x.k, 0)} key={sel.family + sel.subtype + mode} />
      </div>
    </Broadcast>
  );
}

function RapSheet({ r, n, pool, avg, totalK }: { r: CallTypeRow; n: number; pool: CallTypeRow[]; avg: number; totalK: number }) {
  const per100 = useRoll(r.rate * 100, 700);
  const missed = r.missed_calls / Math.max(1, r.k);
  const rank = [...pool].sort((a, b) => b.rate - a.rate).indexOf(r) + 1;
  const times = r.rate / avg;
  return (
    <aside className="lu-sheet bc-glass" aria-live="polite">
      <p className="lu-no">Suspect #{n} · {r.family}</p>
      <h2>{callName(r)}</h2>
      <p className="big-num">{Math.round(per100)}<small> in 100</small></p>
      <p className="lu-cap">times it was graded, the refs got it wrong</p>
      <dl className="lu-facts">
        <div><dt>Times graded</dt><dd>{num(r.n)}</dd></div>
        <div><dt>Blown</dt><dd>{num(r.k)}</dd></div>
        <div><dt>Rank, most-missed</dt><dd>#{rank} of {pool.length}</dd></div>
        <div><dt>Share of all blown calls</dt><dd>{pct(r.k / totalK)}</dd></div>
        <div><dt>vs the average call</dt><dd>{times >= 1 ? `${times.toFixed(1)}× as often` : `${(1 / times).toFixed(1)}× less often`}</dd></div>
        <div><dt>Usually blown by</dt><dd>{missed >= 0.5 ? "No whistle" : "Wrong whistle"}</dd></div>
      </dl>
      <div className="lu-split" aria-label={`${pct(missed, 0)} let slide, ${pct(1 - missed, 0)} called when it wasn't there`}>
        <span style={{ flexGrow: r.missed_calls }} />
        <span style={{ flexGrow: r.bad_calls }} />
      </div>
      <p className="lu-key"><i className="y" />Let slide {num(r.missed_calls)}<i className="r" />Called wrong {num(r.bad_calls)}</p>
    </aside>
  );
}

function Report({ d }: { d: AllData }) {
  const all = d.call_types;
  const fams = Object.values(all.reduce<Record<string, { family: string; n: number; k: number }>>((acc, r) => {
    const f = (acc[r.family] ??= { family: r.family, n: 0, k: 0 });
    f.n += r.n; f.k += r.k;
    return acc;
  }, {})).map((f) => ({ ...f, rate: f.k / f.n })).sort((a, b) => b.rate - a.rate);
  const foul = fams.find((f) => f.family === "Foul");
  const turnover = fams.find((f) => f.family === "Turnover");
  const replay = fams.find((f) => f.family === "Instant Replay");
  const famName: Record<string, string> = { Foul: "Fouls", Turnover: "Turnovers", Violation: "Violations", Stoppage: "Stoppages", "Instant Replay": "Replay reviews" };
  return (
    <Story kicker="By kind of call" title="Fouls are graded best. Turnovers worst."
      figure={<Bars title="Share graded wrong" unit="by kind of call" format={(v) => pct(v)}
        rows={fams.map((f) => ({ label: famName[f.family] ?? f.family, value: f.rate, hot: f === fams[0], note: `${num(f.k)} of ${num(f.n)}` }))} />}>
      <p>Most blown calls (<b>{pct(d.overview.missed_call_share, 0)}</b>) are no-calls: a foul or violation happened and nobody blew the whistle.</p>
      <p>Fouls make up most of what refs call late in games, and they get them right: only <b>{pct(foul?.rate ?? 0)}</b> are graded wrong.</p>
      <p>Turnover calls like travels and three-second violations are a different story: <b>{pct(turnover?.rate ?? 0)}</b> are blown, nearly all of them by not blowing the whistle at all. Those are the calls players get away with. Calls checked on replay are almost never wrong ({pct(replay?.rate ?? 0)}).</p>
    </Story>
  );
}
