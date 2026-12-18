import { BarChart } from "../charts/BarChart";
import { Legend } from "../charts/core";
import { CLAIMS } from "../claims";
import { ClaimPage, useD } from "../components/Shell";
import { num, pct } from "../data";

export function Calls() {
  const d = useD();
  const trav = d.call_types.find((c) => c.subtype === "Traveling");
  const fouls = d.call_types.filter((c) => c.family === "Foul");
  const foulRate = fouls.reduce((a, c) => a + c.k, 0) / fouls.reduce((a, c) => a + c.n, 0);
  const rows = d.call_types.slice(0, 14).map((r) => ({
    key: `${r.family}${r.subtype}`,
    label: r.subtype ?? r.family,
    value: r.rate,
    muted: r.family !== "Foul",
    tip: (
      <>
        <strong>{r.family}: {r.subtype}</strong>
        <div>{pct(r.rate)} graded wrong ({pct(r.lo)}–{pct(r.hi)})</div>
        <div className="tip-sub">{num(r.missed_calls)} missed, {num(r.bad_calls)} wrongly called, {num(r.n)} graded</div>
      </>
    ),
  }));
  return (
    <ClaimPage
      claim={CLAIMS[1]}
      lede={<>Fouls, mostly. Fouls are graded wrong {pct(foulRate)} of the time. Violations aren't: {trav ? pct(trav.rate, 0) : "a large share"} of reviewed travels went uncalled.</>}
    >
      <div className="panel">
        <h2 className="panel-title">Share graded wrong, the 14 most-missed call types</h2>
        <Legend items={[{ label: "Fouls", color: "var(--c1)" }, { label: "Violations and turnovers", color: "var(--c2)" }]} />
        <BarChart row={Math.max(22, Math.min(28, Math.floor((window.innerHeight * 0.5) / rows.length)))} rows={rows} format={(v) => pct(v, 0)} max={Math.ceil(Math.max(...rows.map((r) => r.value)) * 10) / 10} />
      </div>
      <div className="notes">
        <p>
          Lane violations, defensive three-seconds, travels and five-second inbounds are graded as missed far more often than any foul.
          These aren't hard to see on video. Late in close games, refs mostly let them go, and the league's own reviewers mark that as an error.
        </p>
        <p className="aside">Nearly all of these errors are missed calls, not wrong whistles. Call types with at least 150 graded plays.</p>
      </div>
    </ClaimPage>
  );
}
