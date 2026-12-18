import { useEffect, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Broadcast, useRoll, useSize } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, seasonLabel } from "../data";

/** CH 01, Market watch: the error rate as a stock, "The Whistle Index". The line draws
 *  itself like the day's market close; drag across it (or use the arrow keys on it) and
 *  the quote board rolls to that season. Down is good. */
export function Accuracy() {
  const d = useD();
  const rows = d.seasons.filter((s) => !s.playoff);
  // the season under way has far fewer graded calls than a full one; it's drawn dashed
  const typical = [...rows].sort((a, b) => a.n - b.n)[Math.floor(rows.length / 2)].n;
  const live = rows[rows.length - 1].n < typical * 0.6;
  const done = live ? rows.slice(0, -1) : rows;
  const openRow = rows[0];
  const lastFull = done[done.length - 1];
  const end = rows.indexOf(lastFull);
  // on air, the index "trades" from the first season to the latest, drawing the line as it goes;
  // touching the chart takes over
  const [at, setAtRaw] = useState(0);
  const [seen, setSeen] = useState(0);
  const [running, setRunning] = useState(true);
  const setAt = (f: number | ((i: number) => number)) => {
    setRunning(false);
    setSeen(rows.length - 1);
    setAtRaw(f);
  };
  useEffect(() => {
    if (!running) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm) { setAtRaw(end); setSeen(rows.length - 1); setRunning(false); return; }
    let i = 0;
    let id = 0;
    const step = () => {
      i += 1;
      setAtRaw(i);
      setSeen(i);
      if (i < end) id = window.setTimeout(step, 230);
      else id = window.setTimeout(() => { setSeen(rows.length - 1); setRunning(false); }, 400);
    };
    id = window.setTimeout(step, 700);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const sel = rows[at];
  const prev = rows[at - 1];
  const low = done.reduce((a, b) => (b.rate < a.rate ? b : a));
  const since = 1 - lastFull.rate / openRow.rate;
  const better = lastFull.rate < openRow.rate;

  const rate = useRoll(sel.rate * 100, running ? 220 : 500);
  const change = prev ? (sel.rate - prev.rate) * 100 : 0;

  const [box, { w: W, h: H }] = useSize<HTMLDivElement>();
  const L = 16, R = 64, T = 22, B = 34;
  const max = Math.ceil(Math.max(...rows.map((r) => r.hi)) * 100 / 2) * 2 / 100;
  const x = (i: number) => L + (i / (rows.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const solid = rows.slice(0, rows.indexOf(lastFull) + 1);
  const line = solid.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(r.rate).toFixed(1)}`).join("");
  const tail = rows.slice(rows.indexOf(lastFull)).map((r, j) => `${j ? "L" : "M"}${x(rows.indexOf(lastFull) + j).toFixed(1)},${y(r.rate).toFixed(1)}`).join("");
  const area = `${line}L${x(solid.length - 1)},${H - B}L${x(0)},${H - B}Z`;
  const ticks = Array.from({ length: Math.round(max * 100 / 2) + 1 }, (_, k) => k * 2);

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const rc = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rc.left;
    const i = Math.round(((px - L) / (W - L - R)) * (rows.length - 1));
    setAt(Math.max(0, Math.min(rows.length - 1, i)));
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
    if (e.key === "ArrowRight") { e.preventDefault(); setAt((i) => Math.min(rows.length - 1, i + 1)); }
  };
  const partial = sel.season > lastFull.season;

  return (
    <Broadcast
      title={better ? "Refs are getting better" : "Refs are getting worse"}
      dek="The Whistle Index: the share of late-game calls the league grades wrong. Lower is better."
      crawl={[
        ...done.map((r, i) => `WHX ${seasonLabel(r.season)} ${(r.rate * 100).toFixed(1)}% ${i ? (r.rate < done[i - 1].rate ? "▼" : "▲") : ""}`),
        `${better ? "DOWN" : "UP"} ${Math.abs(since * 100).toFixed(0)}% SINCE ${seasonLabel(openRow.season)}`,
        `ALL-TIME LOW ${(low.rate * 100).toFixed(1)}% IN ${seasonLabel(low.season)}`,
      ]}
    >
      <div className="mk">
        <section className={`mk-chart bc-panel${running ? " running" : ""}`} aria-label="The Whistle Index by season">
          <header className="mk-bar">
            <b>WHX</b> The Whistle Index <span>Regular season · % of graded calls wrong</span>
          </header>
          <div className="mk-plot" ref={box}>
          {W > 0 && <svg width={W} height={H} role="slider" tabIndex={0}
            aria-label="Season" aria-valuemin={0} aria-valuemax={rows.length - 1} aria-valuenow={at} aria-valuetext={`${seasonLabel(sel.season)}: ${(sel.rate * 100).toFixed(1)}%`}
            onPointerMove={pick} onPointerDown={pick} onKeyDown={key}>
            <defs>
              <clipPath id="mk-clip"><rect x={0} y={0} height={H} width={x(seen) + 10} /></clipPath>
              <linearGradient id="mk-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ffe100" stopOpacity="0.35" />
                <stop offset="1" stopColor="#ffe100" stopOpacity="0" />
              </linearGradient>
            </defs>
            {ticks.map((t) => (
              <g key={t} className="mk-grid">
                <line x1={L} x2={W - R} y1={y(t / 100)} y2={y(t / 100)} />
                <text x={W - R + 10} y={y(t / 100) + 6}>{t}%</text>
              </g>
            ))}
            {rows.map((r, i) => (
              <text key={r.season} className={`mk-x${i === at ? " on" : ""}`} x={x(i)} y={H - 8} textAnchor="middle">'{String(r.season).slice(2)}</text>
            ))}
            <g clipPath="url(#mk-clip)">
              <path className="mk-area" d={area} fill="url(#mk-fill)" />
              <path className="mk-line" d={line} />
              <path className="mk-tail" d={tail} />
            </g>
            <line className="mk-cursor" x1={x(at)} x2={x(at)} y1={T - 10} y2={H - B} />
            <circle className="mk-dot" cx={x(at)} cy={y(sel.rate)} r={8} />
            <g className="mk-tag" transform={`translate(${Math.min(Math.max(x(at), L + 46), W - R - 46)},${y(sel.rate) - 22})`}>
              <rect x={-44} y={-16} width={88} height={24} />
              <text y={3} textAnchor="middle">{seasonLabel(sel.season)}</text>
            </g>
          </svg>}
          </div>
          <p className="mk-hint">◄ Drag across the chart to pick a season ►</p>
        </section>

        <aside className="mk-quote bc-glass" aria-live="polite">
          <p className="mk-sym">WHX <span>{seasonLabel(sel.season)}{partial ? " · so far" : ""}</span></p>
          <p className="mk-price">{rate.toFixed(1)}<small>%</small></p>
          {prev ? (
            <p className={`mk-chg ${change <= 0 ? "down" : "up"}`}>
              {change <= 0 ? "▼" : "▲"} {Math.abs(change).toFixed(1)} pts <span>vs {seasonLabel(prev.season)}</span>
            </p>
          ) : <p className="mk-chg flat">Opening bell</p>}
          <dl className="mk-rows">
            <div><dt>Opened</dt><dd>{(openRow.rate * 100).toFixed(1)}% <span>{seasonLabel(openRow.season)}</span></dd></div>
            <div><dt>All-time low</dt><dd>{(low.rate * 100).toFixed(1)}% <span>{seasonLabel(low.season)}</span></dd></div>
            <div><dt>Calls graded</dt><dd>{num(sel.n)}</dd></div>
            <div><dt>Graded wrong</dt><dd>{num(sel.k)}</dd></div>
          </dl>
          <p className="mk-since">{better ? "▼" : "▲"} {Math.abs(since * 100).toFixed(0)}% since {seasonLabel(openRow.season)}</p>
        </aside>
      </div>
    </Broadcast>
  );
}
