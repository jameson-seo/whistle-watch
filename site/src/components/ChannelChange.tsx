import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CHANNELS as NAV, EXTRAS } from "../channels";
import { ChannelCtx } from "./hooks";

/** Changing pages is a quick VHS flicker, kept short because it plays on every page: a few
 *  frames of tape static and tracking lines, a hard cut, a few frames of static off the new
 *  page, and the channel number blinking in the corner in the homepage's white VCR type.
 *  Internal links ("#/…") are caught here so every way of moving (guide, next-on, Full
 *  report, arrow keys) gets the same switch; browser back and forward get the second half.
 */
const OUT_MS = 140;
const IN_MS = 700; // static clears in 160ms; the corner number blinks off by 700ms

type Phase = "idle" | "out" | "in";

const pad = (n: number) => String(n).padStart(2, "0");
function channelOf(path: string) {
  const p = path.replace(/^\//, "");
  const x = EXTRAS.find((e) => e.path === p);
  if (x) return { n: "INFO", name: x.nav };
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
      // oxlint-disable-next-line react/set-state-in-effect -- the URL changed outside React (back / forward): start the channel-number animation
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
    <ChannelCtx.Provider value={change}>
      {children}
      {phase !== "idle" && (
        <div className={`ch ch-${phase}`} aria-hidden>
          <i className="ch-snow" />
          <i className="ch-track" />
          {tag.n !== "00" && <p className="ch-osd">{tag.n === "INFO" ? "INFO" : `CH ${tag.n}`}</p>}{/* the homepage has its own PLAY ► there */}
        </div>
      )}
    </ChannelCtx.Provider>
  );
}
