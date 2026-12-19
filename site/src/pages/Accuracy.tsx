import { useEffect, useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Broadcast, Story, useGlitch, useInView, useRoll, useSize } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type AllData, type SeasonRow } from "../data";

/** CH 01, Market watch: the share of late-game calls graded wrong, traded like a stock.
 *  Each game day's "price" is the share wrong over the trailing 30 game days. Range tabs
 *  (1M to MAX) like a real quote page, a quote board with open / high / low / last sale /
 *  volume, and a crosshair you drag across the chart. Lower is better. */

const RANGES = [
  { id: "1M", days: 31 },
  { id: "6M", days: 183 },
  { id: "1Y", days: 366 },
  { id: "5Y", days: 1827 },
  { id: "10Y", days: 3653 },
  { id: "MAX", days: Infinity },
] as const;
type RangeId = (typeof RANGES)[number]["id"];
type Day = AllData["index_daily"]["days"][number];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const toTime = (d: string) => new Date(d + "T12:00:00").getTime();
const mdy = (d: string) => { const [y, m, dd] = d.split("-"); return `${+m}/${+dd}/${y.slice(2)}`; };
const p2 = (r: number) => (r * 100).toFixed(2);

export function Accuracy() {
  const d = useD();
  const glitch = useGlitch();
  const all = d.index_daily.days;
  const [range, setRange] = useState<RangeId>("MAX");
  const [hover, setHover] = useState<number | null>(null);

  const days = useMemo(() => {
    const r = RANGES.find((x) => x.id === range)!;
    const last = toTime(all[all.length - 1].d);
    const inRange = all.filter((x) => last - toTime(x.d) <= r.days * 86400000);
    return inRange.length >= 5 ? inRange : all.slice(-5);
  }, [all, range]);

  const pick = (id: RangeId) => { if (id !== range) { setRange(id); setHover(null); glitch(); } };

  const open = days[0];
  const last = days[days.length - 1];
  const hi = days.reduce((a, b) => (b.r > a.r ? b : a));
  const lo = days.reduce((a, b) => (b.r < a.r ? b : a));
  const vol = days.reduce((a, b) => a + b.n, 0);
  const blown = days.reduce((a, b) => a + b.k, 0);
  const shown = hover === null ? last : days[hover];
  const change = (shown.r - open.r) * 100;
  const changePct = (shown.r / open.r - 1) * 100;
  const price = useRoll(shown.r * 100, hover === null ? 800 : 140);

  return (
    <Broadcast
      className="mk-page"
      dek={<>A look at the share of late-game calls the league says refs got wrong, traded like a stock. <b>Lower is better.</b></>}
      report={<Report d={d} />}
    >
      <div className="mk">
        <section className="mk-chart bc-panel" aria-label="The Whistle Index">
          <header className="mk-bar">
            <b>WHX</b>
            <span className="mk-name">Whistle Index</span>
            <span className="mk-live"><i />As of {mdy(all[all.length - 1].d)}</span>
            <div className="mk-ranges" role="tablist" aria-label="Time range">
              {RANGES.map((r) => (
                <button key={r.id} role="tab" aria-selected={range === r.id} onClick={() => pick(r.id)}>{r.id}</button>
              ))}
            </div>
          </header>
          <Chart key={range} days={days} range={range} hover={hover} setHover={setHover} />
          <p className="mk-hint">◄ Drag across the chart ►</p>
        </section>

        <aside className="mk-quote bc-glass" aria-live="polite">
          <p className="mk-sym">WHX <span>% of calls wrong</span></p>
          <p className="mk-q-date">{hover === null ? "Last sale" : "Close"} · {mdy(shown.d)}</p>
          <p className="mk-price"><span key={range} className="mk-flash" />{price.toFixed(2)}<small>%</small></p>
          <p className={`mk-chg ${change <= 0 ? "down" : "up"}`}>
            {change <= 0 ? "▼" : "▲"} {Math.abs(change).toFixed(2)} <span>({changePct > 0 ? "+" : "−"}{Math.abs(changePct).toFixed(1)}%)</span>
            <em>{range === "MAX" ? "all time" : range}</em>
          </p>
          <dl className="mk-rows" key={range}>
            <div style={{ animationDelay: "0ms" }}><dt>Open</dt><dd>{p2(open.r)} <span>{mdy(open.d)}</span></dd></div>
            <div style={{ animationDelay: "60ms" }}><dt>High</dt><dd>{p2(hi.r)} <span>{mdy(hi.d)}</span></dd></div>
            <div style={{ animationDelay: "120ms" }}><dt>Low</dt><dd>{p2(lo.r)} <span>{mdy(lo.d)}</span></dd></div>
            <div style={{ animationDelay: "180ms" }}><dt>Last sale</dt><dd>{p2(last.r)} <span>{mdy(last.d)}</span></dd></div>
            <div style={{ animationDelay: "240ms" }}><dt>Volume</dt><dd>{num(vol)} <span>calls</span></dd></div>
            <div style={{ animationDelay: "300ms" }}><dt>Blown</dt><dd>{num(blown)} <span>calls</span></dd></div>
          </dl>
          <p className="mk-note">Price: share of calls graded wrong over the last {d.index_daily.window} game days. Volume: calls graded.</p>
        </aside>
      </div>
    </Broadcast>
  );
}

