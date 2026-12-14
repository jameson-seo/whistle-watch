import { Link } from "react-router-dom";
import { CLAIMS } from "../claims";
import { Countdown } from "../components/Countdown";
import { CourtLines } from "../components/Decor";
import { Scoreboard } from "../components/Scoreboard";
import { Stamp, useD } from "../components/Shell";
import { num, pct } from "../data";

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
            Every close NBA game gets a Last Two Minute report: each notable call and non-call, graded right or wrong by the
            league itself. We read all {num(o.graded_plays)} grades from {num(o.games)} games since 2015, then put six things
            fans swear are true up for review.
          </p>
          <dl className="stat-strip">
            <div><dt>Graded wrong</dt><dd>{pct(o.error_rate)}</dd></div>
            <div><dt>Of those, missed calls</dt><dd>{pct(o.missed_call_share, 0)}</dd></div>
            <div><dt>Referees tracked</dt><dd>{o.refs}</dd></div>
          </dl>
          <Link to="/accuracy" className="cta">Start the first review <span aria-hidden>→</span></Link>
        </div>
        <Scoreboard misses={d.worst_misses} />
      </section>

      <section className="docket" aria-labelledby="docket-h">
        <h2 id="docket-h">Six challenges on the docket</h2>
        <ol className="docket-list">
          {CLAIMS.map((c, i) => {
            const s = c.stat(d);
            return (
              <li key={c.path}>
                <Link to={`/${c.path}`} className="docket-row">
                  <span className="docket-n">{String(i + 1).padStart(2, "0")}</span>
                  <span className="docket-claim">{c.claim}</span>
                  <span className="docket-stat"><strong>{s.value}</strong><span>{s.label}</span></span>
                  <Stamp ruling={c.ruling(d)} />
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="extras">
        <Link to="/misses" className="extra">
          <span className="extra-k">The receipts</span>
          <span className="extra-v">Late misses in one-possession games, in the league's own words</span>
        </Link>
        <Link to="/method" className="extra">
          <span className="extra-k">How we checked</span>
          <span className="extra-v">Data, models and what this can't tell you</span>
        </Link>
      </section>
    </div>
  );
}
