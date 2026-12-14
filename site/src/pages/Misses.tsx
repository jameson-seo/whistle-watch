import { useState } from "react";
import { PlainPage, useD } from "../components/Shell";

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

export function Misses() {
  const d = useD();
  const [kind, setKind] = useState<"all" | "INC" | "IC">("all");
  const [n, setN] = useState(12);
  const items = d.worst_misses.filter((m) => kind === "all" || m.decision === kind);
  return (
    <PlainPage
      path="misses"
      title="The receipts"
      lede="The most recent mistakes in the last 30 seconds of games decided by three points or fewer, in the league's own words."
    >
      <div className="seg" role="radiogroup" aria-label="Kind of mistake">
        {(["all", "INC", "IC"] as const).map((k) => (
          <button key={k} role="radio" aria-checked={kind === k} className={`btn seg-btn${kind === k ? " on" : ""}`} onClick={() => setKind(k)}>
            {k === "all" ? "All" : k === "INC" ? "Missed calls" : "Wrong calls"}
          </button>
        ))}
      </div>
      <ol className="receipts">
        {items.slice(0, n).map((m, i) => {
          const [away, home] = m.matchup.split(" @ ");
          return (
            <li key={i} className="receipt">
              <div className="rc-score">
                <span>{away} <b>{m.away_score}</b></span>
                <span className="rc-clock">{m.period} {clock(m.clock_s)}</span>
                <span>{home} <b>{m.home_score}</b></span>
              </div>
              <div className="rc-call">
                <span className={`call-badge ${m.decision}`}>{m.decision === "INC" ? "Missed call" : "Wrong call"}</span>
                <span>{m.call_type}</span>
              </div>
              <p>{m.comment}</p>
              <div className="rc-date">{m.game_date}</div>
            </li>
          );
        })}
      </ol>
      {items.length > n && <button className="btn small-btn center" onClick={() => setN(n + 12)}>Show 12 more</button>}
    </PlainPage>
  );
}
