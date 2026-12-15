// A whiteboard-style game living inside the court SVG (so it shares the floor's
// perspective). O's and X's are two teams; whoever has the ball runs one of four set
// plays at their basket while the other team shadows them. After a few
// possessions on a side (two to four), a defensive rebound, a make or a steal starts a fast break
// to the other end. Spots, set order, makes and misses are all randomised, so it
// rarely repeats. Coordinates are court feet; the right rim is (88.75, 25).
// Everyone moves at a believable pace (feet per second below), so the game stays a
// slow, quiet backdrop rather than the main event.
// Under reduced motion the players simply stand in their spots.
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";

gsap.registerPlugin(useGSAP);

type P = { x: number; y: number };
type Team = 0 | 1; // 0 = O's (attack the right basket), 1 = X's (attack the left)
type XY = [number, number];
type Step = { m?: Record<number, XY>; d?: number; at?: string; pass?: number; shoot?: boolean };
type SetPlay = { spots: Record<number, XY>; steps: Step[] };

// Every set is written as if attacking the right basket; it is mirrored for the left
// and randomly flipped top-to-bottom. Player 1 starts with the ball.
const SETS: SetPlay[] = [
  { // pick and roll
    spots: { 1: [63, 25], 2: [77, 5], 3: [77, 45], 4: [87, 4], 5: [78, 33] },
    steps: [
      { m: { 5: [66, 22] }, d: 1.0 },
      { m: { 1: [75, 31] }, d: 1.1 },
      { m: { 5: [83, 23] }, d: 1.0, at: "<0.15" },
      { pass: 5 },
      { shoot: true },
    ],
  },
  { // swing, cut, kick to the corner
    spots: { 1: [64, 25], 2: [72, 9], 3: [72, 41], 4: [89, 4], 5: [82, 32] },
    steps: [
      { m: { 1: [67, 21] } },
      { m: { 5: [73, 14] }, at: "<0.2" },
      { pass: 2 },
      { m: { 1: [84, 30] }, d: 1.2, at: "<" },
      { m: { 2: [80, 17] } },
      { m: { 1: [89, 46] }, at: "<0.2" },
      { m: { 4: [80, 6] }, at: "<" },
      { pass: 1 },
      { m: { 5: [84, 22] }, d: 0.8, at: "<" },
      { shoot: true },
    ],
  },
  { // post up
    spots: { 1: [65, 25], 2: [70, 8], 3: [75, 40], 4: [85, 6], 5: [80, 36] },
    steps: [
      { pass: 3 },
      { m: { 5: [84, 36] }, d: 0.9, at: "<" },
      { m: { 1: [70, 19] }, d: 1.0, at: "<" },
      { pass: 5 },
      { m: { 3: [74, 46] }, d: 0.8, at: "<" },
      { m: { 5: [86, 31] }, d: 0.7 },
      { shoot: true },
    ],
  },
  { // drive and kick, swing to the corner
    spots: { 1: [64, 22], 2: [80, 4], 3: [72, 40], 4: [89, 46], 5: [84, 14] },
    steps: [
      { m: { 1: [82, 26] }, d: 1.0 },
      { m: { 2: [88, 3] }, d: 0.9, at: "<" },
      { m: { 3: [70, 34] }, d: 0.9, at: "<" },
      { pass: 3 },
      { pass: 4 },
      { shoot: true },
    ],
  },
];

const rimOf = (t: Team): P => (t === 0 ? { x: 88.75, y: 25 } : { x: 5.25, y: 25 });
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
// Speeds in feet per second. Real players are faster; this is deliberately unhurried.
const JOG = 5.5, RUN = 8.5, DEF = 7, PASS = 20, REF = 5;
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const sideCount = () => 2 + Math.floor(Math.random() * 3); // possessions before the ball goes the other way

