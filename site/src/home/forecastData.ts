// Turn the recent game days into "weather" for the homepage forecast.
import type { Day } from "../data";
import { clock } from "../data";

export type Sky = "clear" | "partly" | "rain" | "storm";
export const SKY_NAME: Record<Sky, string> = { clear: "Clear calls", partly: "Partly cloudy", rain: "Showers", storm: "Whistle storms" };
export const gameSky = (e: number): Sky => (e === 0 ? "clear" : e === 1 ? "partly" : e === 2 ? "rain" : "storm");
export const blown = (day: Day) => day.games.reduce((a, g) => a + g.errors, 0);
export const graded = (day: Day) => day.games.reduce((a, g) => a + g.graded, 0);
export const daySky = (day: Day): Sky => {
  const e = blown(day), avg = e / day.games.length;
  return e === 0 ? "clear" : avg < 1.2 ? "partly" : avg < 1.8 ? "rain" : "storm";
};
export const short = (c: string) => c.replace(/^(Foul|Turnover|Violation|Instant Replay|Stoppage): /, "");

/** The league's call type in plain words: "Foul: Shooting" -> "shooting foul",
 *  "Violation: Kicked Ball" -> "kicked ball violation", "Turnover: Traveling" -> "traveling". */
export const callName = (c: string | null) => {
  if (!c) return "call";
  const m = c.match(/^(Foul|Turnover|Violation|Stoppage|Instant Replay): (.+)$/);
  if (!m) return c.toLowerCase();
  const [, kind, rest] = m;
  const x = rest.replace(/(\d+) Second/, "$1-second").replace(/Out-of-Bounds/, "out of bounds").replace(/Away from Play/, "away-from-play").toLowerCase();
  if (kind === "Foul") return /3-second/.test(x) ? "defensive 3 seconds" : /foul/.test(x) ? x : `${x} foul`;
  if (kind === "Violation") return /violation|goaltending|delay/.test(x) ? x : `${x} violation`;
  if (kind === "Turnover") return /^\d+-second (inbound)?$/.test(x) ? `${x} violation`.replace("  ", " ") : x;
  if (kind === "Instant Replay") return `replay ${x}`;
  return x;
};
export const when = (date: string) => new Date(date + "T12:00:00");
export const dow = (date: string, style: "short" | "long" = "short") => when(date).toLocaleDateString("en-US", { weekday: style });
export const md = (date: string) => when(date).toLocaleDateString("en-US", { month: "numeric", day: "numeric" });

/** One line per blown call across the days, newest last. */
export const tickerLines = (days: Day[]) =>
  days.flatMap((day) =>
    day.games.flatMap((g) =>
      g.calls.map((c) => `${md(day.date)} ${g.away} @ ${g.home}: ${c.period} ${clock(c.clock_s)}, ${c.decision === "INC" ? `missed ${callName(c.call_type)}` : `${callName(c.call_type)} called wrongly`}`),
    ),
  );
