import { useEffect, useMemo, useRef, useState } from "react";
import { Broadcast, useGlitch, useRoll, useSize } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type Ref } from "../data";

const LO = 0.9, HI = 1.1;
const BALLS = 15;

/** CH 05, Tonight's draw: a lottery-draw machine full of referees. Draw one (or pick a
 *  name) and their card comes out: blown calls against what an average ref would blow in
 *  the same games. Underneath, every ref on one line, all crowded around average. */
export function Refs() {
  const d = useD();
  const r = d.referees;
  const glitch = useGlitch();
  const refs = useMemo(() => [...r.refs].sort((a, b) => a.official.localeCompare(b.official)), [r.refs]);
  const [who, setWho] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const draw = (to?: number) => {
    clearTimeout(timer.current);
    let next = to ?? Math.floor(Math.random() * refs.length);
    if (to === undefined && refs.length > 1) while (next === who) next = Math.floor(Math.random() * refs.length);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm || to !== undefined) { setWho(next); glitch(); return; }
    setSpinning(true);
    timer.current = window.setTimeout(() => { setWho(next); setSpinning(false); glitch(); }, 1300);
  };
  // first draw of the night happens on its own
  useEffect(() => { timer.current = window.setTimeout(() => draw(), 500); return () => clearTimeout(timer.current); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const rawLo = Math.min(...r.refs.map((x) => x.raw_rate));
  const rawHi = Math.max(...r.refs.map((x) => x.raw_rate));
  const sel = who === null ? null : refs[who];
  const spread = Math.max(...r.refs.map((x) => Math.abs(x.ratio - 1)));

  return (
    <Broadcast
      title="It barely matters which ref you get"
      dek={`${r.refs.length} refs with ${r.min_games}+ games. Adjust for the games they worked and none is clearly better or worse than average.`}
      crawl={[
        `Raw error rates run from ${pct(rawLo)} to ${pct(rawHi)}`,
        `Adjusted for call types and seasons, every ref lands within ${Math.round(spread * 100)}% of average`,
        `Clearly better than average: ${r.credibly_better} · clearly worse: ${r.credibly_worse}`,
        r.home_outliers ? `${r.home_outliers} refs lean toward home teams beyond chance` : "No ref leans toward home teams beyond chance",
      ]}
      osd={spinning ? <>● DRAWING<br /><span>LIVE</span></> : undefined}
    >
      <div className="lo">
        <section className="lo-machine bc-panel" aria-label="Draw a referee">
          <p className="bc-strip"><b>Tonight's draw</b><span>{r.refs.length} in the drum</span></p>
          <div className={`lo-drum${spinning ? " spin" : ""}`} aria-hidden>
            <div className="lo-balls">
              {Array.from({ length: BALLS }, (_, i) => (
                <i key={i} className={`b${i % 3}`} style={{ left: `${12 + ((i * 37) % 70)}%`, top: `${40 + ((i * 53) % 46)}%`, animationDelay: `${-i * 0.13}s` }}>{(i * 7) % 99}</i>
              ))}
            </div>
          </div>
          <div className="lo-ctrl">
            <button className="bb red" onClick={() => draw()} disabled={spinning}>{spinning ? "Drawing…" : "● Draw a ref"}</button>
            <label className="lo-pick">
              <span className="vcr">or pick</span>
              <select value={who ?? ""} onChange={(e) => e.target.value !== "" && draw(Number(e.target.value))}>
                <option value="" disabled>Referee…</option>
                {refs.map((x, i) => <option key={x.official} value={i}>{x.official}</option>)}
              </select>
            </label>
          </div>
        </section>

        <div className="lo-right">
          {sel ? <RefCard key={sel.official} r={sel} n={(who ?? 0) + 1} /> : <div className="lo-card bc-glass lo-wait"><p className="vcr">Drawing…</p></div>}
          <Swarm refs={r.refs} sel={sel} />
        </div>
      </div>
    </Broadcast>
  );
}

function RefCard({ r, n }: { r: Ref; n: number }) {
  const ratio = useRoll(r.ratio * 100 - 100, 800);
  const blown = useRoll(r.errors, 800);
  const expected = r.expected;
  return (
    <article className="lo-card bc-glass" aria-live="polite">
      <div className="lo-ball" aria-hidden>{n}</div>
      <div className="lo-who">
        <h2>{r.official}</h2>
        <p className="vcr">{num(r.games)} games · {seasonLabel(r.seasons[0])} to {seasonLabel(r.seasons[1])}</p>
      </div>
      <div className="lo-vs">
        <p><b>{num(Math.round(blown))}</b> blown calls</p>
        <p><b>{num(Math.round(expected))}</b> expected for their games</p>
      </div>
      <div className="lo-score">
        <p className="big-num">{ratio >= 0.5 ? "+" : ratio <= -0.5 ? "−" : "±"}{Math.abs(ratio).toFixed(0)}<small>%</small></p>
        <p className="lo-cap">vs average, once luck is<br />taken out</p>
        <p className="lo-tag">{r.lo > 1 ? "Clearly worse" : r.hi < 1 ? "Clearly better" : "Within luck"}</p>
      </div>
    </article>
  );
}

/** Every ref as a dot on one line, stacked where they crowd; the drawn ref lights up with
 *  the range their true score could be in. */
function Swarm({ refs, sel }: { refs: Ref[]; sel: Ref | null }) {
  const [box, { w, h }] = useSize<HTMLDivElement>();
  const pad = 26;
  const x = (v: number) => pad + ((Math.min(HI, Math.max(LO, v)) - LO) / (HI - LO)) * (w - pad * 2);
  const dots = useMemo(() => {
    const R = 6;
    const placed: { cx: number; cy: number; r: Ref }[] = [];
    const base = 26 + (h - 60) / 2;
    for (const r of [...refs].sort((a, b) => a.ratio - b.ratio)) {
      const cx = x(r.ratio);
      let k = 0;
      let cy = base;
      // beeswarm: step up and down until it doesn't touch a placed dot
      while (placed.some((p) => (p.cx - cx) ** 2 + (p.cy - cy) ** 2 < (R * 2.1) ** 2)) {
        k += 1;
        cy = base + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * R * 1.9;
      }
      placed.push({ cx, cy, r });
    }
    // squeeze the stack vertically if it's taller than the box
    const room = Math.min(base - 26, h - 34 - base);
    const tallest = Math.max(1, ...placed.map((p) => Math.abs(p.cy - base)));
    const k = Math.min(1, room / tallest);
    return placed.map((p) => ({ ...p, cy: base + (p.cy - base) * k }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refs, w, h]);
  const ticks = [0.9, 0.95, 1, 1.05, 1.1];
  return (
    <section className="lo-swarm bc-panel" aria-label="Every referee's score against average">
      <p className="bc-strip"><b>Every ref</b><span>blown calls vs expected</span></p>
      <div className="lo-plot" ref={box}>
        {w > 0 && (
          <svg width={w} height={h}>
            {ticks.map((t) => (
              <g key={t}>
                <line className={t === 1 ? "lo-avg" : "lo-tick"} x1={x(t)} x2={x(t)} y1={8} y2={h - 28} />
                <text className="lo-tx" x={x(t)} y={h - 8} textAnchor="middle">{t === 1 ? "AVERAGE" : `${t > 1 ? "+" : "−"}${Math.round(Math.abs(t - 1) * 100)}%`}</text>
              </g>
            ))}
            {sel && (
              <g className="lo-range" key={sel.official}>
                <line x1={x(sel.lo)} x2={x(sel.hi)} y1={18} y2={18} />
                <line x1={x(sel.lo)} x2={x(sel.lo)} y1={12} y2={24} />
                <line x1={x(sel.hi)} x2={x(sel.hi)} y1={12} y2={24} />
              </g>
            )}
            {dots.map((p, i) => (
              <circle key={p.r.official} className={`lo-dot${sel?.official === p.r.official ? " on" : ""}`} cx={p.cx} cy={p.cy} r={sel?.official === p.r.official ? 9 : 6}
                style={{ animationDelay: `${0.2 + i * 0.012}s` }} />
            ))}
          </svg>
        )}
      </div>
    </section>
  );
}
