import { useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Broadcast } from "../components/Broadcast";

import { num, type AllData } from "../data";
import { clockOf, mdy, periodOf, search, teamName, useLibrary, type Call, type Hit, type Kind, type Library as Lib } from "../library";
import { TEAM_COLORS } from "../teamColors";
import "./library.css";
import { useChannel, useD, useGlitch } from "../components/hooks";

/** CH 07, The archive: the station's card catalogue. Type anything (a player, team, ref,
 *  date or kind of call) and the drawers fill with index cards; open one for the full file. */

type Drawer = "all" | "player" | "team" | "ref" | "game" | "call";
const DRAWERS: { id: Drawer; label: string }[] = [
  { id: "all", label: "Everything" }, { id: "player", label: "Players" }, { id: "team", label: "Teams" },
  { id: "ref", label: "Refs" }, { id: "game", label: "Games" }, { id: "call", label: "Calls" },
];
const inDrawer = (k: Kind, d: Drawer) => d === "all" || k === d || (d === "call" && k === "type");
/** how many of each kind the "Everything" drawer shows */
const MIX: Record<Kind, number> = { team: 3, player: 6, ref: 4, type: 3, game: 6, call: 8 };
const PAGE = 60;
const ROTATE = 8000;

type Open = { kind: Kind; key: string; call?: number };

export function Library() {
  const d = useD();
  const lib = useLibrary();
  const glitch = useGlitch();
  const [q, setQ] = useState("");
  const [drawer, setDrawer] = useState<Drawer>("all");
  const [stack, setStack] = useState<Open[]>([]);
  const query = useDeferredValue(q);
  const input = useRef<HTMLInputElement>(null);
  // the search and drawers stick to the top once the page scrolls past them
  const pin = useRef<HTMLElement>(null), bar = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = pin.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el); return () => io.disconnect();
  }, []);

  const hits = useMemo(() => (lib ? search(lib, query) : []), [lib, query]);
  const counts = useMemo(() => {
    const c: Record<Drawer, number> = { all: 0, player: 0, team: 0, ref: 0, game: 0, call: 0 };
    if (!lib) return c;
    if (!query.trim()) {
      Object.assign(c, { player: lib.players.length, team: 30, ref: lib.refs.length, game: lib.games.length, call: lib.calls.length });
      c.all = c.player + c.team + c.ref + c.game + c.call;
      return c;
    }
    for (const h of hits) { c.all++; c[h.kind === "type" ? "call" : (h.kind as Drawer)]++; }
    return c;
  }, [lib, hits, query]);

  const open = stack[stack.length - 1] ?? null;
  const show = (o: Open) => { setStack((s) => [...s, o]); glitch(); };
  const back = () => { setStack((s) => s.slice(0, -1)); glitch(); };
  const find = (text: string) => { setQ(text); setStack([]); input.current?.focus(); };

  // a new search or another drawer closes any open file
  const [stackFor, setStackFor] = useState(`${query}|${drawer}`);
  if (stackFor !== `${query}|${drawer}`) { setStackFor(`${query}|${drawer}`); setStack([]); }
  // a new file or a new set of cards starts at its top, just under the stuck bar
  useEffect(() => {
    const b = body.current, h = bar.current; if (!b || !h || open?.call !== undefined) return; // a picked call scrolls itself into view
    const top = b.getBoundingClientRect().top, under = h.offsetHeight;
    if (top < under) window.scrollBy({ top: top - under - 8 });
  }, [stack.length, open?.key, open?.call, query, drawer]);

  const shown = useMemo(() => {
    if (drawer !== "all") return hits.filter((h) => inDrawer(h.kind, drawer)).slice(0, PAGE);
    const taken: Record<string, number> = {};
    return hits.filter((h) => (taken[h.kind] = (taken[h.kind] ?? 0) + 1) <= MIX[h.kind]);
  }, [hits, drawer]);

  return (
    <Broadcast
      className="lb-page"
      dek={<>Every blown call since 2015, in the league's own words: <b>{num(lib ? lib.calls.length : d.overview.errors)}</b> on file.</>}
    >
      <section className="lb" aria-label="The archive">
        <i ref={pin} className="lb-pin" aria-hidden />
        <div className={`lb-bar${stuck ? " stuck" : ""}`} ref={bar}>
        <form className="lb-search" role="search" onSubmit={(e) => { e.preventDefault(); if (shown[0]) show(shown[0]); }}>
          <label htmlFor="lb-q" className="lb-find">Find ►</label>
          <input id="lb-q" ref={input} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" spellCheck={false}
            placeholder={`LeBron James, Celtics, Scott Foster, traveling, ${lib ? mdy(lib.games[0].date) : "3/1/24"}…`}
            onKeyDown={(e) => { if (e.key === "Escape") { setQ(""); setStack([]); } }} />
          {q && <button type="button" className="lb-clear" onClick={() => find("")} aria-label="Clear the search">✕</button>}
          <p className="lb-onfile vcr" aria-live="polite"><i aria-hidden />{query.trim() ? `${num(counts.all)} found` : "On file"}</p>
        </form>

        <nav className="lb-drawers" aria-label="Drawers">
          {DRAWERS.map((x) => (
            <button key={x.id} className={`lb-drawer${drawer === x.id ? " on" : ""}`} onClick={() => { setDrawer(x.id); glitch(); }} aria-pressed={drawer === x.id}>
              <span className="lb-plate">{x.label}</span>
              <b className="vcr" key={counts[x.id]}>{num(counts[x.id])}</b>
              <i className="lb-pull" aria-hidden />
            </button>
          ))}
        </nav>
        </div>

        <div className="lb-body" ref={body}>
          {!lib ? <p className="lb-wait vcr">Opening the archive…</p>
            : open ? <OpenCard lib={lib} d={d} o={open} show={show} back={back} />
            : query.trim() ? <Results lib={lib} example={mdy(lib.games[Math.min(400, lib.games.length - 1)].date)} hits={shown} total={drawer === "all" ? counts.all : counts[drawer]} drawer={drawer} show={show} />
            : <Idle lib={lib} d={d} show={show} find={find} />}
        </div>
      </section>
    </Broadcast>
  );
}

