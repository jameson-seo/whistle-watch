import "./broadcast.css";

/** Shown when the data files can't be loaded: the station's "technical difficulties" card,
 *  with a button that tries again. */
export function NoSignal() {
  return (
    <div className="nosig" role="alert">
      <div className="nosig-bars" aria-hidden>{Array.from({ length: 7 }, (_, i) => <i key={i} />)}</div>
      <div className="nosig-card">
        <p className="nosig-ch"><b>7</b> Whistle Watch</p>
        <h1>No signal</h1>
        <p>We're having technical difficulties loading the numbers.</p>
        <button type="button" onClick={() => window.location.reload()}>Try again ►</button>
      </div>
    </div>
  );
}
