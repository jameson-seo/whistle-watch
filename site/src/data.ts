// Types for the JSON files analysis/findings.py writes to public/data/.
import { useEffect, useState } from "react";

export interface Rate {
  n: number;
  k: number;
  rate: number;
  lo: number;
  hi: number;
}

export interface Overview {
  games: number;
  graded_plays: number;
  errors: number;
  error_rate: number;
  missed_call_share: number;
  first_season: number;
  last_season: number;
  last_game_date: string;
  refs: number;
  built: string;
}

export interface SeasonRow extends Rate {
  season: number;
  playoff: boolean;
  games: number;
  missed_calls: number;
  bad_calls: number;
  errors_per_game: number;
  worst_game: { k: number; date: string; away: string; home: string };
}

export interface CallTypeRow extends Rate {
  family: string;
  subtype: string;
  missed_calls: number;
  bad_calls: number;
}

export interface ClockRow extends Rate {
  seconds_left: number;
}

export interface Model {
  odds_ratio: number;
  lo: number;
  hi: number;
  p_value: number;
  n: number;
}

export interface HomeBias {
  errors_with_side: number;
  home_share: number;
  ci: [number, number];
  p_value: number;
  detectable_share: number;
  regular_season: Rate;
  playoffs: Rate & { p_value: number; p_value_vs_regular: number };
  by_season: (Rate & { season: number })[];
  robustness_by_result: (Rate & { playoff: boolean; home_won: boolean })[];
  model_missed_foul_home: Model;
}

export interface Lane {
  lane: string;
  n_star: number;
  n_rest: number;
  rate_star: number | null;
  rate_rest: number | null;
  rate: number;
}

export interface Stars {
  definition: string;
  committing: { rates: (Rate & { star: boolean })[]; model: Model; lanes: Lane[] };
  disadvantaged: { rates: (Rate & { star: boolean })[]; model: Model; lanes: Lane[] };
}

export interface Ref {
  official: string;
  games: number;
  chief_games: number;
  graded: number;
  errors: number;
  expected: number;
  raw_rate: number;
  ratio: number;
  lo: number;
  hi: number;
  home_raw: number | null;
  home_share: number;
  home_lo: number;
  home_hi: number;
  home_n: number;
  seasons: [number, number];
  /** The three kinds of call most often blown in their games: [kind, count]. */
  most_missed: [string, number][];
}

export interface Referees {
  min_games: number;
  league_rate: number;
  prior: { a: number; b: number; sd_of_true_ratios: number };
  credibly_better: number;
  credibly_worse: number;
  league_home_share: number;
  home_outliers: number;
  refs: Ref[];
}

export interface TeamTotal {
  team: string;
  for: number;
  against: number;
  net: number;
  games: number;
  net_per_100: number;
  z: number;
}

export interface Teams {
  total: TeamTotal[];
  by_season: { team: string; season: number; for: number; against: number; net: number; games: number }[];
  beyond_2sd: number;
  expected_beyond_2sd_by_chance: number;
}

export interface PlayerRow {
  player: string;
  involved: number;
  missed: number;
  rate: number;
}

/** Every player's fouls by season. Each row: [season, committed, committed missed,
 *  fouled, fouled missed, star that season 0/1]. */
export interface PlayerLookup { fields: string[]; players: { name: string; seasons: number[][] }[] }

export interface Players {
  got_away_with: PlayerRow[];
  didnt_get_the_call: PlayerRow[];
}

export interface NationalTv {
  rates: (Rate & { national_tv: boolean })[];
  model: Model;
}

export interface Miss {
  game_date: string;
  matchup: string;
  home_score: number;
  away_score: number;
  period: string;
  clock_s: number;
  call_type: string;
  decision: "IC" | "INC";
  committing: string | null;
  disadvantaged: string | null;
  committing_team: string | null;
  benefit_side: "home" | "away" | null;
  comment: string;
  season: number;
}

/** The Whistle Index as a daily price: share wrong over the trailing `window` game days,
 *  plus that day's own graded calls (n) and blown calls (k). */
export interface IndexDaily {
  window: number;
  days: { d: string; r: number; n: number; k: number }[];
}