// ---------------------------------------------------------------- pieces

const chip = (t: string | null): CSSProperties => {
  const c = t ? TEAM_COLORS[t] : undefined;
  return c ? ({ "--tc-bg": c.bg, "--tc-ac": c.accent, "--tc-ink": c.ink } as CSSProperties) : {};
};
/** a team colour chip; a button only where it opens the team (never inside another button) */
const Team = ({ t, onClick }: { t: string | null; onClick?: () => void }) =>
  !t ? <span className="lb-tc none">–</span>
    : onClick ? <button type="button" className="lb-tc" style={chip(t)} onClick={onClick}>{t}</button>
    : <span className="lb-tc" style={chip(t)}>{t}</span>;

const KIND_NAME: Record<Kind, string> = { player: "Player", team: "Team", ref: "Referee", game: "Game", type: "Call type", call: "Call" };

function Results({ lib, example, hits, total, drawer, show }: { lib: Lib; example: string; hits: Hit[]; total: number; drawer: Drawer; show: (o: Open) => void }) {
  if (!hits.length) return <p className="lb-none">Nothing on file under that. Try a last name, a team, or a date like {example}.</p>;
  return (
    <>
      <ol className="lb-cards">
        {hits.map((h, i) => (
          <li key={h.kind + h.key} style={{ "--i": Math.min(i, 14) } as CSSProperties}>
            <button className={`lb-card k-${h.kind}`} onClick={() => show(h.kind === "call" ? { kind: "game", key: String(lib.calls[+h.key].game), call: +h.key } : h)}>
              <span className="lb-tab">{KIND_NAME[h.kind]}</span>
              <Row lib={lib} h={h} />
            </button>
          </li>
        ))}
      </ol>
      {drawer !== "all" && total > hits.length && <p className="lb-more vcr">Showing the top {hits.length} of {num(total)} · add a word to narrow it</p>}
    </>
  );
}

