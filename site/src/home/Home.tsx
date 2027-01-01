// Homepage: a late-90s local-news "extended forecast", played off a worn tape. The seven days
// are the latest seven days with graded games (nights off are skipped), so it moves forward with
// the nightly refresh. Clicking a day slides over to that day's "local forecast": every game
// and every blown call. The open day lives in the URL (?day=2026-11-29), so Back closes it.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { Nav } from "../components/Shell";
import { ORDER } from "../channels";
import { clock, num, useData, type Day } from "../data";
import { blown, callName, dow, gameSky, graded, md, SKY_NAME, tickerLines, weekSkies, type Sky } from "./forecastData";
import "./home.css";
import { useChannel } from "../components/hooks";
import { NoSignal } from "../components/NoSignal";

/** Clip-art weather: a smiling sun, puffy clouds, fat raindrops, a cartoon bolt. */
function ClipArt({ sky, small = false }: { sky: Sky; small?: boolean }) {
  return (
    <svg viewBox="0 0 80 70" className={`rt-art${small ? " small" : ""}`} aria-hidden>
      {(sky === "clear" || sky === "partly") && (
        <g transform={sky === "partly" ? "translate(14 -8) scale(.75)" : ""} className="sunface">
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M40 2 l5 12 h-10 Z" fill="#ff9d00" stroke="#000" strokeWidth="1.5" transform={`rotate(${i * 30} 40 34)`} />
          ))}
          <circle cx="40" cy="34" r="18" fill="#ffe100" stroke="#000" strokeWidth="2" />
          {!small && (
            <>
              <circle cx="34" cy="31" r="2.4" /><circle cx="46" cy="31" r="2.4" />
              <path d="M32 38 q8 8 16 0" stroke="#000" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            </>
          )}
        </g>
      )}
      {sky !== "clear" && (
        <path
          className="cloud"
          d="M16 54 q-12 0 -12 -11 q0 -11 13 -11 q2 -14 17 -14 q12 0 16 10 q4 -3 9 -3 q12 0 12 13 q9 1 9 9 q0 7 -9 7 Z"
          fill={sky === "storm" ? "#8d96a8" : "#fff"} stroke="#000" strokeWidth="2.2"
        />
      )}
      {(sky === "rain" || sky === "storm") && (sky === "rain" ? [22, 38, 54] : [20, 58]).map((x, i) => (
        <path key={x} className="drop" style={{ animationDelay: `${i * -0.33}s` }} d={`M${x} 58 q-4 6 0 9 q4 -3 0 -9`} fill="#2aa7ff" stroke="#000" strokeWidth="1.4" />
      ))}
      {sky === "storm" && <path className="bolt" d="M42 44 l-12 16 h9 l-6 10 l17 -18 h-9 l7 -8 Z" fill="#ffe100" stroke="#000" strokeWidth="2" />}
    </svg>
  );
}

