// Homepage: a court in the dark, the replay-review monitor cycling through real
// late-game misses from the league's own reports, one line of pitch, one button.
// Pauses on hover/focus; does not auto-advance under reduced motion.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FullCourt, Mark } from "../components/Decor";
import { useD } from "../components/Shell";
import { num } from "../data";

const STEP_MS = 7000;

function clock(s: number) {
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
}

export function Landing() {
  const d = useD();
  const items = useMemo(() => d.worst_misses.filter((m) => m.comment && m.comment.length < 170).slice(0, 24), [d]);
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
  const step = (k: number) => setI((v) => (v + k + items.length) % items.length);

  return (
    <section className="arena">
      <div className="floor" aria-hidden><FullCourt className="floor-court" /></div>

      <div className="arena-top">
        <Link to="/" className="netbug" aria-label="Whistle Audit, home"><Mark /> Whistle Audit</Link>
      </div>

      <div className="arena-center">
        <h1 className="arena-title">Fans yell at refs. <span>The league grades them.</span></h1>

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
            <div className="mon-score" aria-label={`${away} ${m.away_score}, ${home} ${m.home_score}, ${m.period} ${clock(m.clock_s)} left`}>
              <span className="mon-team">{away} <b>{m.away_score}</b></span>
              <span className="shot-clock"><small>{m.period}</small>{clock(m.clock_s)}</span>
              <span className="mon-team home">{home} <b>{m.home_score}</b></span>
            </div>
            <p className="mon-type">
              <span className={`call-badge ${m.decision}`}>{m.decision === "INC" ? "Missed call" : "Wrong call"}</span>
              {m.call_type}
            </p>
            <blockquote className="mon-text" aria-live={paused ? "polite" : "off"}>“{m.comment}”</blockquote>
            <p className="mon-meta">
              <span>{m.game_date}</span>
              {helped && <span>Helped {helped}</span>}
            </p>
          </div>
          <figcaption className="monitor-controls">
            <button className="text-btn" onClick={() => step(-1)} aria-label="Previous play">← Prev</button>
            <span className="tick-track" aria-hidden>
              {items.map((_, j) => <i key={j} className={j === i ? "on" : ""} />)}
            </span>
            <button className="text-btn" onClick={() => step(1)} aria-label="Next play">Next →</button>
          </figcaption>
        </figure>

        <div className="arena-actions">
          <Link to="/accuracy" className="cta">Start the review <span aria-hidden>→</span></Link>
          <p>{num(d.overview.graded_plays)} late-game calls graded by the NBA. Six fan beliefs on review.</p>
        </div>
      </div>
    </section>
  );
}
