import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Broadcast, Reveal, useGlitch, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type AllData, type Rate } from "../data";

type Side = "disadvantaged" | "committing";

const SIDES: { id: Side; label: string; what: string }[] = [
  { id: "disadvantaged", label: "Star gets fouled", what: "fouls on them" },
  { id: "committing", label: "Star commits it", what: "their fouls" },
];

/** CH 04, At the pump: a 90s gas-price report. The price is missed calls per 100 fouls.
 *  "Posted" is the raw number (stars look cheaper); "Same grade" compares the same kind of
 *  foul in the same season, and the prices match. */
export function Stars() {
  const d = useD();
  const glitch = useGlitch();
  const [side, setSide] = useState<Side>("disadvantaged");
  const s = d.stars[side];
  const star = s.rates.find((r) => r.star)! as Rate;
  const rest = s.rates.find((r) => !r.star)! as Rate;
  const m = s.model;
  // Same grade: everyone else's rate times the odds ratio (close to a rate ratio at ~5%).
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
      className="gs-page"
      dek={<>Do stars get the whistle? Here's the price: <b>missed calls per 100 fouls</b>. Lower means refs get it right more often.</>}
      report={<Rankings d={d} />}
    >
      <div className="gs">
        <div className="gs-top">
          <div className="cw-tabs" role="radiogroup" aria-label="Which side of the foul">
            {SIDES.map((x) => (
              <button key={x.id} role="radio" aria-checked={side === x.id} onClick={() => pickSide(x.id)}>{x.label}</button>
            ))}
          </div>
        </div>

        <section className="gs-lot" aria-live="polite">
          <Pennants />
          <div className="gs-sign">
            <header className="gs-sign-head"><span>★</span> Whistle <b>Price watch</b></header>
            <div className="gs-board">
              <span />
              <p className="gs-col">Posted<small>raw numbers</small></p>
              <p className="gs-col">Same grade<small>same foul, same season</small></p>
              <p className="gs-grade star">Stars</p>
              <Price v={star.rate} k={`s${side}`} />
              <Price v={same} k={`ss${side}`} />
              <p className="gs-grade">Everyone<br />else</p>
              <Price v={rest.rate} k={`r${side}`} />
              <Price v={rest.rate} k={`rr${side}`} />
            </div>
            <p className="gs-sign-foot">Missed calls per 100 {sd.what} · {num(star.n + rest.n)} graded</p>
            <i className="gs-pole" aria-hidden />
          </div>

          <div className="gs-side">
            <Pump total={star.n + rest.n} missed={star.k + rest.k} k={side} />
            <div className="gs-report">
              <p className="gs-report-k">Reporting from the pump</p>
              <p>
                <b>Posted:</b> stars look {(side === "disadvantaged" ? raw < 0 : raw > 0) ? "cheaper" : "pricier"}.{" "}
                {Math.abs(Math.round(raw * 100))}% {raw < 0 ? "fewer" : "more"} of {sd.what} get missed.
              </p>
              <p>
                <b>Same grade:</b> compare the same kind of foul in the same season and it's the <em>same price</em> ({m.odds_ratio.toFixed(2)}× everyone else's).
              </p>
              <p className="gs-why">The raw gap comes from the mix: stars are in different kinds of fouls than everyone else, not treated differently.</p>
            </div>
          </div>
        </section>
      </div>
    </Broadcast>
  );
}

/** A gas-sign price: whole and tenths big, hundredths small, rolling into place. */
function Price({ v, k }: { v: number; k: string }) {
  const x = useRoll(v * 100, 1100);
  const [a, b] = x.toFixed(2).split(".");
  return (
    <p className="gs-price" key={k}>
      <span>{a}.{b[0]}</span><sup>{b[1]}</sup>
    </p>
  );
}

/** The pump keeps running: graded calls and missed calls count up, then reset. */
function Pump({ total, missed, k }: { total: number; missed: number; k: string }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setT(1); return; }
    setT(0);
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = ((now - start) % 14000) / 11000;
      setT(Math.min(1, p));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [k]);
  const g = Math.floor(total * t), mi = Math.floor(missed * t);
  return (
    <div className="gs-pump" aria-label={`${num(total)} fouls graded, ${num(missed)} missed`}>
      <p className="gs-pump-h">Pump 7</p>
      <div className="gs-meter"><span>Fouls graded</span><b>{String(g).padStart(6, "0")}</b></div>
      <div className="gs-meter"><span>Missed</span><b className="red">{String(mi).padStart(6, "0")}</b></div>
      <i className="gs-hose" aria-hidden />
    </div>
  );
}

/** Gas-station pennant strings waving over the lot. */
function Pennants() {
  const n = 22;
  return (
    <div className="gs-flags" aria-hidden>
      {[0, 1].map((row) => (
        <div key={row} className={`row r${row}`}>
          {Array.from({ length: n }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} className={["r", "y", "b", "w"][(i + row) % 4]} />)}
        </div>
      ))}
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
