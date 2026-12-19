import { useEffect, useState, type CSSProperties } from "react";
import { Broadcast, Reveal, useGlitch, useInView, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { seasonLabel, type AllData, type TeamTotal } from "../data";

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");
const EAST = new Set(["ATL", "BKN", "BOS", "CHA", "CHI", "CLE", "DET", "IND", "MIA", "MIL", "NYK", "ORL", "PHI", "TOR", "WAS"]);
const CYCLE_MS = 4200;

/** CH 05, Sports desk: the luck standings, set up like a 90s sports-desk board. A score
 *  bug across the top features one team at a time (it tours the league on its own until
 *  you pick one); below it, both conferences' standings by net blown calls. */
export function Teams() {
  const d = useD();
  const t = d.teams;
  const glitch = useGlitch();
  // season filter: 0 = all seasons. A season's rows use the same helped / hurt / net,
  // with the same coin-flip score (net over the square root of all blown calls).
  const seasonList = [...new Set(t.by_season.map((r) => r.season))].sort((a, b) => a - b);
  const [season, setSeason] = useState(0);
  const rows: TeamTotal[] = (season === 0 ? t.total : t.by_season.filter((r) => r.season === season).map((r) => ({
    ...r, net_per_100: 0, z: r.for + r.against ? r.net / Math.sqrt(r.for + r.against) : 0,
  }))).slice().sort((a, b) => b.net - a.net);
  const step = (dir: number) => {
    const i = season === 0 ? seasonList.length : seasonList.indexOf(season);
    const n = (i + dir + seasonList.length + 1) % (seasonList.length + 1);
    setSeason(n === seasonList.length ? 0 : seasonList[n]);
    glitch();
  };
  const east = rows.filter((r) => EAST.has(r.team));
  const west = rows.filter((r) => !EAST.has(r.team));
  const maxNet = Math.max(...rows.map((r) => Math.abs(r.net)));
  const [team, setTeam] = useState(rows[0].team);
  const [touring, setTouring] = useState(true);
  // after a pick, the desk goes back on tour by itself once you leave it alone
  useEffect(() => {
    if (touring) return;
    const id = setTimeout(() => setTouring(true), 15000);
    return () => clearTimeout(id);
  }, [touring, team]);
  const sel = rows.find((r) => r.team === team) ?? rows[0];

  // the desk tours the league: next team in league order every few seconds
  useEffect(() => {
    if (!touring) return;
    const id = setTimeout(() => setTeam(rows[(rows.findIndex((r) => r.team === team) + 1) % rows.length].team), CYCLE_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [team, touring, season]);

  const pick = (x: string) => { setTouring(false); if (x !== team) { setTeam(x); glitch(); } };

  const conf = (name: string, list: TeamTotal[]) => (
    <section className="ds-conf" aria-label={`${name} standings`}>
      <h3 className="ds-conf-h"><span>{name}</span><em>Net</em></h3>
      <ol>
        {list.map((r, i) => {
          const flag = Math.abs(r.z) > 2;
          return (
            <li key={r.team} style={{ "--i": i } as CSSProperties}>
              <button className={`ds-row${r.team === team ? " on" : ""}`} aria-pressed={r.team === team} onClick={() => pick(r.team)}
                aria-label={`${r.team}: net ${signed(r.net)}${flag ? ", beyond luck" : ""}`}>
                <span className="ds-rk">{i + 1}</span>
                <span className="ds-tm">{r.team}{flag && <b aria-hidden>★</b>}</span>
                <span className="ds-bar"><i className={r.net >= 0 ? "up" : "dn"} style={{ width: `${(Math.abs(r.net) / maxNet) * 50}%` }} /></span>
                <span className="ds-net">{signed(r.net)}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );

  return (
    <Broadcast
      className="ds-page"
      report={<Streaks d={d} />}
      dek={<>Tonight on the sports desk: the <b>luck standings</b>. Blown calls that went a team's way minus ones that went against it, since 2015. Luck alone would push about {Math.round(t.expected_beyond_2sd_by_chance)} team past the line; <b>{t.beyond_2sd} are ★</b>.</>}
    >
      <div className="ds">
        <Bug key={`${sel.team}${season}`} r={sel} season={season} rank={rows.indexOf(sel) + 1} touring={touring}
          onTour={() => { setTouring(true); glitch(); }}
          seasons={t.by_season.filter((s) => s.team === sel.team).sort((a, b) => a.season - b.season)} />
        <div className="ds-board bc-panel">
          <div className="bc-strip ds-strip">
            <b>Luck standings</b><span>helped minus hurt · ★ beyond luck</span>
            <div className="ds-season" role="group" aria-label="Season">
              <button onClick={() => step(-1)} aria-label="Earlier season">◄</button>
              <output key={season}>{season === 0 ? "All seasons" : seasonLabel(season)}</output>
              <button onClick={() => step(1)} aria-label="Later season">►</button>
            </div>
          </div>
          <div className="ds-confs">
            {conf("Eastern Conference", east)}
            {conf("Western Conference", west)}
          </div>
        </div>
      </div>
    </Broadcast>
  );
}

/** The score bug: one wide strip across the top, like the scores bar on a 90s sportscast. */
function Bug({ r, rank, seasons, touring, onTour, season }: {
  r: TeamTotal; rank: number; season: number; seasons: { season: number; net: number }[]; touring: boolean; onTour: () => void;
}) {
  const helped = useRoll(r.for, 700);
  const hurt = useRoll(r.against, 700);
  const flag = Math.abs(r.z) > 2;
  const max = Math.max(4, ...seasons.map((s) => Math.abs(s.net)));
  return (
    <section className="ds-bug" aria-live="polite" aria-label={`${r.team} luck`}>
      <div className="ds-plate">
        <p className="vcr">#{rank} of 30 · {season === 0 ? "since '15" : seasonLabel(season)}</p>
        <h2>{r.team}</h2>
      </div>
      <div className="ds-led"><p>Helped</p><b>{Math.round(helped)}</b></div>
      <div className="ds-led"><p>Hurt</p><b>{Math.round(hurt)}</b></div>
      <div className={`ds-verdict${flag ? " flag" : ""}`}>
        <p className="big-num">{signed(r.net)}</p>
        <span>{flag ? (r.net > 0 ? "★ Luckier than chance" : "★ Unluckier than chance") : "Within luck"}</span>
      </div>
      <div className="ds-spark" aria-label="Net by season">
        {seasons.map((s, i) => (
          <span key={s.season} className={s.season === season ? "on" : undefined} title={`${seasonLabel(s.season)}: ${signed(s.net)}`} style={{ "--i": i } as CSSProperties}>
            <i className={s.net >= 0 ? "up" : "dn"} style={{ height: `${(Math.abs(s.net) / max) * 50}%` }} />
            <em>'{String(s.season).slice(2)}</em>
          </span>
        ))}
      </div>
      <i className="ds-glint" aria-hidden />
      <div className="ds-tour">
        {touring
          ? <><span className="ds-onair"><i />Around the league</span><span className="ds-timer" style={{ animationDuration: `${CYCLE_MS}ms` }} /></>
          : <button onClick={onTour}>► Resume the tour</button>}
      </div>
    </section>
  );
}

/** One focused section: each season's luckiest team, and what happened to it next year. */
function Streaks({ d }: { d: AllData }) {
  const t = d.teams;
  const last = Math.max(...t.by_season.map((r) => r.season));
  const net = new Map(t.by_season.map((r) => [`${r.team}${r.season}`, r.net]));
  const seasons = [...new Set(t.by_season.map((r) => r.season))].filter((s) => s < last).sort((a, b) => a - b);
  const pairs = seasons.map((s) => {
    const top = t.by_season.filter((r) => r.season === s).reduce((a, b) => (b.net > a.net ? b : a));
    return { season: s, team: top.team, now: top.net, next: net.get(`${top.team}${s + 1}`) ?? 0 };
  });
  const max = Math.max(...pairs.flatMap((p) => [Math.abs(p.now), Math.abs(p.next)]));
  const kept = pairs.filter((p) => p.next >= p.now).length;
  const avgNow = pairs.reduce((a, p) => a + p.now, 0) / pairs.length;
  const avgNext = pairs.reduce((a, p) => a + p.next, 0) / pairs.length;
  const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <Reveal as="section" className="ds-streak">
      <div className="ds-streak-h">
        <p className="bc-story-k">Does luck stick?</p>
        <h2>Lucky one year, back to earth the next</h2>
        <p>Each season's luckiest team, and how it did the following year. On average they went from <b>{signed(Math.round(avgNow))}</b> to <b>{signed(Math.round(avgNext))}</b>. {kept === 0 ? "Not one stayed as lucky." : `Only ${kept} of ${pairs.length} stayed as lucky.`} If refs were picking favourites, the same teams would keep showing up.</p>
      </div>
      <div ref={ref} className={`ds-pairs bc-panel${seen ? " in" : ""}`}>
        <p className="bc-strip"><b>Luckiest team</b><span>that season ► the next</span></p>
        <ol>
          {pairs.map((p, i) => (
            <li key={p.season} style={{ "--i": i } as CSSProperties}>
              <span className="ds-ps">{seasonLabel(p.season)}</span>
              <span className="ds-pt">{p.team}</span>
              <span className="ds-pb"><i className="now" style={{ width: `${(p.now / max) * 100}%` }} /><b>{signed(p.now)}</b></span>
              <span className="ds-arrow" aria-hidden>►</span>
              <span className="ds-pb"><i className={p.next >= 0 ? "next" : "neg"} style={{ width: `${(Math.max(0, p.next) / max) * 100}%` }} /><b>{signed(p.next)}</b></span>
            </li>
          ))}
        </ol>
      </div>
    </Reveal>
  );
}
