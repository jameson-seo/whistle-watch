// The show's running order. CH 00 is the homepage forecast; every other page is one
// segment of the same 90s local-news broadcast.

export interface Channel {
  path: string;
  /** Short name for the guide and the "up next" button. */
  nav: string;
  /** The segment it airs as, shown above each page's headline and on the crawl tag. */
  show: string;
  /** The question the segment answers, for the TV guide (no spoilers). */
  what: string;
}

export const CHANNELS: Channel[] = [
  { path: "accuracy", nav: "Accuracy", show: "Market watch", what: "Are refs getting worse every year? The Whistle Index, season by season." },
  { path: "calls", nav: "Violations", show: "Crime watch", what: "Which calls get away with it in the final two minutes?" },
  { path: "home-court", nav: "Home court", show: "Decision desk", what: "Do the refs' mistakes favour the home team? Results are in." },
  { path: "refs", nav: "Referees", show: "Tonight's draw", what: "Does it matter which ref you get? Draw one, then look up the players." },
  { path: "teams", nav: "Teams", show: "Sports desk", what: "Do the refs have it out for your team? The luck standings." },
  { path: "misses", nav: "Caught on tape", show: "Caught on tape", what: "The latest blown calls, in the league's own words." },
  { path: "library", nav: "Library", show: "The archive", what: "Look up any player, team, ref, game or call. Every blown call is on file." },
];

/** Sub-channels hang off a main channel (like 7.2 on a digital set): in the guide and the
 *  channel tag, but the arrow keys skip them. */
export const SUBS: (Channel & { parent: string; n: string })[] = [
  { path: "method", parent: "library", n: "07.2", nav: "How we built it", show: "Teletext", what: "Where the data comes from and how it was tested." },
];

export const ORDER = CHANNELS.map((c) => c.path);
export const pad = (n: number) => String(n).padStart(2, "0");
/** "03" for a path, "07.2" for a sub-channel, "00" for the forecast. */
export const chNum = (path: string) => SUBS.find((s) => s.path === path)?.n ?? pad(ORDER.indexOf(path) + 1);
/** "CH 03" for a path ("" is the forecast). */
export const chOf = (path: string) => `CH ${chNum(path)}`;
