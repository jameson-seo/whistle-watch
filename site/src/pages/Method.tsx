import { PlainPage, useD } from "../components/Shell";
import { num } from "../data";

export function Method() {
  const d = useD();
  const o = d.overview;
  return (
    <PlainPage path="method" title="How we checked" lede={`${num(o.graded_plays)} graded plays from ${num(o.games)} reports, joined to referee crews and player stats, rebuilt every night.`}>
      <div className="method-grid">
        <section className="panel">
          <h2 className="panel-title">The data</h2>
          <p>
            Reports from 2015 to 2025 come from a public archive that parsed every PDF and web report. Newer seasons are pulled each
            night from the league's report API. Referee crews come from NBA box scores, filled in from Basketball-Reference where
            missing. Stars are top-25 scorers each season, matched by name.
          </p>
        </section>
        <section className="panel">
          <h2 className="panel-title">The grades</h2>
          <dl className="grades">
            <div><dt>CC</dt><dd>correct call</dd></div>
            <div><dt>CNC</dt><dd>correct non-call</dd></div>
            <div><dt>IC</dt><dd>incorrect call</dd></div>
            <div><dt>INC</dt><dd>incorrect non-call</dd></div>
          </dl>
          <p>
            A mistake helps the team that gained from it: for a missed call, the team that committed the foul; for a wrong call, its
            opponent.
          </p>
        </section>
        <section className="panel">
          <h2 className="panel-title">The statistics</h2>
          <p>
            Rates carry 95% Wilson intervals. Bias questions use logistic regression with call-type and season fixed effects.
            Referee scores are observed over expected errors, with expected errors from season, call type and playoffs, shrunk with
            a gamma-Poisson prior fitted across all refs.
          </p>
        </section>
        <section className="panel panel-accent">
          <h2 className="panel-title">What this can't tell you</h2>
          <p>
            Reports cover only the last two minutes and overtime of close games, and only plays the league considers notable. The
            league grades itself. Reports don't say which official missed a call. Several hypotheses are tested here, so treat any
            single p-value near 0.05 with care.
          </p>
        </section>
      </div>
    </PlainPage>
  );
}