function Row({ lib, h }: { lib: Lib; h: Hit }) {
  switch (h.kind) {
    case "player": {
      const p = lib.players[lib.playerAt.get(h.key)!];
      return <><b>{p.name}</b><span>{p.teams.slice(0, 3).join(" · ")}</span><em>{p.calls.length} blown</em></>;
    }
    case "team": return <><b><Team t={h.key} /> {teamName(h.key)}</b><span>{num(lib.teamGames.get(h.key)?.length ?? 0)} games</span><em>team</em></>;
    case "ref": return <><b>{lib.refs[+h.key]}</b><span>{num(lib.refGames[+h.key].length)} games</span><em>ref</em></>;
    case "type": return <><b>{h.key}</b><span>call type</span><em>{num(lib.typeCalls.get(h.key)!.length)} blown</em></>;
    case "game": {
      const g = lib.games[+h.key];
      return <><b>{g.away} {g.as} @ {g.home} {g.hs}</b><span>{mdy(g.date)}{g.playoff ? " · playoffs" : ""}</span><em>{g.calls.length} blown</em></>;
    }
    case "call": {
      const c = lib.calls[+h.key]; const g = lib.games[c.game];
      return <><b>{lib.typeLabels[c.type]}</b><span>{mdy(g.date)} · {g.away} @ {g.home}</span><em className="cap">{c.caption}</em></>;
    }
  }
}

