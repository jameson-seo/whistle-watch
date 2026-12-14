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
