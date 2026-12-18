import { useEffect, useRef, useState } from "react";
import { Broadcast, useGlitch, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, type Model, type Rate } from "../data";

type Side = "disadvantaged" | "committing";
type Phase = "floor" | "review" | "after";

const SIDES: { id: Side; label: string; worse: string }[] = [
  { id: "disadvantaged", label: "Star gets fouled", worse: "of fouls on them blown" },
  { id: "committing", label: "Star commits it", worse: "of their fouls blown" },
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
      title="Stars don't get the whistle"
      dek="Raw numbers say stars get the benefit. Compare the same calls in the same seasons and the gap is gone."
      crawl={[
        "Stars: the top 25 scorers each season",
        `Fouled star, raw: ${pct(d.stars.disadvantaged.rates.find((r) => r.star)!.rate)} blown vs ${pct(d.stars.disadvantaged.rates.find((r) => !r.star)!.rate)} for everyone else`,
        `Like-for-like odds: ${d.stars.disadvantaged.model.odds_ratio.toFixed(2)}x when fouled, ${d.stars.committing.model.odds_ratio.toFixed(2)}x when fouling`,
        ...d.players.got_away_with.slice(0, 3).map((p) => `Most fouls let slide: ${p.player} ${p.missed}`),
      ]}
      osd={phase === "review" ? <>◄◄ REVIEW<br /><span>SLO-MO</span></> : phase === "after" ? <>REPLAY ►<br /><span>LIKE-FOR-LIKE</span></> : undefined}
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
          <p className="rp-cap">{gap <= 0 ? "fewer" : "more"} {side === "disadvantaged" ? "fouls on stars blown" : "star fouls let slide"} than everyone else's</p>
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