function Chart({ days, range, hover, setHover }: {
  days: Day[];
  range: RangeId;
  hover: number | null;
  setHover: (i: number | null) => void;
}) {
  const [box, { w: W, h: H }] = useSize<HTMLDivElement>();
  const L = 10, R = 62, T = 16, XL = 28;
  const VOL = Math.max(34, H * 0.15);
  const B = VOL + XL + 14;
  const n = days.length;
  const lo = Math.min(...days.map((x) => x.r));
  const hi = Math.max(...days.map((x) => x.r));
  const pad = (hi - lo) * 0.12 || 0.005;
  const y0 = Math.max(0, lo - pad), y1 = hi + pad;
  // a real calendar axis: each year (or month) gets the same width, and the off-season
  // shows as the gap it is, like a long-range chart on a real quote page
  const ts = days.map((p) => toTime(p.d));
  const t0 = ts[0], t1 = Math.max(ts[n - 1], t0 + 86400000);
  const xt = (t: number) => L + ((t - t0) / (t1 - t0)) * (W - L - R);
  const x = (i: number) => xt(ts[i]);
  const y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);

  const line = days.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.r).toFixed(1)}`).join("");
  const area = `${line}L${x(n - 1).toFixed(1)},${H - B}L${x(0)},${H - B}Z`;
  const step = [0.001, 0.0025, 0.005, 0.01, 0.02, 0.05].find((s) => (y1 - y0) / s <= 5) ?? 0.05;
  const ticks: number[] = [];
  for (let v = Math.ceil(y0 / step) * step; v <= y1 + 1e-9; v += step) ticks.push(v);

  // x labels: a tick at the start of each year / month / week, on the calendar
  const short = range === "1M";
  const mid = range === "6M" || range === "1Y";
  const labels: { x: number; t: string }[] = [];
  {
    const s0 = new Date(t0);
    let c = short ? new Date(s0.getFullYear(), s0.getMonth(), s0.getDate() - s0.getDay() + 7)
      : mid ? new Date(s0.getFullYear(), s0.getMonth() + 1, 1)
      : new Date(s0.getFullYear() + 1, 0, 1);
    let prevX = -999;
    const gap = short ? 50 : mid ? 40 : 34;
    while (c.getTime() <= t1) {
      const px = xt(c.getTime());
      if (px - prevX >= gap && px <= W - R - 12) {
        labels.push({ x: px, t: short ? `${c.getMonth() + 1}/${c.getDate()}` : mid ? MONTHS[c.getMonth()] : `'${String(c.getFullYear()).slice(2)}` });
        prevX = px;
      }
      c = short ? new Date(c.getFullYear(), c.getMonth(), c.getDate() + 7)
        : mid ? new Date(c.getFullYear(), c.getMonth() + 1, 1)
        : new Date(c.getFullYear() + 1, 0, 1);
    }
  }

  // volume: graded calls per slice of the calendar a few pixels wide; the off-season is empty
  const colW = 6;
  const cols = new Map<number, number>();
  if (W) days.forEach((p, i) => { const c = Math.floor((x(i) - L) / colW); cols.set(c, (cols.get(c) ?? 0) + p.n); });
  const vols = [...cols].map(([c, v]) => ({ x: L + c * colW + colW / 2, v }));
  const vmax = Math.max(1, ...vols.map((v) => v.v));
  const bw = colW - 2;
  const vBase = H - XL - 4;

  const at = (e: PointerEvent<SVGSVGElement>) => {
    const rc = e.currentTarget.getBoundingClientRect();
    const t = t0 + ((e.clientX - rc.left - L) / (W - L - R)) * (t1 - t0);
    // nearest game day to the pointer
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ts[m] < t) lo = m; else hi = m; }
    setHover(Math.abs(ts[lo] - t) <= Math.abs(ts[hi] - t) ? lo : hi);
  };
  const key = (e: KeyboardEvent) => {
    const cur = hover ?? n - 1;
    const jump = Math.max(1, Math.round(n / 40));
    if (e.key === "ArrowLeft") { e.preventDefault(); setHover(Math.max(0, cur - jump)); }
    if (e.key === "ArrowRight") { e.preventDefault(); setHover(Math.min(n - 1, cur + jump)); }
    if (e.key === "Escape") setHover(null);
  };
  const h = hover === null ? null : days[hover];
  const cur = days[hover ?? n - 1];

  return (
    <div className="mk-plot" ref={box}>
      {W > 0 && H > 0 && (
        <svg width={W} height={H} role="slider" tabIndex={0} aria-label="Move along the chart"
          aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={hover ?? n - 1}
          aria-valuetext={`${mdy(cur.d)}: ${p2(cur.r)}%`}
          onPointerMove={at} onPointerDown={at} onPointerLeave={(e) => { if (e.pointerType === "mouse") setHover(null); }} onKeyDown={key}>
          <defs>
            <linearGradient id="mk-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe100" stopOpacity="0.3" />
              <stop offset="1" stopColor="#ffe100" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="mk-sweep" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#a9c8ff" stopOpacity="0" />
              <stop offset="0.85" stopColor="#a9c8ff" stopOpacity="0.16" />
              <stop offset="1" stopColor="#fff" stopOpacity="0.5" />
            </linearGradient>
            <clipPath id="mk-clip"><rect x={L} y={0} width={W - L - R} height={H} /></clipPath>
          </defs>

          {ticks.map((t) => (
            <g key={t} className="mk-grid">
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} />
              <text x={W - R + 10} y={y(t) + 6}>{(t * 100).toFixed(step < 0.005 ? 2 : step < 0.01 ? 1 : 0)}%</text>
            </g>
          ))}
          <line className="mk-base" x1={L} x2={W - R} y1={vBase} y2={vBase} />
          {labels.map((l) => <text key={l.t + l.x} className="mk-x" x={l.x} y={H - 6} textAnchor="middle">{l.t}</text>)}

          {vols.map((v, k) => {
            const hgt = (v.v / vmax) * VOL;
            return <rect key={k} className="mk-vol" x={v.x - bw / 2} width={bw} y={vBase - hgt} height={hgt}
              style={{ animationDelay: `${0.2 + (k / vols.length) * 0.9}s` }} />;
          })}
          <text className="mk-vol-l" x={L + 6} y={vBase - VOL - 6}>VOL</text>

          <path className="mk-area" d={area} fill="url(#mk-fill)" />
          <path className="mk-line" d={line} pathLength={1} />

          {/* the feed refreshing: a bright band crosses the chart every few seconds */}
          <g clipPath="url(#mk-clip)"><rect className="mk-sweep" x={L - 120} y={T} width={120} height={vBase - T} fill="url(#mk-sweep)" /></g>

          <g className="mk-beacon" transform={`translate(${x(n - 1)},${y(days[n - 1].r)})`}>
            <circle className="ring" r={7} />
            <circle className="core" r={6} />
          </g>
          <g transform={`translate(${W - R},${y(days[n - 1].r)})`} className="mk-lasttag">
            <rect x={2} y={-13} width={R - 4} height={26} />
            <text x={R / 2} y={6} textAnchor="middle">{(days[n - 1].r * 100).toFixed(1)}</text>
          </g>

          {h && hover !== null && (
            <g className="mk-cross">
              <line x1={x(hover)} x2={x(hover)} y1={T} y2={vBase} />
              <line x1={L} x2={W - R} y1={y(h.r)} y2={y(h.r)} />
              <circle cx={x(hover)} cy={y(h.r)} r={7} />
              <g transform={`translate(${Math.min(Math.max(x(hover), L + 52), W - R - 52)},${T + 2})`}>
                <rect x={-50} y={0} width={100} height={24} />
                <text y={18} textAnchor="middle">{mdy(h.d)}</text>
              </g>
              <g transform={`translate(${W - R},${y(h.r)})`}>
                <rect x={2} y={-13} width={R - 4} height={26} />
                <text x={R / 2} y={6} textAnchor="middle">{(h.r * 100).toFixed(1)}</text>
              </g>
            </g>
          )}
        </svg>
      )}
    </div>
  );
}

