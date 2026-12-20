import { useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Broadcast, Story } from "../components/Broadcast";

import { num, pct, seasonLabel, type AllData, type SeasonRow } from "../data";
import "./accuracy.css";
import { useD, useGlitch, useInView, useRoll, useSize } from "../components/hooks";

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
  const [view, setView] = useState<"daily" | "season">("daily");
  const seasons = d.seasons.filter((r) => !r.playoff);
  const [si, setSi] = useState<number | null>(null);
  const flip = (v: "daily" | "season") => { if (v !== view) { setView(v); setHover(null); setSi(null); glitch(); } };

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
            <div className="mk-view" role="radiogroup" aria-label="Chart view">
              <button role="radio" aria-checked={view === "daily"} onClick={() => flip("daily")}>Daily</button>
              <button role="radio" aria-checked={view === "season"} onClick={() => flip("season")}>By season</button>
            </div>
            {view === "daily" ? (
              <div className="mk-ranges" role="tablist" aria-label="Time range">
                {RANGES.map((r) => (
                  <button key={r.id} role="tab" aria-selected={range === r.id} onClick={() => pick(r.id)}>{r.id}</button>
                ))}
              </div>
            ) : <span className="mk-live"><i />Regular seasons</span>}
          </header>
          <div className="mk-flip" key={view}>
            {view === "daily"
              ? <Chart key={range} days={days} range={range} hover={hover} setHover={setHover} />
              : <SeasonChart rows={seasons} sel={si} setSel={setSi} />}
          </div>
          <p className="mk-hint">{view === "daily" ? "◄ Drag across the chart ►" : "◄ Point at a season ►"}</p>
        </section>

        {view === "daily" ? (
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
        ) : <SeasonQuote rows={seasons} sel={si} />}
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
/** The flip side of the chart: one plain bar per regular season, the share of calls
 *  graded wrong, labelled on top. Point at a bar to put that season on the quote board. */
