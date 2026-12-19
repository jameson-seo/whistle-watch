import { useState, type CSSProperties } from "react";
import { Broadcast, Reveal, useGlitch, useInView, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type AllData } from "../data";

type Pick = "regular" | "playoffs" | number;

/** CH 03, Decision desk: election night. Every blown call that helped one side is a vote
 *  for HOME or AWAY. An analog studio gauge shows where the votes landed; pick a race or a
 *  single season and the needle swings there. */
export function HomeCourt() {
  const d = useD();
  const h = d.home_bias;
  const glitch = useGlitch();
  const [pick, setPick] = useState<Pick>("regular");
  const r = pick === "regular" ? h.regular_season : pick === "playoffs" ? h.playoffs : h.by_season.find((x) => x.season === pick)!;
  const home = useRoll(r.rate * 100, 1100);
  const homeVotes = useRoll(r.k, 1100);
  const awayVotes = useRoll(r.n - r.k, 1100);
  const clear = r.lo > 0.5 || r.hi < 0.5; // the 95% range doesn't include an even split
  const call = clear ? (r.rate > 0.5 ? "Home" : "Away") : null;
  const what = pick === "regular" ? "regular season" : pick === "playoffs" ? "playoffs" : `${seasonLabel(pick)}, all games`;

  const choose = (x: Pick) => {
    if (x === pick) return;
    setPick(x);
    glitch();
  };

  return (
    <Broadcast
      className="vt-page"
      dek={<>Every blown call that helped one team counts as a vote. <b>Pick a race</b> or a season to see who got them.</>}
      report={<ExitPoll d={d} />}
    >
      <div className="vt">
        <div className="vt-top">
          <div className="cw-tabs" role="radiogroup" aria-label="Race">
            {(["regular", "playoffs"] as const).map((x) => (
              <button key={x} role="radio" aria-checked={pick === x} onClick={() => choose(x)}>
                {x === "regular" ? "Regular season" : "Playoffs"}
              </button>
            ))}
          </div>
          <div className="vt-seasons" role="radiogroup" aria-label="One season">
            <span>By season</span>
            {h.by_season.map((x) => (
              <button key={x.season} role="radio" aria-checked={pick === x.season} aria-label={seasonLabel(x.season)}
                onClick={() => choose(x.season)}>'{String(x.season).slice(2)}</button>
            ))}
          </div>
        </div>

        <section className="vt-board" aria-live="polite" aria-label={`${what}: home ${pct(r.rate)}, away ${pct(1 - r.rate)}`}>
          <Side who="Home" share={home} votes={homeVotes} won={call === "Home"} k={String(pick)} />
          <div className="vt-dial">
            <Gauge rate={r.rate} lo={r.lo} hi={r.hi} k={String(pick)} />
            <p className={`vt-call${call ? " in" : ""}`} key={String(pick)}>
              <span>Projection</span>
              {call ? `Edge: ${call.toLowerCase()} team` : "Too close to call"}
            </p>
            <p className="vt-range">{num(r.n)} calls counted · {what} · margin of error ±{((r.hi - r.lo) * 50).toFixed(1)} pts</p>
          </div>
          <Side who="Away" share={100 - home} votes={awayVotes} won={call === "Away"} k={String(pick)} />
        </section>
      </div>
    </Broadcast>
  );
}

function Side({ who, share, votes, won, k }: { who: "Home" | "Away"; share: number; votes: number; won: boolean; k: string }) {
  return (
    <div className={`vt-side ${who.toLowerCase()}${won ? " won" : ""}`}>
      <span className="vt-pin" aria-hidden><Pin who={who} /></span>
      <p className="vt-pct">{share.toFixed(1)}<small>%</small></p>
      <p className="vt-votes">{num(Math.round(votes))} calls</p>
      {won && <p className="vt-check" key={k}>✓ Projected</p>}
    </div>
  );
}

