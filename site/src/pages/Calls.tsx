import { useState, type CSSProperties } from "react";
import { Bars, Broadcast, Checked, Stats, Story, useGlitch, useRoll } from "../components/Broadcast";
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
  const missedShare = d.overview.missed_call_share;

  const change = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    setPick(0);
    glitch();
  };

  return (
    <Broadcast
      report={<Report d={d} />}
      title="Most blown calls are no-calls"
      dek={`${pct(missedShare, 0)} of the late-game mistakes were fouls and violations the refs let slide.`}
    >
      <div className="lu">
        <section className="lu-room bc-panel" aria-label="The lineup">
          <header className="bc-strip lu-head">
            <b>Most wanted</b>
            <div className="lu-modes" role="radiogroup" aria-label="Rank the lineup by">
              {MODES.map((m) => (
                <button key={m.id} className="bb" role="radio" aria-checked={mode === m.id} onClick={() => change(m.id)}>{m.label}</button>
              ))}
            </div>
          </header>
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
                  <button className={`lu-suspect${i === pick ? " on" : ""}`} aria-pressed={i === pick} onClick={() => setPick(i)}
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
        <RapSheet r={sel} n={lineup.indexOf(sel) + 1} key={sel.family + sel.subtype + mode} />
      </div>
    </Broadcast>
  );
}

function RapSheet({ r, n }: { r: CallTypeRow; n: number }) {
  const per100 = useRoll(r.rate * 100, 700);
  const missed = r.missed_calls / Math.max(1, r.k);
  return (
    <aside className="lu-sheet bc-glass" aria-live="polite">
      <p className="lu-no">Suspect #{n} · {r.family}</p>
      <h2>{callName(r)}</h2>
      <p className="big-num">{Math.round(per100)}<small> in 100</small></p>
      <p className="lu-cap">times it was graded, the refs got it wrong</p>
      <dl className="lu-facts">
        <div><dt>Times graded</dt><dd>{num(r.n)}</dd></div>
        <div><dt>Blown</dt><dd>{num(r.k)}</dd></div>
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
  const total = all.reduce((a, r) => a + r.k, 0);
  const fams = Object.values(all.reduce<Record<string, { family: string; n: number; k: number }>>((acc, r) => {
    const f = (acc[r.family] ??= { family: r.family, n: 0, k: 0 });
    f.n += r.n; f.k += r.k;
    return acc;
  }, {})).map((f) => ({ ...f, rate: f.k / f.n })).sort((a, b) => b.rate - a.rate);
  const pool = all.filter((r) => r.n >= 150);
  const worst = [...pool].sort((a, b) => b.rate - a.rate)[0];
  const most = [...all].sort((a, b) => b.k - a.k)[0];
  const foul = fams.find((f) => f.family === "Foul");
  const turnover = fams.find((f) => f.family === "Turnover");
  const replay = fams.find((f) => f.family === "Instant Replay");
  const clock = [...d.clock].sort((a, b) => b.seconds_left - a.seconds_left);
  const last = clock.find((c) => c.seconds_left === 0)!;
  const rest = clock.filter((c) => c.seconds_left > 0);
  const restRate = rest.reduce((a, c) => a + c.k, 0) / rest.reduce((a, c) => a + c.n, 0);
  const famName: Record<string, string> = { Foul: "Fouls", Turnover: "Turnovers", Violation: "Violations", Stoppage: "Stoppages", "Instant Replay": "Replay reviews" };
  const t = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  return (
    <>
      <Stats items={[
        { value: d.overview.missed_call_share * 100, format: (v) => `${Math.round(v)}%`, label: "of blown calls are no-calls", note: "A foul or violation that happened and nobody whistled." },
        { value: worst.rate * 100, format: (v) => `${Math.round(v)}%`, label: `${callName(worst)}s blown`, note: `The most-missed call: wrong in ${num(worst.k)} of ${num(worst.n)} graded.` },
        { value: (most.k / total) * 100, format: (v) => `${Math.round(v)}%`, label: `of all blown calls are ${callName(most).toLowerCase()}s`, note: `Rarely wrong (${pct(most.rate, 0)}), but called so often they add up to ${num(most.k)}.` },
        { value: last.rate * 100, format: (v) => `${v.toFixed(1)}%`, label: "wrong in the final 15 seconds", note: `Against ${pct(restRate)} earlier in the last two minutes.` },
      ]} />

      <Story kicker="By kind of call" title="Fouls are graded best. Turnovers worst."
        figure={<Bars title="Share graded wrong" unit="by kind of call" format={(v) => pct(v)}
          rows={fams.map((f) => ({ label: famName[f.family] ?? f.family, value: f.rate, hot: f === fams[0], note: `${num(f.k)} of ${num(f.n)}` }))} />}>
        <p>Fouls make up most of what refs call late in games, and they get them right: only <b>{pct(foul?.rate ?? 0)}</b> are graded wrong.</p>
        <p>Turnover calls like travels and three-second violations are a different story: <b>{pct(turnover?.rate ?? 0)}</b> are blown, nearly all of them by not blowing the whistle at all. Those are the calls players get away with.</p>
        <p>Calls checked on replay are almost never wrong ({pct(replay?.rate ?? 0)}).</p>
      </Story>

      <Story flip kicker="By time left" title="Refs are sharpest in the final seconds"
        figure={<Bars title="Share graded wrong" unit="by time left in the game" format={(v) => pct(v)} max={Math.max(...clock.map((c) => c.rate)) * 1.1}
          rows={clock.map((c) => ({ label: `${t(c.seconds_left + 15)}–${t(c.seconds_left)}`, value: c.rate, hot: c.seconds_left === 0, note: `${num(c.n)} calls` }))} />}>
        <p>Split the last two minutes into 15-second slices and the error rate stays around 7% until the very end. In the final 15 seconds it drops to <b>{pct(last.rate)}</b>.</p>
        <p>That's when replay reviews kick in and every whistle is under the most scrutiny, so it fits that refs are at their most careful there.</p>
      </Story>

      <Checked
        how={<>
          <p>Every graded call is tagged with the call type the report names: {all.length} types in all. A <b>no-call</b> (missed call) is an incorrect non-call; a <b>wrong call</b> is an incorrect call.</p>
          <p>The lineup uses the {pool.length} call types with at least 150 graded calls, so one odd game can't put a rare call at the top. Each rate has a 95% range (Wilson interval).</p>
        </>}
        limits={[
          "Reports only list plays the league thinks are notable. A missed call shows up only if someone flagged it.",
          `Rare call types have wide ranges: ${callName(worst).toLowerCase()}s are ${pct(worst.rate, 0)} give or take about ${Math.round(196 * Math.sqrt((worst.rate * (1 - worst.rate)) / worst.n))} points.`,
          "Time slices use the fourth quarter only; overtime is left out.",
        ]}
      />
    </>
  );
}
