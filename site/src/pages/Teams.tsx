import { DivergingChart } from "../charts/DivergingChart";
import { CLAIMS } from "../claims";
import { ClaimPage, useD } from "../components/Shell";
import { num, pct, type PlayerRow } from "../data";

export function Teams() {
  const d = useD();
  const T = d.teams;
  const rows = T.total.map((t) => ({
    key: t.team, label: t.team, value: t.net,
    tip: (
      <>
        <strong>{t.team}</strong>
        <div>{t.net > 0 ? "+" : ""}{t.net} net ({t.for} mistakes helped, {t.against} hurt)</div>
        <div className="tip-sub">{num(t.games)} audited games, {t.z > 0 ? "+" : ""}{t.z.toFixed(1)} standard deviations from a coin flip</div>
      </>
    ),
  }));
  const top = T.total[0], bottom = T.total[T.total.length - 1];
  return (
    <ClaimPage
      claim={CLAIMS[5]}
      lede={<>Since 2015 it nearly evens out. {top.team} has come out {top.net} mistakes ahead and {bottom.team} {Math.abs(bottom.net)} behind, a little more spread than luck alone would give.</>}
      wide={
        <>
          <div className="player-cols">
            <Players title="Got away with it most" sub="Uncalled fouls they committed" rows={d.players.got_away_with} tone="pink" />
            <Players title="Didn't get the call most" sub="Uncalled fouls against them" rows={d.players.didnt_get_the_call} tone="teal" />
          </div>
          <p className="aside page-aside">Player lists are counts: players who are on the floor late in close games pile up more of both.</p>
        </>
      }
    >
      <div className="panel">
        <h2 className="panel-title">Mistakes that helped minus mistakes that hurt, regular season</h2>
        <DivergingChart row={Math.max(13, Math.min(18, Math.floor((window.innerHeight * 0.55) / rows.length)))} rows={rows} format={(v) => (v > 0 ? `+${v}` : `${v}`)} posLabel="helped" negLabel="hurt" />
      </div>
      <div className="notes">
        <p>
          If every mistake were a coin flip, about {T.expected_beyond_2sd_by_chance} of 30 teams would land more than two standard
          deviations from zero by luck. {T.beyond_2sd} do. So some teams may really have had a slight edge, but no team is anywhere near
          one bad call a game.
        </p>
      </div>
    </ClaimPage>
  );
}

function Players({ title, sub, rows, tone }: { title: string; sub: string; rows: PlayerRow[]; tone: string }) {
  return (
    <div className={`panel player-panel tone-${tone}`}>
      <h2 className="panel-title">{title}</h2>
      <p className="panel-sub">{sub}</p>
      <ol className="player-list">
        {rows.slice(0, 8).map((r) => (
          <li key={r.player}>
            <span className="pl-name">{r.player}</span>
            <span className="pl-n">{r.missed}</span>
            <span className="pl-rate">{pct(r.rate)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
