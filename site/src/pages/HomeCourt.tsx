import { useState, type CSSProperties } from "react";
import { Broadcast, Reveal, useGlitch, useInView, useRoll } from "../components/Broadcast";
import { useD } from "../components/Shell";
import { num, pct, seasonLabel, type AllData } from "../data";

type Pick = "regular" | "playoffs" | number;

/** CH 03, Decision desk: election night. Every blown call that helped one side is a vote
 *  for HOME or AWAY. An analog studio gauge shows where the votes landed; pick a race or a
 *  single season and the needle swings there. */
export function HomeCourt() {
  const d = useD();
  const h = d.home_bias;
  const glitch = useGlitch();
  const [pick, setPick] = useState<Pick>("regular");
  const r = pick === "regular" ? h.regular_season : pick === "playoffs" ? h.playoffs : h.by_season.find((x) => x.season === pick)!;
  const home = useRoll(r.rate * 100, 1100);
  const homeVotes = useRoll(r.k, 1100);
  const awayVotes = useRoll(r.n - r.k, 1100);
  const clear = r.lo > 0.5 || r.hi < 0.5; // the 95% range doesn't include an even split
  const call = clear ? (r.rate > 0.5 ? "Home" : "Away") : null;
  const what = pick === "regular" ? "regular season" : pick === "playoffs" ? "playoffs" : `${seasonLabel(pick)}, all games`;

  const choose = (x: Pick) => {
    if (x === pick) return;
    setPick(x);
    glitch();
  };

  return (
    <Broadcast
      className="vt-page"
      dek={<>Every blown call that helped one team counts as a vote. <b>Pick a race</b> or a season to see who got them.</>}
      report={<ExitPoll d={d} />}
    >
      <div className="vt">
        <div className="vt-top">
          <div className="cw-tabs" role="radiogroup" aria-label="Race">
            {(["regular", "playoffs"] as const).map((x) => (
              <button key={x} role="radio" aria-checked={pick === x} onClick={() => choose(x)}>
                {x === "regular" ? "Regular season" : "Playoffs"}
              </button>
            ))}
          </div>
          <div className="vt-seasons" role="radiogroup" aria-label="One season">
            <span>By season</span>
            {h.by_season.map((x) => (
              <button key={x.season} role="radio" aria-checked={pick === x.season} aria-label={seasonLabel(x.season)}
                onClick={() => choose(x.season)}>'{String(x.season).slice(2)}</button>
            ))}
          </div>
        </div>

        <section className="vt-card" aria-live="polite" aria-label={`${what}: home ${pct(r.rate)}, away ${pct(1 - r.rate)}`}>
          <header className="vt-card-head">
            <span className="vt-star" aria-hidden>★</span>
            <b>Race call</b>
            <span className="vt-card-race">{what}</span>
            <span className="vt-card-rep">{num(r.n)} calls · 100% reporting</span>
          </header>
          <ol className="vt-rows">
            <Row who="Home" share={home} votes={homeVotes} pos={r.rate >= 0.5 ? 0 : 1} won={call === "Home"} k={String(pick)} />
            <Row who="Away" share={100 - home} votes={awayVotes} pos={r.rate >= 0.5 ? 1 : 0} won={call === "Away"} k={String(pick)} />
          </ol>
          <footer className={`vt-card-foot${call ? " called" : ""}`} key={String(pick)}>
            <b>{call ? `Projected: ${call.toLowerCase()} team` : "Too close to call"}</b>
            <span>Margin of error ±{((r.hi - r.lo) * 50).toFixed(1)} pts</span>
          </footer>
        </section>
      </div>
    </Broadcast>
  );
}

/** One candidate row on the results card. The leader sits on top; rows swap when it changes. */
function Row({ who, share, votes, pos, won, k }: { who: "Home" | "Away"; share: number; votes: number; pos: number; won: boolean; k: string }) {
  return (
    <li className={`vt-row ${who.toLowerCase()}${won ? " won" : ""}`} style={{ "--pos": pos } as CSSProperties}>
      <span className="vt-pin" aria-hidden><Pin who={who} /></span>
      <div className="vt-row-name">
        <p>{who} team</p>
        <span className="vt-row-bar"><i style={{ width: `${share}%` }} /></span>
      </div>
      <p className="vt-row-votes">{num(Math.round(votes))}<small>calls</small></p>
      <p className="vt-row-pct">{share.toFixed(1)}<small>%</small></p>
      <span className="vt-row-check" aria-label={won ? "Projected winner" : undefined}>{won && <b key={k}>✓</b>}</span>
    </li>
  );
}

