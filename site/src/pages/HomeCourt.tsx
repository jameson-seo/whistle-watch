import { useState, type CSSProperties } from "react";
import { Broadcast, Reveal, useGlitch, useInView, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type AllData } from "../data";

type Race = "regular" | "playoffs";

/** CH 03, Decision desk: election night. Every blown call that helped one side is a vote
 *  for HOME or AWAY. A swingometer needle shows where the votes landed; switch races and it
 *  swings. Each season is a dot on the dial. */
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
      className="vt-page"
      dek={<>Every blown call that helped one team counts as a vote. <b>Pick a race</b> to see who got them.</>}
      report={<ExitPoll d={d} />}
    >
      <div className="vt">
        <div className="vt-top">
          <div className="cw-tabs" role="radiogroup" aria-label="Race">
            {(["regular", "playoffs"] as const).map((x) => (
              <button key={x} role="radio" aria-checked={race === x} onClick={() => pickRace(x)}>
                {x === "regular" ? "Regular season" : "Playoffs"}
              </button>
            ))}
          </div>
          <p className="vt-count">{num(r.n)} calls counted · 100% reporting</p>
        </div>

        <section className="vt-board" aria-live="polite" aria-label={`${race}: home ${pct(r.rate)}, away ${pct(1 - r.rate)}`}>
          <Side who="Home" share={home} votes={homeVotes} won={call === "Home"} race={race} />
          <Dial d={d} rate={r.rate} lo={r.lo} hi={r.hi} call={call} race={race} />
          <Side who="Away" share={100 - home} votes={awayVotes} won={call === "Away"} race={race} />
        </section>
      </div>
    </Broadcast>
  );
}

function Side({ who, share, votes, won, race }: { who: "Home" | "Away"; share: number; votes: number; won: boolean; race: Race }) {
  return (
    <div className={`vt-side ${who.toLowerCase()}${won ? " won" : ""}`}>
      <span className="vt-icon" aria-hidden>{who === "Home" ? <House /> : <Bus />}</span>
      <p className="vt-name">{who} team</p>
      <p className="vt-pct">{share.toFixed(1)}<small>%</small></p>
      <p className="vt-votes">{num(Math.round(votes))} calls</p>
      {won && <p className="vt-check" key={race}>✓ Projected</p>}
    </div>
  );
}

/** -90° (full left) is 60% home, +90° is 60% away. */
const ang = (share: number) => Math.max(-90, Math.min(90, ((0.5 - share) / 0.1) * 90));
const CX = 200, CY = 206;
const pt = (a: number, r: number) => [CX + r * Math.sin((a * Math.PI) / 180), CY - r * Math.cos((a * Math.PI) / 180)] as const;
const arc = (a1: number, a2: number, r: number) => {
  const [x1, y1] = pt(a1, r), [x2, y2] = pt(a2, r);
  return `M${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 0 1 ${x2.toFixed(1)},${y2.toFixed(1)}`;
};

function Dial({ d, rate, lo, hi, call, race }: { d: AllData; rate: number; lo: number; hi: number; call: string | null; race: Race }) {
  const [hover, setHover] = useState<number | null>(null);
  const seasons = d.home_bias.by_season;
  const s = hover !== null ? seasons[hover] : null;
  return (
    <div className="vt-dial">
      <svg viewBox="0 0 400 232" role="img" aria-label={`Needle at ${pct(rate)} home`}>
        <path className="vt-arc home" d={arc(-90, 0, 158)} />
        <path className="vt-arc away" d={arc(0, 90, 158)} />
        <path className="vt-band" d={arc(ang(hi), ang(lo), 158)} key={race} />
        {[0.4, 0.45, 0.5, 0.55, 0.6].map((t) => {
          const [x1, y1] = pt(ang(t), 182), [x2, y2] = pt(ang(t), 192), [tx, ty] = pt(ang(t), 210);
          const lab = t === 0.5 ? "50/50" : t > 0.5 ? `${Math.round(t * 100)} H` : `${Math.round((1 - t) * 100)} A`;
          return (
            <g key={t} className="vt-tick">
              <line x1={x1} y1={y1} x2={x2} y2={y2} />
              <text x={tx} y={ty + 5} textAnchor="middle">{lab}</text>
            </g>
          );
        })}
        {seasons.map((x, i) => {
          const [px, py] = pt(ang(x.rate), 112 - (i % 3) * 14);
          return (
            <g key={x.season} className={`vt-dot${hover === i ? " on" : ""}`} style={{ "--i": i } as CSSProperties}
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <circle className="hit" cx={px} cy={py} r={11} />
              <circle cx={px} cy={py} r={5} />
            </g>
          );
        })}
        <g className="vt-needle" style={{ transform: `rotate(${ang(rate)}deg)` }}>
          <g className="vt-shake">
            <path d={`M${CX - 5},${CY} L${CX},${CY - 150} L${CX + 5},${CY} Z`} />
          </g>
        </g>
        <circle className="vt-hub" cx={CX} cy={CY} r={13} />
      </svg>
      <p className={`vt-call${call ? " in" : ""}`} key={race}>
        <span>Projection</span>
        {call ? `Edge: ${call.toLowerCase()} team` : "Too close to call"}
      </p>
      <p className="vt-range">
        {s ? <>{seasonLabel(s.season)}: <b>{pct(s.rate)}</b> home · {num(s.n)} calls</>
          : <>Likely range {pct(lo)} – {pct(hi)} home · dots = seasons</>}
      </p>
    </div>
  );
}

function House() {
  return (
    <svg viewBox="0 0 16 14" shapeRendering="crispEdges">
      <path d="M7 0h2v1h1v1h1v1h1v1h1v1h1v1h1v2h-2v6h-4v-4h-2v4h-4v-6h-2v-2h1v-1h1v-1h1v-1h1v-1h1v-1h1z" />
    </svg>
  );
}

function Bus() {
  return (
    <svg viewBox="0 0 18 12" shapeRendering="crispEdges">
      <path d="M1 0h15v1h1v8h-2v1h-1v1h-2v-1h-1v-1h-4v1h-1v1h-2v-1h-1v-1h-2v-8h1z" />
      <path className="win" d="M2 2h3v3h-3zM6 2h3v3h-3zM10 2h3v3h-3zM14 2h2v3h-2z" />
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
        <b>{pct(rate, 0)}</b> home
        <span>{label}</span>
        <small>{num(n)} calls</small>
      </figcaption>
    </figure>
  );
}
