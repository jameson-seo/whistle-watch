// The homepage is one big idea: the arena jumbotron replaying real late-game misses
// from the league's own reports, with the pitch as a broadcast lower-third.
// It pauses on hover/focus and does not auto-advance under reduced motion.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Chevron, Mark } from "../components/Decor";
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
    <section
      className={`jumbo${paused ? " paused" : ""}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-label="Replays of late-game misses"
    >
      <div className="jumbo-top">
        <Link to="/" className="netbug" aria-label="Whistle Audit, home"><Mark /> Whistle Audit</Link>
        <span className="live"><i className="rec" aria-hidden /> Replay review · last two minutes</span>
        <span className="jumbo-nav">
          <button className="jn-btn" onClick={() => step(-1)} aria-label="Previous play"><Chevron dir="left" /></button>
          <span className="jn-count">Play {String(i + 1).padStart(2, "0")} / {items.length}</span>
          <button className="jn-btn" onClick={() => step(1)} aria-label="Next play"><Chevron dir="right" /></button>
        </span>
      </div>

      <div className="jumbo-stage" key={i}>
        <div className="scoreline" aria-label={`${away} ${m.away_score}, ${home} ${m.home_score}, ${m.period} ${clock(m.clock_s)} left`}>
          <span className="sl-team">{away}</span>
          <span className="sl-score">{m.away_score}</span>
          <span className="sl-clock"><small>{m.period}</small>{clock(m.clock_s)}</span>
          <span className="sl-score">{m.home_score}</span>
          <span className="sl-team">{home}</span>
        </div>
        <p className="sl-call">
          <span className={`call-badge ${m.decision}`}>{m.decision === "INC" ? "Missed call" : "Wrong call"}</span>
          <span>{m.call_type}</span>
          {helped && <span className="sl-helped">helped {helped}</span>}
        </p>
        <blockquote className="jumbo-quote" aria-live={paused ? "polite" : "off"}>“{m.comment}”</blockquote>
        <p className="jumbo-src">The NBA's own Last Two Minute report, {m.game_date}</p>
      </div>

      <div className="lower-third">
        <span className="lt-timer" key={`t${i}`} style={{ animationDuration: `${STEP_MS}ms` }} aria-hidden />
        <h1 className="lt-top">Fans yell at refs.</h1>
        <div className="lt-bottom">
          <p>
            <strong>The league grades them.</strong> {num(d.overview.graded_plays)} late-game calls, six fan beliefs on review.
          </p>
          <Link to="/accuracy" className="lt-cta">Start the review <span aria-hidden>→</span></Link>
        </div>
      </div>
    </section>
  );
}