/** Below the screen: the trend in games, not percentages. */
function Report({ d }: { d: AllData }) {
  const reg = d.seasons.filter((r) => !r.playoff);
  const typical = [...reg].sort((a, b) => a.n - b.n)[Math.floor(reg.length / 2)].n;
  const done: SeasonRow[] = reg[reg.length - 1].n < typical * 0.6 ? reg.slice(0, -1) : reg;
  const first = done[0];
  const last = done[done.length - 1];
  const low = done.reduce((a, b) => (b.rate < a.rate ? b : a));
  const third = done[Math.min(3, done.length - 1)];
  return (
    <Story kicker="The trend" title="Fewer than one blown call a game"
      figure={<Columns rows={done} />}>
      <p>After every close game the league publishes a Last Two Minute report: each notable call in the final two minutes, graded right or wrong by its own officiating office.</p>
      <p>In {seasonLabel(first.season)} refs got <b>{pct(first.rate)}</b> of those calls wrong. Most of the improvement came fast: by {seasonLabel(third.season)} it was {pct(third.rate)}. It then sat between about 6% and 8% for years before dropping again, to an all-time low of <b>{pct(low.rate)}</b> in {seasonLabel(low.season)}.</p>
      <p>Counted per game, a close game went from {first.errors_per_game.toFixed(1)} blown calls to {last.errors_per_game.toFixed(1)}.</p>
    </Story>
  );
}

