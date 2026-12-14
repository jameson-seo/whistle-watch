// Court-line art: an NBA half court drawn to scale (50 ft wide, 47 ft deep; 1 unit = 1 ft).
// Purely decorative, so it is hidden from assistive tech.
export function CourtLines({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="-1 -1 52 49" aria-hidden fill="none" preserveAspectRatio="xMidYMid slice">
      <g stroke="currentColor" strokeWidth={0.18}>
        <rect x={0} y={0} width={50} height={47} />
        {/* lane, free-throw circle */}
        <rect x={17} y={0} width={16} height={19} />
        <circle cx={25} cy={19} r={6} />
        {/* three-point line: corners at 3 ft from sidelines, 23.75 ft arc */}
        <path d="M3 0 V14 A23.75 23.75 0 0 0 47 14 V0" />
        {/* restricted area, backboard, rim */}
        <path d="M21 4 V5.25 A4 4 0 0 0 29 5.25 V4" />
        <line x1={22} y1={4} x2={28} y2={4} />
        <circle cx={25} cy={5.25} r={0.75} />
        {/* center circle at half court */}
        <path d="M19 47 A6 6 0 0 1 31 47" />
        <path d="M23 47 A2 2 0 0 1 27 47" />
        {/* lane hash marks */}
        {[7, 8, 11, 14].map((y) => (
          <g key={y}><line x1={16.3} y1={y} x2={17} y2={y} /><line x1={33} y1={y} x2={33.7} y2={y} /></g>
        ))}
      </g>
    </svg>
  );
}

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
