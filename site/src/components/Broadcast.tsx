import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { CHANNELS, ORDER, pad } from "../channels";
import "../home/home.css";
import "./broadcast.css";
import { useChannel } from "./ChannelChange";

/** Every inner page airs inside the same TV picture as the homepage forecast: the
 *  swooshing backdrop, the big yellow headline, the crawl with its red tag, the VCR
 *  on-screen display, the scanlines with the tracking band rolling down, the small jitter
 *  and a tape glitch whenever the picture changes. Only the segment in the middle differs.
 *  Segments call useGlitch() to flash the tape glitch when they change what's on screen. */

const GlitchCtx = createContext<() => void>(() => {});
export const useGlitch = () => useContext(GlitchCtx);

export function Broadcast({ title, kicker, dek, crawl, osd, className = "", children }: {
  /** The headline: the finding, in a few words. */
  title: ReactNode;
  /** Small white line above the headline; defaults to the segment's name. */
  kicker?: ReactNode;
  /** One sentence beside the headline, at most. */
  dek?: ReactNode;
  /** Lines for the crawl along the bottom. */
  crawl: string[];
  /** Top-right on-screen display; defaults to PLAY and the tape counter. */
  osd?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const path = pathname.replace(/^\//, "");
  const i = ORDER.indexOf(path);
  const here = CHANNELS[i];
  const next = CHANNELS[i + 1];
  const go = useChannel();
  const [glitch, setGlitch] = useState(0);
  const glitchNow = useCallback(() => setGlitch((g) => g + 1), []);
  const minute = useRef(String(new Date().getMinutes()).padStart(2, "0"));
  const line = crawl.join("   ***   ").toUpperCase();

  return (
    <GlitchCtx.Provider value={glitchNow}>
      <div className={`rt bc ${className}`}>
        <div className="rt-screen">
          <div className="rt-backdrop" aria-hidden><i /><i /><i /></div>

          <div className="bc-grid">
            <header className="rt-title bc-title">
              <h1><span>{kicker ?? here?.show}</span> {title}</h1>
              {dek && <p>{dek}</p>}
            </header>
            <main className="bc-stage" id="content">{children}</main>
          </div>

          <div className="rt-bottom">
            <button className="rt-go" onClick={() => go(next ? `/${next.path}` : "/")}>
              {next ? <>Up next: {next.nav} ►</> : <>Back to the forecast ►</>}
            </button>
            <div className="rt-crawl">
              <span className="tag">{here?.show ?? "Whistle watch"}</span>
              <div className="mask"><div className="roll" style={{ animationDuration: `${Math.max(36, line.length / 9)}s` }}>{line}</div></div>
            </div>
          </div>

          <p className="rt-osd" aria-hidden>
            {osd ?? <>PLAY ►<br /><span>SP 0:{minute.current}:14</span></>}
            <br /><span>CH {pad(i + 1)}</span>
          </p>
          <p className="rt-legal">DATA: NBA LAST TWO MINUTE REPORTS · CH 7 IS FICTIONAL · NOT NBA-AFFILIATED</p>
          <div className="rt-fx" aria-hidden><i className="track" />{glitch > 0 && <i key={glitch} className="switch" />}</div>
        </div>
      </div>
    </GlitchCtx.Provider>
  );
}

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