export function Home() {
  const loaded = useData();
  const failed = loaded === "failed";
  const d = failed ? null : loaded;
  const go = useNavigate();
  const channel = useChannel();
  const [params, setParams] = useSearchParams();
  const crawl = useMemo(() => (d ? tickerLines(d.recent_days).join("   ***   ").toUpperCase() : ""), [d]);
  const open = params.get("day");
  // a short tape glitch whenever the picture changes
  const [glitch, setGlitch] = useState(0);
  const [tape] = useState(() => String(new Date().getMinutes()).padStart(2, "0")); // the VCR's tape counter, set when the page opens
  const was = useRef(open);
  const pushed = useRef(false); // true when the open day was opened from the week on this visit
  const [shown, setShown] = useState<string | null>(null); // the day still on screen while it slides away
  if (open && open !== shown) setShown(open);
  useEffect(() => {
    if (was.current === open) return;
    was.current = open;
    setGlitch((g) => g + 1);
    // closed: hand focus back to the day that was open
    if (!open && shown) document.querySelector<HTMLElement>(`.rt-day[data-date="${shown}"]`)?.focus({ preventScroll: true });
  }, [open, shown]);
  const close = () => {
    if (pushed.current) { pushed.current = false; go(-1); }
    else setParams({}, { replace: true });
  };
  useEffect(() => {
    // Escape closes a day; the arrows flip days when one is open, else change channel like
    // every other page (right goes to CH 01, left wraps round to CH 07)
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && open) return close();
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      if ((e.target as HTMLElement).closest?.("input, textarea, select") || document.getElementById("guide")) return; // the guide has the keys while it's open
      if (!open) {
        if (e.key === "ArrowRight") channel(`/${ORDER[0]}`);
        else channel(`/${ORDER[ORDER.length - 1]}`); // the run loops: left from the forecast is the last channel
        return;
      }
      const list = d?.recent_days ?? [];
      const i = list.findIndex((x) => x.date === open);
      const to = list[i + (e.key === "ArrowRight" ? 1 : -1)];
      if (i >= 0 && to) setParams({ day: to.date }, { replace: true });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  if (failed) return <NoSignal />;
  if (!d) return <div className="rt" />;
  const days = d.recent_days;
  const o = d.overview;
  const last = days[days.length - 1];
  const skies = weekSkies(days);
  const at = days.findIndex((x) => x.date === open);
  const on = at >= 0 ? at : days.findIndex((x) => x.date === shown); // keeps the day drawn while it slides out
  const show = (date: string | null) => {
    if (date === null) return close();
    if (at < 0) pushed.current = true;
    setParams({ day: date }, { replace: at >= 0 });
  };
  const onDayKey = (e: KeyboardEvent, date: string) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(date); }
  };

  return (
    <div className={`rt${at >= 0 ? " on-day" : ""}`}>
      <div className="rt-screen">
        <div className="rt-backdrop" aria-hidden>
          <i /><i /><i />
        </div>

        <div className="rt-view rt-week" inert={at >= 0}>
        <header className="rt-title">
          <h1><span>The extended</span> Whistle forecast</h1>
          <p>The NBA grades its refs after every close game. All {num(o.graded_plays)} grades, read and counted. Here's how the latest week of games went.</p>
        </header>

        <section className="rt-days" aria-label="Last seven days with graded games">
          {days.map((day, i) => {
            const sky = skies[i];
            return (
              <article key={day.date} className={`rt-day ${sky}`} data-date={day.date} role="button" tabIndex={0} aria-label={`${dow(day.date, "long")} ${md(day.date)}: ${blown(day)} blown call${blown(day) === 1 ? "" : "s"}. Open the day`} onClick={() => show(day.date)} onKeyDown={(e) => onDayKey(e, day.date)}>
                <p className="dn">{dow(day.date)}</p>
                <p className="dt">{md(day.date)}</p>
                <ClipArt sky={sky} />
                <p className="hi">{blown(day)}</p>
                <p className="lbl">blown calls</p>
                <p className="cond">{SKY_NAME[sky]}</p>
                <ul>
                  {day.games.map((g) => (
                    <li key={g.away + g.home}>
                      <ClipArt sky={gameSky(g.errors)} small />
                      {g.away}-{g.home} <b>{g.errors}</b>
                    </li>
                  ))}
                </ul>
                <p className="lo">{graded(day)} calls graded</p>
              </article>
            );
          })}
        </section>
        </div>

        <div className="rt-view rt-detail" inert={at < 0} aria-hidden={at < 0}>
          {on >= 0 && <DayScreen key={days[on].date} day={days[on]} sky={skies[on]} prev={days[on - 1]} next={days[on + 1]} show={show} />}
        </div>

        <div className="rt-bottom">
          <button className="rt-go" onClick={() => channel("/accuracy")}>Full report ►</button>
          <div className="rt-crawl">
            <span className="tag">Whistle watch</span>
            <div className="mask"><div className="roll" style={{ animationDuration: `${Math.max(40, crawl.length / 9)}s` }}>{crawl}   ***   {num(o.errors)} BLOWN CALLS SINCE {o.first_season}   ***   LATEST REPORTS {md(last.date)}</div></div>
          </div>
        </div>

        <Nav home />
        <p className="rt-osd" aria-hidden>PLAY ►<br /><span>SP 0:{tape}:14</span></p>
        <p className="rt-legal">DATA: NBA LAST TWO MINUTE REPORTS · CH 7 IS FICTIONAL · NOT NBA-AFFILIATED</p>
        <div className="rt-fx" aria-hidden><i className="track" />{glitch > 0 && <i key={glitch} className="switch" />}</div>
      </div>
    </div>
  );
}

/** One day's "local forecast": the day's weather on the left, every game and its blown
 *  calls on the right, like a regional-forecast table. */
function DayScreen({ day, sky, prev, next, show }: { day: Day; sky: Sky; prev?: Day; next?: Day; show: (date: string | null) => void }) {
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus({ preventScroll: true }), []);
  return (
    <>
      <header className="rt-title">
        <h1><span>{dow(day.date, "long")} {md(day.date)}</span> Local whistle forecast</h1>
      </header>
      <nav className="rd-nav" aria-label="Days">
        <button ref={back} className="rd-btn" onClick={() => show(null)}>▲ Back to 7-day</button>
        <button className="rd-btn" disabled={!prev} aria-label={prev ? `Previous day, ${dow(prev.date, "long")}` : "No earlier day"} onClick={() => prev && show(prev.date)}>◄ {prev ? dow(prev.date) : "Prev"}</button>
        <button className="rd-btn" disabled={!next} aria-label={next ? `Next day, ${dow(next.date, "long")}` : "No later day"} onClick={() => next && show(next.date)}>{next ? dow(next.date) : "Next"} ►</button>
      </nav>

      <div className="rd-body">
        <section className="rd-now">
          <ClipArt sky={sky} />
          <p className="hi">{blown(day)}</p>
          <p className="lbl">blown calls</p>
          <p className="cond">{SKY_NAME[sky]}</p>
          <p className="lo">{day.games.length} {day.games.length === 1 ? "game" : "games"} · {graded(day)} calls graded</p>
        </section>

        <ul className="rd-games">
          {day.games.map((g) => (
            <li key={g.away + g.home} className="rd-game">
              <div className="rd-head">
                <ClipArt sky={gameSky(g.errors)} small />
                <span className="rd-score">
                  {g.away} <b>{g.away_score}</b> <i>@</i> {g.home} <b>{g.home_score}</b>
                </span>
                <span className="rd-count">{g.errors} blown</span>
              </div>
              {g.calls.length === 0 ? (
                <p className="rd-none">All {g.graded} graded calls right. Clear skies.</p>
              ) : (
                <ol className="rd-calls">
                  {g.calls.map((c, k) => (
                    <li key={k}>
                      <span className="rd-clock">{c.period} {clock(c.clock_s)}</span>
                      <span className="rd-what">
                        {c.decision === "INC" ? `Missed ${callName(c.call_type)}` : `${callName(c.call_type)} called wrongly`}
                        {c.committing && <em> · {c.committing}</em>}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
