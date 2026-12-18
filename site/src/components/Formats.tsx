import type { ReactNode } from "react";
import type { Claim } from "../claims";
import { GUESS_LABEL, type Guess } from "../guesses";

/** Each challenge airs as a different 90s local-TV segment, so no two pages share a layout.
 *  Every format shows the claim (as the page's h1), the two briefing notes and the three
 *  choices; once the visitor has called it, `after` (ruling, answer and evidence) takes
 *  the choices' place and the briefing stays put. */

export interface FormatProps {
  claim: Claim;
  kicker: ReactNode;
  choose: (g: Guess) => void;
  /** The ruling and evidence, or null before the call. */
  after: ReactNode | null;
}

const OPTIONS = Object.keys(GUESS_LABEL) as Guess[];
const SHORT: Record<Guess, string> = { true: "True", myth: "Myth", between: "In between" };

/** CH 01: the evening news. The claim is on the monitor over the anchor's shoulder; the
 *  question runs as a lower third across the bottom. */
function Anchor({ claim, kicker, choose, after }: FormatProps) {
  return (
    <div className="fm fm-anchor">
      {kicker}
      <div className="an-top">
        <div className="an-copy">
          <p className="an-slug">Tonight at eleven</p>
          <h2>The word on the street</h2>
          <p>{claim.brief}</p>
          <h2>How we checked</h2>
          <p>{claim.checked}</p>
        </div>
        <figure className="an-monitor">
          <span className="an-live">Live</span>
          <h1>{claim.claim}</h1>
        </figure>
      </div>
      {after ?? (
        <section className="an-l3" aria-label="Make your call">
          <h2>Tonight's question</h2>
          <p>True, myth, or somewhere in between?</p>
          <div className="an-opts" role="group" aria-label="Your call">
            {OPTIONS.map((g) => (
              <button key={g} className="guess-btn" onClick={() => choose(g)}>{GUESS_LABEL[g]}</button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** CH 02: the viewer call-in poll, with a 1-900 number per answer. */
function Poll({ claim, kicker, choose, after }: FormatProps) {
  return (
    <div className="fm fm-poll">
      {kicker}
      <header className="po-head">
        <p className="po-flash">Viewer poll</p>
        <h1>{claim.claim}</h1>
      </header>
      <div className="po-brief">
        <div><h2>What viewers tell us</h2><p>{claim.brief}</p></div>
        <div><h2>How we checked</h2><p>{claim.checked}</p></div>
      </div>
      {after ?? (
        <section className="po-lines" aria-label="Make your call">
          <p className="po-call">Lines are open. Call now!</p>
          <div className="po-tiles" role="group" aria-label="Your call">
            {OPTIONS.map((g, i) => (
              <button key={g} className="po-tile" onClick={() => choose(g)}>
                <span className="po-num" aria-hidden>1-900-555-01{i + 1}0</span>
                <b>{GUESS_LABEL[g]}</b>
              </button>
            ))}
          </div>
          <p className="po-fine">Calls are free. It's a website.</p>
        </section>
      )}
    </div>
  );
}

/** CH 03: the arena scoreboard, home against away. */
function Board({ claim, kicker, choose, after }: FormatProps) {
  return (
    <div className="fm fm-board">
      {kicker}
      <div className="sb">
        <div className="sb-team"><span>Home</span><b aria-hidden>{after ? "–" : "?"}</b></div>
        <div className="sb-mid">
          <p className="sb-clock" aria-hidden>Q4 · 2:00</p>
          <h1>{claim.claim}</h1>
        </div>
        <div className="sb-team"><span>Away</span><b aria-hidden>{after ? "–" : "?"}</b></div>
      </div>
      <div className="sb-brief">
        <div><h2>From the home crowd</h2><p>{claim.brief}</p></div>
        <div><h2>From the scorer's table</h2><p>{claim.checked}</p></div>
      </div>
      {after ?? (
        <section className="sb-call" aria-label="Make your call">
          <h2>Make the call</h2>
          <div className="sb-opts" role="group" aria-label="Your call">
            {OPTIONS.map((g) => (
              <button key={g} className="sb-btn" onClick={() => choose(g)}>{GUESS_LABEL[g]}</button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** CH 04: "Star Watch", the entertainment segment. Bulb marquee, gossip cards either side
 *  of the vote. */
function Spotlight({ claim, kicker, choose, after }: FormatProps) {
  return (
    <div className="fm fm-star">
      {kicker}
      <header className="st-marquee">
        <p>Star Watch · Exclusive</p>
        <h1>{claim.claim}</h1>
      </header>
      <div className={`st-row${after ? " done" : ""}`}>
        <aside className="st-card"><h2>The buzz</h2><p>{claim.brief}</p></aside>
        {!after && (
          <section className="st-vote" aria-label="Make your call">
            <h2>Your verdict</h2>
            <div className="st-opts" role="group" aria-label="Your call">
              {OPTIONS.map((g) => (
                <button key={g} className="guess-btn" onClick={() => choose(g)}>{GUESS_LABEL[g]}</button>
              ))}
            </div>
          </section>
        )}
        <aside className="st-card"><h2>The fact check</h2><p>{claim.checked}</p></aside>
      </div>
      {after}
    </div>
  );
}

/** CH 05: the game show. Read the host's card, then pick a door. */
function GameShow({ claim, kicker, choose, after }: FormatProps) {
  return (
    <div className="fm fm-show">
      {kicker}
      <div className="gs-top">
        <header className="gs-sign">
          <p>Pick a door!</p>
          <h1>{claim.claim}</h1>
        </header>
        <div className="gs-card">
          <h2>Host's card</h2>
          <p>{claim.brief}</p>
          <h2>The rules</h2>
          <p>{claim.checked}</p>
        </div>
      </div>
      {after ?? (
        <section className="gs-doors" role="group" aria-label="Your call: pick a door">
          {OPTIONS.map((g, i) => (
            <button key={g} className={`gs-door d${i + 1}`} onClick={() => choose(g)}>
              <span className="gs-n">Door {i + 1}</span>
              <b>{SHORT[g]}</b>
              <i className="gs-knob" aria-hidden />
            </button>
          ))}
        </section>
      )}
    </div>
  );
}

/** CH 06: "7 On Your Side". A viewer's letter on the left, our case file on the right;
 *  the ruling is a rubber stamp. */
function Mailbag({ claim, kicker, choose, after }: FormatProps) {
  return (
    <div className="fm fm-mail">
      {kicker}
      <div className="ml-row">
        <article className="ml-letter">
          <p className="ml-to">Dear Channel 7,</p>
          <h1>{claim.claim}</h1>
          <p>{claim.brief}</p>
          <p className="ml-sign">A fan who has seen enough</p>
        </article>
        <div className="ml-side">
          <section className="ml-file">
            <p className="ml-tab">7 On Your Side · Case file</p>
            <h2>How we checked</h2>
            <p>{claim.checked}</p>
            {!after && (
              <>
                <h2>Stamp your ruling</h2>
                <div className="ml-stamps" role="group" aria-label="Your call">
                  {OPTIONS.map((g) => (
                    <button key={g} className="ml-stamp" onClick={() => choose(g)}>{SHORT[g]}</button>
                  ))}
                </div>
              </>
            )}
          </section>
          {after}
        </div>
      </div>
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