export interface AllData {
  overview: Overview;
  seasons: SeasonRow[];
  call_types: CallTypeRow[];
  clock: ClockRow[];
  home_bias: HomeBias;
  stars: Stars;
  referees: Referees;
  teams: Teams;
  players: Players;
  player_lookup: PlayerLookup;
  national_tv: NationalTv;
  worst_misses: Miss[];
  report_sheets: Sheet[];
  recent_days: Day[];
  index_daily: IndexDaily;
}

/** One day of graded reports: its games and every call the league said was wrong. */
export type Day = {
  date: string;
  games: {
    away: string;
    home: string;
    away_score: number;
    home_score: number;
    graded: number;
    errors: number;
    calls: { period: string; clock_s: number; call_type: string; decision: "IC" | "INC"; committing: string | null }[];
  }[];
};

/** One game's Last Two Minute report: every graded fourth-quarter call, in order. */
export type Sheet = {
  game_date: string;
  away: string;
  home: string;
  away_score: number;
  home_score: number;
  rows: {
    period: string;
    clock_s: number;
    call_type: string;
    committing: string | null;
    disadvantaged: string | null;
    decision: "CC" | "CNC" | "IC" | "INC";
    comment: string | null;
  }[];
};

const FILES: (keyof AllData)[] = [
  "overview", "seasons", "call_types", "clock", "home_bias", "stars",
  "referees", "teams", "players", "player_lookup", "national_tv", "worst_misses", "report_sheets",
  "recent_days",
  "index_daily",
];

/** Loads every data file once. null while loading; "failed" if any file is missing or broken
 *  (a bad deploy or a dropped connection), so the page can say so instead of waiting forever. */
export function useData(): AllData | null | "failed" {
  const [data, setData] = useState<AllData | null | "failed">(null);
  useEffect(() => {
    const base = import.meta.env.BASE_URL;
    const get = (f: string) => fetch(`${base}data/${f}.json`).then((r) => {
      if (!r.ok) throw new Error(`${f}.json: ${r.status}`);
      return r.json();
    });
    Promise.all(FILES.map(get))
      .then((parts) => setData(Object.fromEntries(FILES.map((f, i) => [f, parts[i]])) as unknown as AllData))
      .catch((e) => { console.error(e); setData("failed"); });
  }, []);
  return data;
}

// ---- formatting
export const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;
export const num = (x: number) => x.toLocaleString("en-US");
/** Game clock, e.g. 0:07.7 */
export const clock = (s: number) => {
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
};
export const seasonLabel = (s: number) => `${s - 1}–${String(s).slice(2)}`;
export const pval = (p: number) => (p < 0.001 ? "p < 0.001" : `p = ${p.toFixed(p < 0.01 ? 3 : 2)}`);

/** Each finished season's luckiest team (best net) and its net the season after: does luck carry over? */
export function luckPairs(t: Teams) {
  const last = Math.max(...t.by_season.map((r) => r.season));
  const net = new Map(t.by_season.map((r) => [`${r.team}${r.season}`, r.net]));
  const seasons = [...new Set(t.by_season.map((r) => r.season))].filter((s) => s < last).sort((a, b) => a - b);
  const pairs = seasons.map((s) => {
    const top = t.by_season.filter((r) => r.season === s).reduce((a, b) => (b.net > a.net ? b : a));
    return { season: s, team: top.team, now: top.net, next: net.get(`${top.team}${s + 1}`) ?? 0 };
  });
  const avg = (f: (p: (typeof pairs)[number]) => number) => pairs.reduce((a, p) => a + f(p), 0) / pairs.length;
  return { pairs, kept: pairs.filter((p) => p.next >= p.now).length, avgNow: avg((p) => p.now), avgNext: avg((p) => p.next) };
}

/** Blown-call rate for each family of call (Foul, Turnover, Violation...), pooled over subtypes. */
export function familyRates(rows: CallTypeRow[]) {
  const by = new Map<string, { k: number; n: number }>();
  for (const r of rows) { const f = by.get(r.family) ?? { k: 0, n: 0 }; f.k += r.k; f.n += r.n; by.set(r.family, f); }
  return new Map([...by].map(([f, { k, n }]) => [f, k / n]));
}
