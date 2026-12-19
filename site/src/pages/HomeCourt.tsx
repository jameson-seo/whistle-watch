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
            <p className="vt-range">{num(r.n)} calls counted · {what} · likely range {pct(r.lo)}–{pct(r.hi)} home</p>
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
        <linearGradient id="vt-chrome" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.3" stopColor="#9aa6c0" />
          <stop offset="0.55" stopColor="#eef2fa" />
          <stop offset="0.8" stopColor="#5f6c8c" />
          <stop offset="1" stopColor="#c9d2e6" />
        </linearGradient>
        <radialGradient id="vt-face" cx="50%" cy="45%" r="60%">
          <stop offset="0" stopColor="#f7f0da" />
          <stop offset="0.8" stopColor="#e8dcb8" />
          <stop offset="1" stopColor="#c9b98e" />
        </radialGradient>
      </defs>
      <circle cx={C} cy={C} r={194} className="vt-g-shadow" />
      <circle cx={C} cy={C} r={184} fill="none" stroke="url(#vt-chrome)" strokeWidth={18} />
      <circle cx={C} cy={C} r={175} fill="url(#vt-face)" />
      <path className="vt-g-band home" d={arc(-120, 0, 158)} />
      <path className="vt-g-band away" d={arc(0, 120, 158)} />
      <path className="vt-g-range" d={arc(ang(hi), ang(lo), 132)} key={k} />
      {ticks.map((t, i) => {
        const major = i % 5 === 0;
        const [x1, y1] = pt(ang(t), major ? 136 : 144), [x2, y2] = pt(ang(t), 166);
        return <line key={i} className={`vt-g-tick${major ? " major" : ""}`} x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
      {[0.4, 0.45, 0.5, 0.55, 0.6].map((t) => {
        const [x, y] = pt(ang(t), 112);
        return <text key={t} className="vt-g-num" x={x} y={y + 8} textAnchor="middle">{t === 0.5 ? "50" : Math.round(Math.max(t, 1 - t) * 100)}</text>;
      })}
      <text className="vt-g-side" x={C - 92} y={C + 98} textAnchor="middle">◄ HOME</text>
      <text className="vt-g-side" x={C + 92} y={C + 98} textAnchor="middle">AWAY ►</text>
      <text className="vt-g-unit" x={C} y={C + 38} textAnchor="middle">% OF BLOWN CALLS</text>
      <text className="vt-g-brand" x={C} y={C + 132} textAnchor="middle">CH 7 · DECISION DESK</text>
      <g className="vt-needle" style={{ transform: `rotate(${ang(rate)}deg)` }}>
        <g className="vt-shake">
          <path className="vt-g-needle" d={`M${C - 4},${C + 34} L${C - 2},${C - 150} L${C + 2},${C - 150} L${C + 4},${C + 34} Z`} />
          <path className="vt-g-tip" d={`M${C - 2.4},${C - 118} L${C - 2},${C - 150} L${C + 2},${C - 150} L${C + 2.4},${C - 118} Z`} />
        </g>
      </g>
      <circle cx={C} cy={C} r={15} fill="url(#vt-chrome)" stroke="#2b3550" strokeWidth={2} />
      <path className="vt-g-glare" d={`M${C - 150},${C - 30} A160,160 0 0 1 ${C + 60},${C - 158} A190,190 0 0 0 ${C - 150},${C - 30} Z`} />
      <ellipse className="vt-g-glare2" cx={C - 70} cy={C - 95} rx={70} ry={30} transform={`rotate(-35 ${C - 70} ${C - 95})`} />
    </svg>
  );
}

/** Below the screen: an exit poll. When the home team won and when it lost, whose way did
 *  the blown calls go? Tilted 90s pie charts, turning slowly on the desk. */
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
        <p>If refs were handing home teams wins, the calls helping them would pile up in games they won. The opposite happens: when the home team lost, <b>{pct(lost.rate, 0)}</b> of blown calls went its way; when it won, only <b>{pct(wonR.rate, 0)}</b>.</p>
      </div>
      <div ref={ref} className={`vt-pies${seen ? " in" : ""}`}>
        {([false, true] as const).map((po) => (
          <div key={String(po)} className="vt-pie-group">
            <p className="vt-pie-race">{po ? "Playoffs" : "Regular season"}</p>
            <div className="vt-pie-pair">
              {([true, false] as const).map((won) => {
                const x = get(po, won);
                return <Pie key={String(won)} label={won ? "Home team won" : "Home team lost"} rate={x.rate} n={x.n} />;
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="vt-exit-key"><i className="h" /> Helped the home team <i className="a" /> Helped the away team · share of blown calls</p>
    </Reveal>
  );
}

function Pie({ label, rate, n }: { label: string; rate: number; n: number }) {
  const deg = rate * 360;
  const style = { "--h": `${deg}deg` } as CSSProperties;
  return (
    <figure className="vt-pie">
      <div className="vt-pie-stage" aria-hidden>
        <div className="vt-pie-disc" style={style}>
          {[6, 5, 4, 3, 2, 1].map((z) => <i key={z} className="edge" style={{ "--z": z } as CSSProperties} />)}
          <i className="top" />
        </div>
      </div>
      <figcaption>
        <b>{pct(rate, 0)}</b>
        <em>helped home</em>
        <span>{label}</span>
        <small>{num(n)} calls</small>
      </figcaption>
    </figure>
  );
}
