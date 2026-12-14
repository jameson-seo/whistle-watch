import { useState, type ReactNode } from "react";
import { scale, ticks, Tooltip, useWidth, type Tip } from "./core";

export interface IntervalRow {
  key: string;
  label: string;
  value: number;
  lo: number;
  hi: number;
  tip: ReactNode;
  highlight?: boolean;
  /** optional unshrunk estimate, drawn as a hollow dot */
  raw?: number;
}

/**
 * Point estimate + interval per row, against a dashed reference line
 * (e.g. 50% home share, odds ratio 1). Used for the bias tests and, in a
 * compact form, for every referee.
 */
export function IntervalChart({ rows, reference, referenceLabel, format, domain, labelWidth = 200, rowHeight = 34, showLabels = true, log = false }: {
  rows: IntervalRow[];
  reference: number;
  referenceLabel: string;
  format: (v: number) => string;
  domain: [number, number];
  labelWidth?: number;
  rowHeight?: number;
  showLabels?: boolean;
  log?: boolean;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [tip, setTip] = useState<Tip | null>(null);
  const lw = showLabels ? (width < 480 ? Math.min(labelWidth, 140) : labelWidth) : 12;
  const top = 26;
  const H = top + rows.length * rowHeight + 22;
  const t = log ? Math.log : (v: number) => v;
  const xs = scale(t(domain[0]), t(domain[1]), lw, width - 24);
  const x = (v: number) => xs(t(v));
  const tickVals = log ? [0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.5].filter((v) => v >= domain[0] && v <= domain[1]) : ticks(domain[0], domain[1], width < 480 ? 3 : 5);
  const dot = rowHeight >= 20 ? 6.5 : 3;

  return (
    <div className="chart" ref={ref}>
      <svg width={width} height={H} role="img" aria-label={`Estimates with intervals, reference at ${format(reference)}`}>
        {tickVals.map((v) => (
          <g key={v}>
            <line x1={x(v)} x2={x(v)} y1={top - 4} y2={H - 22} className="grid" />
            <text x={x(v)} y={H - 6} className="axis" textAnchor="middle">{format(v)}</text>
          </g>
        ))}
        <line x1={x(reference)} x2={x(reference)} y1={top - 8} y2={H - 22} className="reference" />
        <text x={x(reference)} y={top - 12} className="ref-label" textAnchor="middle">{referenceLabel}</text>
        {rows.map((r, i) => {
          const cy = top + i * rowHeight + rowHeight / 2;
          return (
            <g key={r.key}
              onMouseMove={(e) => {
                const box = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                setTip({ x: e.clientX - box.left, y: e.clientY - box.top, content: r.tip });
              }}
              onMouseLeave={() => setTip(null)}>
              <rect x={0} y={cy - rowHeight / 2} width={width} height={rowHeight} fill="transparent" />
              {showLabels && <text x={lw - 12} y={cy} className="row-label" textAnchor="end" dominantBaseline="middle">{r.label}</text>}
              <line x1={x(Math.max(r.lo, domain[0]))} x2={x(Math.min(r.hi, domain[1]))} y1={cy} y2={cy}
                stroke={r.highlight ? "var(--series-2)" : "var(--series-1)"} strokeWidth={rowHeight >= 20 ? 4 : 1} strokeLinecap="round" opacity={rowHeight >= 20 ? 0.45 : 0.3} />
              {r.raw !== undefined && (
                <circle cx={x(Math.min(Math.max(r.raw, domain[0]), domain[1]))} cy={cy} r={2.5} fill="none" stroke="var(--text-secondary)" strokeWidth={1} />
              )}
              <circle cx={x(r.value)} cy={cy} r={r.highlight && rowHeight < 20 ? 4.5 : dot} fill={r.highlight ? "var(--series-2)" : "var(--series-1)"} stroke={rowHeight >= 20 ? "var(--ink)" : "var(--surface-1)"} strokeWidth={rowHeight >= 20 ? 2 : 1.5} />
            </g>
          );
        })}
      </svg>
      <Tooltip tip={tip} width={width} />
    </div>
  );
}
