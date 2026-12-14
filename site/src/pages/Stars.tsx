import { IntervalChart } from "../charts/IntervalChart";
import { CLAIMS } from "../claims";
import { ClaimPage, useD } from "../components/Shell";
import { num, pct, pval, type Model } from "../data";

export function Stars() {
  const d = useD();
  const s = d.stars, tv = d.national_tv, hm = d.home_bias.model_missed_foul_home;
  const mk = (key: string, label: string, m: Model, desc: string) => ({
    key, label, value: m.odds_ratio, lo: m.lo, hi: m.hi,
    tip: (
      <>
        <strong>{label}</strong>
        <div>Odds ratio {m.odds_ratio.toFixed(2)} (95% interval {m.lo.toFixed(2)}–{m.hi.toFixed(2)})</div>
        <div className="tip-sub">{desc}, {pval(m.p_value)}, n = {num(m.n)}</div>
      </>
    ),
  });
  const rows = [
    mk("cs", "Star fouls", s.committing.model, "odds the foul goes uncalled"),
    mk("ds", "Star is fouled", s.disadvantaged.model, "odds the foul on them goes uncalled"),
    mk("hm", "Home player fouls", hm, "odds the foul goes uncalled"),
    mk("tv", "National TV game", tv.model, "odds any play is graded wrong"),
  ];
  const rawStar = s.disadvantaged.rates.find((r) => r.star)!;
  const rawOther = s.disadvantaged.rates.find((r) => !r.star)!;

  return (
    <ClaimPage
      claim={CLAIMS[3]}
      lede={<>It looks true at first: fouls on stars go uncalled {pct(rawStar.rate)} of the time, against {pct(rawOther.rate)} for everyone else. Compare the same kind of foul in the same season, and the gap disappears.</>}
    >
      <div className="panel">
        <h2 className="panel-title">Does it change the odds of a missed call? (1.00 means no)</h2>
        <IntervalChart rows={rows} reference={1} referenceLabel="1.00: no effect" format={(v) => v.toFixed(2)} domain={[0.8, 1.25]} log labelWidth={150} />
      </div>
      <div className="notes">
        <p>
          Stars draw a different mix of fouls than role players: more shooting fouls, fewer loose-ball scrums. Those call types have very
          different miss rates. A logistic regression that holds call type and season fixed finds no star effect either way, and no
          national-TV effect.
        </p>
        <p className="aside">Star: {s.definition.charAt(0).toLowerCase() + s.definition.slice(1)} Lines are 95% intervals.</p>
      </div>
    </ClaimPage>
  );
}
