import { useState, type CSSProperties } from "react";
import { Broadcast, useGlitch, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { seasonLabel, type TeamTotal } from "../data";

const WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

/** CH 06, Sports desk: the luck standings. All 30 teams ranked by blown calls that helped
 *  them minus ones that hurt them. Most sit inside what luck alone would do; the flagged
 *  ones don't. Pick a team for its scoreboard and its season-by-season record. */
export function Teams() {
  const d = useD();
  const t = d.teams;
  const glitch = useGlitch();
  const rows = [...t.total].sort((a, b) => b.net - a.net);
  const [team, setTeam] = useState(rows[0].team);
  const sel = rows.find((r) => r.team === team)!;
  const maxNet = Math.max(...rows.map((r) => Math.abs(r.net)));
  const out = rows.filter((r) => Math.abs(r.z) > 2);
  const half = Math.ceil(rows.length / 2);
  const pick = (x: string) => { if (x !== team) { setTeam(x); glitch(); } };

  const col = (list: TeamTotal[], start: number) => (
    <ol className="sd-col" start={start + 1}>
      {list.map((r, i) => {
        const flag = Math.abs(r.z) > 2;
        return (
          <li key={r.team} style={{ "--i": start + i } as CSSProperties}>
            <button className={`sd-row${r.team === team ? " on" : ""}${flag ? " flag" : ""}`} aria-pressed={r.team === team} onClick={() => pick(r.team)}
              aria-label={`${start + i + 1}. ${r.team}: net ${signed(r.net)}${flag ? ", beyond luck" : ""}`}>
              <span className="sd-rk">{start + i + 1}</span>
              <span className="sd-tm">{r.team}</span>
              <span className="sd-bar"><i className={r.net >= 0 ? "up" : "dn"} style={{ width: `${(Math.abs(r.net) / maxNet) * 50}%` }} /></span>
              <span className="sd-net">{signed(r.net)}</span>
              <span className="sd-flag" aria-hidden>{flag ? "★" : ""}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );

  return (
    <Broadcast
      title={`Most teams' luck evens out. ${WORDS[out.length] ?? out.length} ${out.length === 1 ? "doesn't" : "don't"}.`}
      dek={`Blown calls that helped minus ones that hurt, since 2015. Luck alone would push about ${Math.round(t.expected_beyond_2sd_by_chance)} team past the line; ${t.beyond_2sd} are.`}
      crawl={[
        ...out.map((r) => `${r.team} ${signed(r.net)} ★ beyond luck`),
        `Luck alone would flag about ${t.expected_beyond_2sd_by_chance.toFixed(1)} teams`,
        ...rows.slice(0, 3).map((r) => `${r.team}: ${r.for} helped, ${r.against} hurt`),
      ]}
      osd={<>FINAL ►<br /><span>STANDINGS</span></>}
    >
      <div className="sd">
        <section className="sd-board bc-panel" aria-label="Luck standings">
          <p className="bc-strip"><b>Luck standings</b><span>net blown calls · ★ beyond what luck explains</span></p>
          <div className="sd-cols">
            {col(rows.slice(0, half), 0)}
            {col(rows.slice(half), half)}
          </div>
        </section>
        <Scoreboard key={sel.team} r={sel} rank={rows.indexOf(sel) + 1} seasons={t.by_season.filter((s) => s.team === sel.team).sort((a, b) => a.season - b.season)} />
      </div>
    </Broadcast>
  );
}

function Scoreboard({ r, rank, seasons }: { r: TeamTotal; rank: number; seasons: { season: number; net: number }[] }) {
  const helped = useRoll(r.for, 900);
  const hurt = useRoll(r.against, 900);
  const flag = Math.abs(r.z) > 2;
  const max = Math.max(4, ...seasons.map((s) => Math.abs(s.net)));
  return (
    <aside className="sd-score bc-glass" aria-live="polite">
      <header className="sd-top">
        <h2>{r.team}</h2>
        <p className="vcr">#{rank} of 30</p>
      </header>
      <div className="sd-led">
        <div><p>Helped</p><b>{Math.round(helped)}</b></div>
        <div><p>Hurt</p><b>{Math.round(hurt)}</b></div>
      </div>
      <p className={`sd-verdict${flag ? " flag" : ""}`}>
        Net {signed(r.net)} · {flag ? (r.net > 0 ? "★ Luckier than chance" : "★ Unluckier than chance") : "Within luck"}
      </p>
      <div className="sd-spark" aria-label="Net by season">
        {seasons.map((s, i) => (
          <span key={s.season} title={`${seasonLabel(s.season)}: ${signed(s.net)}`} style={{ "--i": i } as CSSProperties}>
            <i className={s.net >= 0 ? "up" : "dn"} style={{ height: `${(Math.abs(s.net) / max) * 50}%` }} />
            <em>'{String(s.season).slice(2)}</em>
          </span>
        ))}
      </div>
    </aside>
  );
}
