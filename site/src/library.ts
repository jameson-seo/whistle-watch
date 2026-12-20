// CH 07's archive: the compact library.json from analysis/findings.py, unpacked into
// lookups, plus the search that runs over it in the browser.
import { useEffect, useState } from "react";

type RawGame = [id: string, date: string, home: string, away: string, hs: number, as: number, playoff: number, graded: number, crew: number[]];
type RawCall = [game: number, period: number, clock: number | null, type: number, missed: number, by: number, on: number,
  byTeam: string | null, onTeam: string | null, helped: string | null, caption: string];
interface Raw { refs: string[]; players: [string, number][]; types: string[]; games: RawGame[]; calls: RawCall[] }

export interface Game { i: number; id: string; date: string; home: string; away: string; hs: number; as: number; playoff: boolean; graded: number; crew: number[]; calls: number[] }
export interface Call { i: number; game: number; period: number; clock: number | null; type: number; missed: boolean; by: string | null; on: string | null;
  byTeam: string | null; onTeam: string | null; helped: string | null; caption: string }
export interface Player { name: string; graded: number; calls: number[]; helped: number; hurt: number; teams: string[] }
export interface Library {
  games: Game[]; calls: Call[]; refs: string[]; types: string[]; players: Player[];
  /** index of each player by name, games per ref, calls per (merged) call type label, games per team */
  playerAt: Map<string, number>; refGames: number[][]; typeLabels: string[]; typeCalls: Map<string, number[]>; teamGames: Map<string, number[]>;
}

export const TEAM_NAMES: Record<string, [string, string]> = {
  ATL: ["Atlanta", "Hawks"], BKN: ["Brooklyn", "Nets"], BOS: ["Boston", "Celtics"], CHA: ["Charlotte", "Hornets"], CHI: ["Chicago", "Bulls"],
  CLE: ["Cleveland", "Cavaliers"], DAL: ["Dallas", "Mavericks"], DEN: ["Denver", "Nuggets"], DET: ["Detroit", "Pistons"], GSW: ["Golden State", "Warriors"],
  HOU: ["Houston", "Rockets"], IND: ["Indiana", "Pacers"], LAC: ["LA", "Clippers"], LAL: ["Los Angeles", "Lakers"], MEM: ["Memphis", "Grizzlies"],
  MIA: ["Miami", "Heat"], MIL: ["Milwaukee", "Bucks"], MIN: ["Minnesota", "Timberwolves"], NOP: ["New Orleans", "Pelicans"], NYK: ["New York", "Knicks"],
  OKC: ["Oklahoma City", "Thunder"], ORL: ["Orlando", "Magic"], PHI: ["Philadelphia", "76ers"], PHX: ["Phoenix", "Suns"], POR: ["Portland", "Trail Blazers"],
  SAC: ["Sacramento", "Kings"], SAS: ["San Antonio", "Spurs"], TOR: ["Toronto", "Raptors"], UTA: ["Utah", "Jazz"], WAS: ["Washington", "Wizards"],
};
export const teamName = (t: string) => TEAM_NAMES[t]?.join(" ") ?? t;
const NICK = new Map(Object.entries(TEAM_NAMES).map(([code, [, nick]]) => [nick, code]));

/** "Foul: Shooting" -> "Shooting foul"; "Turnover: Traveling" -> "Traveling". Near-duplicate
 *  spellings in the reports fold into one label. */
export function typeLabel(raw: string) {
  const s = raw.replace(/�/g, "-").replace("Defensive 3 Second", "Defense 3 Second").replace(/\s+/g, " ").trim();
  const [fam, rest] = s.includes(": ") ? s.split(": ") : ["", s];
  if (s === "N/A" || s === "Unlisted") return "Other call";
  if (fam === "Foul") return /foul|technical/i.test(rest) ? rest : `${rest} foul`;
  if (fam === "Instant Replay") return `Replay: ${rest.replace(" Ruling", "").toLowerCase()}`;
  return rest.replace(/^Out of Bounds - Bad Pass Turn$/, "Bad pass out of bounds");
}

let cache: Promise<Library> | null = null;
function load(): Promise<Library> {
  cache ??= fetch(`${import.meta.env.BASE_URL}data/library.json`).then((r) => r.json()).then((raw: Raw) => unpack(raw));
  return cache;
}
export function useLibrary(): Library | null {
  const [lib, setLib] = useState<Library | null>(null);
  useEffect(() => { let live = true; load().then((l) => live && setLib(l)); return () => { live = false; }; }, []);
  return lib;
}

