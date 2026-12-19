import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Broadcast, Reveal, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type AllData } from "../data";

/** CH 04, Chopper 7 traffic: two highways crossing. The east-west road is "star gets
 *  fouled", the north-south road is "star commits it". On each road one direction is
 *  stars, the other is everyone else, and each posts its missed calls per 100 fouls. */
export function Stars() {
  const d = useD();
  const get = (side: "disadvantaged" | "committing") => {
    const x = d.stars[side];
    const star = x.rates.find((r) => r.star)!.rate * 100;
    const rest = x.rates.find((r) => !r.star)!.rate * 100;
    return { star, rest };
  };
  const f = get("disadvantaged"), c = get("committing");
  const n = d.stars.disadvantaged.rates.reduce((t, r) => t + r.n, 0);

  return (
    <Broadcast
      className="tr-page"
      dek={<>Do stars get the whistle? Two highways, two directions each. The number is <b>missed calls per 100 fouls</b>. Lower is better.</>}
      report={<Rankings d={d} />}
    >
      <div className="tr">
        <div className="tr-map">
          <Junction f={f} c={c} />
          <Chopper />
        </div>
        <p className="tr-verdict">
          <b>Chopper 7 says:</b> stars look clearer getting fouled ({f.star.toFixed(1)} vs {f.rest.toFixed(1)}), but only because they get fouled on different plays.
          Same foul, same season, both directions read the same. <em>No fast lane for stars.</em>
        </p>
        <p className="tr-foot">Last 2 minutes of close games · {num(n)} fouls graded</p>
      </div>
    </Broadcast>
  );
}

type Road = { star: number; rest: number };

/** The map: two crossing highways drawn as one SVG so it always fits the screen. */
function Junction({ f, c }: { f: Road; c: Road }) {
  return (
    <svg className="tr-svg" viewBox="0 0 900 430" role="img" aria-label={`Star gets fouled: stars ${f.star.toFixed(1)}, everyone else ${f.rest.toFixed(1)} missed per 100. Star commits it: stars ${c.star.toFixed(1)}, everyone else ${c.rest.toFixed(1)}.`}>
      <rect className="land" x="0" y="0" width="900" height="430" />
      <rect className="blk" x="380" y="300" width="160" height="100" />
      <path className="river" d="M560 430 C 600 360, 700 380, 760 320 S 860 270, 900 280" />

      {/* north-south: star commits it */}
      <g className="road">
        <rect x="236" y="0" width="96" height="430" />
        <line className="mid" x1="284" y1="0" x2="284" y2="430" />
      </g>
      {/* east-west: star gets fouled */}
      <g className="road">
        <rect x="0" y="176" width="900" height="96" />
        <line className="mid" x1="0" y1="224" x2="900" y2="224" />
      </g>
      <rect className="box" x="236" y="176" width="96" height="96" />

      <g className="cars">
        {[0, 1, 2].map((i) => <rect key={`e${i}`} className="car star east" style={{ animationDelay: `${-i * 3}s` }} x="-40" y="190" width="34" height="18" />)}
        {[0, 1, 2].map((i) => <rect key={`w${i}`} className="car rest west" style={{ animationDelay: `${-i * 3.4}s` }} x="900" y="240" width="34" height="18" />)}
        {[0, 1].map((i) => <rect key={`n${i}`} className="car star north" style={{ animationDelay: `${-i * 3.5}s` }} x="296" y="430" width="18" height="34" />)}
        {[0, 1].map((i) => <rect key={`s${i}`} className="car rest south" style={{ animationDelay: `${-i * 3.9}s` }} x="254" y="-40" width="18" height="34" />)}
      </g>

      <Sign x={600} y={6} w={236} text="Star gets fouled" />
      <Sign x={14} y={6} w={216} text="Star commits it" />

      <Callout x={600} y={50} tone="star" dir="Eastbound ▶" who="Stars" v={f.star} />
      <Callout x={600} y={290} tone="rest" dir="◀ Westbound" who="Everyone else" v={f.rest} />
      <Callout x={14} y={50} tone="star" dir="▲ Northbound" who="Stars" v={c.star} />
      <Callout x={14} y={290} tone="rest" dir="▼ Southbound" who="Everyone else" v={c.rest} />
    </svg>
  );
}

function Sign({ x, y, w, text }: { x: number; y: number; w: number; text: string }) {
  return (
    <g className="sign" transform={`translate(${x} ${y})`}>
      <rect x="4" y="4" width={w} height="34" className="sh" />
      <rect width={w} height="34" />
      <text x={w / 2} y="24">{text}</text>
    </g>
  );
}

function Callout({ x, y, tone, dir, who, v }: { x: number; y: number; tone: string; dir: string; who: string; v: number }) {
  const r = useRoll(v, 1100);
  return (
    <g className={`call ${tone}`} transform={`translate(${x} ${y})`}>
      <rect x="6" y="6" width="200" height="116" className="sh" />
      <rect width="200" height="116" className="bg" />
      <rect width="200" height="30" className="hd" />
      <text className="dir" x="10" y="21">{dir}</text>
      <text className="who" x="10" y="56">{who}</text>
      <text className="num" x="190" y="96">{r.toFixed(1)}</text>
      <text className="unit" x="10" y="94">missed</text>
      <text className="unit" x="10" y="110">per 100</text>
    </g>
  );
}

/** The news helicopter, bobbing over the junction. */
function Chopper() {
  return (
    <div className="tr-chopper" aria-hidden>
      <svg viewBox="0 0 120 60">
        <rect className="rotor" x="8" y="4" width="92" height="4" />
        <rect className="mast" x="52" y="7" width="4" height="9" />
        <path className="tail" d="M70 26 L 112 22 L 112 28 L 72 34 Z" />
        <rect className="tailrotor" x="108" y="14" width="4" height="20" />
        <path className="body" d="M26 20 C 30 14, 64 13, 74 22 C 80 28, 76 40, 62 42 L 34 42 C 20 42, 18 28, 26 20 Z" />
        <path className="glass" d="M28 22 C 32 18, 44 17, 48 20 L 48 32 L 26 32 C 24 28, 25 25, 28 22 Z" />
        <text x="54" y="35">7</text>
        <path className="skid" d="M26 50 L 72 50 M34 42 L 32 50 M62 42 L 64 50" />
      </svg>
    </div>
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
