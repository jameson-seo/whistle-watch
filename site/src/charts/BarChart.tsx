import { useState, type ReactNode } from "react";
import { hbarPath, scale, ticks, Tooltip, useWidth, type Tip } from "./core";

export interface BarRow {
  key: string;
  label: string;
  value: number;
  tip: ReactNode;
  muted?: boolean;
}

const ROW_DEFAULT = 28;
const BAR = 16;

/** Horizontal bars from a zero baseline, value at the tip. Single series. */
export function BarChart({ rows, format, labelWidth = 170, max, row = ROW_DEFAULT }: {
  /** Row height in px; pages shrink it so the chart fits the evidence monitor. */
  row?: number;
  rows: BarRow[];
  format: (v: number) => string;
  labelWidth?: number;
  max?: number;
}) {
  const ROW = row;
  const [ref, width] = useWidth<HTMLDivElement>();
  const [tip, setTip] = useState<Tip | null>(null);
  const lw = width < 480 ? Math.min(labelWidth, 120) : labelWidth;
  const right = 56;
  const top = 22;
  const H = top + rows.length * ROW + 4;
  const vmax = max ?? Math.max(...rows.map((r) => r.value));
  const x = scale(0, vmax, lw, width - right);

  return (
    <div className="chart" ref={ref}>
      <svg width={width} height={H} role="img" aria-label="Bar chart">
        {ticks(0, vmax, width < 480 ? 3 : 5).map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={top - 4} y2={H} className="grid" />
            <text x={x(t)} y={top - 10} className="axis" textAnchor="middle">{format(t)}</text>
          </g>
        ))}
        <line x1={x(0)} x2={x(0)} y1={top - 4} y2={H} className="baseline" />
        {rows.map((r, i) => {
          const yy = top + i * ROW + (ROW - BAR) / 2;
          return (
            <g key={r.key}
              onMouseMove={(e) => {
                const box = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                setTip({ x: e.clientX - box.left, y: e.clientY - box.top, content: r.tip });
              }}
              onMouseLeave={() => setTip(null)}>
              <rect x={0} y={top + i * ROW} width={width} height={ROW} fill="transparent" />
              <text x={lw - 10} y={yy + BAR / 2} className="row-label" textAnchor="end" dominantBaseline="middle">{r.label}</text>
              <path className="mark pos" style={{ animationDelay: `${i * 25}ms` }} d={hbarPath(x(0), x(r.value), yy, BAR)} fill={r.muted ? "var(--series-2)" : "var(--series-1)"} />
              <text x={x(r.value) + 6} y={yy + BAR / 2} className="value-label" dominantBaseline="middle">{format(r.value)}</text>
            </g>
          );
        })}
      </svg>
      <Tooltip tip={tip} width={width} />
    </div>
  );
}