/** A celluloid campaign button. */
function Pin({ who }: { who: "Home" | "Away" }) {
  const id = `pin-${who}`;
  const stars = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2);
  return (
    <svg viewBox="0 0 120 120">
      <defs>
        <radialGradient id={id} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="57" className="rim" />
      {stars.map((a, i) => (
        <text key={i} x={60 + 49 * Math.cos(a)} y={60 + 49 * Math.sin(a) + 4} className="star" textAnchor="middle">★</text>
      ))}
      <circle cx="60" cy="60" r="40" className="face" />
      <text x="60" y="47" className="vote" textAnchor="middle">VOTE</text>
      <text x="60" y="74" className="name" textAnchor="middle">{who.toUpperCase()}</text>
      <text x="60" y="88" className="team" textAnchor="middle">TEAM</text>
      <circle cx="60" cy="60" r="57" fill={`url(#${id})`} />
      <circle cx="60" cy="60" r="57" className="edge" />
    </svg>
  );
}

/** Below the screen: an exit poll. Games split by who won; for each, whose way did the
 *  blown calls go? The bigger side keeps landing on the team that lost. */
function ExitPoll({ d }: { d: AllData }) {
  const rows = d.home_bias.robustness_by_result;
  const get = (playoff: boolean, won: boolean) => rows.find((x) => x.playoff === playoff && x.home_won === won)!;
  const [ref, seen] = useInView<HTMLDivElement>();
  const lost = get(false, false), wonR = get(false, true);
  return (
    <Reveal as="section" className="vt-exit">
      <div className="vt-exit-words bc-words">
        <p className="bc-story-k">Exit poll</p>
        <h2>Mistakes lean toward the team that loses</h2>
        <p>We split every game by who won, then asked whose way the blown calls went. If refs were handing home teams wins, home would get the bigger share when it won. Instead the bigger share keeps going to <b>whichever team lost</b>: {pct(lost.rate, 0)} to home when home lost, {pct(1 - wonR.rate, 0)} to away when away lost.</p>
      </div>
      <p className="vt-exit-key"><i className="h" /> Blown calls that helped home <i className="a" /> Blown calls that helped away <b>Lost</b> = the team that lost</p>
      <div ref={ref} className={`vt-polls${seen ? " in" : ""}`}>
        {([false, true] as const).map((po) => (
          <div key={String(po)} className="vt-poll">
            <p className="vt-poll-race">{po ? "Playoffs" : "Regular season"}</p>
            {([true, false] as const).map((won, i) => (
              <Split key={String(won)} won={won} rate={get(po, won).rate} n={get(po, won).n} delay={(po ? 2 : 0) + i} />
            ))}
          </div>
        ))}
      </div>
    </Reveal>
  );
}

/** One question: the home team won (or lost). Who got the blown calls? */
function Split({ won, rate, n, delay }: { won: boolean; rate: number; n: number; delay: number }) {
  const loser = won ? "away" : "home";
  const even = Math.abs(rate - 0.5) < 0.02;
  const more = rate > 0.5 ? "home" : "away";
  const verdict = even ? "About even" : more === loser ? "Losing team got more help" : "Winning team got more help";
  return (
    <div className="vt-split" style={{ "--d": `${delay * 0.25}s`, "--h": `${rate * 100}%` } as CSSProperties}>
      <p className="vt-split-q">When the home team <b>{won ? "won" : "lost"}</b> <small>{num(n)} calls</small></p>
      <div className="vt-split-row">
        <span className="vt-split-n home">{pct(rate, 0)}</span>
        <div className="vt-split-bar">
          <i className="home" /><i className="away" /><em className="mid" />
          <b className={`vt-loser ${loser}`}>Lost</b>
        </div>
        <span className="vt-split-n away">{pct(1 - rate, 0)}</span>
      </div>
      <p className={`vt-split-v${even ? " even" : ""}`}>{verdict}</p>
    </div>
  );
}
