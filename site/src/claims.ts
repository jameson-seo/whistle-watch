// The site is a list of fan claims, each reviewed on its own page.
// Rulings are computed from the data so they stay honest after every refresh.
import { pct, type AllData } from "./data";

export type Ruling = "Incorrect" | "Correct" | "Under review";
export type Tone = "yellow" | "orange" | "pink" | "teal" | "blue" | "violet";

export interface Claim {
  path: string;
  nav: string;
  claim: string;
  /** Why fans believe it. Shown before the guess, so it must not give the answer away. */
  brief: string;
  /** What we looked at to test it, in plain words. Also shown before the guess. */
  checked: string;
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
    brief: "Every season someone calls it the worst officiating they've ever seen. Replays are everywhere now, so every miss goes viral within minutes.",
    checked: "Since 2015 the league has graded every call in the last two minutes of close games. We compared the share it graded wrong, season by season.",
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
    brief: "The rulebook doesn't change at crunch time: a travel is a travel. Plenty of fans swear the whistle goes quiet anyway once a game gets close.",
    checked: "We split the league's grades by type of call, fouls against violations like traveling or three seconds, and looked at how often each one was missed.",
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
    brief: "Crowds are loud and refs are human. The theory is that the home team quietly gets the benefit of the close ones, especially when it matters most.",
    checked: "For every mistake the league admits to, we checked which team it helped, home or away, in the regular season and in the playoffs.",
    tone: "teal",
    ruling: (d) => (d.home_bias.playoffs.p_value_vs_regular < 0.05 ? "Under review" : "Incorrect"),
    stat: (d) => ({ value: pct(d.home_bias.playoffs.rate, 0), label: "of playoff mistakes helped the home team" }),
  },
  {
    path: "stars",
    nav: "Stars",
    claim: "Stars get the whistle.",
    brief: "Superstars get to the line on contact a role player would never get. The idea is that refs protect the names fans pay to see.",
    checked: "We flagged each season's top-25 scorers and compared how often fouls by them, and against them, were missed, holding the type of call and the season fixed.",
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
    brief: "Some refs have a reputation. Fans check the officiating crew before tip-off and brace for a long night when certain names show up.",
    checked: "We gave each referee an error score against what we'd expect for the seasons they worked and the calls they faced, so nobody looks bad just for working a tougher era.",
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
    brief: "Every fanbase keeps a list of games the refs took from them. Surely the mistakes can't all even out.",
    checked: "We added up every graded mistake since 2015 by the team it helped and the team it hurt, and compared the spread with what pure luck would produce.",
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
