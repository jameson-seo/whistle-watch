// A replay-booth monitor cycling through real late-game misses from the league's own
// reports. Pauses on hover/focus; does not auto-advance under reduced motion.
import { useEffect, useMemo, useState } from "react";
import type { Miss } from "../data";

const STEP_MS = 6000;

function clock(s: number) {
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
}

export function Scoreboard({ misses }: { misses: Miss[] }) {
  const items = useMemo(() => misses.filter((m) => m.comment && m.comment.length < 170).slice(0, 24), [misses]);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);

  useEffect(() => {
    if (paused || reduced || items.length < 2) return;
    const t = setTimeout(() => setI((v) => (v + 1) % items.length), STEP_MS);
    return () => clearTimeout(t);
  }, [i, paused, reduced, items.length]);

  if (!items.length) return null;
  const m = items[i];
  const [away, home] = m.matchup.split(" @ ");
  const helped = m.benefit_side === "home" ? home : m.benefit_side === "away" ? away : null;

  return (
    <figure
      className="monitor"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="monitor-bar">
        <span className="rec" aria-hidden />
        <span>Replay review</span>
        <span className="monitor-count">{String(i + 1).padStart(2, "0")}/{items.length}</span>
      </div>
      <div className="monitor-screen" key={i}>
        <div className="mon-score">
          <span className="mon-team">{away} <b>{m.away_score}</b></span>
          <span className="mon-clock">{m.period} {clock(m.clock_s)}</span>
          <span className="mon-team">{home} <b>{m.home_score}</b></span>
        </div>
        <p className="mon-type">
          <span className={`mon-badge ${m.decision}`}>{m.decision === "INC" ? "Missed call" : "Wrong call"}</span>
          {m.call_type}
        </p>
        <blockquote className="mon-text" aria-live={paused ? "polite" : "off"}>“{m.comment}”</blockquote>
        <p className="mon-meta">
          <span>{m.game_date}</span>
          {helped && <span>Helped {helped}</span>}
        </p>
      </div>
      <figcaption className="monitor-controls">
        <button className="text-btn" onClick={() => setI((v) => (v - 1 + items.length) % items.length)} aria-label="Previous play">← Prev</button>
        <span className="tick-track" aria-hidden>
          {items.map((_, j) => <i key={j} className={j === i ? "on" : ""} />)}
        </span>
        <button className="text-btn" onClick={() => setI((v) => (v + 1) % items.length)} aria-label="Next play">Next →</button>
      </figcaption>
    </figure>
  );
}
