// Homepage: a court in the dark, the replay-review monitor cycling through real
// late-game misses from the league's own reports, one line of pitch, one button.
// The name lives in the scene, as the monitor's broadcast bug,
// not in a top-left logo.
// Pauses on hover/focus; does not auto-advance under reduced motion.
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FullCourt, Mark } from "../components/Decor";
import { Play } from "../components/Play";
import { useD } from "../components/Shell";
import { num } from "../data";

gsap.registerPlugin(useGSAP);

const STEP_MS = 7000;

// Depth of each layer for the mouse parallax: px of travel at the screen edge.
// Far layers move with the cursor, the monitor leans the other way and tilts slightly.
const DEPTH = { dots: 8, floor: 26, title: -6, monitor: -12 };

function clock(s: number) {
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
}

export function Landing() {
  const d = useD();
  const items = useMemo(() => d.worst_misses.filter((m) => m.comment && m.comment.length < 170).slice(0, 24), [d]);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const arena = useRef<HTMLElement>(null);

  // Mouse parallax: only for a real pointer and when motion is welcome.
  useGSAP(
    (_ctx, contextSafe) => {
      const mm = gsap.matchMedia();
      mm.add("(pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
        const q = gsap.utils.selector(arena);
        const mk = (sel: string, prop: string) => gsap.quickTo(q(sel), prop, { duration: 0.9, ease: "power3" });
        const to = {
          dots: [mk(".dots", "x"), mk(".dots", "y")],
          floor: [mk(".floor", "x"), mk(".floor", "y")],
          title: [mk(".arena-title", "x"), mk(".arena-title", "y")],
          monitor: [mk(".monitor", "x"), mk(".monitor", "y")],
        };
        const tiltY = mk(".monitor", "rotationY"), tiltX = mk(".monitor", "rotationX");
        gsap.set(q(".monitor"), { transformPerspective: 1200 });

        const onMove = contextSafe!((e: PointerEvent) => {
          const nx = e.clientX / window.innerWidth - 0.5; // -0.5 .. 0.5
          const ny = e.clientY / window.innerHeight - 0.5;
          (Object.keys(to) as (keyof typeof DEPTH)[]).forEach((k) => {
            to[k][0](nx * 2 * DEPTH[k]);
            to[k][1](ny * 2 * DEPTH[k] * 0.6);
          });
          tiltY(nx * 4);
          tiltX(-ny * 3);
        });
        window.addEventListener("pointermove", onMove);
        return () => window.removeEventListener("pointermove", onMove);
      });
      return () => mm.revert();
    },
    { scope: arena },
  );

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
    <section className="arena" ref={arena}>
      <div className="dots" aria-hidden />
      <div className="floor" aria-hidden><FullCourt className="floor-court"><Play /></FullCourt></div>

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
            <span className="mon-bug"><Mark /> Whistle Audit</span>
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
          <Link to="/accuracy" className="cta">
            {/* a camera viewfinder: the corners pull in and lock on when you aim at it */}
            <i className="cf tl" aria-hidden /><i className="cf tr" aria-hidden />
            <i className="cf bl" aria-hidden /><i className="cf br" aria-hidden />
            <span className="cta-rec" aria-hidden />
            <span className="cta-text">Start the review</span>
          </Link>
          <p>{num(d.overview.graded_plays)} late-game calls graded by the NBA. Six fan beliefs on review.</p>
        </div>
      </div>
    </section>
  );
}
