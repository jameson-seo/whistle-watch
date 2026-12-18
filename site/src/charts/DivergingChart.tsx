import { useState, type ReactNode } from "react";
import { hbarPath, scale, Tooltip, useWidth, type Tip } from "./core";

export interface DivRow {
  key: string;
  label: string;
  value: number;
  tip: ReactNode;
}

const ROW_DEFAULT = 18;
const BAR = 11;

/** Signed bars around zero: positive = blue arm, negative = red arm. */
export function DivergingChart({ rows, format, posLabel, negLabel, row = ROW_DEFAULT }: {
  /** Row height in px; pages shrink it so the chart fits the evidence monitor. */
  row?: number;
  rows: DivRow[];
  format: (v: number) => string;
  posLabel: string;
  negLabel: string;
}) {
  const ROW = row;
  const [ref, width] = useWidth<HTMLDivElement>();
  const [tip, setTip] = useState<Tip | null>(null);
  const top = 24;
  const H = top + rows.length * ROW + 6;
  const m = Math.max(...rows.map((r) => Math.abs(r.value)));
  const x = scale(-m, m, 44, width - 44);

  return (
    <div className="chart" ref={ref}>
      <svg width={width} height={H} role="img" aria-label="Diverging bar chart">
        <text x={x(0) - 8} y={12} className="axis" textAnchor="end">← {negLabel}</text>
        <text x={x(0) + 8} y={12} className="axis">{posLabel} →</text>
        {rows.map((r, i) => {
          const yy = top + i * ROW + (ROW - BAR) / 2;
          const pos = r.value >= 0;
          return (
            <g key={r.key}
              onMouseMove={(e) => {
                const box = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                setTip({ x: e.clientX - box.left, y: e.clientY - box.top, content: r.tip });
              }}
              onMouseLeave={() => setTip(null)}>
              <rect x={0} y={top + i * ROW} width={width} height={ROW} fill="transparent" />
              <path className={`mark ${pos ? "pos" : "neg"}`} style={{ animationDelay: `${i * 15}ms` }} d={hbarPath(x(0), x(r.value), yy, BAR)} fill={pos ? "var(--div-pos)" : "var(--div-neg)"} />
              <text x={pos ? x(0) - 6 : x(0) + 6} y={yy + BAR / 2} className="row-label small" textAnchor={pos ? "end" : "start"} dominantBaseline="middle">{r.label}</text>
              <text x={x(r.value) + (pos ? 5 : -5)} y={yy + BAR / 2} className="value-label small" textAnchor={pos ? "start" : "end"} dominantBaseline="middle">{format(r.value)}</text>
            </g>
          );
        })}
        <line x1={x(0)} x2={x(0)} y1={top - 2} y2={H} className="baseline" />
      </svg>
      <Tooltip tip={tip} width={width} />
    </div>
  );
}
