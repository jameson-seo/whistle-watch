// Homepage: a late-90s local-news "extended forecast", played off a worn tape. The seven days
// are the latest full week (seven days in a row with graded games), so it moves forward with
// the nightly refresh.
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { num, useData } from "../data";
import { blown, dow, gameSky, graded, md, SKY_NAME, tickerLines, weekSkies, type Sky } from "./forecastData";
import "./home.css";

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
  const d = useData();
  const go = useNavigate();
  const crawl = useMemo(() => (d ? tickerLines(d.recent_days).join("   ***   ").toUpperCase() : ""), [d]);
  if (!d) return <div className="rt" />;
  const days = d.recent_days;
  const o = d.overview;
  const last = days[days.length - 1];
  const skies = weekSkies(days);

  return (
    <div className="rt">
      <div className="rt-screen">
        <div className="rt-backdrop" aria-hidden>
          <i /><i /><i />
        </div>

        <header className="rt-title">
          <h1><span>The extended</span> Whistle forecast</h1>
          <p>The NBA grades its refs after every close game. We read all {num(o.graded_plays)} grades. Here's how the latest full week of games went.</p>
        </header>

        <section className="rt-days" aria-label="Last seven days with graded games">
          {days.map((day, i) => {
            const sky = skies[i];
            return (
              <article key={day.date} className={`rt-day ${sky}`}>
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

        <div className="rt-bottom">
          <button className="rt-go" onClick={() => go("/accuracy")}>Full report ►</button>
          <div className="rt-crawl">
            <span className="tag">Whistle watch</span>
            <div className="mask"><div className="roll" style={{ animationDuration: `${Math.max(40, crawl.length / 9)}s` }}>{crawl}   ***   {num(o.errors)} BLOWN CALLS SINCE {o.first_season}   ***   LATEST REPORTS {md(last.date)}</div></div>
          </div>
        </div>

        <div className="rt-bug" aria-hidden><b>7</b><span>Whistle<br />Watch</span></div>
        <p className="rt-osd" aria-hidden>PLAY ►<br /><span>SP 0:{String(new Date().getMinutes()).padStart(2, "0")}:14</span></p>
        <p className="rt-legal">DATA: NBA LAST TWO MINUTE REPORTS · CH 7 IS FICTIONAL · NOT NBA-AFFILIATED</p>
        <div className="rt-fx" aria-hidden><i className="track" /></div>
      </div>
    </div>
  );
}
