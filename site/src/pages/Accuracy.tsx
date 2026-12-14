import { SeasonChart } from "../charts/SeasonChart";
import { CLAIMS } from "../claims";
import { ClaimPage, useD } from "../components/Shell";
import { num, pct, seasonLabel } from "../data";

export function Accuracy() {
  const d = useD();
  const reg = d.seasons.filter((s) => !s.playoff);
  const first = reg[0], last = reg[reg.length - 2];
  return (
    <ClaimPage
      claim={CLAIMS[0]}
      lede={<>The opposite. In {seasonLabel(first.season)} the league graded {pct(first.rate)} of late-game plays as wrong. In {seasonLabel(last.season)} it was {pct(last.rate)}.</>}
    >
      <div className="panel">
        <h2 className="panel-title">Share of graded plays the league marked wrong, by season</h2>
        <SeasonChart rows={d.seasons} />
      </div>
      <div className="notes">
        <p>
          That's {num(last.k)} errors across {num(last.n)} graded plays last season, about {last.errors_per_game.toFixed(1)} per audited
          game. Most of the drop came in the first four seasons of the reports, 2015 to 2018; since then it has drifted down slowly.
        </p>
        <p className="aside">
          Some of the early drop may be the league changing what it chooses to grade, not refs improving. The band is a 95% interval;
          the last point is the season in progress.
        </p>
      </div>
    </ClaimPage>
  );
}
