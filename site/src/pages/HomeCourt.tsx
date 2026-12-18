import { useState } from "react";
import { Broadcast, useGlitch, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel } from "../data";

type Race = "regular" | "playoffs";

/** CH 03, Decision desk: election night. Every blown call that helped one side is a vote
 *  for HOME or AWAY. Switch races between the regular season and the playoffs and the
 *  results board recounts. */
export function HomeCourt() {
  const d = useD();
  const h = d.home_bias;
  const glitch = useGlitch();
  const [race, setRace] = useState<Race>("regular");
  const r = race === "regular" ? h.regular_season : h.playoffs;
  const home = useRoll(r.rate * 100, 1100);
  const homeVotes = useRoll(r.k, 1100);
  const awayVotes = useRoll(r.n - r.k, 1100);
  const clear = r.lo > 0.5 || r.hi < 0.5; // the 95% range doesn't include an even split
  const call = clear ? (r.rate > 0.5 ? "Home" : "Away") : null;

  const pickRace = (x: Race) => {
    if (x === race) return;
    setRace(x);
    glitch();
  };

  return (
    <Broadcast
      title="Home court only shows up in the playoffs"
      dek="Every blown call that helped one team counts as a vote. Who got the votes?"
      crawl={[
        `Regular season: home ${pct(h.regular_season.rate)} · away ${pct(1 - h.regular_season.rate)} · too close to call`,
        `Playoffs: home ${pct(h.playoffs.rate)} · away ${pct(1 - h.playoffs.rate)}`,
        `${num(h.errors_with_side)} blown calls counted`,
        ...h.by_season.map((s) => `${seasonLabel(s.season)}: home ${pct(s.rate, 0)}`),
      ]}
      osd={<>● LIVE<br /><span>RESULTS</span></>}
    >
      <div className="dd">
        <div className="dd-races" role="radiogroup" aria-label="Race">
          {(["regular", "playoffs"] as const).map((x) => (
            <button key={x} className="bb" role="radio" aria-checked={race === x} onClick={() => pickRace(x)}>
              {x === "regular" ? "Regular season" : "Playoffs"}
            </button>
          ))}
          <p className="dd-count vcr">{num(r.n)} calls counted · 100% reporting</p>
        </div>

        <section className="dd-board" aria-live="polite" aria-label={`${race}: home ${pct(r.rate)}, away ${pct(1 - r.rate)}`}>
          <div className={`dd-side home bc-glass${call === "Home" ? " won" : ""}`}>
            <p className="dd-name">Home</p>
            <p className="big-num">{home.toFixed(1)}<small>%</small></p>
            <p className="dd-votes">{num(Math.round(homeVotes))} calls</p>
            {call === "Home" && <p className="dd-check" key={race}>✓ Projected</p>}
          </div>

          <div className="dd-mid">
            <p className={`dd-call${call ? " in" : ""}`} key={race}>{call ? `Edge: ${call.toLowerCase()} team` : "Too close to call"}</p>
            <div className="dd-bar">
              <span className="home" style={{ width: `${home}%` }} />
              <span className="away" />
              <i className="dd-half"><b>50%</b></i>
            </div>
            <p className="dd-range vcr">Likely range {pct(r.lo)} – {pct(r.hi)} for home</p>
          </div>

          <div className={`dd-side away bc-glass${call === "Away" ? " won" : ""}`}>
            <p className="dd-name">Away</p>
            <p className="big-num">{(100 - home).toFixed(1)}<small>%</small></p>
            <p className="dd-votes">{num(Math.round(awayVotes))} calls</p>
            {call === "Away" && <p className="dd-check" key={race}>✓ Projected</p>}
          </div>
        </section>

        <section className="dd-map bc-panel" aria-label="Home share of blown calls, season by season">
          <p className="bc-strip"><b>By season</b><span>home share, all games</span></p>
          <ol>
            {h.by_season.map((s, i) => (
              <li key={s.season} style={{ animationDelay: `${0.4 + i * 0.06}s` }} className={s.rate > 0.5 ? "h" : "a"} title={`${seasonLabel(s.season)}: home ${pct(s.rate)}`}>
                <b>{pct(s.rate, 0)}</b>
                <span>'{String(s.season).slice(2)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </Broadcast>
  );
}