function unpack(raw: Raw): Library {
  const games: Game[] = raw.games.map(([id, date, home, away, hs, as, playoff, graded, crew], i) => ({ i, id, date, home, away, hs, as, playoff: !!playoff, graded, crew, calls: [] }));
  const name = (p: number) => (p >= 0 ? raw.players[p][0] : null);
  const calls: Call[] = raw.calls.map(([game, period, clock, type, missed, by, on, byTeam, onTeam, helped, caption], i) => {
    games[game].calls.push(i);
    return { i, game, period, clock, type, missed: !!missed, by: name(by), on: name(on), byTeam, onTeam, helped, caption };
  });
  // players: team nicknames (team violations) are teams, not people
  const players: Player[] = raw.players.filter(([n]) => !NICK.has(n)).map(([n, graded]) => ({ name: n, graded, calls: [], helped: 0, hurt: 0, teams: [] }));
  const playerAt = new Map(players.map((p, i) => [p.name, i]));
  for (const c of calls) {
    for (const [who, team] of [[c.by, c.byTeam], [c.on, c.onTeam]] as const) {
      const at = who ? playerAt.get(who) : undefined;
      if (at === undefined) continue;
      const p = players[at];
      if (p.calls[p.calls.length - 1] !== c.i) p.calls.push(c.i);
      if (team && c.helped) { if (c.helped === team) p.helped++; else p.hurt++; }
      if (team && !p.teams.includes(team)) p.teams.push(team);
    }
  }
  const refGames: number[][] = raw.refs.map(() => []);
  const teamGames = new Map<string, number[]>();
  for (const g of games) {
    for (const r of g.crew) refGames[r].push(g.i);
    for (const t of [g.home, g.away]) { if (!teamGames.has(t)) teamGames.set(t, []); teamGames.get(t)!.push(g.i); }
  }
  const typeLabels = raw.types.map(typeLabel);
  const typeCalls = new Map<string, number[]>();
  for (const c of calls) { const l = typeLabels[c.type]; if (!typeCalls.has(l)) typeCalls.set(l, []); typeCalls.get(l)!.push(c.i); }
  return { games, calls, refs: raw.refs, types: raw.types, players, playerAt, refGames, typeLabels, typeCalls, teamGames };
}

// ---- search

export type Kind = "player" | "team" | "ref" | "game" | "type" | "call";
export interface Hit { kind: Kind; key: string; score: number }

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** every way someone might type a game's date: 2024-03-01, 3/1/2024, 3/1/24, mar 2024 */
const dateTerms = (d: string) => {
  const [y, m, day] = d.split("-");
  return `${d} ${+m}/${+day}/${y} ${+m}/${+day}/${y.slice(2)} ${MONTHS[+m - 1]} ${y}`;
};

interface Entry { kind: Kind; key: string; terms: string; weight: number }
const built = new WeakMap<Library, Entry[]>();
function entries(lib: Library): Entry[] {
  const have = built.get(lib);
  if (have) return have;
  const out: Entry[] = [];
  for (const p of lib.players) out.push({ kind: "player", key: p.name, terms: fold(p.name), weight: p.calls.length });
  for (const [code, [city, nick]] of Object.entries(TEAM_NAMES)) out.push({ kind: "team", key: code, terms: fold(`${code} ${city} ${nick}`), weight: 1000 });
  lib.refs.forEach((r, i) => out.push({ kind: "ref", key: String(i), terms: fold(`${r} referee ref`), weight: lib.refGames[i].length }));
  for (const l of lib.typeCalls.keys()) out.push({ kind: "type", key: l, terms: fold(l), weight: lib.typeCalls.get(l)!.length });
  for (const g of lib.games) {
    out.push({ kind: "game", key: String(g.i), weight: g.calls.length,
      terms: fold(`${g.away} ${g.home} ${teamName(g.away)} ${teamName(g.home)} ${dateTerms(g.date)} ${g.playoff ? "playoffs playoff" : ""}`) });
  }
  for (const c of lib.calls) {
    const g = lib.games[c.game];
    out.push({ kind: "call", key: String(c.i), weight: 0,
      terms: fold(`${c.caption} ${c.by ?? ""} ${c.on ?? ""} ${lib.typeLabels[c.type]} ${g.away} ${g.home} ${g.date}`) });
  }
  built.set(lib, out);
  return out;
}

/** Every word of the query has to appear; names that start with it rank first, then the
 *  busiest entries (most blown calls, most games). */
export function search(lib: Library, query: string): Hit[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits: Hit[] = [];
  for (const e of entries(lib)) {
    let score = 0;
    for (const w of words) {
      const at = e.terms.indexOf(w);
      if (at < 0) { score = -1; break; }
      score += at === 0 ? 4 : e.terms[at - 1] === " " ? 2 : 1;
    }
    if (score >= 0) hits.push({ kind: e.kind, key: e.key, score: score * 1e5 + e.weight });
  }
  return hits.sort((a, b) => b.score - a.score);
}

// ---- formatting
export const periodOf = (p: number) => (p <= 4 ? `Q${p}` : p === 5 ? "OT" : `${p - 4}OT`);
export const clockOf = (s: number | null) => {
  if (s === null) return "–";
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
};
export const mdy = (d: string) => { const [y, m, day] = d.split("-"); return `${+m}/${+day}/${y.slice(2)}`; };
