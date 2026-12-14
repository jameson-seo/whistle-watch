/** Small whistle glyph for the wordmark. */
export function Mark() {
  return (
    <svg className="mark-icon" viewBox="0 0 32 32" aria-hidden>
      <circle cx="13" cy="18" r="9" fill="var(--amber)" />
      <rect x="13" y="9" width="16" height="7" rx="1.5" fill="var(--amber)" />
      <circle cx="13" cy="18" r="3.2" fill="var(--bg)" />
    </svg>
  );
}

export function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg className="chev" viewBox="0 0 16 16" aria-hidden>
      <path d={dir === "left" ? "M10 3 5 8l5 5" : "M6 3l5 5-5 5"} fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

/** A full NBA court drawn to scale (94 × 50 ft, 1 unit = 1 ft). Decorative only. */
export function FullCourt({ className = "", children }: { className?: string; children?: React.ReactNode }) {
  const half = (
    <>
      <rect x={0} y={17} width={19} height={16} />
      <circle cx={19} cy={25} r={6} />
      <path d="M0 3 H14 A23.75 23.75 0 0 1 14 47 H0" />
      <path d="M4 21 H5.25 A4 4 0 0 1 5.25 29 H4" />
      <line x1={4} y1={22} x2={4} y2={28} />
      <circle cx={5.25} cy={25} r={0.75} />
      {[7, 8, 11, 14].map((x) => (
        <g key={x}><line x1={x} y1={16.3} x2={x} y2={17} /><line x1={x} y1={33} x2={x} y2={33.7} /></g>
      ))}
    </>
  );
  return (
    <svg className={className} viewBox="-1 -1 96 52" aria-hidden fill="none">
      <g className="court-lines" stroke="currentColor" strokeWidth={0.16}>
        <rect x={0} y={0} width={94} height={50} />
        <line x1={47} y1={0} x2={47} y2={50} />
        <circle cx={47} cy={25} r={6} />
        <circle cx={47} cy={25} r={2} />
        {half}
        <g transform="translate(94 0) scale(-1 1)">{half}</g>
      </g>
      {children}
    </svg>
  );
}
