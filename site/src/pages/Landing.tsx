import { Link } from "react-router-dom";
import { Scoreboard } from "../components/Scoreboard";
import { useD } from "../components/Shell";
import { num } from "../data";

// Deliberately sparse: one idea, one action, and the replay monitor.
export function Landing() {
  const d = useD();
  const o = d.overview;
  return (
    <section className="hero">
      <div className="hero-copy">
        <h1>Fans yell at refs. <span>The league grades them.</span></h1>
        <p className="hero-lede">
          {num(o.graded_plays)} late-game calls, graded by the NBA itself. Six things fans believe, checked against them.
        </p>
        <Link to="/accuracy" className="cta">Start the review <span aria-hidden>→</span></Link>
      </div>
      <Scoreboard misses={d.worst_misses} />
    </section>
  );
}