/** Nothing typed yet: a card pulled from the archive every few seconds, and where to start. */
function Idle({ lib, d, show, find }: { lib: Lib; d: AllData; show: (o: Open) => void; find: (q: string) => void }) {
  const [pick, setPick] = useState(() => Math.floor(Math.random() * Math.min(lib.calls.length, 1500)));
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setPick(Math.floor(Math.random() * Math.min(lib.calls.length, 1500))), ROTATE);
    return () => clearTimeout(id);
  }, [pick, lib]);
  const c = lib.calls[pick]; const g = lib.games[c.game];
  const topPlayers = useMemo(() => [...lib.players].sort((a, b) => b.calls.length - a.calls.length).slice(0, 5), [lib]);
  const topGames = useMemo(() => [...lib.games].sort((a, b) => b.calls.length - a.calls.length || (a.date < b.date ? 1 : -1)).slice(0, 5), [lib]);
  const busiestRef = d.referees.refs.reduce((a, b) => (b.games > a.games ? b : a));
  const tries = [topPlayers[0].name, "Celtics", busiestRef.official, "traveling", "playoffs 2025", "12/25"];

  return (
    <div className="lb-idle">
      <article className="lb-pulled" key={pick}>
        <p className="lb-pulled-k vcr"><span>Pulled from the archive</span><span>No. {g.id.slice(-5)}-{c.i}</span></p>
        <button className="lb-pulled-card" onClick={() => show({ kind: "game", key: String(g.i), call: c.i })}>
          <span className="lb-pulled-h"><b>{lib.typeLabels[c.type]}</b><em className={c.missed ? "inc" : "ic"}>{c.missed ? "Missed call" : "Wrong call"}</em></span>
          <span className="lb-pulled-g vcr">{mdy(g.date)} · {g.away} {g.as} @ {g.home} {g.hs} · {periodOf(c.period)} {clockOf(c.clock)}</span>
          <span className="lb-pulled-cap">“{c.caption}”</span>
          <span className="lb-pulled-go vcr">Open the file ►</span>
        </button>
        <i className="lb-timer" key={`t${pick}`} style={{ animationDuration: `${ROTATE}ms` }} aria-hidden />
      </article>

      <div className="lb-start">
        <p className="lb-k vcr">Try</p>
        <div className="lb-tries">{tries.map((t) => <button key={t} className="bb" onClick={() => find(t)}>{t}</button>)}</div>
        <div className="lb-tops">
          <div>
            <p className="lb-k vcr">In the most blown calls</p>
            <ol>{topPlayers.map((p) => <li key={p.name}><button onClick={() => show({ kind: "player", key: p.name })}><b>{p.name}</b><em>{p.calls.length}</em></button></li>)}</ol>
          </div>
          <div>
            <p className="lb-k vcr">Most blown in one game</p>
            <ol>{topGames.map((x) => <li key={x.id}><button onClick={() => show({ kind: "game", key: String(x.i) })}><b>{x.away} @ {x.home} <small>{mdy(x.date)}</small></b><em>{x.calls.length}</em></button></li>)}</ol>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the open file

function OpenCard({ lib, d, o, show, back }: { lib: Lib; d: AllData; o: Open; show: (o: Open) => void; back: () => void }) {
  const go = useChannel();
  let head: ReactNode, facts: [string, ReactNode][] = [], list: ReactNode = null, no = "";
  const fact = (label: string, value: ReactNode): [string, ReactNode] => [label, value]; // one row of the file's facts
  const callList = (ids: number[], label: string) => <Calls lib={lib} ids={ids} label={label} show={show} focus={o.call} here={o.kind === "game" ? +o.key : undefined} />;

  if (o.kind === "player") {
    const p = lib.players[lib.playerAt.get(o.key)!];
    head = <h3>{p.name}</h3>; no = `P-${String(lib.playerAt.get(o.key)).padStart(4, "0")}`;
    facts = [fact("Teams", <span className="lb-teams">{p.teams.map((t) => <Team key={t} t={t} onClick={() => show({ kind: "team", key: t })} />)}</span>),
      fact("Blown calls", num(p.calls.length)), fact("Went their way", <b className="up">{p.helped}</b>), fact("Went against", <b className="down">{p.hurt}</b>), fact("Graded plays", num(p.graded))];
    list = callList(p.calls, "Their blown calls, newest first");
  } else if (o.kind === "team") {
    const t = o.key; const tot = d.teams.total.find((r) => r.team === t);
    const rank = [...d.teams.total].sort((a, b) => b.net - a.net).findIndex((r) => r.team === t) + 1;
    const seasons = d.teams.by_season.filter((r) => r.team === t);
    const max = Math.max(1, ...seasons.map((r) => Math.abs(r.net)));
    head = <h3><Team t={t} /> {teamName(t)}</h3>; no = `T-${t}`;
    facts = tot ? [fact("Went their way", <b className="up">{tot.for}</b>), fact("Went against", <b className="down">{tot.against}</b>), fact("Net", tot.net > 0 ? `+${tot.net}` : tot.net),
      fact("Luck standings", <button className="lb-link" onClick={() => go("/teams")}>#{rank} of 30 ►</button>)] : [];
    list = (
      <>
        <div className="lb-seasons" aria-label="Net calls by season">
          {seasons.map((r) => (
            <span key={r.season} className={r.net < 0 ? "neg" : ""} style={{ "--h": Math.abs(r.net) / max } as CSSProperties} title={`${r.season}: ${r.net > 0 ? "+" : ""}${r.net}`}>
              <i /><em>'{String(r.season).slice(2)}</em>
            </span>
          ))}
        </div>
        <Games lib={lib} ids={(lib.teamGames.get(t) ?? []).filter((g) => lib.games[g].calls.length)} label="Games with a blown call, newest first" show={show} />
      </>
    );
  } else if (o.kind === "ref") {
    const name = lib.refs[+o.key]; const r = d.referees.refs.find((x) => x.official === name);
    head = <h3>{name}</h3>; no = `R-${String(+o.key + 1).padStart(3, "0")}`;
    facts = [fact("Games", num(lib.refGames[+o.key].length)),
      ...(r ? ([fact("Blown in their games", <b className={r.errors > r.expected ? "down" : "up"}>{num(r.errors)}</b>), fact("An average ref", num(Math.round(r.expected))),
        fact("Most missed", r.most_missed[0]?.[0] ?? "–")]) : [])];
    list = <Games lib={lib} ids={lib.refGames[+o.key]} label="Their games, newest first" show={show} />;
  } else if (o.kind === "type") {
    const ids = lib.typeCalls.get(o.key)!; const missed = ids.filter((i) => lib.calls[i].missed).length;
    head = <h3>{o.key}</h3>; no = `C-${String(ids.length).padStart(4, "0")}`;
    facts = [fact("Blown", num(ids.length)), fact("Missed (no whistle)", num(missed)), fact("Wrong whistle", num(ids.length - missed))];
    list = callList(ids, "Newest first");
  } else {
    const g = lib.games[+o.key];
    head = <h3><Team t={g.away} onClick={() => show({ kind: "team", key: g.away })} /> {g.as} <small>@</small> <Team t={g.home} onClick={() => show({ kind: "team", key: g.home })} /> {g.hs}</h3>;
    no = g.id;
    facts = [fact("Date", `${mdy(g.date)}${g.playoff ? " · playoffs" : ""}`),
      fact("Crew", <span className="lb-crew">{g.crew.map((r) => <button key={r} className="lb-link" onClick={() => show({ kind: "ref", key: String(r) })}>{lib.refs[r]}</button>)}</span>),
      fact("Calls graded", num(g.graded)), fact("Blown", <b className={g.calls.length ? "down" : ""}>{g.calls.length}</b>)];
    list = g.calls.length ? callList(g.calls, "In the final two minutes") : <p className="lb-none">The league graded {g.graded} calls in this one and got every one right.</p>;
  }

  return (
    <article className={`lb-open k-${o.kind}`} key={o.kind + o.key}>
      <header className="lb-open-head">
        <button className="bb" onClick={back}>◄ Back</button>
        <span className="lb-stamp">{KIND_NAME[o.kind]}</span>
        <div className="lb-open-title">{head}</div>
        <span className="lb-no vcr">No. {no}</span>
      </header>
      <dl className="lb-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="lb-open-list">{list}</div>
    </article>
  );
}

function Calls({ lib, ids, label, show, focus, here }: { lib: Lib; ids: number[]; label: string; show: (o: Open) => void; focus?: number; here?: number }) {
  const [n, setN] = useState(PAGE);
  const mark = useRef<HTMLLIElement>(null);
  useEffect(() => {
    // scroll only the card's own list (scrollIntoView would move the whole page too)
    const el = mark.current; const box = el?.closest<HTMLElement>(".lb-open-list");
    if (!el || !box) return;
    if (box.scrollHeight > box.clientHeight + 4) box.scrollTop = el.offsetTop - box.clientHeight / 2 + el.offsetHeight / 2;
    else { const r = el.getBoundingClientRect(); if (r.top < 140 || r.bottom > window.innerHeight) el.scrollIntoView({ block: "center" }); }
  }, [focus]);
  const person = (name: string | null) => {
    if (!name) return null;
    return lib.playerAt.has(name) ? <button className="lb-link" onClick={(e) => { e.stopPropagation(); show({ kind: "player", key: name }); }}>{name}</button> : <span>{name}</span>;
  };
  return (
    <>
      <p className="lb-k vcr">{label} · {num(ids.length)}</p>
      <ol className="lb-calls">
        {ids.slice(0, n).map((i) => {
          const c: Call = lib.calls[i]; const g = lib.games[c.game]; const inGame = here === c.game;
          return (
            <li key={i} ref={i === focus ? mark : undefined} className={i === focus ? "focus" : ""}>
              <p className="lb-call-top">
                {!inGame && <button className="lb-link vcr" onClick={() => show({ kind: "game", key: String(g.i), call: i })}>{mdy(g.date)} · {g.away} @ {g.home}</button>}
                <span className="vcr">{periodOf(c.period)} {clockOf(c.clock)}</span>
                <b>{lib.typeLabels[c.type]}</b>
                <em className={c.missed ? "inc" : "ic"}>{c.missed ? "Missed" : "Wrong call"}</em>
                {c.helped && <span className="lb-helped">helped <Team t={c.helped} /></span>}
              </p>
              <p className="lb-call-cap">{c.caption}</p>
              {(c.by || c.on) && <p className="lb-call-who">{c.by && <>By {person(c.by)}</>}{c.by && c.on && " · "}{c.on && <>on {person(c.on)}</>}</p>}
            </li>
          );
        })}
      </ol>
      {ids.length > n && <button className="bb lb-show" onClick={() => setN(n + PAGE)}>Show {Math.min(PAGE, ids.length - n)} more</button>}
    </>
  );
}

function Games({ lib, ids, label, show }: { lib: Lib; ids: number[]; label: string; show: (o: Open) => void }) {
  const [n, setN] = useState(PAGE);
  return (
    <>
      <p className="lb-k vcr">{label} · {num(ids.length)}</p>
      <ol className="lb-games">
        {ids.slice(0, n).map((i) => {
          const g = lib.games[i];
          return (
            <li key={i}><button onClick={() => show({ kind: "game", key: String(i) })}>
              <span className="vcr">{mdy(g.date)}</span>
              <b><Team t={g.away} /> {g.as} @ <Team t={g.home} /> {g.hs}</b>
              {g.playoff && <span className="lb-po vcr">Playoffs</span>}
              <em className={g.calls.length ? "" : "zero"}>{g.calls.length} blown</em>
            </button></li>
          );
        })}
      </ol>
      {ids.length > n && <button className="bb lb-show" onClick={() => setN(n + PAGE)}>Show {Math.min(PAGE, ids.length - n)} more</button>}
    </>
  );
}