function SeasonChart({ rows, sel, setSel }: { rows: SeasonRow[]; sel: number | null; setSel: (i: number | null) => void }) {
  const [box, { w: W, h: H }] = useSize<HTMLDivElement>();
  const n = rows.length;
  const L = 12, R = 12, T = 30, B = 30;
  const top = Math.max(...rows.map((r) => r.rate)) * 1.1;
  const slot = (W - L - R) / n;
  const bw = Math.min(54, slot * 0.66);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const on = sel ?? n - 1;
  return (
    <div className="mk-plot mk-seasons" ref={box} onMouseLeave={() => setSel(null)}>
      {W > 0 && H > 0 && (
        <svg width={W} height={H} role="img" aria-label="Share of calls graded wrong, each regular season">
          <line className="mk-base" x1={L} x2={W - R} y1={H - B} y2={H - B} />
          {rows.map((r, i) => {
            const cx = L + slot * (i + 0.5);
            const partial = i === n - 1;
            return (
              <g key={r.season} className={`mk-sbar${i === on ? " on" : ""}${partial ? " part" : ""}`} style={{ "--i": i } as CSSProperties}
                onMouseEnter={() => setSel(i)} onClick={() => setSel(i)}>
                <rect className="hit" x={cx - slot / 2} y={T - 24} width={slot} height={H - T - B + 24 + B} />
                <rect className="bar" x={cx - bw / 2} y={y(r.rate)} width={bw} height={H - B - y(r.rate)} />
                <text className="val" x={cx} y={y(r.rate) - 8} textAnchor="middle">{(r.rate * 100).toFixed(1)}</text>
                <text className="yr" x={cx} y={H - 10} textAnchor="middle">'{String(r.season).slice(2)}{partial ? "*" : ""}</text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/** Quote board for the season view: the season you point at, against the one before. */
function SeasonQuote({ rows, sel }: { rows: SeasonRow[]; sel: number | null }) {
  const i = sel ?? rows.length - 1;
  const r = rows[i];
  const prev = rows[i - 1];
  const done = rows.slice(0, -1);
  const best = done.reduce((a, b) => (b.rate < a.rate ? b : a));
  const worst = done.reduce((a, b) => (b.rate > a.rate ? b : a));
  const price = useRoll(r.rate * 100, 500);
  const chg = prev ? (r.rate - prev.rate) * 100 : 0;
  return (
    <aside className="mk-quote bc-glass" aria-live="polite">
      <p className="mk-sym">WHX <span>% of calls wrong</span></p>
      <p className="mk-q-date">Season · {seasonLabel(r.season)}{i === rows.length - 1 ? " (so far)" : ""}</p>
      <p className="mk-price">{price.toFixed(1)}<small>%</small></p>
      {prev
        ? <p className={`mk-chg ${chg <= 0 ? "down" : "up"}`}>{chg <= 0 ? "▼" : "▲"} {Math.abs(chg).toFixed(1)} <span>pts</span><em>vs {seasonLabel(prev.season)}</em></p>
        : <p className="mk-chg"><em>first season on record</em></p>}
      <dl className="mk-rows" key={r.season}>
        <div><dt>Blown</dt><dd>{num(r.k)} <span>calls</span></dd></div>
        <div><dt>Graded</dt><dd>{num(r.n)} <span>calls</span></dd></div>
        <div><dt>Per game</dt><dd>{r.errors_per_game.toFixed(1)} <span>blown</span></dd></div>
        <div><dt>Worst game</dt><dd>{r.worst_game.k} <span>{r.worst_game.away} @ {r.worst_game.home} {mdy(r.worst_game.date)}</span></dd></div>
        <div><dt>Best yr</dt><dd>{(best.rate * 100).toFixed(1)} <span>{seasonLabel(best.season)}</span></dd></div>
        <div><dt>Worst yr</dt><dd>{(worst.rate * 100).toFixed(1)} <span>{seasonLabel(worst.season)}</span></dd></div>
      </dl>
      <p className="mk-note">Each bar: share of late-game calls the league graded wrong that regular season. * season in progress.</p>
    </aside>
  );
}

function Report({ d }: { d: AllData }) {
  const reg = d.seasons.filter((r) => !r.playoff);
  const typical = [...reg].sort((a, b) => a.n - b.n)[Math.floor(reg.length / 2)].n;
  const done: SeasonRow[] = reg[reg.length - 1].n < typical * 0.6 ? reg.slice(0, -1) : reg;
  const first = done[0];
  const last = done[done.length - 1];
  const low = done.reduce((a, b) => (b.rate < a.rate ? b : a));
  const third = done[Math.min(3, done.length - 1)];
  // every claim below is checked against the data, so the wording holds as seasons are added
  const fast = first.rate - third.rate >= 0.5 * (first.rate - low.rate);
  const mid = done.slice(done.indexOf(third) + 1, done.indexOf(low));
  const band = mid.length >= 2 ? [Math.min(...mid.map((r) => r.rate)), Math.max(...mid.map((r) => r.rate))] : null;
  const shown = Number(last.errors_per_game.toFixed(1)); // the title agrees with the figure printed below
  return (
    <Story kicker="The trend" title={shown < 1 ? "Fewer than one blown call a game" : shown === 1 ? "About one blown call a game" : `${shown.toFixed(1)} blown calls a game`}
      figure={<Whistles rows={done} />}>
      <p>After every close game the league publishes a Last Two Minute report: each notable call in the final two minutes, graded right or wrong by its own officiating office.</p>
      <p>
        In {seasonLabel(first.season)} refs got <b>{pct(first.rate)}</b> of those calls wrong. {fast ? "Most of the improvement came fast" : "The improvement came slowly"}: by {seasonLabel(third.season)} it was {pct(third.rate)}.{" "}
        {low === third || done.indexOf(low) < done.indexOf(third)
          ? <>That is still the low.</>
          : band
            ? <>It then sat between {pct(band[0], 0)} and {pct(band[1], 0)} for {mid.length} seasons before dropping again, to an all-time low of <b>{pct(low.rate)}</b> in {seasonLabel(low.season)}.</>
            : <>The all-time low came in {seasonLabel(low.season)}: <b>{pct(low.rate)}</b>.</>}
      </p>
      <p>Counted per game, a close game went from {first.errors_per_game.toFixed(1)} blown calls to {last.errors_per_game.toFixed(1)}.</p>
    </Story>
  );
}

/** Blown calls per 10 close games, one whistle each, one row per season: a TV-infographic
 *  pictogram. Whistles pop in row by row, then a slow wave rocks along them. */
function Whistles({ rows }: { rows: SeasonRow[] }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const per10 = rows.map((r) => r.errors_per_game * 10);
  const most = Math.ceil(Math.max(...per10));
  return (
    <div ref={ref} className={`mk-wh${seen ? " in" : ""}`} style={{ "--cols": most } as CSSProperties}>
      <p className="mk-cols-head"><b>WHISTLES</b><span>Blown calls per 10 close games · regular season</span></p>
      <ol className="mk-wh-rows">
        {rows.map((r, ri) => {
          const v = per10[ri];
          return (
            <li key={r.season} className={ri === rows.length - 1 ? "last" : ""} aria-label={`${seasonLabel(r.season)}: ${v.toFixed(1)} blown calls per 10 close games`}>
              <span className="mk-wh-s">{seasonLabel(r.season)}</span>
              <span className="mk-wh-icons" aria-hidden>
                {Array.from({ length: Math.ceil(v) }, (_, k) => {
                  const part = Math.min(1, v - k);
                  return (
                    <i key={k} style={{ "--d": `${ri * 0.07 + k * 0.025}s`, "--w": `${k * 0.11 + ri * 0.05}s`, "--part": part } as CSSProperties}>
                      <WhistleIcon />
                    </i>
                  );
                })}
              </span>
              <span className="mk-wh-v">{v.toFixed(1)}</span>
            </li>
          );
        })}
      </ol>
      <p className="mk-cols-foot">Each whistle = one blown call · a part-whistle is a fraction</p>
    </div>
  );
}

/** A referee's whistle: round barrel, flat mouthpiece out the top, the air slot, and the
 *  ring for the lanyard. Drawn with hard edges so it reads as a 90s TV graphic. */
function WhistleIcon() {
  return (
    <svg viewBox="0 0 28 18" shapeRendering="crispEdges">
      <circle className="ring" cx="4.5" cy="10" r="2.6" />
      <g className="body">
        <circle cx="12" cy="11" r="6" />
        <rect x="12" y="5" width="15" height="6" />
      </g>
      <rect className="slot" x="14" y="5" width="4" height="2.5" />
      <rect className="shine" x="8" y="8" width="2" height="2" />
    </svg>
  );
}
