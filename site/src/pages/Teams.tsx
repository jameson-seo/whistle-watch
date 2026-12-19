import { useState, type CSSProperties } from "react";
import { Broadcast, Checked, Stats, Story, useGlitch, useInView, useRoll, useSize } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { seasonLabel, type AllData, type TeamTotal } from "../data";

const WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

/** CH 05, Sports desk: the luck standings. All 30 teams ranked by blown calls that helped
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
      report={<Report d={d} />}
      title={`Most teams' luck evens out. ${WORDS[out.length] ?? out.length} ${out.length === 1 ? "doesn't" : "don't"}.`}
      dek={`Blown calls that helped minus ones that hurt, since 2015. Luck alone would push about ${Math.round(t.expected_beyond_2sd_by_chance)} team past the line; ${t.beyond_2sd} are.`}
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

function corr(a: number[], b: number[]) {
  const ma = a.reduce((x, y) => x + y, 0) / a.length;
  const mb = b.reduce((x, y) => x + y, 0) / b.length;
  let n = 0, da = 0, db = 0;
  a.forEach((x, i) => { n += (x - ma) * (b[i] - mb); da += (x - ma) ** 2; db += (b[i] - mb) ** 2; });
  return n / Math.sqrt(da * db);
}

function Report({ d }: { d: AllData }) {
  const t = d.teams;
  const rows = [...t.total].sort((a, b) => b.z - a.z);
  const top = rows[0];
  const bottom = rows[rows.length - 1];
  const net = new Map(t.by_season.map((r) => [`${r.team}${r.season}`, r.net]));
  const pairs = t.by_season.filter((r) => net.has(`${r.team}${r.season + 1}`));
  const carry = corr(pairs.map((r) => r.net), pairs.map((r) => net.get(`${r.team}${r.season + 1}`)!));
  const topSeasons = t.by_season.filter((r) => r.team === top.team);
  const neverBelow = topSeasons.every((r) => r.net >= 0);
  return (
    <>
      <Stats items={[
        { value: t.beyond_2sd, format: (v) => `${Math.round(v)}`, label: "Teams beyond luck", note: `Out of 30. Pure chance would put about ${t.expected_beyond_2sd_by_chance.toFixed(1)} there.` },
        { value: top.net_per_100, format: (v) => `+${v.toFixed(0)}`, label: `${top.team}: net calls per 100 games`, note: `${top.for} blown calls helped them, ${top.against} hurt them.` },
        { value: Math.abs(bottom.net_per_100), format: (v) => `−${v.toFixed(0)}`, label: `${bottom.team}: net calls per 100 games`, note: `${bottom.for} helped, ${bottom.against} hurt.` },
        { value: carry, format: (v) => v.toFixed(2), label: "How much luck carries over", note: "Correlation of a team's net from one season to the next. 0 means none." },
      ]} />

      <Story kicker="Luck or a pattern?" title="A few teams are out past the luck line"
        figure={<ZStrip rows={rows} />}>
        <p>Every blown call helps one team and hurts the other. Over a decade each team has been on both ends a few hundred times, and if mistakes were random, its net would land inside the shaded band 95% of the time.</p>
        <p>That predicts about {t.expected_beyond_2sd_by_chance.toFixed(1)} teams outside the band. <b>{t.beyond_2sd}</b> are: {rows.filter((r) => r.z > 2).map((r) => r.team).join(" and ")} on the lucky side, {rows.filter((r) => r.z < -2).map((r) => r.team).join(", ")} on the unlucky side.</p>
        <p>But luck doesn't stick from year to year (correlation {carry.toFixed(2)}), which is hard to square with refs targeting a team.{neverBelow ? <> The exception is <b>{top.team}</b>: in {topSeasons.length} seasons its net has never once been below zero.</> : null}</p>
      </Story>

      <Checked
        how={<>
          <p>Each blown call is credited to the team it helped and charged to the team it hurt. A team's <b>net</b> is helped minus hurt, since 2015.</p>
          <p>If each blown call were a coin flip between the two teams, a team's net would have a spread of the square root of its total; how many of those spreads it sits from zero is its score. Past 2 counts as beyond luck, which a fair coin does about 4.6% of the time.</p>
        </>}
        limits={[
          "With 30 teams, one or two will land past the line by chance every time; five is more than that, but not wildly more.",
          "A net shows who mistakes helped, not why. How a team plays changes which calls it ends up in.",
          "The current season is partly played.",
        ]}
      />
    </>
  );
}

/** All 30 teams on one line by how far they sit from luck, with the luck band shaded. */
function ZStrip({ rows }: { rows: TeamTotal[] }) {
  const [box, { w }] = useSize<HTMLDivElement>();
  const [ref, seen] = useInView<HTMLDivElement>();
  const H = 190, pad = 26, mid = 96;
  const x = (z: number) => pad + ((z + 4) / 8) * (w - pad * 2);
  const sorted = [...rows].sort((a, b) => a.z - b.z);
  return (
    <div ref={ref}>
      <p className="bc-strip"><b>Distance from luck</b><span>shaded = what chance allows</span></p>
      <div ref={box} className={`sd-z${seen ? " in" : ""}`}>
        {w > 0 && (
          <svg width={w} height={H}>
            <rect className="sd-zband" x={x(-2)} width={x(2) - x(-2)} y={20} height={H - 62} />
            <line className="lo-avg" x1={x(0)} x2={x(0)} y1={20} y2={H - 42} />
            {[-4, -2, 0, 2, 4].map((t) => <text key={t} className="lo-tx" x={x(t)} y={H - 20} textAnchor="middle">{t === 0 ? "EVEN" : t > 0 ? `+${t}` : `−${-t}`}</text>)}
            <text className="lo-tx" x={pad} y={H - 4}>◄ HURT MORE</text>
            <text className="lo-tx" x={w - pad} y={H - 4} textAnchor="end">HELPED MORE ►</text>
            {sorted.map((r, i) => {
              const out = Math.abs(r.z) > 2;
              const cy = mid + ((i % 3) - 1) * 20;
              return (
                <g key={r.team} className={`sd-zt${out ? " out" : ""}`} style={{ transitionDelay: `${i * 25}ms` }}>
                  <circle cx={seen ? x(r.z) : x(0)} cy={cy} r={out ? 8 : 6} />
                  {out && <text x={seen ? x(r.z) : x(0)} y={cy - 13} textAnchor="middle">{r.team}</text>}
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
