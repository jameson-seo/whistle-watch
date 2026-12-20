import { useEffect, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Broadcast, Reveal } from "../components/Broadcast";

import { type AllData, type Miss } from "../data";
import { TEAM_COLORS } from "../teamColors";
import "./misses.css";
import { useD, useGlitch, useInView, useSize } from "../components/hooks";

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
  const [scrub, setScrub] = useState(false);
  const tape = d.worst_misses.filter((m) => kind === "all" || m.decision === kind);
  const m = tape[Math.min(at, tape.length - 1)];

  const go = (i: number) => { setAt((i + tape.length) % tape.length); glitch(); };
  useEffect(() => {
    if (!playing || scrub || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => go(at + 1), HOLD);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, at, kind, scrub]);
  // scrub: drag along the tape bar to fast-forward / rewind through the clips
  const scrubTo = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = Math.min(0.9999, Math.max(0, (e.clientX - r.left) / r.width));
    setAt(Math.floor(f * tape.length));
  };
  const scrubKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); go(at - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); go(at + 1); }
  };
  const pickKind = (k: Kind) => { if (k !== kind) { setKind(k); setAt(0); glitch(); } };

  const first = d.worst_misses[d.worst_misses.length - 1]?.game_date;

  return (
    <Broadcast
      className="vh-page"
      report={<Countdown d={d} onPick={(i) => { setKind("all"); setAt(i); setPlaying(true); glitch(); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}
      dek={<>Rolling tape: the <b>{d.worst_misses.length} latest blown calls</b> from the final 30 seconds of games decided by three points or fewer, newest first, back to {first ? md(first) : ""}. The captions are the league's own words.</>}
    >
      <div className="vh">
        <section className="vh-tv" aria-live="polite" aria-label="Now playing">
          <div className="vh-glass">
            <i className="vh-track" aria-hidden />
            {m && <Clip key={kind + at} m={m} quick={scrub} />}
            <p className="vh-osd vcr" aria-hidden><span className={playing ? "play" : ""}>{playing ? "► PLAY" : "❚❚ PAUSE"}</span><Counter key={kind + at} run={playing} /></p>
            <p className="vh-date vcr" aria-hidden>{m ? md(m.game_date) : ""}</p>
          </div>
        </section>

        <div className="vh-vcr bc-panel">
          <div className="tp-btns">
            <button className="bb" onClick={() => go(at - 1)} aria-label="Previous clip">◄◄</button>
            <button className="bb red" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Play"}>{playing ? "❚❚" : "►"}</button>
            <button className="bb" onClick={() => go(at + 1)} aria-label="Next clip">►►</button>
          </div>
          <div className="vh-lcd">
            <i className={`vh-reel${playing || scrub ? " on" : ""}${scrub ? " fast" : ""}`} aria-hidden />
            <div className="vh-lcd-mid">
              <p className="vcr" aria-hidden>{scrub ? "►► SEARCH" : "CLIP"} {String(at + 1).padStart(2, "0")}/{String(tape.length).padStart(2, "0")}</p>
              <div className={`tp-reel vh-scrub${scrub ? " on" : ""}`} role="slider" tabIndex={0} aria-label="Clip" aria-valuemin={1} aria-valuemax={tape.length} aria-valuenow={at + 1}
                onKeyDown={scrubKey}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setScrub(true); scrubTo(e); }}
                onPointerMove={(e) => { if (scrub) scrubTo(e); }}
                onPointerUp={() => { setScrub(false); glitch(); }}
                onPointerCancel={() => setScrub(false)}>
                <span style={{ width: `${((at + 1) / tape.length) * 100}%` }}><b className="vh-thumb" /></span>
                {playing && !scrub && <i key={kind + at} style={{ animationDuration: `${HOLD}ms` }} />}
              </div>
            </div>
            <i className={`vh-reel${playing || scrub ? " on" : ""}${scrub ? " fast" : ""}`} aria-hidden />
          </div>
          <div className="tp-kinds" role="radiogroup" aria-label="Which mistakes">
            {KINDS.map((k) => (
              <button key={k.id} className="bb" role="radio" aria-checked={kind === k.id} onClick={() => pickKind(k.id)}>{k.label}</button>
            ))}
          </div>
        </div>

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

const chip = (t: string): CSSProperties | undefined => {
  const c = TEAM_COLORS[t];
  return c ? ({ "--tc-bg": c.bg, "--tc-ac": c.accent, "--tc-ink": c.ink } as CSSProperties) : undefined;
};

/** One clip: the game's score bug, the call, who was involved, and the league's comment as captions typed out. */
function Clip({ m, quick }: { m: Miss; quick?: boolean }) {
  const [away, home] = m.matchup.split(" @ ");
  const [n, setN] = useState(0);
  const [calm] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const whole = quick || calm; // no typing: the caption is shown in full
  useEffect(() => {
    if (whole) return;
    let i = 0;
    const id = window.setInterval(() => { i += 2; setN(Math.min(i, m.comment.length)); if (i >= m.comment.length) clearInterval(id); }, 28);
    return () => clearInterval(id);
  }, [m.comment, whole]);
  const typed = whole ? m.comment.length : n;
  const [fam, sub] = m.call_type.includes(": ") ? m.call_type.split(": ") : ["", m.call_type];
  const helped = m.benefit_side === "home" ? home : m.benefit_side === "away" ? away : null;
  return (
    <div className={`tp-clip${quick ? " quick" : ""}`}>
      <div className="tp-bug">
        <span className={`tc${m.benefit_side === "away" ? " won" : ""}`} style={chip(away)}>{away} <b>{m.away_score}</b></span>
        <span className={`tc${m.benefit_side === "home" ? " won" : ""}`} style={chip(home)}>{home} <b>{m.home_score}</b></span>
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
        <span aria-hidden>{m.comment.slice(0, typed)}{typed < m.comment.length && <i>▌</i>}</span>
      </p>
    </div>
  );
}

/** The lower section: the final 30 seconds as a game clock. When it scrolls into view
 *  the clock runs down 0:30 to 0:00 and each blown call drops onto the timeline at the
 *  moment it happened, stacked in two-second slots. Click one to play it on the TV. */
function Countdown({ d, onPick }: { d: AllData; onPick: (i: number) => void }) {
  const all = d.worst_misses;
  const n = all.length;
  const late = all.filter((m) => m.clock_s <= 10).length;
  const [ref, seen] = useInView<HTMLDivElement>();
  const [box, { w }] = useSize<HTMLDivElement>();
  const [t, setT] = useState(30);
  const [tip, setTip] = useState<number | null>(null);
  // the clock runs down when it comes into view, holds at the buzzer, then resets and
  // runs again, so the section keeps moving
  const [run, setRun] = useState(0);
  const [calm] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    if (!seen || calm) return; // reduced motion: the clock just shows the buzzer (below)
    let raf = 0; const t0 = performance.now(); const RUN = 4200;
    const tick = (now: number) => { const f = Math.min(1, (now - t0) / RUN); setT(30 * (1 - f)); if (f < 1) raf = requestAnimationFrame(tick); };
    const start = window.setTimeout(() => { raf = requestAnimationFrame(tick); }, 500);
    const again = window.setTimeout(() => { setT(30); setRun((r) => r + 1); }, 500 + RUN + 6500); // reset to 0:30 and run again
    return () => { cancelAnimationFrame(raf); clearTimeout(start); clearTimeout(again); };
  }, [seen, run, calm]);

  const SLOT = 2, NS = 15, H = 250, B = 34, R = 7, GAP = 16;
  const L = 16, Rt = 16;
  const x = (sec: number) => L + ((30 - sec) / 30) * (w - L - Rt);
  const slotW = (w - L - Rt) / NS;
  const stacks: number[] = Array(NS).fill(0);
  const dots = all.map((m, i) => {
    const sl = Math.min(NS - 1, Math.floor(m.clock_s / SLOT));
    const k = stacks[sl]++;
    return { i, m, cx: x(sl * SLOT + SLOT / 2), cy: H - B - R - 4 - k * GAP };
  });
  const tm = tip === null ? null : dots[tip];
  const left = calm ? 0 : t; // seconds on the clock; reduced motion parks it at the buzzer
  const secs = Math.ceil(left);
  return (
    <Reveal as="section" className="vh-cd">
      <div className="vh-cd-h">
        <p className="bc-story-k">The final 30 seconds</p>
        <h2>Nearly half came in the last ten seconds</h2>
        <p>Every clip on the tape, placed at the moment it happened. <b>{late} of {n}</b> came with ten seconds or less on the clock, when there's barely time to answer back.</p>
        <p className="vh-cd-hint">Point at a dot for the play.<br />Click it to watch it on the TV.</p>
      </div>
      <div ref={ref} className={`vh-cd-panel bc-panel${left <= 10 && left > 0 ? " late" : ""}${left === 0 ? " buzz" : ""}`}>
        <div className="bc-strip vh-cd-strip">
          <b>Game clock</b><span>each dot = one blown call</span>
          <p className={`vh-cd-clock${secs <= 10 ? " late" : ""}`} key={secs <= 10 ? "late" : "early"} aria-hidden>0:{String(secs).padStart(2, "0")}</p>
        </div>
        <div ref={box} className="vh-cd-plot">
          {w > 0 && (
            <svg width={w} height={H} role="img" aria-label={`${n} blown calls by time left; ${late} in the last ten seconds`}>
              <rect className="vh-cd-zone" x={x(10)} y={6} width={x(0) - x(10)} height={H - B - 6} />
              <text className="vh-cd-zl" x={(x(10) + x(0)) / 2} y={22} textAnchor="middle">LAST 10 SECONDS</text>
              <line className="mk-base" x1={L} x2={w - Rt} y1={H - B} y2={H - B} />
              {[30, 25, 20, 15, 10, 5, 0].map((v) => (
                <text key={v} className="lo-tx" x={x(v)} y={H - 12} textAnchor="middle">0:{String(v).padStart(2, "0")}</text>
              ))}
              <line className="vh-cd-hand" x1={x(left)} x2={x(left)} y1={6} y2={H - B} />
              {dots.map((p) => (
                <circle key={p.i} className={`vh-cd-dot ${p.m.decision}${p.m.clock_s >= left ? " in" : ""}${tip === p.i ? " on" : ""}`}
                  cx={p.cx} cy={p.cy} r={Math.min(R, slotW / 2 - 2)} tabIndex={0} role="button"
                  aria-label={`${p.m.matchup}, ${p.m.call_type}, ${clock(p.m.clock_s)} left. Play it.`}
                  onMouseEnter={() => setTip(p.i)} onMouseLeave={() => setTip(null)} onFocus={() => setTip(p.i)} onBlur={() => setTip(null)}
                  onClick={() => onPick(p.i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(p.i); } }} />
              ))}
            </svg>
          )}
          {tm && (
            <p className="vh-cd-tip" style={{ left: Math.min(Math.max(tm.cx, 90), w - 90), top: tm.cy - 14 }}>
              <b>{clock(tm.m.clock_s)}</b> {tm.m.matchup}<em>{tm.m.decision === "INC" ? "Missed" : "Wrong"}: {tm.m.call_type.split(": ")[1] ?? tm.m.call_type}</em>
            </p>
          )}
        </div>
        <p className="vh-cd-key"><i className="INC" /> Missed call <i className="IC" /> Wrong call</p>
      </div>
    </Reveal>
  );
}
