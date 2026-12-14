import { Link } from "react-router-dom";
import { CLAIMS } from "../claims";
import { Countdown } from "../components/Countdown";
import { CourtLines } from "../components/Decor";
import { Scoreboard } from "../components/Scoreboard";
import { Stamp, useD } from "../components/Shell";
import { num, pct } from "../data";

// One screen on desktop: intro + replay monitor up top, the six challenges as a strip below.
export function Landing() {
  const d = useD();
  const o = d.overview;
  return (
    <div className="landing">
      <section className="hero">
        <CourtLines className="hero-court" />
        <div className="hero-copy">
          <Countdown />
          <h1>Fans yell at refs. <span>The league grades them.</span></h1>
          <p className="hero-lede">
            Every close NBA game gets a Last Two Minute report grading each call and non-call. We read all{" "}
            {num(o.graded_plays)} grades from {num(o.games)} games since 2015 and put six fan beliefs up for review.
          </p>
          <div className="hero-foot">
            <Link to="/accuracy" className="cta">Start the first review <span aria-hidden>→</span></Link>
            <dl className="stat-strip">
              <div><dt>Graded wrong</dt><dd>{pct(o.error_rate)}</dd></div>
              <div><dt>Missed calls</dt><dd>{pct(o.missed_call_share, 0)}</dd></div>
              <div><dt>Refs</dt><dd>{o.refs}</dd></div>
            </dl>
          </div>
        </div>
        <Scoreboard misses={d.worst_misses} />
      </section>

      <section className="docket" aria-labelledby="docket-h">
        <div className="docket-head">
          <h2 id="docket-h">On the docket</h2>
          <span className="docket-links">
            <Link to="/misses">The receipts →</Link>
            <Link to="/method">How we checked →</Link>
          </span>
        </div>
        <ol className="docket-list">
          {CLAIMS.map((c, i) => (
            <li key={c.path}>
              <Link to={`/${c.path}`} className="tile">
                <span className="tile-n">{String(i + 1).padStart(2, "0")}</span>
                <span className="tile-claim">{c.claim}</span>
                <Stamp ruling={c.ruling(d)} />
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
