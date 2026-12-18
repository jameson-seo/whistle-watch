import { useMemo, useState } from "react";
import { IntervalChart } from "../charts/IntervalChart";
import { CLAIMS } from "../claims";
import { ClaimPage, useD } from "../components/Shell";
import { num, pct, seasonLabel, type Ref } from "../data";

type SortKey = "ratio" | "games" | "home_raw" | "official";

export function Refs() {
  const d = useD();
  const R = d.referees;
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("ratio");
  const [asc, setAsc] = useState(true);
  const [all, setAll] = useState(false);

  const sorted = useMemo(() => {
    const f = R.refs.filter((r) => r.official.toLowerCase().includes(q.toLowerCase()));
    return [...f].sort((a, b) => {
      const v = sort === "official" ? a.official.localeCompare(b.official) : ((a[sort] ?? 0) as number) - ((b[sort] ?? 0) as number);
      return asc ? v : -v;
    });
  }, [R.refs, q, sort, asc]);

  const plotRows = R.refs.map((r) => ({
    key: r.official, label: r.official, value: r.ratio, lo: r.lo, hi: r.hi, raw: r.errors / r.expected,
    highlight: q.length > 1 && r.official.toLowerCase().includes(q.toLowerCase()),
    tip: <RefTip r={r} />,
  }));

  const th = (k: SortKey, label: string) => (
    <th aria-sort={sort === k ? (asc ? "ascending" : "descending") : "none"}>
      <button className={`th-btn${sort === k ? " on" : ""}`} onClick={() => { if (sort === k) setAsc(!asc); else { setSort(k); setAsc(k === "official"); } }}>
        {label}{sort === k ? (asc ? " ↑" : " ↓") : ""}
      </button>
    </th>
  );

  // every ref is a thin row; size them so the whole chart fits the evidence monitor
  const rowH = Math.max(3, Math.min(8, Math.floor((window.innerHeight * 0.42) / Math.max(plotRows.length, 1))));
  return (
    <ClaimPage
      claim={CLAIMS[4]}
      lede={<>Barely. Raw error rates make some refs look twice as bad as others, but that's mostly the era they worked in. Adjusted, refs differ by about {pct(R.prior.sd_of_true_ratios, 1)}, and {R.credibly_better + R.credibly_worse} of {R.refs.length} stand out from average.</>}
    >
      <div className="panel">
        <h2 className="panel-title">Each ref's errors against what we'd expect for their seasons and calls</h2>
        <div className="ref-tools">
          <label className="search">
            <span className="sr-only">Find a referee</span>
            <input type="search" placeholder="Find a referee" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <span className="key"><i className="key-raw" /> raw score <i className="key-shrunk" /> after shrinkage, with 90% interval</span>
        </div>
        <IntervalChart rows={plotRows} reference={1} referenceLabel="1.00×: as expected" format={(v) => `${v.toFixed(2)}×`} domain={[0.7, 1.35]} rowHeight={rowH} showLabels={false} />
      </div>
      <div className="notes">
        <p>
          Error rates halved between 2015 and 2025, so a ref who retired in 2018 looks bad just for when they worked. For every graded
          play we estimate the chance of an error from its season and call type alone, add those up per ref, and compare. Then each
          score is pulled toward average by how little data it rests on (empirical Bayes). The hollow dots are where refs start; the
          solid dots are where the evidence leaves them.
        </p>
      </div>
      <div className="panel table-panel">
        <table className="data-table">
          <caption className="sr-only">Referees ranked by error score</caption>
          <thead>
            <tr>
              {th("official", "Referee")}
              {th("games", "Games")}
              <th className="num">Errors / expected</th>
              {th("ratio", "Error score")}
              {th("home_raw", "Helped home")}
            </tr>
          </thead>
          <tbody>
            {(all ? sorted : sorted.slice(0, 10)).map((r) => (
              <tr key={r.official}>
                <td>{r.official}<span className="sub">{seasonLabel(r.seasons[0])} to {seasonLabel(r.seasons[1])}</span></td>
                <td className="num">{num(r.games)}</td>
                <td className="num">{num(r.errors)} / {r.expected.toFixed(0)}</td>
                <td className="num"><strong>{r.ratio.toFixed(2)}×</strong> <span className="sub inline">{r.lo.toFixed(2)}–{r.hi.toFixed(2)}</span></td>
                <td className="num">{r.home_raw === null ? "–" : pct(r.home_raw, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {sorted.length > 10 && (
          <button className="btn small-btn" onClick={() => setAll(!all)}>{all ? "Show the top 10" : `Show all ${sorted.length} refs`}</button>
        )}
      </div>
      <p className="aside page-aside">
        Reports don't say which official missed a call, so each error counts against the whole crew, which blurs individual differences.
        Refs with at least {R.min_games} audited games.
      </p>
    </ClaimPage>
  );
}

function RefTip({ r }: { r: Ref }) {
  return (
    <>
      <strong>{r.official}</strong>
      <div>{r.ratio.toFixed(2)}× expected errors (90% interval {r.lo.toFixed(2)}–{r.hi.toFixed(2)})</div>
      <div className="tip-sub">{num(r.games)} games, {num(r.errors)} errors against {r.expected.toFixed(0)} expected</div>
    </>
  );
}
