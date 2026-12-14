import { IntervalChart } from "../charts/IntervalChart";
import { CLAIMS } from "../claims";
import { ClaimPage, useD } from "../components/Shell";
import { num, pct, pval } from "../data";

export function HomeCourt() {
  const d = useD();
  const h = d.home_bias;
  const rob = h.robustness_by_result;
  const cell = (po: boolean, won: boolean) => rob.find((r) => r.playoff === po && r.home_won === won)!;
  const liftLost = cell(true, false).rate - cell(false, false).rate;
  const liftWon = cell(true, true).rate - cell(false, true).rate;

  const rows = [
    { key: "rs", label: "Regular season", r: h.regular_season, hl: false },
    { key: "po", label: "Playoffs", r: h.playoffs, hl: true },
    ...rob.map((r) => ({
      key: `${r.playoff}${r.home_won}`,
      label: `${r.playoff ? "Playoffs" : "Regular"}, home ${r.home_won ? "won" : "lost"}`,
      r,
      hl: r.playoff,
    })),
  ].map(({ key, label, r, hl }) => ({
    key, label, value: r.rate, lo: r.lo, hi: r.hi, highlight: hl,
    tip: (
      <>
        <strong>{label}</strong>
        <div>{pct(r.rate)} of mistakes helped the home team</div>
        <div className="tip-sub">{num(r.k)} of {num(r.n)} errors, 95% interval {pct(r.lo)}–{pct(r.hi)}</div>
      </>
    ),
  }));

  return (
    <ClaimPage
      claim={CLAIMS[2]}
      lede={<>Not in the regular season: {pct(h.regular_season.rate)} of mistakes help the home team, a coin flip. In the playoffs it's {pct(h.playoffs.rate)}, and that gap is hard to explain by chance ({pval(h.playoffs.p_value_vs_regular)}).</>}
    >
      <div className="panel">
        <h2 className="panel-title">Share of mistakes that helped the home team</h2>
        <IntervalChart rows={rows} reference={0.5} referenceLabel="50%: no edge" format={(v) => pct(v, 0)} domain={[0.35, 0.75]} labelWidth={170} />
      </div>
      <div className="notes">
        <p>
          Playoff home teams are usually the better seed, so the bottom four rows compare like with like: games the home team won, and
          games it lost. In both, playoff home teams get a bigger share than regular-season home teams in the same spot (+{(liftLost * 100).toFixed(0)} points
          when they lost, +{(liftWon * 100).toFixed(0)} when they won), though for teams that won the gap is within the noise.
        </p>
        <p className="aside">
          Mistakes tend to favour the team that ends up losing (they're one reason it stayed close), which is why each group is
          compared with its own regular-season group rather than with 50%. With {num(h.playoffs.n)} playoff errors and several tests on this
          site, this is a lead worth watching, not a verdict.
        </p>
      </div>
    </ClaimPage>
  );
}
