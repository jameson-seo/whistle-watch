import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Broadcast, Reveal, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type AllData } from "../data";

/** CH 04, Traffic watch: a fixed traffic-camera shot of two lanes, with plain text
 *  boxes keyed over it the way a 90s station did. First look: the star lane looks
 *  clearer. Check again with the same foul in the same season: both lanes read the same. */
export function Stars() {
  const d = useD();
  const x = d.stars.disadvantaged;
  const star = x.rates.find((r) => r.star)!.rate * 100;
  const rest = x.rates.find((r) => !r.star)!.rate * 100;
  const same = rest * x.model.odds_ratio;
  const n = x.rates.reduce((t, r) => t + r.n, 0);
  const s1 = useRoll(star, 1200), r1 = useRoll(rest, 1200), s2 = useRoll(same, 1600);

  return (
    <Broadcast
      className="cam-page"
      dek={<>Do stars get the whistle? Camera 4 is on the star lane. Each number is <b>missed calls per 100 fouls</b> on the player. Lower means refs get it right more.</>}
      report={<Rankings d={d} />}
    >
      <div className="cam">
        <figure className="cam-feed" aria-label={`First look: stars ${star.toFixed(1)}, everyone else ${rest.toFixed(1)} missed per 100 fouls. Same foul, same season: both ${same.toFixed(1)}.`}>
          <div className="cam-shot">
            <Scene />
          </div>
          <i className="cam-grain" aria-hidden />
          <i className="cam-roll" aria-hidden />
          <p className="cam-id">Cam 4 · I-7 at Star Ave</p>
          <p className="cam-time">12-19 · 7:42P</p>

          <div className="cam-key">
            <div className="cam-box first">
              <p className="cam-box-h">First look</p>
              <p className="cam-line"><span>★ Star lane</span><b>{s1.toFixed(1)}</b><em>Looks clear</em></p>
              <p className="cam-line"><span>Everyone else</span><b>{r1.toFixed(1)}</b><em>Slow</em></p>
            </div>
            <div className="cam-box again">
              <p className="cam-box-h">Check again · same foul, same season</p>
              <p className="cam-line"><span>Both lanes</span><b>{s2.toFixed(1)}</b><em>Same speed</em></p>
            </div>
          </div>
        </figure>
        <p className="cam-foot"><b>No fast lane for stars.</b> They only look clearer because they get fouled on different plays. · {num(n)} fouls, last 2 minutes of close games</p>
      </div>
    </Broadcast>
  );
}

/** The camera's view: a divided highway running to the horizon under a sign gantry.
 *  Parked traffic, thin on the star side and backed up on the other. Drawn in a few
 *  flat greys; the CSS turns it into a soft, tinted video picture. */
function Scene() {
  const vx = 640; // vanishing point
  const car = (t: number, cx: number, key: string) => {
    const y = 150 + t * 270, w = 14 + t * 74, h = 8 + t * 36;
    const x = vx + (cx - vx) * t - w / 2;
    return (
      <g key={key} className="car">
        <rect x={x} y={y - h} width={w} height={h} rx={h * 0.2} />
        <rect className="win" x={x + w * 0.15} y={y - h * 0.9} width={w * 0.7} height={h * 0.32} />
        <rect className="tail" x={x + w * 0.06} y={y - h * 0.4} width={w * 0.16} height={h * 0.12} />
        <rect className="tail" x={x + w * 0.78} y={y - h * 0.4} width={w * 0.16} height={h * 0.12} />
      </g>
    );
  };
  // backed up on the everyone-else side, two cars on the star side
  const rest = [[0.22, 520], [0.3, 400], [0.38, 540], [0.46, 410], [0.55, 530], [0.64, 400], [0.74, 535], [0.86, 420], [0.97, 540]];
  const star = [[0.42, 840], [0.9, 760]];
  return (
    <svg viewBox="80 -70 860 490" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <rect className="sky" y="-80" width="1000" height="230" />
      <path className="hills" d="M0 150 L 0 118 C 120 100, 220 118, 330 108 S 560 96, 700 112 S 900 100, 1000 116 L 1000 150 Z" />
      <rect className="ground" y="150" width="1000" height="270" />
      <path className="road" d={`M${vx - 10} 150 L 300 420 L 600 420 L ${vx - 3} 150 Z`} />
      <path className="road" d={`M${vx + 3} 150 L 680 420 L 1010 420 L ${vx + 10} 150 Z`} />
      <path className="median" d={`M${vx - 3} 150 L 600 420 L 680 420 L ${vx + 3} 150 Z`} />
      <path className="lane" d={`M${vx - 6} 150 L 450 420 M${vx + 6} 150 L 845 420`} />
      {rest.map(([t, cx], i) => car(t, cx, `r${i}`))}
      {star.map(([t, cx], i) => car(t, cx, `s${i}`))}
      <g className="gantry">
        <rect x="300" y="160" width="8" height="140" />
        <rect x="915" y="160" width="8" height="140" />
        <rect x="300" y="162" width="620" height="8" />
        <rect className="sign" x="360" y="168" width="230" height="52" />
        <text x="475" y="202">Everyone else</text>
        <rect className="sign" x="680" y="168" width="220" height="52" />
        <text x="790" y="202">★ Star lane</text>
      </g>
      <g className="pole"><rect x="200" y="70" width="7" height="260" /><rect x="200" y="70" width="60" height="5" /></g>
    </svg>
  );
}

