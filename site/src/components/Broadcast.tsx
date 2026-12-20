import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { CHANNELS, ORDER, SUBS, chNum, pad } from "../channels";
import "./broadcast.css";
import { useChannel } from "./ChannelChange";

/** An inner channel: one segment of the Channel 7 show. The top is the segment itself (a
 *  headline that states the finding and an interactive graphic, one screen tall); below it
 *  the page scrolls into the written report: numbers, what they mean, a second graphic and
 *  how it was checked. Segments call useGlitch() to flash a tape glitch when they change
 *  what's on screen. */

const GlitchCtx = createContext<() => void>(() => {});
export const useGlitch = () => useContext(GlitchCtx);

export function Broadcast({ title, kicker, dek, report, head = true, className = "", children }: {
  /** The headline: the finding, in a few words. Optional: some segments let the graphic speak. */
  title?: ReactNode;
  /** Small line above the headline; defaults to the segment's name. */
  kicker?: ReactNode;
  /** One sentence beside the headline: what the graphic shows. */
  dek?: ReactNode;
  /** false: the segment draws its own title, so pages don't all open the same way. */
  head?: boolean;
  /** The written report below the segment. */
  report?: ReactNode;
  className?: string;
  /** The segment's interactive graphic. */
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const path = pathname.replace(/^\//, "");
  const sub = SUBS.find((s) => s.path === path);
  const i = sub ? ORDER.length : ORDER.indexOf(path); // a sub-channel ends the run, after its parent
  const here = sub ?? CHANNELS[i];
  const [glitch, setGlitch] = useState(0);
  const glitchNow = useCallback(() => setGlitch((g) => g + 1), []);
  const reportRef = useRef<HTMLDivElement>(null);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <GlitchCtx.Provider value={glitchNow}>
      <div className={`bc ${className}`}>
        <div className="bc-backdrop" aria-hidden><i /><i /><i /></div>

        <section className={`bc-hero${title ? "" : " no-h1"}${head ? "" : " no-head"}`}>
          {head && (
            <header className="bc-title">
              <p className="bc-kicker"><b>CH {chNum(path)}</b>{kicker ?? here?.show}</p>
              {title && <h1>{title}</h1>}
              {dek && <p className="bc-dek">{dek}</p>}
            </header>
          )}
          <main className="bc-stage" id="content">{children}</main>
          {report && (
            <button className="bc-more" onClick={() => reportRef.current?.scrollIntoView({ behavior: "smooth" })}>
              <span>▼</span> Scroll for the story
            </button>
          )}
        </section>

        {report && <div className="bc-report" ref={reportRef}>{report}</div>}
        <NextUp at={i} />

        <div className="bc-fx" aria-hidden>{glitch > 0 && <i key={glitch} className="switch" />}</div>
      </div>
    </GlitchCtx.Provider>
  );
}

/** The end of every page: the next segment, like a "coming up next" card, and the small print. */
function NextUp({ at }: { at: number }) {
  const go = useChannel();
  // a channel with a sub-channel hands over to it (CH 07 -> 07.2) before the run loops home
  const child = SUBS.find((s) => s.parent === CHANNELS[at]?.path);
  const next = child ?? CHANNELS[at + 1];
  const nextN = child ? child.n : pad(at + 2);
  const prev = at > 0 ? CHANNELS[at - 1] : null;
  return (
    <footer className="bc-next">
      <Reveal className="bc-next-card bc-glass">
        <i className="bc-next-scan" aria-hidden />
        <p className="bc-next-k"><span className="bc-onair" aria-hidden /> Coming up on Channel 7</p>
        {next ? (
          <>
            <h2><b>CH {nextN}</b> {next.show}</h2>
            <p className="bc-next-what">{next.what}</p>
          </>
        ) : (
          <>
            <h2><b>CH 00</b> The extended forecast</h2>
            <p className="bc-next-what">Back to this week's blown calls, day by day.</p>
          </>
        )}
        <div className="bc-next-btns">
          <button className="bb" onClick={() => go(prev ? `/${prev.path}` : "/")}>◄ {prev ? prev.nav : "Forecast"}</button>
          <button className="bb red bc-watch" onClick={() => go(next ? `/${next.path}` : "/")}>Watch ►</button>
        </div>
      </Reveal>
      <p className="bc-legal">Data: NBA Last Two Minute reports · Channel 7 is fictional · Not affiliated with the NBA</p>
    </footer>
  );
}

/* ------------------------------------------------------------------ report pieces */

/** True once the element has scrolled into view (and stays true). */
export function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, seen] as const;
}

