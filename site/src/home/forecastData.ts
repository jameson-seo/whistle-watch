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
export const when = (date: string) => new Date(date + "T12:00:00");
export const dow = (date: string, style: "short" | "long" = "short") => when(date).toLocaleDateString("en-US", { weekday: style });
export const md = (date: string) => when(date).toLocaleDateString("en-US", { month: "numeric", day: "numeric" });

/** One line per blown call across the days, newest last. */
export const tickerLines = (days: Day[]) =>
  days.flatMap((day) =>
    day.games.flatMap((g) =>
      g.calls.map((c) => `${md(day.date)} ${g.away} @ ${g.home}: ${c.period} ${clock(c.clock_s)}, ${short(c.call_type).toLowerCase()}, ${c.decision === "INC" ? "missed" : "wrongly called"}`),
    ),
  );
