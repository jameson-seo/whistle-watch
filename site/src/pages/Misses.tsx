import { useEffect, useState } from "react";
import { Broadcast, useGlitch } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { type Miss } from "../data";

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
      title="Blown in the final 30 seconds"
      dek="The latest mistakes in games decided by three points or fewer, in the league's own words."
      crawl={[
        `${d.worst_misses.length} clips on this tape`,
        `${missed} missed calls · ${d.worst_misses.length - missed} wrong calls`,
        ...d.worst_misses.slice(0, 4).map((x) => `${x.matchup} ${md(x.game_date)}: ${x.call_type.replace(":", "")} with ${clock(x.clock_s)} left`),
      ]}
      osd={<>{playing ? "PLAY ►" : "PAUSE ❚❚"}<br /><span>{m ? md(m.game_date) : ""}</span></>}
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
