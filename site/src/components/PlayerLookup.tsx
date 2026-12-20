import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Reveal } from "./Broadcast";
import "./player-lookup.css";
import { num, pct, seasonLabel, type PlayerLookup as Lookup } from "../data";

type Who = "committing" | "disadvantaged";
type Sort = "missed" | "rate";
type Line = { player: string; involved: number; missed: number; rate: number; star: boolean };

/** One player's totals for a scope (0 = all seasons) on one side of the foul. */
function lineFor(name: string, rows: number[][], who: Who, season: number): Line | null {
  const pick = season === 0 ? rows : rows.filter((r) => r[0] === season);
  if (!pick.length) return null;
  const [ni, ki] = who === "committing" ? [1, 2] : [3, 4];
  const involved = pick.reduce((t, r) => t + r[ni], 0);
  const missed = pick.reduce((t, r) => t + r[ki], 0);
  if (!involved) return null;
  return { player: name, involved, missed, rate: missed / involved, star: pick.some((r) => r[5] === 1) };
}

/** The player lookup under the referee draw: the leaders on either side of the foul, by
 *  count or rate, all seasons or one, and a search box that pulls up any player's line
 *  season by season. */
export function PlayerLookup({ data }: { data: Lookup }) {
  const players = data.players;
  const [who, setWho] = useState<Who>("committing");
  const [sort, setSort] = useState<Sort>("missed");
  const seasons = useMemo(() => [0, ...[...new Set(players.flatMap((p) => p.seasons.map((s) => s[0])))].sort((a, b) => a - b)], [players]);
  const [si, setSi] = useState(0);
  const season = seasons[si] ?? 0;
  const floor = season === 0 ? 200 : 30;
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(() => players
    .map((p) => lineFor(p.name, p.seasons, who, season))
    .filter((r): r is Line => !!r && (sort === "missed" || r.involved >= floor))
    .sort((a, b) => sort === "missed" ? b.missed - a.missed || a.involved - b.involved : b.rate - a.rate || b.involved - a.involved)
    .slice(0, 10), [players, who, season, sort, floor]);

  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return players.filter((p) => p.name.toLowerCase().includes(t)).slice(0, 6).map((p) => p.name);
  }, [q, players]);

  const key = `${who}${sort}${season}`;
  const [spot, setSpot] = useState(0);
  const [held, setHeld] = useState(false);
  // a new list starts its spotlight at the top (set during render, React's pattern for resetting on a change)
  const [spotFor, setSpotFor] = useState(key);
  if (spotFor !== key) { setSpotFor(key); setSpot(0); }
  useEffect(() => {
    if (held || open || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setSpot((x) => (x + 1) % Math.max(rows.length, 1)), 2600);
    return () => clearInterval(id);
  }, [held, open, rows.length]);
  const step = (dir: number) => setSi((x) => (x + dir + seasons.length) % seasons.length);
  const pick = (name: string) => { setOpen(name); setQ(""); };
  const card = open ? players.find((p) => p.name === open) : null;

  return (
    <Reveal as="section" className="pp">
      <div className="pp-words bc-words">
        <p className="bc-story-k">Player lookup</p>
        <h2>Whose fouls get missed</h2>
        <p>The other side of the whistle: the players in those calls. See who <b>gets away with it</b> most and who <b>doesn't get the call</b>, by season, or look up anyone. <b>★</b> marks a season as a top-25 scorer.</p>
      </div>

      <div className="pp-card">
        <div className="pp-search">
          <label htmlFor="pp-q">Look up a player</label>
          <input id="pp-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name…" autoComplete="off"
            onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) pick(hits[0]); }} />
          {hits.length > 0 && (
            <ul className="pp-hits">
              {hits.map((h) => <li key={h}><button onClick={() => pick(h)}>{h}</button></li>)}
            </ul>
          )}
          {q.trim().length >= 2 && hits.length === 0 && <p className="pp-nohit">No player by that name with 10+ graded fouls.</p>}
        </div>

        <div className="pp-body">
          <div className="pp-leaders" aria-hidden={!!card} style={card ? { visibility: "hidden" } : undefined}>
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
              {" · tap a name for their season-by-season line"}
            </p>

            <ol className="pp-list" key={key} onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}>
              {rows.map((r, i) => (
                <li key={r.player} className={`${i === spot ? "on" : ""}${i === 0 ? " champ" : ""}`} style={{ "--i": i } as CSSProperties} onMouseEnter={() => setSpot(i)}>
                  <span className="pp-rank">{i + 1}</span>
                  <button className="pp-name" onClick={() => pick(r.player)}>{r.player}{r.star && <b title="Top-25 scorer that season">★</b>}</button>
                  <span className="pp-val">{sort === "missed" ? r.missed : pct(r.rate)}</span>
                  <span className="pp-of">{sort === "missed" ? `of ${num(r.involved)} graded` : `${r.missed} of ${num(r.involved)}`}</span>
                </li>
              ))}
              {rows.length === 0 && <li className="pp-none">Not enough graded fouls this season yet.</li>}
            </ol>
          </div>
          {card && <PlayerCard name={card.name} rows={card.seasons} onBack={() => setOpen(null)} />}
        </div>
      </div>
    </Reveal>
  );
}

/** One player, season by season, both sides of the foul. */
function PlayerCard({ name, rows, onBack }: { name: string; rows: number[][]; onBack: () => void }) {
  const tot = rows.reduce((t, r) => [t[0] + r[1], t[1] + r[2], t[2] + r[3], t[3] + r[4]], [0, 0, 0, 0]);
  const cell = (n: number, k: number) => n ? <><b>{k}</b> of {n}<em>{pct(k / n)}</em></> : <span className="pp-dash">–</span>;
  return (
    <div className="pp-player" key={name}>
      <header className="pp-player-h">
        <p>{name}</p>
        <button onClick={onBack}>◄ Back to the leaders</button>
      </header>
      <div className="pp-scroll">
      <table className="pp-table">
        <thead>
          <tr><th>Season</th><th>Got away with it<small>their fouls refs missed</small></th><th>Didn't get the call<small>fouls on them refs missed</small></th></tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r[0]} style={{ "--i": i } as CSSProperties}>
              <td>{seasonLabel(r[0])}{r[5] === 1 && <b className="pp-st" title="Top-25 scorer that season">★</b>}</td>
              <td>{cell(r[1], r[2])}</td>
              <td>{cell(r[3], r[4])}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td>All seasons</td><td>{cell(tot[0], tot[1])}</td><td>{cell(tot[2], tot[3])}</td></tr>
        </tfoot>
      </table>
      </div>
    </div>
  );
}