type Who = "committing" | "disadvantaged";
type Sort = "missed" | "rate";

/** Below the screen: the rankings. Pick a side of the foul, sort by count or
 *  rate, and change seasons like changing channels. A spotlight walks down the card. */
function Rankings({ d }: { d: AllData }) {
  const [who, setWho] = useState<Who>("committing");
  const [sort, setSort] = useState<Sort>("missed");
  const board = d.players_board[who];
  const seasons = useMemo(() => [...new Set(board.map((r) => r.season))].sort((a, b) => a - b), [board]);
  const [si, setSi] = useState(0); // 0 = all seasons
  const season = seasons[si] ?? 0;
  const floor = season === 0 ? 200 : 30;
  const rows = board
    .filter((r) => r.season === season && (sort === "missed" || r.involved >= floor))
    .sort((a, b) => sort === "missed" ? b.missed - a.missed || a.involved - b.involved : b.rate - a.rate || b.involved - a.involved)
    .slice(0, 10);
  const key = `${who}${sort}${season}`;
  const [spot, setSpot] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => { setSpot(0); }, [key]);
  useEffect(() => {
    if (held || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setSpot((x) => (x + 1) % Math.max(rows.length, 1)), 2600);
    return () => clearInterval(id);
  }, [held, rows.length]);
  const step = (dir: number) => setSi((x) => (x + dir + seasons.length) % seasons.length);
  const stars = rows.filter((r) => r.star).length;
  const rateTop = d.players_board.committing.filter((r) => r.season === 0 && r.involved >= 200)
    .sort((a, b) => b.rate - a.rate).slice(0, 3).map((r) => r.player);

  return (
    <Reveal as="section" className="pp">
      <div className="pp-words bc-words">
        <p className="bc-story-k">The rankings</p>
        <h2>Whose fouls get missed most</h2>
        <p>By raw count, stars crowd the top, but they're in the most late-game action. Sort by <b>highest rate</b> and the list turns into bigs who live in the paint: {rateTop.join(", ")}. <b>★</b> marks a star season.</p>
      </div>

      <div className="pp-card">
        <header className="pp-controls">
          <div className="pp-seg" role="radiogroup" aria-label="Side of the foul">
            <button role="radio" aria-checked={who === "committing"} onClick={() => setWho("committing")}>Got away with it</button>
            <button role="radio" aria-checked={who === "disadvantaged"} onClick={() => setWho("disadvantaged")}>Didn't get the call</button>
          </div>
          <div className="pp-seg" role="radiogroup" aria-label="Sort by">
            <button role="radio" aria-checked={sort === "missed"} onClick={() => setSort("missed")}>Most missed</button>
            <button role="radio" aria-checked={sort === "rate"} onClick={() => setSort("rate")}>Highest rate</button>
          </div>
          <div className="pp-chan" aria-label="Season">
            <button onClick={() => step(-1)} aria-label="Previous season">◄</button>
            <p><small>Season</small>{season === 0 ? "All seasons" : seasonLabel(season)}</p>
            <button onClick={() => step(1)} aria-label="Next season">►</button>
          </div>
        </header>

        <p className="pp-explain">
          {who === "committing" ? "Fouls they committed that refs missed" : "Fouls on them that refs missed"}
          {sort === "rate" && ` · share missed, min. ${floor} graded`}
          {stars > 0 && ` · ${stars} star${stars > 1 ? "s" : ""} in the top ${rows.length}`}
        </p>

        <ol className="pp-list" key={key} onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}>
          {rows.map((r, i) => (
            <li key={r.player} className={`${i === spot ? "on" : ""}${i === 0 ? " champ" : ""}`} style={{ "--i": i } as CSSProperties} onMouseEnter={() => setSpot(i)}>
              <span className="pp-rank">{i + 1}</span>
              <span className="pp-name">{r.player}{r.star && <b title="Star season">★</b>}</span>
              <span className="pp-val">{sort === "missed" ? r.missed : pct(r.rate)}</span>
              <span className="pp-of">{sort === "missed" ? `of ${num(r.involved)} graded` : `${r.missed} of ${num(r.involved)}`}</span>
            </li>
          ))}
          {rows.length === 0 && <li className="pp-none">Not enough graded fouls this season yet.</li>}
        </ol>
      </div>
    </Reveal>
  );
}
