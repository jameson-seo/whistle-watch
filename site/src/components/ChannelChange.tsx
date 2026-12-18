import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { NAV } from "../claims";

/** Changing pages is a 90s local-news segment bumper: a diagonal blue band edged in yellow
 *  and red sweeps across, the round "7" station logo flips in over an "Up next" bar naming the
 *  channel, then the band sweeps off to the right onto the new page. Internal links ("#/…") are caught here so every way of
 *  moving (guide, next-on, Full report, arrow keys) gets the same switch; browser back and
 *  forward get the second half only. */

const OUT_MS = 380;
const IN_MS = 860; // logo flip, a short hold, then the band sweeps off

type Phase = "idle" | "out" | "in";
const Ctx = createContext<(to: string) => void>(() => {});
export const useChannel = () => useContext(Ctx);

const pad = (n: number) => String(n).padStart(2, "0");
function channelOf(path: string) {
  const p = path.replace(/^\//, "");
  const i = NAV.findIndex((n) => n.path === p);
  return i < 0 ? { n: "00", name: "Extended forecast" } : { n: pad(i + 1), name: NAV[i].nav };
}
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function ChannelChange({ children }: { children: ReactNode }) {
  const go = useNavigate();
  const { pathname } = useLocation();
  const [phase, setPhase] = useState<Phase>("idle");
  const [tag, setTag] = useState(() => channelOf(pathname));
  const busy = useRef(false);
  const ours = useRef(false); // the path change came from change(), not the back button
  const timer = useRef<number>(0);

  const change = useCallback(
    (to: string) => {
      const path = to.split("?")[0] || "/";
      if (busy.current) return;
      if (path === pathname || calm()) return go(to);
      busy.current = true;
      setTag(channelOf(path));
      setPhase("out");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        ours.current = true;
        go(to);
      }, OUT_MS);
    },
    [go, pathname],
  );

  // every path change (ours or history) ends with the picture opening back up
  const last = useRef(pathname);
  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    window.scrollTo(0, 0);
    if (!ours.current) {
      if (calm()) return;
      setTag(channelOf(pathname));
    }
    ours.current = false;
    busy.current = false; // the next switch may start while the number is still up
    setPhase("in");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setPhase("idle");
    }, IN_MS);
  }, [pathname]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // catch plain clicks on internal links
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest?.("a");
      const href = a?.getAttribute("href");
      if (!a || !href?.startsWith("#/") || a.target) return;
      e.preventDefault();
      change(href.slice(1));
    };
    // capture phase, so this runs before react-router's own Link handler (which skips prevented clicks)
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [change]);

  return (
    <Ctx.Provider value={change}>
      {children}
      {phase !== "idle" && (
        <div className={`ch ch-${phase}`} aria-hidden>
          <div className="ch-band">
            <div className="ch-card">
              <b className="ch-logo">7</b>
              <p className="ch-name">Whistle<br />Watch</p>
              <p className="ch-next">
                <span>Up next</span>
                CH {tag.n} · {tag.name}
              </p>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
