import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Broadcast, Reveal, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type AllData } from "../data";

/** CH 04, Traffic watch: two highways crossing, drawn the way a 90s station showed a
 *  traffic map. East-west is "star gets fouled", north-south is "star commits it". On
 *  each road stars drive one way and everyone else the other, and each direction posts
 *  its missed calls per 100 fouls. */
export function Stars() {
  const d = useD();
  const get = (side: "disadvantaged" | "committing") => {
    const x = d.stars[side];
    return { star: x.rates.find((r) => r.star)!.rate * 100, rest: x.rates.find((r) => !r.star)!.rate * 100 };
  };
  const f = get("disadvantaged"), c = get("committing");
  const n = d.stars.disadvantaged.rates.reduce((t, r) => t + r.n, 0);

  return (
    <Broadcast
      className="tw-page"
      dek={<>Do stars get the whistle? Chopper 7 is over two highways. Each number is <b>missed calls per 100 fouls</b>. Lower is better.</>}
      report={<Rankings d={d} />}
    >
      <div className="tw">
        <section className="tw-card">
          <header className="tw-head">
            <b>Traffic watch</b>
            <span>Live from Chopper 7</span>
            <em>{num(n)} fouls · last 2 min</em>
          </header>
          <Junction f={f} c={c} />
          <footer className="tw-foot">
            <b>No fast lane for stars</b>
            <span>Stars only look clearer getting fouled: they get fouled on different plays. Same foul, same season, no gap.</span>
          </footer>
        </section>
      </div>
    </Broadcast>
  );
}

type Road = { star: number; rest: number };

function Junction({ f, c }: { f: Road; c: Road }) {
  return (
    <svg className="tw-map" viewBox="0 0 1000 330" role="img" aria-label={`Star gets fouled: stars ${f.star.toFixed(1)}, everyone else ${f.rest.toFixed(1)} missed per 100. Star commits it: stars ${c.star.toFixed(1)}, everyone else ${c.rest.toFixed(1)}.`}>
      <g className="road">
        <rect className="bed" x="-10" y="135" width="1020" height="64" />
        <line className="edge" x1="0" y1="135" x2="1000" y2="135" />
        <line className="edge" x1="0" y1="199" x2="1000" y2="199" />
        <line className="mid" x1="0" y1="167" x2="1000" y2="167" />
      </g>
      <g className="road">
        <rect className="bed" x="296" y="-10" width="64" height="350" />
        <line className="edge" x1="296" y1="0" x2="296" y2="135" /><line className="edge" x1="296" y1="199" x2="296" y2="330" />
        <line className="edge" x1="360" y1="0" x2="360" y2="135" /><line className="edge" x1="360" y1="199" x2="360" y2="330" />
        <line className="mid" x1="328" y1="0" x2="328" y2="135" /><line className="mid" x1="328" y1="199" x2="328" y2="330" />
      </g>

      {[0, 1, 2, 3].map((i) => <rect key={`e${i}`} className="car star east" style={{ animationDelay: `${-i * 2.6}s` }} x="-40" y="145" width="28" height="13" />)}
      {[0, 1, 2, 3].map((i) => <rect key={`w${i}`} className="car rest west" style={{ animationDelay: `${-i * 2.9}s` }} x="1000" y="176" width="28" height="13" />)}
      {[0, 1].map((i) => <rect key={`n${i}`} className="car star north" style={{ animationDelay: `${-i * 2.4}s` }} x="338" y="330" width="13" height="28" />)}
      {[0, 1].map((i) => <rect key={`s${i}`} className="car rest south" style={{ animationDelay: `${-i * 2.7}s` }} x="305" y="-40" width="13" height="28" />)}

      <Tag x={470} y={151} w={230} text="◄ Star gets fouled ►" />
      <Tag x={372} y={16} w={210} text="▲ Star commits it ▼" />

      <Box x={700} y={22} tone="star" dir="East ►" who="Stars" v={f.star} />
      <Box x={700} y={214} tone="rest" dir="◄ West" who="Everyone else" v={f.rest} />
      <Box x={14} y={22} tone="star" dir="▲ North" who="Stars" v={c.star} />
      <Box x={14} y={214} tone="rest" dir="▼ South" who="Everyone else" v={c.rest} />
    </svg>
  );
}

function Tag({ x, y, w, text }: { x: number; y: number; w: number; text: string }) {
  return (
    <g className="tag" transform={`translate(${x} ${y})`}>
      <rect width={w} height="32" />
      <text x={w / 2} y="23">{text}</text>
    </g>
  );
}

function Box({ x, y, tone, dir, who, v }: { x: number; y: number; tone: string; dir: string; who: string; v: number }) {
  const r = useRoll(v, 1100);
  return (
    <g className={`box ${tone}`} transform={`translate(${x} ${y})`}>
      <rect className="sh" x="6" y="6" width="270" height="96" />
      <rect className="bg" width="270" height="96" />
      <rect className="hd" width="270" height="28" />
      <text className="dir" x="10" y="21">{dir}</text>
      <text className="who" x="260" y="21">{who}</text>
      <text className="num" x="12" y="82">{r.toFixed(1)}</text>
      <text className="unit" x="258" y="64">missed</text>
      <text className="unit" x="258" y="82">per 100 fouls</text>
    </g>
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
