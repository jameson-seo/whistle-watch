import { useEffect, useState } from "react";
import { Bars, Broadcast, Checked, Stats, Story, useGlitch } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { type AllData, type Miss } from "../data";

const clock = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : `0:${s.toFixed(1).padStart(4, "0")}`);
const md = (iso: string) => { const [y, m, d] = iso.split("-"); return `${+m}/${+d}/${y.slice(2)}`; };
const HOLD = 8000;

type Kind = "all" | "INC" | "IC";
const KINDS: { id: Kind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "INC", label: "Missed calls" },
  { id: "IC", label: "Wrong calls" },
];

/** CH 07, Caught on tape: the latest blown calls in the last 30 seconds of close games,
 *  played back one by one like a VHS tape. The league's own words come up as closed
 *  captions. Rewind, pause, fast-forward, or jump to a clip from the tape index. */
export function Misses() {
  const d = useD();
  const glitch = useGlitch();
  const [kind, setKind] = useState<Kind>("all");
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const tape = d.worst_misses.filter((m) => kind === "all" || m.decision === kind);
  const m = tape[Math.min(at, tape.length - 1)];

  const go = (i: number) => { setAt((i + tape.length) % tape.length); glitch(); };
  useEffect(() => {
    if (!playing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => go(at + 1), HOLD);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, at, kind]);
  const pickKind = (k: Kind) => { if (k !== kind) { setKind(k); setAt(0); glitch(); } };
  const missed = d.worst_misses.filter((x) => x.decision === "INC").length;

  // the tape index: this clip and the next few
  const index = Array.from({ length: Math.min(6, tape.length) }, (_, j) => (at + j) % tape.length);

  return (
    <Broadcast
      report={<Report d={d} missed={missed} />}
      title="Blown in the final 30 seconds"
      dek="The latest mistakes in games decided by three points or fewer, in the league's own words."
    >
      <div className="tp">
        <section className="tp-screen bc-panel" aria-live="polite" aria-label="Now playing">
          {m && <Clip key={kind + at} m={m} />}
          <div className="tp-deck">
            <div className="tp-btns">
              <button className="bb" onClick={() => go(at - 1)} aria-label="Previous clip">◄◄</button>
              <button className="bb red" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Play"}>{playing ? "❚❚" : "►"}</button>
              <button className="bb" onClick={() => go(at + 1)} aria-label="Next clip">►►</button>
            </div>
            <div className="tp-reel" aria-hidden>
              <span style={{ width: `${((at + 1) / tape.length) * 100}%` }} />
              {playing && <i key={kind + at} style={{ animationDuration: `${HOLD}ms` }} />}
            </div>
            <p className="tp-count vcr">CLIP {String(at + 1).padStart(2, "0")}/{String(tape.length).padStart(2, "0")}</p>
          </div>
        </section>

        <aside className="tp-index bc-glass">
          <div className="tp-kinds" role="radiogroup" aria-label="Which mistakes">
            {KINDS.map((k) => (
              <button key={k.id} className="bb" role="radio" aria-checked={kind === k.id} onClick={() => pickKind(k.id)}>{k.label}</button>
            ))}
          </div>
          <p className="tp-label vcr">Up next on this tape</p>
          <ol>
            {index.map((i, j) => {
              const x = tape[i];
              return (
                <li key={i}>
                  <button className={`tp-item${j === 0 ? " on" : ""}`} onClick={() => go(i)} aria-current={j === 0 ? "true" : undefined}>
                    <b>{clock(x.clock_s)}</b>
                    <span>{x.matchup}<em>{x.call_type.split(": ")[1] ?? x.call_type}</em></span>
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </Broadcast>
  );
}

/** One clip: the game's score bug, the call, who was involved, and the league's comment as captions typed out. */
function Clip({ m }: { m: Miss }) {
  const [away, home] = m.matchup.split(" @ ");
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(m.comment.length); return; }
    let i = 0;
    const id = window.setInterval(() => { i += 2; setN(Math.min(i, m.comment.length)); if (i >= m.comment.length) clearInterval(id); }, 28);
    return () => clearInterval(id);
  }, [m.comment]);
  const [fam, sub] = m.call_type.includes(": ") ? m.call_type.split(": ") : ["", m.call_type];
  const helped = m.benefit_side === "home" ? home : m.benefit_side === "away" ? away : null;
  return (
    <div className="tp-clip">
      <div className="tp-bug">
        <span className={m.benefit_side === "away" ? "won" : ""}>{away} <b>{m.away_score}</b></span>
        <span className={m.benefit_side === "home" ? "won" : ""}>{home} <b>{m.home_score}</b></span>
        <span className="tp-clock">{m.period} {clock(m.clock_s)}</span>
      </div>
      <div className="tp-call">
        <p className={`tp-kind ${m.decision}`}>{m.decision === "INC" ? "Missed call" : "Wrong call"}</p>
        <h2>{sub}{fam && fam !== "Turnover" && fam !== "Stoppage" ? ` ${fam.toLowerCase()}` : ""}</h2>
        <p className="tp-who">
          {m.committing && <>{m.committing}</>}
          {m.committing && m.disadvantaged && <i> on </i>}
          {m.disadvantaged && <>{m.disadvantaged}</>}
          {helped && <em>Helped {helped}</em>}
        </p>
      </div>
      <p className="tp-cc" aria-label={m.comment}>
        <span aria-hidden>{m.comment.slice(0, n)}{n < m.comment.length && <i>▌</i>}</span>
      </p>
    </div>
  );
}

function Report({ d, missed }: { d: AllData; missed: number }) {
  const all = d.worst_misses;
  const n = all.length;
  const dates = all.map((m) => m.game_date).sort();
  const tight = all.filter((m) => m.clock_s <= 10).length;
  const home = all.filter((m) => m.benefit_side === "home").length;
  const away = all.filter((m) => m.benefit_side === "away").length;
  const ot = all.filter((m) => m.period !== "Q4").length;
  const kinds = Object.entries(all.reduce<Record<string, number>>((a, m) => { a[m.call_type] = (a[m.call_type] ?? 0) + 1; return a; }, {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 6);
  const name = (t: string) => { const [f, s] = t.split(": "); return s ? (f === "Foul" ? `${s} foul` : s) : t; };
  return (
    <>
      <Stats items={[
        { value: n, format: (v) => `${Math.round(v)}`, label: "Clips on this tape", note: `Blown calls from ${md(dates[0])} to ${md(dates[n - 1])}.` },
        { value: (missed / n) * 100, format: (v) => `${Math.round(v)}%`, label: "were no-calls", note: `${missed} missed calls, ${n - missed} wrong whistles.` },
        { value: tight, format: (v) => `${Math.round(v)}`, label: "with 10 seconds or less left", note: "When there's no time to make up for it." },
        { value: ot, format: (v) => `${Math.round(v)}`, label: "in overtime", note: "The rest came in the fourth quarter." },
      ]} />

      <Story kicker="At the buzzer" title="What gets blown at the buzzer"
        figure={<>
          <Bars title="What the 60 clips were" unit="by call" format={(v) => String(v)} rows={kinds.map(([k, v], i) => ({ label: name(k), value: v, hot: i === 0 }))} />
          <Bars title="Who they helped" format={(v) => String(v)} max={Math.max(home, away) * 1.1}
            rows={[{ label: "Home team", value: home, tone: "a" }, { label: "Away team", value: away, tone: "b" }]} />
        </>}>
        <p>These are the most painful mistakes in the data: blown calls in the <b>last 30 seconds</b> of games decided by <b>three points or fewer</b>. Each one could have changed the result.</p>
        <p>Most are whistles that never came: a foul nobody called, a travel nobody saw. In the clips, {home} helped the home team and {away} the away team; that lean is about what chance gives with only {home + away} calls (CH 03 tests it properly on thousands).</p>
        <p>The captions are the league's own explanation from each report, word for word.</p>
      </Story>

      <Checked
        how={<p>From every report we take the blown calls (incorrect calls and incorrect non-calls) with 30 seconds or less on the clock in the fourth quarter or overtime, in games that ended within three points. The tape plays the latest {n}, newest first, and updates each night.</p>}
        limits={[
          "\"Decided by three or fewer\" uses the final score, not the score when the call happened.",
          "A blown call late doesn't mean it changed who won; the other team still had chances.",
          "Wording is the league's; player names are as the report gives them.",
        ]}
      />
    </>
  );
}
