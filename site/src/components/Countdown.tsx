// The landing page's one authored moment: the game clock runs out the last two minutes.
// Under reduced motion it simply shows the final state.
import { useEffect, useState } from "react";

const RUN_MS = 2600;

function fmt(t: number) {
  const s = Math.max(0, t);
  return s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : `0:${s.toFixed(1).padStart(4, "0")}`;
}

export function Countdown() {
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [t, setT] = useState(reduced ? 0 : 120);

  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    const start = performance.now() + 350;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / RUN_MS));
      const eased = 1 - Math.pow(1 - p, 3); // fast at first, crawling at the buzzer
      setT(120 * (1 - eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  const done = t <= 0;
  return (
    <div className={`countdown${done ? " done" : ""}`} aria-label="Game clock: last two minutes">
      <span className="led" aria-hidden>{fmt(t)}</span>
      <span className="led-ghost" aria-hidden>8:88</span>
      <span className="countdown-cap">{done ? "Final. Every call on this site happened in that window." : "4th quarter"}</span>
    </div>
  );
}
