import { useState } from "react";
import { Bars, Broadcast, Checked, Stats, Story, useGlitch, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type AllData } from "../data";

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
      report={<Report d={d} />}
      title="Home court only shows up in the playoffs"
      dek="Every blown call that helped one team counts as a vote. Who got the votes?"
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

const odds = (p: number) => (p >= 0.001 ? `1 in ${Math.round(1 / p)}` : "under 1 in 1,000");

function Report({ d }: { d: AllData }) {
  const h = d.home_bias;
  const r = (playoff: boolean, won: boolean) => h.robustness_by_result.find((x) => x.playoff === playoff && x.home_won === won)!;
  const m = h.model_missed_foul_home;
  return (
    <>
      <Stats items={[
        { value: h.regular_season.rate * 100, format: (v) => `${v.toFixed(1)}%`, label: "Home share, regular season", note: `${num(h.regular_season.n)} blown calls: a coin flip.` },
        { value: h.playoffs.rate * 100, format: (v) => `${v.toFixed(1)}%`, label: "Home share, playoffs", note: `${num(h.playoffs.n)} blown calls. Luck alone gives a lean this big about ${odds(h.playoffs.p_value)} times.` },
        { value: h.detectable_share * 100, format: (v) => `${v.toFixed(1)}%`, label: "Smallest lean we could spot", note: "With this many calls, any real home edge of this size or more would show up." },
        { value: h.errors_with_side, format: (v) => num(Math.round(v)), label: "Blown calls that helped one team", note: "Every one counted as a vote for home or away." },
      ]} />

      <Story kicker="Who it helped" title="Mistakes lean toward the team that loses"
        figure={<>
          <Bars title="Share of blown calls helping the home team" unit="split by who won" format={(v) => pct(v)} max={0.7}
            rows={[
              { label: "Regular · home won", value: r(false, true).rate, tone: "b", note: `${num(r(false, true).n)} calls` },
              { label: "Regular · home lost", value: r(false, false).rate, tone: "a", note: `${num(r(false, false).n)} calls` },
              { label: "Playoffs · home won", value: r(true, true).rate, tone: "b", note: `${num(r(true, true).n)} calls` },
              { label: "Playoffs · home lost", value: r(true, false).rate, tone: "a", note: `${num(r(true, false).n)} calls` },
            ]} />
          <p className="bc-fignote">The halfway mark is 50%: above it, more mistakes helped the home team.</p>
        </>}>
        <p>If refs were handing home teams wins, the mistakes helping them would pile up in games they won. The opposite happens.</p>
        <p>In regular-season games the home team lost, <b>{pct(r(false, false).rate, 0)}</b> of blown calls went its way; in games it won, only <b>{pct(r(false, true).rate, 0)}</b>. The playoffs show the same pattern, and their whole home lean comes from games the home team lost ({pct(r(true, false).rate, 0)}); when the home team won it's an even split.</p>
        <p>So the playoff edge is real in the reports, but it doesn't look like refs deciding series.</p>
      </Story>

      <Story flip kicker="No-calls" title="Home fouls get let go slightly more often, maybe"
        figure={<Bars title="Odds a foul goes uncalled" unit="same call type and season" format={(v) => `${v.toFixed(2)}x`} max={1.25}
          rows={[{ label: "Away team fouls", value: 1, tone: "b" }, { label: "Home team fouls", value: m.odds_ratio, tone: "a", note: `range ${m.lo.toFixed(2)}–${m.hi.toFixed(2)}` }]} />}>
        <p>Looking only at fouls, and comparing the same kind of foul in the same season, a home team's foul is <b>{Math.round((m.odds_ratio - 1) * 100)}%</b> more likely to go uncalled than an away team's.</p>
        <p>That's small, and its range reaches down to no difference at all ({m.lo.toFixed(2)}x), so it's a maybe, not a finding.</p>
      </Story>

      <Checked
        how={<>
          <p>Each blown call is credited to the team it helped: for a missed call, the team that committed it; for a wrong call, the other team. Then we count the home team's share.</p>
          <p>Each share has a 95% range, and a binomial test says how often a fair coin would lean that far. The playoff share is also tested against the regular season (a gap this big turns up about {odds(h.playoffs.p_value_vs_regular)} times by chance). The foul model is a logistic regression with call type and season held fixed.</p>
        </>}
        limits={[
          "We test many questions on this site, so one result at this strength could still be luck.",
          `The playoffs have only ${num(h.playoffs.n)} blown calls to go on.`,
          "Some calls can't be credited to either team and are left out.",
          `Seasons swing on their own: from ${pct(Math.min(...h.by_season.map((x) => x.rate)), 0)} to ${pct(Math.max(...h.by_season.map((x) => x.rate)), 0)} home, with no trend.`,
        ]}
      />
    </>
  );
}
