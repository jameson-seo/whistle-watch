import { useEffect, useRef, useState } from "react";
import { Bars, Broadcast, Checked, Stats, Story, useGlitch, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, type AllData, type Model, type Rate } from "../data";

type Side = "disadvantaged" | "committing";
type Phase = "floor" | "review" | "after";

const SIDES: { id: Side; label: string; worse: string }[] = [
  { id: "disadvantaged", label: "Star gets fouled", worse: "of fouls on them missed" },
  { id: "committing", label: "Star commits it", worse: "of their fouls missed" },
];

/** CH 04, Replay center: the raw numbers are the call on the floor (stars look favoured).
 *  Go to the replay and the comparison becomes like-for-like (same call types, same
 *  seasons), and the gap closes. */
export function Stars() {
  const d = useD();
  const glitch = useGlitch();
  const [side, setSide] = useState<Side>("disadvantaged");
  const [phase, setPhase] = useState<Phase>("floor");
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const s = d.stars[side];
  const star = s.rates.find((r) => r.star)! as Rate;
  const rest = s.rates.find((r) => !r.star)! as Rate;
  const m: Model = s.model;
  const after = phase === "after";
  // like-for-like: everyone else's rate times the odds ratio (close to a rate ratio at ~5%)
  const starShown = after ? rest.rate * m.odds_ratio : star.rate;
  const gap = after ? m.odds_ratio - 1 : star.rate / rest.rate - 1;
  const gapRoll = useRoll(gap * 100, 900);
  const starRoll = useRoll(starShown * 100, 900);
  const max = Math.max(star.rate, rest.rate) * 1.25;
  const sd = SIDES.find((x) => x.id === side)!;
  const favoured = side === "disadvantaged" ? star.rate < rest.rate : star.rate > rest.rate;

  const review = () => {
    clearTimeout(timer.current);
    if (phase !== "floor") { setPhase("floor"); glitch(); return; }
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPhase("review");
    timer.current = window.setTimeout(() => { setPhase("after"); glitch(); }, calm ? 0 : 1500);
  };
  const pickSide = (x: Side) => {
    if (x === side) return;
    setSide(x);
    setPhase("floor");
    glitch();
  };

  return (
    <Broadcast
      report={<Report d={d} />}
      title="Stars don't get the whistle"
      dek="Raw numbers say stars get the benefit. Compare the same calls in the same seasons and the gap is gone."
    >
      <div className={`rp ${phase}`}>
        <section className="rp-monitor bc-panel" aria-live="polite">
          <header className="bc-strip rp-head">
            <div role="tablist" aria-label="Which side of the foul" className="rp-tabs">
              {SIDES.map((x) => (
                <button key={x.id} className="bb" role="tab" aria-selected={side === x.id} onClick={() => pickSide(x.id)}>{x.label}</button>
              ))}
            </div>
            <span>{after ? "After review · same call types, same seasons" : "Call on the floor · raw numbers"}</span>
          </header>

          <div className="rp-bars">
            <Row label="Stars" value={starRoll / 100} max={max} hot />
            <Row label="Everyone else" value={rest.rate} max={max} />
            <p className="rp-axis vcr">share {sd.worse}</p>
          </div>
          <div className="rp-scrub" aria-hidden>
            <p>◄◄ REVIEW</p>
            <i />
          </div>
        </section>

        <aside className="rp-call bc-glass">
          <p className="rp-label">{after ? "After review" : "Call on the floor"}</p>
          <p className="big-num">{gapRoll > 0 ? "+" : gapRoll < 0 ? "−" : ""}{Math.abs(gapRoll).toFixed(0)}<small>%</small></p>
          <p className="rp-cap">{gap <= 0 ? "fewer" : "more"} {side === "disadvantaged" ? "fouls on stars missed" : "star fouls missed"} than everyone else's</p>
          <p className={`rp-verdict${after ? " out" : ""}`} key={phase + side}>
            {phase === "review" ? "Under review…" : after ? "No star treatment" : favoured ? "Stars favoured" : "Stars not favoured"}
          </p>
          {after && <p className="rp-small vcr">Likely range {(m.lo).toFixed(2)}–{(m.hi).toFixed(2)}x the odds · {num(m.n)} calls</p>}
          <button className="bb red rp-go" onClick={review} disabled={phase === "review"}>
            {phase === "floor" ? "▶ Go to the replay" : phase === "review" ? "Reviewing…" : "◄◄ Back to the floor"}
          </button>
        </aside>
      </div>
    </Broadcast>
  );
}

