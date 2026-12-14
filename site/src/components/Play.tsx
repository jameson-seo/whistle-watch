// A looping half-court set drawn like a coach's whiteboard, living inside the court
// SVG (so it shares the floor's perspective). Offense are numbered circles, defense are
// X's that shadow their man, a striped ref trails the ball, and the ball dribbles,
// passes and gets shot. Coordinates are court feet; the basket is at (88.75, 25).
// Under reduced motion the players simply stand in their spots.
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";

gsap.registerPlugin(useGSAP);

type P = { x: number; y: number };
const RIM: P = { x: 88.75, y: 25 };
const START: Record<number, P> = {
  1: { x: 64, y: 25 }, // point guard, has the ball
  2: { x: 72, y: 9 },  // left wing
  3: { x: 72, y: 41 }, // right wing
  4: { x: 89, y: 4 },  // corner
  5: { x: 82, y: 32 }, // big on the block
};

export function Play() {
  const root = useRef<SVGGElement>(null);

  useGSAP(() => {
    const g = root.current!;
    const off: Record<number, P> = Object.fromEntries(Object.entries(START).map(([k, v]) => [k, { ...v }]));
    const def: Record<number, P> = Object.fromEntries(Object.entries(START).map(([k, v]) => [k, { ...v }]));
    const ref: P = { x: 70, y: 51.5 };
    const ball = { x: START[1].x, y: START[1].y, s: 1 };
    let holder: number | null = 1;
    let t = 0;

    const el = (sel: string) => g.querySelector(sel) as SVGGElement;
    const offEl = [1, 2, 3, 4, 5].map((k) => el(`.o${k}`));
    const defEl = [1, 2, 3, 4, 5].map((k) => el(`.d${k}`));
    const refEl = el(".ref"), ballEl = el(".ball"), shadowEl = el(".ball-shadow");
    const put = (e: Element, p: P, s = 1) => e.setAttribute("transform", `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${s.toFixed(3)})`);

    const render = (dt = 1) => {
      t += 0.016 * dt;
      for (let k = 1; k <= 5; k++) {
        // a defender sits between his man and the rim, a third of the way in, and lags a little
        const want = { x: off[k].x + (RIM.x - off[k].x) * 0.3, y: off[k].y + (RIM.y - off[k].y) * 0.3 };
        def[k].x += (want.x - def[k].x) * 0.08 * dt;
        def[k].y += (want.y - def[k].y) * 0.08 * dt;
        put(offEl[k - 1], off[k]);
        put(defEl[k - 1], def[k]);
      }
      if (holder !== null) {
        // dribble: the ball bobs beside the holder
        ball.x = off[holder].x + 1.1;
        ball.y = off[holder].y + 0.6;
        ball.s = 1 + Math.abs(Math.sin(t * 9)) * 0.25;
      }
      ref.x += (Math.min(86, Math.max(60, ball.x)) - ref.x) * 0.03 * dt;
      put(refEl, ref);
      put(shadowEl, { x: ball.x, y: ball.y }, 1);
      put(ballEl, { x: ball.x, y: ball.y - (ball.s - 1) * 2.2 }, ball.s);
    };

    const mm = gsap.matchMedia();
    mm.add({ motion: "(prefers-reduced-motion: no-preference)", still: "(prefers-reduced-motion: reduce)" }, (c) => {
      render();
      if (c.conditions!.still) return;

      const pass = (to: number, dur = 0.6) =>
        gsap.timeline()
          .call(() => { holder = null; })
          .to(ball, { x: () => off[to].x + 1.1, y: () => off[to].y + 0.6, duration: dur, ease: "none" })
          .to(ball, { s: 1.35, duration: dur / 2, yoyo: true, repeat: 1, ease: "sine.out" }, "<")
          .call(() => { holder = to; });

      const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.6, defaults: { duration: 1.3, ease: "power2.inOut" } });
      tl.call(() => { holder = 1; })
        .to(off[1], { x: 67, y: 21 })                              // PG brings it up
        .to(off[5], { x: 73, y: 14 }, "<0.3")                       // big comes up to screen for 2
        .add(pass(2), ">-0.2")                                       // swing to the wing
        .to(off[1], { x: 84, y: 30 }, "<")                          // passer cuts through
        .to(off[2], { x: 80, y: 17, duration: 1.1 })                // 2 drives off the screen
        .to(off[1], { x: 89, y: 46 }, "<0.2")                       // 1 fills the far corner
        .to(off[4], { x: 80, y: 6 }, "<")                           // corner lifts
        .add(pass(1, 0.75))                                         // kick-out to the corner
        .to(off[5], { x: 84, y: 22, duration: 0.8 }, "<")           // big rolls
        .call(() => { holder = null; }, [], "+=0.35")               // corner three
        .to(ball, { x: RIM.x, y: RIM.y, duration: 1, ease: "none" })
        .to(ball, { s: 1.9, duration: 0.5, yoyo: true, repeat: 1, ease: "sine.out" }, "<")
        .to(ball, { s: 1.2, duration: 0.12, yoyo: true, repeat: 1 })  // rattles in
        .to(ball, { y: RIM.y + 2, duration: 0.35, ease: "bounce.out" })
        .call(() => { holder = 1; }, [], "+=0.4");                  // reset back to the top
      // everyone jogs back to their spots for the next possession
      for (const k of [1, 2, 3, 4, 5]) tl.to(off[k], { ...START[k], duration: 1.6 }, k === 1 ? ">" : "<");

      const tick: gsap.TickerCallback = (_time, deltaMs) => render(Math.min(3, deltaMs / 16.7));
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    });
    return () => mm.revert();
  }, { scope: root });

  return (
    <g ref={root} className="play" aria-hidden>
      <defs>
        <pattern id="ref-stripes" width="0.6" height="2" patternUnits="userSpaceOnUse">
          <rect width="0.3" height="2" fill="var(--text)" />
        </pattern>
      </defs>
      {[1, 2, 3, 4, 5].map((k) => (
        <g key={`d${k}`} className={`def d${k}`}>
          <path d="M-0.9 -0.9 L0.9 0.9 M0.9 -0.9 L-0.9 0.9" />
        </g>
      ))}
      {[1, 2, 3, 4, 5].map((k) => (
        <g key={`o${k}`} className={`off o${k}`}>
          <circle r={1.25} />
          <text y={0.55} textAnchor="middle">{k}</text>
        </g>
      ))}
      <g className="ref">
        <circle r={1.1} fill="url(#ref-stripes)" />
        <circle r={1.1} className="ref-ring" />
      </g>
      <g className="ball-shadow"><ellipse rx={0.75} ry={0.4} /></g>
      <g className="ball">
        <circle r={0.75} />
        <path d="M-0.75 0 H0.75 M0 -0.75 V0.75" />
      </g>
    </g>
  );
}