/** Blown calls per close game, one column per season, like a market's yearly chart.
 *  A price tag rides the trend line from the first season to the last and starts over;
 *  hovering a column stops it there. */
function Columns({ rows }: { rows: SeasonRow[] }) {
  const [box, { w: W, h: Hh }] = useSize<HTMLDivElement>();
  const [ref, seen] = useInView<HTMLDivElement>();
  const [at, setAt] = useState(-1);
  const [held, setHeld] = useState<number | null>(null);
  const n = rows.length;
  useEffect(() => {
    if (!seen || held !== null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setAt(n - 1); return; }
    const id = window.setInterval(() => setAt((i) => (i + 1) % (n + 3)), 850);
    return () => clearInterval(id);
  }, [seen, held, n]);
  const cur = held ?? Math.min(at, n - 1);
  const H = Hh || 330, T = 54, B = 34, L = 8, R = 46;
  const max = Math.ceil(Math.max(...rows.map((r) => r.errors_per_game)) * 2) / 2;
  const cw = W ? (W - L - R) / n : 0;
  const cx = (i: number) => L + cw * (i + 0.5);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const line = rows.map((r, i) => `${i ? "L" : "M"}${cx(i).toFixed(1)},${y(r.errors_per_game).toFixed(1)}`).join("");
  const ticks = Array.from({ length: Math.round(max / 0.5) + 1 }, (_, i) => i * 0.5);
  const first = rows[0].errors_per_game;
  const c = cur >= 0 ? rows[cur] : null;
  const chg = c ? (c.errors_per_game / first - 1) * 100 : 0;
  return (
    <div ref={ref} className={`mk-cols${seen ? " in" : ""}`}>
      <p className="mk-cols-head"><b>BPG</b><span>Blown calls per close game · regular season</span></p>
      <div ref={box} className="mk-cols-plot" onMouseLeave={() => setHeld(null)}>
        {W > 0 && (
          <svg width={W} height={H}>
            {ticks.map((t) => (
              <g key={t} className="mk-grid">
                <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} />
                <text x={W - R + 8} y={y(t) + 6}>{t.toFixed(1)}</text>
              </g>
            ))}
            {rows.map((r, i) => {
              const top = y(r.errors_per_game);
              return (
                <g key={r.season} className={`mk-col${i === cur ? " on" : ""}${i === n - 1 ? " last" : ""}`} onMouseEnter={() => setHeld(i)}>
                  <rect className="hit" x={cx(i) - cw / 2} width={cw} y={T - 40} height={H - T - B + 40} />
                  <rect className="bar" x={cx(i) - cw * 0.32} width={cw * 0.64} y={top} height={H - B - top} style={{ transitionDelay: `${i * 60}ms` }} />
                  <text className="mk-col-x" x={cx(i)} y={H - 10} textAnchor="middle">'{String(r.season).slice(2)}</text>
                </g>
              );
            })}
            <path className="mk-cols-line" d={line} pathLength={1} />
            {c && (
              <g className="mk-cols-tag" style={{ transform: `translate(${cx(cur)}px, ${y(c.errors_per_game)}px)` }}>
                <circle r={7} />
                <g transform={`translate(${cur > n - 3 ? -118 : 12}, -46)`}>
                  <rect width={106} height={38} />
                  <text x={8} y={16} className="s">{seasonLabel(c.season)}</text>
                  <text x={8} y={33} className="v">{c.errors_per_game.toFixed(2)} <tspan className={chg <= 0 ? "dn" : "up"}>{cur ? `${chg <= 0 ? "▼" : "▲"}${Math.abs(chg).toFixed(0)}%` : "open"}</tspan></text>
                </g>
              </g>
            )}
          </svg>
        )}
      </div>
      <p className="mk-cols-foot">▼ = change since {seasonLabel(rows[0].season)} · hover a season to hold it</p>
    </div>
  );
}
