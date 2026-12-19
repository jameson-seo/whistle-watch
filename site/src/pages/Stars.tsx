import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Broadcast, Reveal, useGlitch, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type AllData, type Rate } from "../data";

type Side = "disadvantaged" | "committing";
type Round = 1 | 2;

const SIDES: { id: Side; label: string; what: string }[] = [
  { id: "disadvantaged", label: "Star gets fouled", what: "fouls on them" },
  { id: "committing", label: "Star commits it", what: "their fouls" },
];

/** CH 04, Replay center: a boxing-style tale of the tape. Round 1 is the call on the floor
 *  (raw numbers, stars look favoured). Go to the replay and round 2 compares the same call
 *  types in the same seasons: a draw. */
export function Stars() {
  const d = useD();
  const glitch = useGlitch();
  const [side, setSide] = useState<Side>("disadvantaged");
  const [round, setRound] = useState<Round>(1);
  const [wipe, setWipe] = useState(0);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const s = d.stars[side];
  const star = s.rates.find((r) => r.star)! as Rate;
  const rest = s.rates.find((r) => !r.star)! as Rate;
  const m = s.model;
  const two = round === 2;
  // Like-for-like: everyone else's rate times the odds ratio (close to a rate ratio at ~5%).
  const starRate = two ? rest.rate * m.odds_ratio : star.rate;
  const starRoll = useRoll(starRate * 100, 900);
  const restRoll = useRoll(rest.rate * 100, 900);
  const gap = two ? m.odds_ratio - 1 : star.rate / rest.rate - 1;
  // "Favoured": fewer missed fouls on stars, or more of the stars' own fouls let go.
  const favoured = side === "disadvantaged" ? gap < 0 : gap > 0;
  const draw = two || Math.abs(gap) < 0.02;
  const sd = SIDES.find((x) => x.id === side)!;

  const go = () => {
    clearTimeout(timer.current);
    if (two) { setRound(1); glitch(); return; }
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setWipe((w) => w + 1);
    timer.current = window.setTimeout(() => setRound(2), calm ? 0 : 650);
  };
  const pickSide = (x: Side) => {
    if (x === side) return;
    setSide(x);
    setRound(1);
    glitch();
  };

  return (
    <Broadcast
      className="bx-page"
      dek={<>Do stars get the whistle? The raw numbers say yes. <b>Go to the replay</b> and compare the same calls in the same seasons.</>}
      report={<Rankings d={d} />}
    >
      <div className={`bx r${round}`}>
        <div className="bx-top">
          <div className="cw-tabs" role="radiogroup" aria-label="Which side of the foul">
            {SIDES.map((x) => (
              <button key={x.id} role="radio" aria-checked={side === x.id} onClick={() => pickSide(x.id)}>{x.label}</button>
            ))}
          </div>
          <button className="bb red bx-go" onClick={go}>{two ? "◄◄ Back to the floor" : "▶ Go to the replay"}</button>
        </div>

        <section className="bx-ring" aria-live="polite">
          <i className="bx-beam l" aria-hidden /><i className="bx-beam r" aria-hidden />

          <div className="bx-corner red">
            <Glove />
            <p className="bx-name">Stars</p>
            <p className="bx-sub">Top 25 scorers each season</p>
          </div>

          <div className="bx-tape">
            <div className="bx-card" key={round}>
              <b>Round {round}</b>
              <span>{two ? "After review" : "Call on the floor"}</span>
            </div>
            <p className="bx-tape-h">Tale of the tape</p>
            <ol className="bx-lines" key={side}>
              <Line i={0} label="Fouls graded" a={num(star.n)} b={num(rest.n)} />
              <Line i={1} label="Missed" a={num(star.k)} b={num(rest.k)} />
              <Line i={2} label={two ? "Miss rate, like for like" : "Miss rate"} a={`${starRoll.toFixed(1)}%`} b={`${restRoll.toFixed(1)}%`} hot />
              <Line i={3} label="Odds vs everyone else" a={two ? `${m.odds_ratio.toFixed(2)}×` : "—"} b={two ? "1.00×" : "—"} dim={!two} />
            </ol>
            <div className={`bx-decision${draw ? " draw" : ""}`} key={`${round}${side}`}>
              <span>{two ? "Decision" : "On points"}</span>
              <b>{draw ? "Draw" : favoured ? "Stars win" : "Everyone else"}</b>
              <em>
                {two
                  ? `Same foul, same season: no difference (${m.lo.toFixed(2)}–${m.hi.toFixed(2)}×)`
                  : `${Math.abs(Math.round(gap * 100))}% ${gap < 0 ? "fewer" : "more"} of ${sd.what} missed`}
              </em>
            </div>
          </div>

          <div className="bx-corner blue">
            <Glove flip />
            <p className="bx-name">Everyone else</p>
            <p className="bx-sub">Every other player</p>
          </div>

          {wipe > 0 && <div className="bx-wipe" key={wipe} aria-hidden><span><b>7</b><i>Replay</i></span></div>}
        </section>
      </div>
    </Broadcast>
  );
}

function Line({ i, label, a, b, hot, dim }: { i: number; label: string; a: string; b: string; hot?: boolean; dim?: boolean }) {
  return (
    <li className={`${hot ? "hot" : ""}${dim ? " dim" : ""}`} style={{ "--i": i } as CSSProperties}>
      <span className="a">{a}</span>
      <span className="l">{label}</span>
      <span className="b">{b}</span>
    </li>
  );
}

function Glove({ flip }: { flip?: boolean }) {
  return (
    <span className={`bx-glove${flip ? " flip" : ""}`} aria-hidden>
      <svg viewBox="0 0 120 90">
        <rect className="cuff" x="4" y="30" width="34" height="46" rx="6" />
        <rect className="band" x="14" y="30" width="8" height="46" />
        <path className="mitt" d="M34 24 C 40 8, 70 3, 92 9 C 113 15, 119 40, 113 60 C 107 79, 86 85, 66 83 L 42 81 C 35 81, 32 75, 32 68 Z" />
        <path className="thumb" d="M56 32 C 64 18, 88 15, 99 26 C 103 31, 99 39, 92 37 C 82 34, 70 34, 62 39 C 55 42, 52 37, 56 32 Z" />
        <path className="crease" d="M66 56 C 82 53, 98 57, 108 66" />
        <path className="shine" d="M46 22 C 56 12, 74 9, 86 11" />
      </svg>
    </span>
  );
}

type Who = "committing" | "disadvantaged";
type Sort = "missed" | "rate";

/** Below the screen: pound-for-pound rankings. Pick a side of the foul, sort by count or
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
              <span className="pp-name">{r.player}{r.star && <b title="Star season">★</b>}{i === 0 && <Belt />}</span>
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

function Belt() {
  return (
    <svg className="pp-belt" viewBox="0 0 64 24" aria-label="Number one">
      <rect x="0" y="7" width="64" height="10" rx="2" className="strap" />
      <ellipse cx="32" cy="12" rx="14" ry="11" className="plate" />
      <ellipse cx="32" cy="12" rx="9" ry="7" className="inner" />
      <text x="32" y="15.5" textAnchor="middle">1</text>
    </svg>
  );
}