/** A block that slides up into place the first time it scrolls into view. */
export function Reveal({ className = "", children, as = "div" }: { className?: string; children: ReactNode; as?: "div" | "section" }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const Tag = as;
  return <Tag ref={ref} className={`rv${seen ? " in" : ""} ${className}`}>{children}</Tag>;
}

export type StatItem = { value: number; format: (v: number) => string; label: string; note?: string };

/** A row of big numbers; each rolls up when the row scrolls into view. */
export function Stats({ items }: { items: StatItem[] }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={`bc-stats rv${seen ? " in" : ""}`}>
      {items.map((s) => <Stat key={s.label} s={s} on={seen} />)}
    </div>
  );
}
function Stat({ s, on }: { s: StatItem; on: boolean }) {
  const v = useRoll(on ? s.value : 0, 1000);
  return (
    <div className="bc-stat bc-glass">
      <p className="bc-stat-n">{s.format(v)}</p>
      <p className="bc-stat-l">{s.label}</p>
      {s.note && <p className="bc-stat-note">{s.note}</p>}
    </div>
  );
}

/** One part of the report: a label, a headline, the words, and a graphic beside them. */
export function Story({ kicker, title, figure, children, flip }: { kicker: string; title: ReactNode; figure?: ReactNode; children: ReactNode; flip?: boolean }) {
  return (
    <Reveal as="section" className={`bc-story${figure ? "" : " solo"}${flip ? " flip" : ""}`}>
      <div className="bc-words">
        <p className="bc-story-k">{kicker}</p>
        <h2>{title}</h2>
        {children}
      </div>
      {figure && <div className="bc-figure bc-panel">{figure}</div>}
    </Reveal>
  );
}

/** "How we checked" and "Keep in mind", side by side. */
export function Checked({ how, limits }: { how: ReactNode; limits: ReactNode[] }) {
  return (
    <Reveal as="section" className="bc-checked">
      <div className="bc-panel bc-how">
        <p className="bc-strip"><b>How we checked</b></p>
        <div className="bc-how-body">{how}</div>
      </div>
      <div className="bc-panel bc-limits">
        <p className="bc-strip"><b>Keep in mind</b></p>
        <ul>{limits.map((l, i) => <li key={i}>{l}</li>)}</ul>
      </div>
    </Reveal>
  );
}

/** Simple labelled bars for the report graphics; they grow in when scrolled to. */
export function Bars({ rows, max, format, unit, title }: {
  rows: { label: ReactNode; value: number; hot?: boolean; tone?: "a" | "b"; note?: ReactNode }[];
  max?: number;
  format: (v: number) => string;
  unit?: string;
  title?: ReactNode;
}) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const m = max ?? Math.max(...rows.map((r) => r.value));
  return (
    <div ref={ref} className={`bc-bars${seen ? " in" : ""}`}>
      {title && <p className="bc-strip"><b>{title}</b>{unit && <span>{unit}</span>}</p>}
      <div className="bc-bars-rows">
        {rows.map((r, i) => (
          <div key={i} className={`bc-bar${r.hot ? " hot" : ""}${r.tone ? " " + r.tone : ""}`}>
            <p className="bc-bar-l">{r.label}</p>
            <div className="bc-bar-t"><span style={{ width: seen ? `${(r.value / m) * 100}%` : 0, transitionDelay: `${i * 70}ms` }} /></div>
            <p className="bc-bar-v">{format(r.value)}{r.note && <em>{r.note}</em>}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ hooks */

/** A number that rolls from where it was to where it's going, like a station graphic.
 *  Reduced motion: it just shows the value. */
export function useRoll(target: number, ms = 900) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  const first = useRef(true);
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = first.current ? 0 : from.current;
    first.current = false;
    if (calm) { setV(target); from.current = target; return; }
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      const x = start + (target - start) * e;
      setV(x);
      from.current = x;
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

/** The pixel size of a box, so SVG graphics draw at real size instead of stretching. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}
