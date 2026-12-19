import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Broadcast, Reveal, useGlitch, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type AllData, type Rate } from "../data";

type Side = "disadvantaged" | "committing";

const SIDES: { id: Side; label: string; what: string }[] = [
  { id: "disadvantaged", label: "Star gets fouled", what: "fouls on them" },
  { id: "committing", label: "Star commits it", what: "their fouls" },
];

/** CH 04, Chopper 7 traffic: the two kinds of player as two roads seen from the news
 *  helicopter. Each road posts its missed calls per 100 fouls twice: on the surface (raw)
 *  and for the same foul in the same season. The star road only looks clearer. */
export function Stars() {
  const d = useD();
  const glitch = useGlitch();
  const [side, setSide] = useState<Side>("disadvantaged");
  const s = d.stars[side];
  const star = s.rates.find((r) => r.star)! as Rate;
  const rest = s.rates.find((r) => !r.star)! as Rate;
  const m = s.model;
  const same = rest.rate * m.odds_ratio;
  const raw = star.rate / rest.rate - 1;
  const sd = SIDES.find((x) => x.id === side)!;
  const pickSide = (x: Side) => {
    if (x === side) return;
    setSide(x);
    glitch();
  };

  return (
    <Broadcast
      className="tr-page"
      dek={<>Do stars get the whistle? Chopper 7 is over the league. The number on each road is <b>missed calls per 100 {sd.what}</b>: lower means refs get it right more.</>}
      report={<Rankings d={d} />}
    >
      <div className="tr">
        <div className="tr-top">
          <div className="cw-tabs" role="radiogroup" aria-label="Which side of the foul">
            {SIDES.map((x) => (
              <button key={x.id} role="radio" aria-checked={side === x.id} onClick={() => pickSide(x.id)}>{x.label}</button>
            ))}
          </div>
        </div>

        <section className="tr-map" aria-live="polite">
          <MapBack />
          <Chopper />
          <div className="tr-heads" aria-hidden>
            <span />
            <p>On the surface<small>raw numbers</small></p>
            <p>Same foul, same season<small>like for like</small></p>
          </div>
          <Road cls="star" shield="★" name="Star Expwy" note="Top 25 scorers each season" a={star.rate} b={same} k={`s${side}`} speed={5.2} />
          <Road cls="rest" shield="1" name="Everyone Else Ave" note="Every other player" a={rest.rate} b={rest.rate} k={`r${side}`} speed={6} />
          <p className="tr-report">
            <b>Chopper 7 says:</b> the star road <em>looks</em> {Math.abs(Math.round(raw * 100))}% {raw < 0 ? "clearer" : "busier"}, but it carries different traffic.
            Same foul, same season, both roads read the same ({m.odds_ratio.toFixed(2)}×). <b>No fast lane for stars.</b>
          </p>
          <p className="tr-tag"><b>Chopper 7</b> Live over the league · {num(star.n + rest.n)} fouls graded</p>
        </section>
      </div>
    </Broadcast>
  );
}

/** One road: shield, moving lane with cars, and its two posted readings. */
function Road({ cls, shield, name, note, a, b, k, speed }: { cls: string; shield: string; name: string; note: string; a: number; b: number; k: string; speed: number }) {
  return (
    <div className={`tr-road ${cls}`} style={{ "--sp": `${speed}s` } as CSSProperties}>
      <div className="tr-id">
        <i className="tr-shield">{shield}</i>
        <p>{name}<small>{note}</small></p>
      </div>
      <div className="tr-lane" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => <i key={i} className={`tr-car c${i % 3}`} style={{ "--i": i } as CSSProperties} />)}
      </div>
      <Reading v={a} k={`${k}a`} />
      <Reading v={b} k={`${k}b`} />
    </div>
  );
}

function Reading({ v, k }: { v: number; k: string }) {
  const x = useRoll(v * 100, 1000);
  return <p className="tr-read" key={k}>{x.toFixed(1)}</p>;
}

/** The map under the roads: a street grid and a river, drifting slowly like a chopper shot. */
function MapBack() {
  return (
    <svg className="tr-back" viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <g className="grid">
        {Array.from({ length: 17 }, (_, i) => <line key={`v${i}`} x1={i * 50} y1="0" x2={i * 50 - 60} y2="400" />)}
        {Array.from({ length: 9 }, (_, i) => <line key={`h${i}`} x1="0" y1={i * 50} x2="800" y2={i * 50 + 20} />)}
      </g>
      <path className="river" d="M-20 330 C 120 280, 220 380, 360 330 S 600 260, 820 300" />
      <rect className="blk" x="560" y="40" width="70" height="40" />
      <rect className="blk" x="120" y="60" width="50" height="30" />
      <circle className="park" cx="690" cy="350" r="34" />
    </svg>
  );
}

/** The news helicopter, bobbing in the corner with its spotlight sweeping the roads. */
function Chopper() {
  return (
    <div className="tr-chopper" aria-hidden>
      <i className="tr-beam" />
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
