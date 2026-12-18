import { useEffect, useMemo, useRef, useState } from "react";
import { Broadcast, Checked, Stats, Story, useGlitch, useInView, useRoll, useSize } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type AllData, type Ref } from "../data";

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
      report={<Report d={d} rawLo={rawLo} rawHi={rawHi} spread={spread} />}
      title="It barely matters which ref you get"
      dek={`${r.refs.length} refs with ${r.min_games}+ games. Adjust for the games they worked and none is clearly better or worse than average.`}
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

function Report({ d, rawLo, rawHi, spread }: { d: AllData; rawLo: number; rawHi: number; spread: number }) {
  const r = d.referees;
  const byRaw = [...r.refs].sort((a, b) => b.raw_rate - a.raw_rate);
  const worst = byRaw[0];
  const best = byRaw[byRaw.length - 1];
  const top5 = byRaw.slice(0, 5);
  const lastStart = Math.max(...top5.map((x) => x.seasons[1]));
  const busiest = r.refs.reduce((a, b) => (b.games > a.games ? b : a));
  return (
    <>
      <Stats items={[
        { value: (rawHi / rawLo), format: (v) => `${v.toFixed(1)}x`, label: "Gap between refs, raw", note: `From ${pct(rawLo)} of calls wrong to ${pct(rawHi)}.` },
        { value: spread * 100, format: (v) => `±${v.toFixed(0)}%`, label: "Gap once adjusted", note: "Every ref lands this close to average." },
        { value: r.credibly_better + r.credibly_worse, format: (v) => `${Math.round(v)}`, label: "Refs clearly better or worse", note: `Out of ${r.refs.length} with ${r.min_games}+ graded games.` },
        { value: r.home_outliers, format: (v) => `${Math.round(v)}`, label: "Refs who lean to the home team", note: "Beyond what luck explains." },
      ]} />

      <Story kicker="Raw vs fair" title="The worst refs on paper just worked the worst years"
        figure={<Funnel refs={r.refs} league={r.league_rate} />}>
        <p>On raw numbers, <b>{worst.official}</b> looks like the league's worst ref ({pct(worst.raw_rate)} of calls wrong) and <b>{best.official}</b> its best ({pct(best.raw_rate)}).</p>
        <p>But all five refs with the worst raw rates finished their careers by {seasonLabel(lastStart)}, back when every crew was wrong more often. The refs with the best raw rates started later. Compare each ref with what an average crew would have blown <b>in the same seasons, on the same kinds of calls</b>, and the 2x gap shrinks to a few percent.</p>
        <p>Then we take out luck: a ref with 60 games can look great or terrible by chance alone. After that, nobody stands out.</p>
      </Story>

      <Checked
        how={<>
          <p>For every graded call we predict the chance of a mistake from its season, call type and whether it was a playoff game. Adding those up over a ref's games gives the mistakes an average crew would make: <b>expected</b>. A ref's score is their actual blown calls divided by expected.</p>
          <p>Scores are then pulled toward average by how much data each ref has (a gamma-Poisson model fitted across all refs). That fit says real differences between refs are about ±{(r.prior.sd_of_true_ratios * 100).toFixed(0)}% at most. The busiest ref here, {busiest.official}, has {num(busiest.games)} graded games.</p>
        </>}
        limits={[
          "Reports don't say which official made or missed a call, so every mistake counts against the whole three-person crew.",
          `Only refs with ${r.min_games}+ graded games are scored.`,
          "Crews are rotated by the league, so who you work with mostly evens out, but not perfectly.",
        ]}
      />
    </>
  );
}

/** Each ref drawn twice: top, raw error rate against the league; bottom, adjusted score.
 *  A line joins the two, so the spread visibly collapses into the middle. */
function Funnel({ refs, league }: { refs: Ref[]; league: number }) {
  const [box, { w }] = useSize<HTMLDivElement>();
  const [ref, seen] = useInView<HTMLDivElement>();
  const H = 300, top = 54, bot = 236, pad = 30;
  const lo = 0.6, hi = 1.7;
  const x = (v: number) => pad + ((v - lo) / (hi - lo)) * (w - pad * 2);
  return (
    <div ref={ref}>
      <p className="bc-strip"><b>Every ref, raw and adjusted</b><span>1.00 = average</span></p>
      <div ref={box} className={`lo-funnel${seen ? " in" : ""}`}>
        {w > 0 && (
          <svg width={w} height={H}>
            <text className="lo-fl" x={pad} y={top - 22}>RAW: SHARE WRONG ÷ LEAGUE</text>
            <text className="lo-fl" x={pad} y={bot + 34}>ADJUSTED FOR SEASON, CALL TYPE AND LUCK</text>
            <line className="lo-avg" x1={x(1)} x2={x(1)} y1={top - 14} y2={bot + 14} />
            {[0.75, 1, 1.25, 1.5].map((t) => <text key={t} className="lo-tx" x={x(t)} y={H - 6} textAnchor="middle">{t.toFixed(2)}</text>)}
            {refs.map((r, i) => {
              const a = x(r.raw_rate / league);
              const b = x(r.ratio);
              return (
                <g key={r.official} style={{ transitionDelay: `${i * 8}ms` }}>
                  <line className="lo-fline" x1={a} y1={top} x2={b} y2={bot} pathLength={1} />
                  <circle className="lo-fdot" cx={a} cy={top} r={5} />
                  <circle className="lo-fdot b" cx={seen ? b : a} cy={seen ? bot : top} r={5} />
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