export function Play() {
  const root = useRef<SVGGElement>(null);

  useGSAP(() => {
    const g = root.current!;
    const teams: P[][] = [0, 1].map(() => [0, 1, 2, 3, 4].map(() => ({ x: 47, y: 25 })));
    const ball = { x: 0, y: 0, s: 1 };
    const ref: P = { x: 70, y: 51.5 };
    let attack: Team = 0;
    let holder: number | null = 1;
    let chase = DEF; // defenders' top speed (lower during a break, so they trail)
    let t = 0;

    const els = [0, 1].map((tm) => [1, 2, 3, 4, 5].map((k) => g.querySelector(`.${tm === 0 ? "o" : "x"}${k}`) as SVGGElement));
    const refEl = g.querySelector(".ref")!, ballEl = g.querySelector(".ball")!, shadowEl = g.querySelector(".ball-shadow")!;
    const put = (e: Element, p: P, s = 1) => e.setAttribute("transform", `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${s.toFixed(3)})`);
    const pos = (tm: Team, k: number) => teams[tm][k - 1];
    const guardSpot = (k: number) => {
      const o = pos(attack, k), r = rimOf(attack);
      return { x: o.x + (r.x - o.x) * 0.3, y: o.y + (r.y - o.y) * 0.3 };
    };

    // move a point toward a target at no more than `speed` ft/s, easing in the last few feet
    const step = (p: P, to: P, speed: number, dt: number) => {
      const d = dist(p, to);
      if (d < 0.01) return;
      const v = Math.min(speed, d * 2) * dt;
      p.x += ((to.x - p.x) / d) * Math.min(v, d);
      p.y += ((to.y - p.y) / d) * Math.min(v, d);
    };

    const render = (dt = 0.016) => {
      t += dt;
      const def = (1 - attack) as Team;
      for (let k = 1; k <= 5; k++) {
        step(pos(def, k), guardSpot(k), chase, dt);
        put(els[0][k - 1], pos(0, k));
        put(els[1][k - 1], pos(1, k));
      }
      if (holder !== null) {
        const h = pos(attack, holder);
        ball.x = h.x + 1.1;
        ball.y = h.y + 0.6;
        ball.s = 1 + Math.abs(Math.sin(t * 6)) * 0.15; // dribble
      }
      step(ref, { x: Math.min(86, Math.max(8, ball.x)), y: ref.y }, REF, dt);
      put(refEl, ref);
      put(shadowEl, ball);
      put(ballEl, { x: ball.x, y: ball.y - (ball.s - 1) * 2.2 }, ball.s);
    };

    // ---- building blocks (each appends to a possession timeline) ----
    // `plan` tracks where each attacker will be when the timeline reaches this point, so
    // durations can come from real distances. Reset at the start of every possession.
    let plan: P[] = [];
    let planBall: P = { x: 0, y: 0 };
    const run = (tl: gsap.core.Timeline, tm: Team, k: number, to: P, speed: number, at: string | number = ">", ease = "power1.inOut") => {
      const duration = Math.max(0.9, dist(plan[k - 1], to) / speed);
      plan[k - 1] = to;
      tl.to(pos(tm, k), { ...to, duration, ease }, at);
    };
    const passTo = (tl: gsap.core.Timeline, to: number, at: string | number = ">") => {
      const dur = Math.max(0.5, dist(planBall, plan[to - 1]) / PASS);
      planBall = plan[to - 1];
      tl.call(() => { holder = null; }, [], at)
        .to(ball, { x: () => pos(attack, to).x + 1.1, y: () => pos(attack, to).y + 0.6, duration: dur, ease: "none" })
        .to(ball, { s: 1.25, duration: dur / 2, yoyo: true, repeat: 1, ease: "sine.out" }, "<")
        .call(() => { holder = to; });
    };

    // Shot, result and rebound. `stay`: the shooting team keeps the ball on this side.
    const shotAndBoard = (tl: gsap.core.Timeline, tm: Team, layup: boolean, stay: boolean) => {
      const r = rimOf(tm), dir = tm === 0 ? 1 : -1;
      const make = stay ? Math.random() < 0.3 : Math.random() < (layup ? 0.75 : 0.45);
      const dur = layup ? 0.8 : 1.4;
      tl.call(() => { holder = null; }, [], "+=0.5")
        .to(ball, { x: r.x, y: r.y, duration: dur, ease: "none" })
        .to(ball, { s: layup ? 1.3 : 1.6, duration: dur / 2, yoyo: true, repeat: 1, ease: "sine.out" }, "<");
      if (make) {
        tl.to(ball, { s: 1.15, duration: 0.15, yoyo: true, repeat: 1 })
          .to(ball, { x: r.x - dir * 1.5, y: r.y + rand(-1, 1), duration: 0.6, ease: "bounce.out" });
      } else {
        tl.to(ball, { x: r.x - dir * rand(3, 8), y: r.y + rand(-9, 9), duration: 0.9, ease: "power1.out" })
          .to(ball, { s: 1.3, duration: 0.45, yoyo: true, repeat: 1, ease: "sine.out" }, "<");
      }
      const next = (stay ? tm : 1 - tm) as Team;
      const k = 1 + Math.floor(Math.random() * 5);
      tl.call(() => { attack = next; if (!stay) chase = DEF * 0.7; })
        .to(teams[next][k - 1], { x: () => ball.x - 1.1, y: () => ball.y - 0.6, duration: 1.1, ease: "power1.out" })
        .call(() => { holder = k; });
    };

    // ---- possessions ----
    let sideLeft = sideCount();
    let lastSet = -1;
    let current: gsap.core.Timeline | null = null;

    const halfCourt = () => {
      const tm = attack, flip = Math.random() < 0.5;
      const mx = (x: number) => (tm === 0 ? x : 94 - x), my = (y: number) => (flip ? 50 - y : y);
      const go = ([x, y]: XY) => ({ x: mx(x) + rand(-1.2, 1.2), y: my(y) + rand(-1.2, 1.2) });
      let si = Math.floor(Math.random() * SETS.length);
      if (si === lastSet) si = (si + 1) % SETS.length;
      lastSet = si;
      const set = SETS[si];
      sideLeft -= 1;
      const stay = sideLeft > 0;
      const steal = !stay && Math.random() < 0.3;
      if (!stay) sideLeft = sideCount();

      const tl = gsap.timeline({ onComplete: () => (stay ? halfCourt() : fastBreak()) });
      plan = teams[tm].map((p) => ({ ...p }));
      planBall = { ...ball };
      tl.call(() => { chase = DEF; });
      for (const k of [1, 2, 3, 4, 5]) run(tl, tm, k, go(set.spots[k]), JOG, 0);
      if (holder !== 1) passTo(tl, 1, ">-0.6");

      for (const st of set.steps) {
        if (st.m) for (const [k, xy] of Object.entries(st.m)) run(tl, tm, +k, go(xy), JOG, st.at ?? ">");
        if (st.pass && steal) {
          // the receiver's defender jumps the lane and takes it the other way
          const k = st.pass, def = (1 - tm) as Team;
          tl.call(() => { holder = null; })
            .to(ball, { x: () => pos(def, k).x + 1.1, y: () => pos(def, k).y + 0.6, duration: 0.6, ease: "none" })
            .call(() => { attack = def; holder = k; chase = DEF * 0.6; });
          break;
        }
        if (st.pass) passTo(tl, st.pass);
        if (st.shoot) shotAndBoard(tl, tm, false, stay);
      }
      current = tl;
    };

    const fastBreak = () => {
      const tm = attack, flip = Math.random() < 0.5;
      const mx = (x: number) => (tm === 0 ? x : 94 - x), my = (y: number) => (flip ? 50 - y : y);
      const at = ([x, y]: XY) => ({ x: mx(x) + rand(-1, 1), y: my(y) + rand(-1, 1) });
      const handler = holder ?? 1;
      const [w1, w2, t1, t2] = [1, 2, 3, 4, 5].filter((k) => k !== handler).sort(() => Math.random() - 0.5);
      sideLeft -= 1;
      const stay = sideLeft > 0;
      if (!stay) sideLeft = sideCount();

      const tl = gsap.timeline({ onComplete: () => (stay ? halfCourt() : fastBreak()) });
      plan = teams[tm].map((p) => ({ ...p }));
      planBall = { ...ball };
      run(tl, tm, handler, at([72, 25 + rand(-3, 3)]), RUN * rand(0.9, 1), 0);
      const handlerDone = tl.duration();
      run(tl, tm, w1, at([83, 8]), RUN * rand(0.95, 1.1), 0);
      run(tl, tm, w2, at([83, 42]), RUN * rand(0.95, 1.1), 0);
      run(tl, tm, t1, at([62, 18]), JOG, 0);
      run(tl, tm, t2, at([60, 33]), JOG, 0);
      if (Math.random() < 0.55) {
        const wing = pick([w1, w2]);
        planBall = plan[handler - 1];
        passTo(tl, wing, handlerDone);
        run(tl, tm, wing, at([85.5, wing === w1 ? 21 : 29]), RUN, ">", "power1.in");
      } else {
        run(tl, tm, handler, at([85.5, 25]), RUN, handlerDone, "power1.in");
      }
      shotAndBoard(tl, tm, true, stay);
      current = tl;
    };

    // first frame: the O's set up on the right, the X's in front of them
    for (const k of [1, 2, 3, 4, 5]) {
      const [x, y] = SETS[0].spots[k];
      Object.assign(pos(0, k), { x, y });
      Object.assign(pos(1, k), guardSpot(k));
    }

    const mm = gsap.matchMedia();
    mm.add({ motion: "(prefers-reduced-motion: no-preference)", still: "(prefers-reduced-motion: reduce)" }, (c) => {
      render();
      if (c.conditions!.still) return;
      halfCourt();
      const tick: gsap.TickerCallback = (_time, deltaMs) => render(Math.min(0.05, deltaMs / 1000));
      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick);
        current?.kill();
      };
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
        <g key={`x${k}`} className={`team-x x${k}`}>
          <path d="M-0.9 -0.9 L0.9 0.9 M0.9 -0.9 L-0.9 0.9" />
        </g>
      ))}
      {[1, 2, 3, 4, 5].map((k) => (
        <g key={`o${k}`} className={`team-o o${k}`}>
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
