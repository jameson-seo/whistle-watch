import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { AllData } from "../data";

/** Shared hooks and contexts. They live apart from the components so each component file
 *  exports only components (which keeps hot reload working while developing). */

/** Flash a tape glitch when a segment changes what's on screen (provided by Broadcast). */
export const GlitchCtx = createContext<() => void>(() => {});
export const useGlitch = () => useContext(GlitchCtx);

/** Go to another page with the channel-change flicker (provided by ChannelChange). */
export const ChannelCtx = createContext<(to: string) => void>(() => {});
export const useChannel = () => useContext(ChannelCtx);

/** The site's data, loaded once by the Shell around every inner page. */
export const DataCtx = createContext<AllData | null>(null);
export const useD = () => useContext(DataCtx)!;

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

/** A number that rolls from where it was to where it's going, like a station graphic.
 *  Reduced motion: it just shows the value. */
export function useRoll(target: number, ms = 900) {
  const [calm] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [v, setV] = useState(target);
  const from = useRef(target);
  const first = useRef(true);
  useEffect(() => {
    const start = first.current ? 0 : from.current;
    first.current = false;
    if (calm) { from.current = target; return; }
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
  }, [target, ms, calm]);
  return calm ? target : v;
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