/** A celluloid campaign button. */
function Pin({ who }: { who: "Home" | "Away" }) {
  const id = `pin-${who}`;
  const stars = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2);
  return (
    <svg viewBox="0 0 120 120">
      <defs>
        <radialGradient id={id} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="57" className="rim" />
      {stars.map((a, i) => (
        <text key={i} x={60 + 49 * Math.cos(a)} y={60 + 49 * Math.sin(a) + 4} className="star" textAnchor="middle">★</text>
      ))}
      <circle cx="60" cy="60" r="40" className="face" />
      <text x="60" y="47" className="vote" textAnchor="middle">VOTE</text>
      <text x="60" y="74" className="name" textAnchor="middle">{who.toUpperCase()}</text>
      <text x="60" y="88" className="team" textAnchor="middle">TEAM</text>
      <circle cx="60" cy="60" r="57" fill={`url(#${id})`} />
      <circle cx="60" cy="60" r="57" className="edge" />
    </svg>
  );
}

/** -120° (far left) is 60% home, +120° is 60% away. */
const ang = (share: number) => Math.max(-120, Math.min(120, ((0.5 - share) / 0.1) * 120));
const C = 200;
const pt = (a: number, r: number) => [C + r * Math.sin((a * Math.PI) / 180), C - r * Math.cos((a * Math.PI) / 180)] as const;
const arc = (a1: number, a2: number, r: number) => {
  const [x1, y1] = pt(a1, r), [x2, y2] = pt(a2, r);
  return `M${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${x2.toFixed(1)},${y2.toFixed(1)}`;
};

