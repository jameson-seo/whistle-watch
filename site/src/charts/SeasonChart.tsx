import { useState } from "react";
import { num, pct, seasonLabel, type SeasonRow } from "../data";
import { Legend, scale, ticks, Tooltip, useWidth, type Tip } from "./core";

const H = 260;
const M = { top: 16, right: 96, bottom: 32, left: 44 };

/** Error rate by season: regular season as a line with its 95% band, playoffs as a second line. */
export function SeasonChart({ rows }: { rows: SeasonRow[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [tip, setTip] = useState<Tip | null>(null);
  const [hover, setHover] = useState<number | null>(null);

  const reg = rows.filter((r) => !r.playoff);
  const po = rows.filter((r) => r.playoff && r.n >= 200);
  const seasons = reg.map((r) => r.season);
  const s0 = seasons[0], s1 = seasons[seasons.length - 1];
  const yMax = Math.max(...rows.filter((r) => r.n >= 200).map((r) => r.hi)) * 1.05;

  const x = scale(s0, s1, M.left, width - M.right);
  const y = scale(0, yMax, H - M.bottom, M.top);
  const line = (rs: SeasonRow[]) => rs.map((r, i) => `${i ? "L" : "M"}${x(r.season)},${y(r.rate)}`).join("");
  const band =
    reg.map((r, i) => `${i ? "L" : "M"}${x(r.season)},${y(r.hi)}`).join("") +
    [...reg].reverse().map((r) => `L${x(r.season)},${y(r.lo)}`).join("") + "Z";

  const onMove = (e: React.MouseEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left + M.left;
    const s = Math.round(s0 + ((px - M.left) / (width - M.left - M.right)) * (s1 - s0));
    const season = Math.min(s1, Math.max(s0, s));
    const r = reg.find((d) => d.season === season)!;
    const p = po.find((d) => d.season === season);
    setHover(season);
    setTip({
      x: x(season),
      y: y(r.rate),
      content: (
        <>
          <strong>{seasonLabel(season)}{season === s1 ? " (so far)" : ""}</strong>
          <div className="tip-row"><i style={{ background: "var(--series-1)" }} />Regular season {pct(r.rate)}</div>
          <div className="tip-sub">{num(r.k)} errors in {num(r.n)} graded plays · {r.errors_per_game.toFixed(1)} per game</div>
          {p && <div className="tip-row"><i style={{ background: "var(--series-2)" }} />Playoffs {pct(p.rate)}</div>}
        </>
      ),
    });
  };

  const lastReg = reg[reg.length - 1];

  return (
    <div className="chart" ref={ref}>
      <Legend items={[{ label: "Regular season (95% band)", color: "var(--series-1)" }, { label: "Playoffs", color: "var(--series-2)" }]} />
      <svg width={width} height={H} role="img" aria-label="Line chart of referee error rate by season">
        {ticks(0, yMax, 4).map((t) => (
          <g key={t}>
            <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} className="grid" />
            <text x={M.left - 8} y={y(t)} className="axis" textAnchor="end" dominantBaseline="middle">{pct(t, 0)}</text>
          </g>
        ))}
        {seasons.filter((s) => width > 560 || s % 2 === 1).map((s) => (
          <text key={s} x={x(s)} y={H - M.bottom + 18} className="axis" textAnchor="middle">{`'${String(s).slice(2)}`}</text>
        ))}
        <line x1={M.left} x2={width - M.right} y1={y(0)} y2={y(0)} className="baseline" />
        <path d={band} fill="var(--series-1)" opacity={0.16} />
        <path d={line(po)} fill="none" stroke="var(--series-2)" strokeWidth={3} strokeLinejoin="round" />
        <path d={line(reg)} fill="none" stroke="var(--series-1)" strokeWidth={3.5} strokeLinejoin="round" />
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={H - M.bottom} className="crosshair" />}
        {[...reg.map((r) => ({ r, c: "var(--series-1)" })), ...po.map((r) => ({ r, c: "var(--series-2)" }))]
          .filter(({ r }) => r.season === hover || r === lastReg)
          .map(({ r, c }) => (
            <circle key={`${r.season}${r.playoff}`} cx={x(r.season)} cy={y(r.rate)} r={6} fill={c} stroke="var(--ink)" strokeWidth={2.5} />
          ))}
        <text x={x(lastReg.season) + 10} y={y(lastReg.rate)} className="end-label" dominantBaseline="middle">{pct(lastReg.rate)}</text>
        <rect x={M.left} y={M.top} width={Math.max(0, width - M.left - M.right)} height={H - M.top - M.bottom} fill="transparent"
          onMouseMove={onMove} onMouseLeave={() => { setTip(null); setHover(null); }} />
      </svg>
      <Tooltip tip={tip} width={width} />
    </div>
  );
}
