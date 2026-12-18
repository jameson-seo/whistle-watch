import type { ReactNode } from "react";
import type { Claim } from "../claims";
import { GUESS_LABEL, type Guess } from "../guesses";

/** Before the call, each challenge airs as a different kind of local-news segment so no two
 *  pages are laid out alike. All of them use the homepage's parts: bevelled navy panels,
 *  the blue "glass" boxes of the forecast days, yellow outlined headlines, red tags and
 *  the grey buttons. Each fits the fixed screen between the kicker and the bottom bar. */

export interface FormatProps {
  claim: Claim;
  choose: (g: Guess) => void;
}

const OPTIONS = Object.keys(GUESS_LABEL) as Guess[];
const SHORT: Record<Guess, string> = { true: "True", myth: "Myth", between: "In between" };

function Buttons({ choose, className = "" }: { choose: (g: Guess) => void; className?: string }) {
  return (
    <div className={`fm-opts ${className}`} role="group" aria-label="Your call">
      {OPTIONS.map((g) => (
        <button key={g} className="guess-btn" onClick={() => choose(g)}>{GUESS_LABEL[g]}</button>
      ))}
    </div>
  );
}

/** CH 01 anchor desk: the claim on the monitor over the anchor's shoulder, the copy beside
 *  it, the question as a lower third. */
function Anchor({ claim, choose }: FormatProps) {
  return (
    <div className="fm fm-anchor">
      <div className="an-copy">
        <p className="fm-osd">Tonight at 11</p>
        <h2 className="fm-tag">The word on the street</h2>
        <p>{claim.brief}</p>
        <h2 className="fm-tag">How we checked</h2>
        <p>{claim.checked}</p>
      </div>
      <figure className="an-monitor fm-glass">
        <span className="fm-red">Live</span>
        <h1 className="fm-head">{claim.claim}</h1>
      </figure>
      <section className="an-l3" aria-label="Make your call">
        <h2>Tonight's question</h2>
        <p>True, myth, or somewhere in between?</p>
        <Buttons choose={choose} />
      </section>
    </div>
  );
}

/** CH 02 viewer poll: the quote up top, three phone lines to vote on. */
function Poll({ claim, choose }: FormatProps) {
  return (
    <div className="fm fm-poll">
      <header className="po-head fm-glass">
        <span className="fm-red">Viewer poll</span>
        <h1 className="fm-head">“{claim.claim}”</h1>
      </header>
      <div className="po-brief">
        <div className="fm-panel"><h2 className="fm-tag">What viewers tell us</h2><p>{claim.brief}</p></div>
        <div className="fm-panel"><h2 className="fm-tag">How we checked</h2><p>{claim.checked}</p></div>
      </div>
      <section className="po-lines" aria-label="Make your call">
        <p className="fm-osd">Lines are open. Call now!</p>
        <div className="po-tiles" role="group" aria-label="Your call">
          {OPTIONS.map((g, i) => (
            <button key={g} className="guess-btn po-tile" onClick={() => choose(g)}>
              <span aria-hidden>1-900-555-01{i + 1}0</span>
              {GUESS_LABEL[g]}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

/** CH 03 scoreboard: home against away, the claim on the board between them. */
function Board({ claim, choose }: FormatProps) {
  return (
    <div className="fm fm-board">
      <div className="sb fm-panel">
        <div className="sb-team fm-glass"><span>Home</span><b aria-hidden>?</b></div>
        <div className="sb-mid">
          <p className="fm-osd">Q4 · 2:00 · Tied</p>
          <h1 className="fm-head">{claim.claim}</h1>
        </div>
        <div className="sb-team fm-glass"><span>Away</span><b aria-hidden>?</b></div>
      </div>
      <div className="sb-brief">
        <div><h2 className="fm-tag">From the home crowd</h2><p>{claim.brief}</p></div>
        <div><h2 className="fm-tag">From the scorer's table</h2><p>{claim.checked}</p></div>
      </div>
      <section className="sb-call fm-panel" aria-label="Make your call">
        <h2 className="fm-osd">Make the call</h2>
        <Buttons choose={choose} />
      </section>
    </div>
  );
}

/** CH 04 Star Watch: a marquee of yellow bulbs, the buzz and the fact check either side of
 *  the vote. */
function Spotlight({ claim, choose }: FormatProps) {
  return (
    <div className="fm fm-star">
      <header className="st-marquee fm-panel">
        <p className="fm-osd">Star Watch · Exclusive</p>
        <h1 className="fm-head">{claim.claim}</h1>
      </header>
      <div className="st-row">
        <aside className="fm-glass st-card"><h2 className="fm-tag">The buzz</h2><p>{claim.brief}</p></aside>
        <section className="st-vote" aria-label="Make your call">
          <h2 className="fm-osd">Your verdict</h2>
          <Buttons choose={choose} className="stack" />
        </section>
        <aside className="fm-glass st-card"><h2 className="fm-tag">The fact check</h2><p>{claim.checked}</p></aside>
      </div>
    </div>
  );
}

/** CH 05 game show: the question on the board, the host's card, three doors. */
function GameShow({ claim, choose }: FormatProps) {
  return (
    <div className="fm fm-show">
      <header className="gs-sign fm-panel">
        <span className="fm-red">Pick a door</span>
        <h1 className="fm-head">{claim.claim}</h1>
      </header>
      <div className="gs-card fm-panel">
        <h2 className="fm-tag">Host's card</h2>
        <p>{claim.brief}</p>
        <h2 className="fm-tag">The rules</h2>
        <p>{claim.checked}</p>
      </div>
      <section className="gs-doors" role="group" aria-label="Your call: pick a door">
        {OPTIONS.map((g, i) => (
          <button key={g} className="gs-door fm-glass" onClick={() => choose(g)}>
            <span className="gs-n">Door {i + 1}</span>
            <b>{SHORT[g]}</b>
            <i className="gs-knob" aria-hidden />
          </button>
        ))}
      </section>
    </div>
  );
}

/** CH 06 7 On Your Side: a viewer's letter on the left, our case file on the right. */
function Mailbag({ claim, choose }: FormatProps) {
  return (
    <div className="fm fm-mail">
      <article className="ml-letter fm-glass">
        <span className="fm-red">Viewer mail</span>
        <p className="fm-osd">Dear Channel 7,</p>
        <h1 className="fm-head">{claim.claim}</h1>
        <p>{claim.brief}</p>
        <p className="ml-sign">A fan who has seen enough</p>
      </article>
      <section className="ml-file fm-panel" aria-label="Make your call">
        <h2 className="panel-title">7 On Your Side · Case file</h2>
        <h2 className="fm-tag">How we checked</h2>
        <p>{claim.checked}</p>
        <h2 className="fm-tag">Stamp your ruling</h2>
        <div className="ml-stamps" role="group" aria-label="Your call">
          {OPTIONS.map((g) => (
            <button key={g} className="ml-stamp" onClick={() => choose(g)}>{SHORT[g]}</button>
          ))}
        </div>
      </section>
    </div>
  );
}

export const FORMATS: Record<string, (p: FormatProps) => ReactNode> = {
  accuracy: Anchor,
  calls: Poll,
  "home-court": Board,
  stars: Spotlight,
  refs: GameShow,
  teams: Mailbag,
};
