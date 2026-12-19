import { useEffect, useState, type CSSProperties } from "react";
import { Broadcast, Reveal, useGlitch } from "../components/Broadcast";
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

/** CH 06, Caught on tape: the latest blown calls in the last 30 seconds of close games,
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


  const first = d.worst_misses[d.worst_misses.length - 1]?.game_date;
  const next = Array.from({ length: Math.min(3, tape.length - 1) }, (_, j) => (at + j + 1) % tape.length);

  return (
    <Broadcast
      className="vt-page"
      report={<Tally d={d} />}
      dek={<>Rolling tape: the <b>{d.worst_misses.length} latest blown calls</b> from the final 30 seconds of games decided by three points or fewer, newest first, back to {first ? md(first) : ""}. The captions are the league's own words.</>}
    >
      <div className="vt">
        <section className="vt-tv" aria-live="polite" aria-label="Now playing">
          <div className="vt-glass">
            {m && <Clip key={kind + at} m={m} />}
            <p className="vt-osd vcr" aria-hidden><span className={playing ? "play" : ""}>{playing ? "► PLAY" : "❚❚ PAUSE"}</span><Counter key={kind + at} run={playing} /></p>
            <p className="vt-date vcr" aria-hidden>{m ? md(m.game_date) : ""}</p>
          </div>
        </section>

        <div className="vt-vcr bc-panel">
          <div className="tp-btns">
            <button className="bb" onClick={() => go(at - 1)} aria-label="Previous clip">◄◄</button>
            <button className="bb red" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Play"}>{playing ? "❚❚" : "►"}</button>
            <button className="bb" onClick={() => go(at + 1)} aria-label="Next clip">►►</button>
          </div>
          <div className="vt-lcd" aria-hidden>
            <i className={`vt-reel${playing ? " on" : ""}`} />
            <div className="vt-lcd-mid">
              <p className="vcr">CLIP {String(at + 1).padStart(2, "0")}/{String(tape.length).padStart(2, "0")}</p>
              <div className="tp-reel"><span style={{ width: `${((at + 1) / tape.length) * 100}%` }} />{playing && <i key={kind + at} style={{ animationDuration: `${HOLD}ms` }} />}</div>
            </div>
            <i className={`vt-reel${playing ? " on" : ""}`} />
          </div>
          <div className="tp-kinds" role="radiogroup" aria-label="Which mistakes">
            {KINDS.map((k) => (
              <button key={k.id} className="bb" role="radio" aria-checked={kind === k.id} onClick={() => pickKind(k.id)}>{k.label}</button>
            ))}
          </div>
        </div>

        <ol className="vt-next" aria-label="Up next">
          <li className="vt-next-k vcr">Up next</li>
          {next.map((i) => {
            const x = tape[i];
            return (
              <li key={i}>
                <button className="vt-tape" onClick={() => go(i)}>
                  <b>{clock(x.clock_s)}</b>
                  <span>{x.matchup}<em>{x.call_type.split(": ")[1] ?? x.call_type}</em></span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </Broadcast>
  );
}

/** The VCR's running tape counter for the clip on screen. */
function Counter({ run }: { run: boolean }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!run) return;
    const id = window.setInterval(() => setT((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [run]);
  return <span>0:00:{String(t).padStart(2, "0")}</span>;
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

/** One focused section: what the tape is made of, counted in tally marks like a
 *  hand-written VHS label. */
function Tally({ d }: { d: AllData }) {
  const all = d.worst_misses;
  const n = all.length;
  const missed = all.filter((m) => m.decision === "INC").length;
  const name = (t: string) => { const [f, s] = t.split(": "); return s ? (f === "Foul" ? `${s} foul` : s) : t; };
  const kinds = Object.entries(all.reduce<Record<string, number>>((a, m) => { a[m.call_type] = (a[m.call_type] ?? 0) + 1; return a; }, {}))
    .sort((a, b) => b[1] - a[1]);
  const top = kinds.slice(0, 5);
  const rest = n - top.reduce((a, [, v]) => a + v, 0);
  const rows: [string, number][] = [...top.map(([k, v]) => [name(k), v] as [string, number]), ...(rest > 0 ? [["Everything else", rest] as [string, number]] : [])];
  // tally marks: groups of four sticks struck through, then the leftovers
  const tally = (v: number) => <>{Array.from({ length: Math.floor(v / 5) }, (_, g) => <s key={g}>||||</s>)}{v % 5 ? <span>{"|".repeat(v % 5)}</span> : null}</>;
  return (
    <Reveal as="section" className="vt-tally">
      <div className="vt-tally-h">
        <p className="bc-story-k">What's on the tape</p>
        <h2>Mostly whistles that never came</h2>
        <p><b>{missed} of {n}</b> clips are calls the refs should have made and didn't: a foul nobody called, a step nobody saw. The other {n - missed} are whistles that shouldn't have blown.</p>
        <p>Each one came with the game within three points and 30 seconds or less to play.</p>
      </div>
      <div className="vt-label">
        <p className="vt-label-h"><span>Tape contents</span><em>{n} clips</em></p>
        <ol>
          {rows.map(([k, v], i) => (
            <li key={k} style={{ "--i": i } as CSSProperties}>
              <span className="vt-k">{k}</span>
              <span className="vt-marks" aria-hidden>{tally(v)}</span>
              <b>{v}</b>
            </li>
          ))}
        </ol>
      </div>
    </Reveal>
  );
}
