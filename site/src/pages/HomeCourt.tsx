import { useEffect, useRef, useState, type CSSProperties } from "react";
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
        <Balloons />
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
        <p>{who} team{pos === 0 && <span className="vt-lead">◄ Leading</span>}</p>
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

/** Below the screen: an exit poll with one question. Who did the blown calls help: the team
 *  that went on to win, or the team that lost? Then why, in three lines. */
function ExitPoll({ d }: { d: AllData }) {
  const rows = d.home_bias.robustness_by_result;
  // A call that helped home counts for the loser when home lost; one that helped away
  // counts for the loser when home won.
  const loser = (xs: typeof rows) => {
    const n = xs.reduce((t, x) => t + x.n, 0);
    const k = xs.reduce((t, x) => t + (x.home_won ? x.n - x.k : x.k), 0);
    return { n, k, rate: k / n };
  };
  const all = loser(rows), reg = loser(rows.filter((x) => !x.playoff)), po = loser(rows.filter((x) => x.playoff));
  const [ref, seen] = useInView<HTMLDivElement>();
  const per100 = Math.round(all.rate * 100);
  return (
    <Reveal as="section" className="vt-exit">
      <div className="vt-exit-words bc-words">
        <p className="bc-story-k">Exit poll</p>
        <h2>Blown calls help the team that's losing</h2>
        <p>You'd think the team that gets the bad calls goes on to win. It's the other way around: <b>{per100} of every 100</b> blown calls helped the team that lost the game.</p>
      </div>

      <div ref={ref} className={`vt-q${seen ? " in" : ""}`} style={{ "--h": `${all.rate * 100}%` } as CSSProperties}>
        <p className="vt-q-ask"><span>Q.</span> Who did the blown call help?</p>
        <div className="vt-q-row">
          <p className="vt-q-side lose"><b>{pct(all.rate, 0)}<Telestrator /></b>The team that lost</p>
          <div className="vt-q-drop">
            <Ballots on={seen} share={all.rate} />
            <div className="vt-q-bar"><i className="lose" /><i className="win" /><em /></div>
          </div>
          <p className="vt-q-side win"><b>{pct(1 - all.rate, 0)}</b>The team that won</p>
        </div>
        <p className="vt-q-note">{num(all.n)} blown calls in the last two minutes · regular season {pct(reg.rate, 0)}, playoffs {pct(po.rate, 0)}</p>
      </div>

      <div className="vt-why">
        <p className="vt-why-h">Why? It's the losing that brings the calls, not the other way around.</p>
        <ol>
          <li><b>1</b><p><strong>Only the last two minutes.</strong> Most of the game is already decided. One blown call rarely flips it.</p></li>
          <li><b>2</b><p><strong>The team that's behind causes the chaos.</strong> It fouls on purpose, gambles for steals and drives for contact, so more of the close calls involve it.</p></li>
          <li><b>3</b><p><strong>A missed foul counts for the fouler.</strong> The trailing team commits most late fouls, so when one is missed, it lands in its column.</p></li>
        </ol>
        <p className="vt-why-end">So the mistakes aren't deciding games. If they were, the team they helped would win more often.</p>
      </div>
    </Reveal>
  );
}

/** Election-night balloons drifting up behind the results card. */
function Balloons() {
  const set = [
    { x: 4, s: 46, c: "#d0001c", t: 19, d: -3 }, { x: 13, s: 34, c: "#ffe100", t: 23, d: -14 },
    { x: 24, s: 40, c: "#2aa3dd", t: 21, d: -8 }, { x: 38, s: 30, c: "#fff", t: 26, d: -19 },
    { x: 61, s: 38, c: "#d0001c", t: 22, d: -11 }, { x: 72, s: 48, c: "#ffe100", t: 20, d: -1 },
    { x: 83, s: 32, c: "#2aa3dd", t: 25, d: -16 }, { x: 93, s: 42, c: "#fff", t: 18, d: -6 },
  ];
  return (
    <div className="vt-balloons" aria-hidden>
      {set.map((b, i) => (
        <span key={i} style={{ left: `${b.x}%`, width: b.s, animationDuration: `${b.t}s`, animationDelay: `${b.d}s`, "--c": b.c } as CSSProperties}>
          <svg viewBox="0 0 40 70"><ellipse cx="20" cy="20" rx="17" ry="20" /><path d="M17 39 L23 39 L20 43 Z" /><path className="str" d="M20 43 Q14 52 21 60 T19 70" /><ellipse className="hi" cx="13" cy="12" rx="4" ry="6" /></svg>
        </span>
      ))}
    </div>
  );
}

/** A sportscaster's telestrator loop, drawn around the number over and over. */
function Telestrator() {
  return (
    <svg className="vt-tele" viewBox="0 0 200 100" aria-hidden preserveAspectRatio="none">
      <path d="M150 18 C 120 4, 40 6, 18 34 C 2 58, 40 92, 104 90 C 170 88, 196 62, 186 38 C 178 20, 150 10, 122 12" pathLength={1} />
    </svg>
  );
}

/** Paper ballots dropping into the bar, one side or the other, in the real 55/45 ratio. */
function Ballots({ on, share }: { on: boolean; share: number }) {
  const [list, setList] = useState<{ id: number; side: "lose" | "win"; x: number }[]>([]);
  const n = useRef(0);
  useEffect(() => {
    if (!on || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let acc = 0;
    const id = window.setInterval(() => {
      // Spread the losers' share evenly: a ballot goes to "lose" whenever the running
      // share falls behind the real one.
      const i = n.current++;
      const side = acc / Math.max(i, 1) < share ? "lose" : "win";
      if (side === "lose") acc++;
      const x = side === "lose" ? 6 + ((i * 37) % 88) * share : share * 100 + 4 + ((i * 53) % 88) * (1 - share);
      setList((l) => [...l.slice(-6), { id: i, side, x }]);
    }, 700);
    return () => clearInterval(id);
  }, [on, share]);
  return (
    <div className="vt-ballots" aria-hidden>
      {list.map((b) => <i key={b.id} className={b.side} style={{ left: `${b.x}%` }}>✕</i>)}
    </div>
  );
}
