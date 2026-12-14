// The site is a list of fan claims, each reviewed on its own page.
// Rulings are computed from the data so they stay honest after every refresh.
import { pct, type AllData } from "./data";

export type Ruling = "Incorrect" | "Correct" | "Under review";
export type Tone = "yellow" | "orange" | "pink" | "teal" | "blue" | "violet";

export interface Claim {
  path: string;
  nav: string;
  claim: string;
  tone: Tone;
  ruling: (d: AllData) => Ruling;
  stat: (d: AllData) => { value: string; label: string };
}

const regular = (d: AllData) => d.seasons.filter((s) => !s.playoff);

export const CLAIMS: Claim[] = [
  {
    path: "accuracy",
    nav: "Accuracy",
    claim: "Refs are getting worse every year.",
    tone: "yellow",
    ruling: (d) => {
      const r = regular(d);
      return r[r.length - 2].rate < r[0].rate ? "Incorrect" : "Correct";
    },
    stat: (d) => {
      const r = regular(d);
      return { value: `${pct(r[0].rate)} → ${pct(r[r.length - 2].rate)}`, label: "graded wrong, first season vs last full season" };
    },
  },
  {
    path: "calls",
    nav: "Violations",
    claim: "Late in games, refs call it by the book.",
    tone: "orange",
    ruling: (d) => ((d.call_types.find((c) => c.subtype === "Traveling")?.rate ?? 0) > 0.2 ? "Incorrect" : "Correct"),
    stat: (d) => {
      const t = d.call_types.find((c) => c.subtype === "Traveling");
      return { value: t ? pct(t.rate, 0) : "–", label: "of reviewed travels went uncalled" };
    },
  },
  {
    path: "home-court",
    nav: "Home court",
    claim: "Home teams get the calls.",
    tone: "teal",
    ruling: (d) => (d.home_bias.playoffs.p_value_vs_regular < 0.05 ? "Under review" : "Incorrect"),
    stat: (d) => ({ value: pct(d.home_bias.playoffs.rate, 0), label: "of playoff mistakes helped the home team" }),
  },
  {
    path: "stars",
    nav: "Stars",
    claim: "Stars get the whistle.",
    tone: "pink",
    ruling: (d) => {
      const ms = [d.stars.committing.model, d.stars.disadvantaged.model];
      return ms.every((m) => m.lo <= 1 && m.hi >= 1) ? "Incorrect" : "Under review";
    },
    stat: (d) => ({ value: d.stars.disadvantaged.model.odds_ratio.toFixed(2), label: "odds ratio for a missed foul on a star (1.00 = none)" }),
  },
  {
    path: "refs",
    nav: "Referees",
    claim: "It matters which ref you get.",
    tone: "blue",
    ruling: (d) => (d.referees.credibly_better + d.referees.credibly_worse <= 3 ? "Incorrect" : "Correct"),
    stat: (d) => ({
      value: `${d.referees.credibly_better + d.referees.credibly_worse} of ${d.referees.refs.length}`,
      label: "refs measurably better or worse than average",
    }),
  },
  {
    path: "teams",
    nav: "Teams",
    claim: "The refs have it out for my team.",
    tone: "violet",
    ruling: (d) => (d.teams.beyond_2sd > 2 * d.teams.expected_beyond_2sd_by_chance ? "Under review" : "Incorrect"),
    stat: (d) => {
      const t = d.teams.total;
      return { value: `${t[0].team} +${t[0].net}`, label: `most net help; ${t[t.length - 1].team} ${t[t.length - 1].net} least` };
    },
  },
];

export const EXTRA = [
  { path: "misses", nav: "Late misses" },
  { path: "method", nav: "Method" },
];

export const ORDER = [...CLAIMS.map((c) => c.path), ...EXTRA.map((e) => e.path)];
export const NAV = [...CLAIMS.map((c) => ({ path: c.path, nav: c.nav })), ...EXTRA];