/** An analog studio gauge: chrome bezel, cream face, printed scale, glass glare. */
function Gauge({ rate, lo, hi, k }: { rate: number; lo: number; hi: number; k: string }) {
  const ticks = Array.from({ length: 21 }, (_, i) => 0.4 + i * 0.01);
  return (
    <svg className="vt-gauge" viewBox="0 0 400 400" role="img" aria-label={`Needle at ${pct(rate)} home`}>
      <defs>
        <radialGradient id="vt-face" cx="50%" cy="42%" r="62%">
          <stop offset="0" stopColor="#163390" />
          <stop offset="0.75" stopColor="#0a1d5e" />
          <stop offset="1" stopColor="#040f3a" />
        </radialGradient>
        <pattern id="vt-scan" width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="2" fill="#000" opacity="0.22" />
        </pattern>
        <filter id="vt-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.09 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <circle cx={C} cy={C} r={196} className="vt-g-shadow" />
      <circle cx={C} cy={C} r={190} className="vt-g-rim-out" />
      <circle cx={C} cy={C} r={182} className="vt-g-rim" />
      <circle cx={C} cy={C} r={172} fill="url(#vt-face)" />
      <path className="vt-g-band home" d={arc(-120, 0, 156)} />
      <path className="vt-g-band away" d={arc(0, 120, 156)} />
      <path className="vt-g-range" d={arc(ang(hi), ang(lo), 132)} key={k} />
      {ticks.map((t, i) => {
        const major = i % 5 === 0;
        const [x1, y1] = pt(ang(t), major ? 136 : 143), [x2, y2] = pt(ang(t), 164);
        return <line key={i} className={`vt-g-tick${major ? " major" : ""}`} x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
      {[0.4, 0.45, 0.5, 0.55, 0.6].map((t) => {
        const [x, y] = pt(ang(t), 110);
        return <text key={t} className="vt-g-num" x={x} y={y + 9} textAnchor="middle">{t === 0.5 ? "50" : Math.round(Math.max(t, 1 - t) * 100)}</text>;
      })}
      <text className="vt-g-side home" x={C - 92} y={C + 98} textAnchor="middle">◄ HOME</text>
      <text className="vt-g-side away" x={C + 92} y={C + 98} textAnchor="middle">AWAY ►</text>
      <text className="vt-g-unit" x={C} y={C + 40} textAnchor="middle">% OF BLOWN CALLS</text>
      <text className="vt-g-brand" x={C} y={C + 134} textAnchor="middle">CH 7 · DECISION DESK</text>
      <g className="vt-needle" style={{ transform: `rotate(${ang(rate)}deg)` }}>
        <g className="vt-shake">
          <path className="vt-g-needle" d={`M${C - 6},${C + 30} L${C},${C - 150} L${C + 6},${C + 30} Z`} />
        </g>
      </g>
      <circle cx={C} cy={C} r={16} className="vt-g-hub" />
      <circle cx={C} cy={C} r={172} fill="url(#vt-scan)" pointerEvents="none" />
      <circle cx={C} cy={C} r={172} fill="#fff" filter="url(#vt-grain)" pointerEvents="none" />
      <path className="vt-g-glare" d={`M${C - 150},${C - 30} A160,160 0 0 1 ${C + 60},${C - 158} A190,190 0 0 0 ${C - 150},${C - 30} Z`} />
    </svg>
  );
}

/** Below the screen: an exit poll. Games split by who won; for each, whose way did the
 *  blown calls go? The bigger side keeps landing on the team that lost. */
function ExitPoll({ d }: { d: AllData }) {
  const rows = d.home_bias.robustness_by_result;
  const get = (playoff: boolean, won: boolean) => rows.find((x) => x.playoff === playoff && x.home_won === won)!;
  const [ref, seen] = useInView<HTMLDivElement>();
  const lost = get(false, false), wonR = get(false, true);
  return (
    <Reveal as="section" className="vt-exit">
      <div className="vt-exit-words bc-words">
        <p className="bc-story-k">Exit poll</p>
        <h2>Mistakes lean toward the team that loses</h2>
        <p>We split every game by who won, then asked whose way the blown calls went. If refs were handing home teams wins, home would get the bigger share when it won. Instead the bigger share keeps going to <b>whichever team lost</b>: {pct(lost.rate, 0)} to home when home lost, {pct(1 - wonR.rate, 0)} to away when away lost.</p>
      </div>
      <p className="vt-exit-key"><i className="h" /> Blown calls that helped home <i className="a" /> Blown calls that helped away <b>Lost</b> = the team that lost</p>
      <div ref={ref} className={`vt-polls${seen ? " in" : ""}`}>
        {([false, true] as const).map((po) => (
          <div key={String(po)} className="vt-poll">
            <p className="vt-poll-race">{po ? "Playoffs" : "Regular season"}</p>
            {([true, false] as const).map((won, i) => (
              <Split key={String(won)} won={won} rate={get(po, won).rate} n={get(po, won).n} delay={(po ? 2 : 0) + i} />
            ))}
          </div>
        ))}
      </div>
    </Reveal>
  );
}

/** One question: the home team won (or lost). Who got the blown calls? */
function Split({ won, rate, n, delay }: { won: boolean; rate: number; n: number; delay: number }) {
  const loser = won ? "away" : "home";
  const even = Math.abs(rate - 0.5) < 0.02;
  const more = rate > 0.5 ? "home" : "away";
  const verdict = even ? "About even" : more === loser ? "Losing team got more help" : "Winning team got more help";
  return (
    <div className="vt-split" style={{ "--d": `${delay * 0.25}s`, "--h": `${rate * 100}%` } as CSSProperties}>
      <p className="vt-split-q">When the home team <b>{won ? "won" : "lost"}</b> <small>{num(n)} calls</small></p>
      <div className="vt-split-row">
        <span className="vt-split-n home">{pct(rate, 0)}</span>
        <div className="vt-split-bar">
          <i className="home" /><i className="away" /><em className="mid" />
          <b className={`vt-loser ${loser}`}>Lost</b>
        </div>
        <span className="vt-split-n away">{pct(1 - rate, 0)}</span>
      </div>
      <p className={`vt-split-v${even ? " even" : ""}`}>{verdict}</p>
    </div>
  );
}