function Row({ label, value, max, hot }: { label: string; value: number; max: number; hot?: boolean }) {
  return (
    <div className={`rp-row${hot ? " hot" : ""}`}>
      <p>{label}</p>
      <div className="rp-track">
        <span style={{ width: `${(value / max) * 100}%` }} />
        <b style={{ left: `${(value / max) * 100}%` }}>{pct(value)}</b>
      </div>
    </div>
  );
}

function Report({ d }: { d: AllData }) {
  const ratio = (side: "disadvantaged" | "committing") => {
    const r = d.stars[side].rates;
    return r.find((x) => x.star)!.rate / r.find((x) => !x.star)!.rate;
  };
  const tv = d.national_tv;
  const tvOn = tv.rates.find((r) => r.national_tv)!;
  const tvOff = tv.rates.find((r) => !r.national_tv)!;
  const got = d.players.got_away_with.slice(0, 6);
  const didnt = d.players.didnt_get_the_call.slice(0, 6);
  return (
    <>
      <Stats items={[
        { value: (1 - ratio("disadvantaged")) * 100, format: (v) => `${Math.round(v)}%`, label: "fewer missed fouls on stars, raw", note: "What fans see: stars seem to get the call." },
        { value: d.stars.disadvantaged.model.odds_ratio, format: (v) => `${v.toFixed(2)}x`, label: "Like-for-like odds", note: "Same foul type, same season: no difference (1.00x would be none)." },
        { value: 25, format: (v) => `${Math.round(v)}`, label: "Stars each season", note: "The top 25 scorers per game, playing at least half the season." },
        { value: tv.model.odds_ratio, format: (v) => `${v.toFixed(2)}x`, label: "Odds of a mistake on national TV", note: `${pct(tvOn.rate)} on national TV vs ${pct(tvOff.rate)} otherwise: no spotlight effect either.` },
      ]} />

      <Story kicker="Why the gap goes away" title="Stars get fouled differently, not treated differently"
        figure={<Bars title="Stars vs everyone else" unit="1.00x = no difference" format={(v) => `${v.toFixed(2)}x`} max={1.25}
          rows={[
            { label: "Star fouled · raw", value: ratio("disadvantaged"), tone: "a" },
            { label: "Star fouled · like-for-like", value: d.stars.disadvantaged.model.odds_ratio, tone: "b", note: `range ${d.stars.disadvantaged.model.lo.toFixed(2)}–${d.stars.disadvantaged.model.hi.toFixed(2)}` },
            { label: "Star fouls · raw", value: ratio("committing"), tone: "a" },
            { label: "Star fouls · like-for-like", value: d.stars.committing.model.odds_ratio, tone: "b", note: `range ${d.stars.committing.model.lo.toFixed(2)}–${d.stars.committing.model.hi.toFixed(2)}` },
          ]} />}>
        <p>Raw numbers make it look like stars get the whistle: a foul on a star is missed <b>{Math.round((1 - ratio("disadvantaged")) * 100)}%</b> less often than a foul on anyone else.</p>
        <p>But stars are involved in a different mix of fouls, and the league got better over time. Compare a star and a non-star on the <b>same kind of foul in the same season</b> and the difference is gone, whichever side of the foul the star is on.</p>
      </Story>

      <Story flip kicker="The players" title="Whose fouls go uncalled most"
        figure={<>
          <Bars title="Missed fouls they committed" unit="since 2015" format={(v) => String(v)} rows={got.map((p, i) => ({ label: p.player, value: p.missed, hot: i === 0, note: `of ${num(p.involved)}` }))} />
          <Bars title="Missed fouls on them" unit="since 2015" format={(v) => String(v)} rows={didnt.map((p, i) => ({ label: p.player, value: p.missed, hot: i === 0, tone: "b", note: `of ${num(p.involved)}` }))} />
        </>}>
        <p><b>{got[0].player}</b> has had the most fouls go uncalled: {got[0].missed} of {num(got[0].involved)} graded. On the other end, <b>{didnt[0].player}</b> has had the most fouls on him missed ({didnt[0].missed}).</p>
        <p>These are counts, so they favour players who are in a lot of close-game action. As a rate, {got[0].player}'s fouls go uncalled {pct(got[0].rate)} of the time.</p>
      </Story>

      <Checked
        how={<>
          <p>We looked at every graded foul where the players were matched to their season scoring. A <b>missed foul</b> is an incorrect non-call.</p>
          <p>The like-for-like numbers come from one logistic regression: missed or not, explained by whether a star committed it, whether a star was fouled, the home side, the foul type and the season. Foul types with fewer than 200 graded calls are left out.</p>
        </>}
        limits={[
          "Stars are defined by scoring only; a defensive star counts as a regular player.",
          "Players are matched by name; a few with unusual spellings are dropped.",
          "Only fouls are tested here, not violations.",
        ]}
      />
    </>
  );
}
