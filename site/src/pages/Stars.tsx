import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Broadcast, Reveal, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type AllData, type Lane, type Rate } from "../data";

const LANES: Record<string, { name: string; ex: string }> = {
  Personal: { name: "Personal fouls", ex: "reach-ins, holds, bumps" },
  Shooting: { name: "Shooting fouls", ex: "contact on a shot" },
  Offensive: { name: "Offensive fouls", ex: "charges, illegal screens" },
  "Loose Ball": { name: "Loose-ball fouls", ex: "scrums for rebounds" },
  Other: { name: "Everything else", ex: "mostly defensive 3 seconds" },
};

/** Traffic conditions, the way a 90s traffic report grades a road. */
const condition = (r: number) => (r < 0.04 ? "Moving" : r < 0.06 ? "Slow" : "Jammed");

/** CH 04, Chopper 7 traffic. Each foul type is a lane; how often refs miss that kind of
 *  foul is how jammed it is. Stars and everyone else are cars. Lane by lane the jams are
 *  the same for both; everyone else just drives more in the jammed lanes, so their
 *  average comes out worse. */
export function Stars() {
  const d = useD();
  const s = d.stars.disadvantaged;
  const star = s.rates.find((r) => r.star)! as Rate;
  const rest = s.rates.find((r) => !r.star)! as Rate;
  const c = d.stars.committing.rates;
  const cStar = c.find((r) => r.star)!.rate, cRest = c.find((r) => !r.star)!.rate;
  const lanes = s.lanes;
  const nStar = lanes.reduce((t, l) => t + l.n_star, 0), nRest = lanes.reduce((t, l) => t + l.n_rest, 0);
  const slow = lanes.filter((l) => l.rate >= 0.06);
  const share = (n: number, of: number) => Math.round((n / of) * 100);
  const slowStar = share(slow.reduce((t, l) => t + l.n_star, 0), nStar);
  const slowRest = share(slow.reduce((t, l) => t + l.n_rest, 0), nRest);

  return (
    <Broadcast
      className="tr-page"
      dek={<>Do refs miss fewer fouls when the player getting fouled is a <b>star</b>? Chopper 7 checks the roads. Each lane is a kind of foul; the more calls refs miss there, the worse the jam.</>}
      report={<Rankings d={d} />}
    >
      <div className="tr">
        <section className="tr-map">
          <MapBack />
          <Chopper />
          <div className="tr-roads">
            <div className="tr-heads" aria-hidden>
              <p>Lane<small>kind of foul</small></p>
              <p>Traffic<small>share of each group's fouls: <i className="dot star" /> stars <i className="dot rest" /> everyone else</small></p>
              <p>Missed per 100<small><i className="dot star" /> star · <i className="dot rest" /> rest</small></p>
            </div>
            {lanes.map((l, i) => (
              <LaneRow key={l.lane} l={l} i={i} nStar={nStar} nRest={nRest} />
            ))}
          </div>

          <aside className="tr-trip">
            <p className="tr-trip-k">Average trip</p>
            <p className="tr-trip-q">Out of every 100 fouls on…</p>
            <div className="tr-trip-row star"><span>★ Stars</span><b><Roll v={star.rate * 100} /></b><em>missed</em></div>
            <div className="tr-trip-row rest"><span>Everyone else</span><b><Roll v={rest.rate * 100} /></b><em>missed</em></div>
            <p className="tr-trip-why">
              Looks like stars get the calls. But in the <b>four main lanes the jams are the same</b> for both.
              The gap comes from the jammed lanes, where everyone else drives more: {slowRest}% of their fouls vs {slowStar}% for stars.
            </p>
            <p className="tr-trip-end">Verdict: no fast lane for stars.</p>
            <p className="tr-trip-note">Same story when a star commits the foul: {(cStar * 100).toFixed(1)} vs {(cRest * 100).toFixed(1)}.</p>
          </aside>

          <p className="tr-tag"><b>Chopper 7 traffic</b> Jam = refs miss a lot of that foul · last 2 minutes of close games · {num(star.n + rest.n)} fouls</p>
        </section>
      </div>
    </Broadcast>
  );
}

function Roll({ v }: { v: number }) {
  const x = useRoll(v, 1100);
  return <>{x.toFixed(1)}</>;
}

/** One lane: its name, a road with cars in proportion to each group's share of fouls of
 *  this kind, the jam level, and the miss rate for each group. */
function LaneRow({ l, i, nStar, nRest }: { l: Lane; i: number; nStar: number; nRest: number }) {
  const info = LANES[l.lane] ?? { name: l.lane, ex: "" };
  const cond = condition(l.rate);
  // 10 cars per group across all lanes; at least one if the group has any fouls here.
  const cs = Math.max(l.n_star ? 1 : 0, Math.round((l.n_star / nStar) * 10));
  const cr = Math.max(l.n_rest ? 1 : 0, Math.round((l.n_rest / nRest) * 10));
  const cars = [...Array(cs).fill("star"), ...Array(cr).fill("rest")];
  // shuffle deterministically so the two groups interleave
  const mixed = cars.map((c, j) => ({ c, o: (j * 7919) % 101 })).sort((a, b) => a.o - b.o).map((x) => x.c);
  const sp = cond === "Moving" ? 7 : cond === "Slow" ? 11 : 20;
  const f = (r: number | null) => (r == null ? "–" : (r * 100).toFixed(1));
  return (
    <div className={`tr-lane-row ${cond.toLowerCase()}`} style={{ "--i": i, "--sp": `${sp}s` } as CSSProperties}>
      <p className="tr-lane-name">{info.name}<small>{info.ex}</small></p>
      <div className="tr-lane" aria-label={`${share(l.n_star, nStar)}% of star fouls, ${share(l.n_rest, nRest)}% of everyone else's`}>
        {mixed.map((c, j) => <i key={j} className={`tr-car ${c}`} style={{ "--j": j, "--n": mixed.length } as CSSProperties} />)}
        <span className="tr-share"><b>{share(l.n_star, nStar)}%</b> <em>{share(l.n_rest, nRest)}%</em></span>
        <span className={`tr-cond ${cond.toLowerCase()}`}>{cond}</span>
      </div>
      <p className="tr-lane-rate"><span className="star">{f(l.rate_star)}</span><span className="rest">{f(l.rate_rest)}</span></p>
    </div>
  );
}

const share = (n: number, of: number) => Math.round((n / of) * 100);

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
