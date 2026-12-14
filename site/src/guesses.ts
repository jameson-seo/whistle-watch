// Visitors guess each claim before they see the ruling. Guesses live in localStorage
// so a return visit shows the results already unlocked.
import type { Ruling } from "./claims";

export type Guess = "true" | "myth" | "between";
const KEY = "whistle-audit:guesses";

export const GUESS_LABEL: Record<Guess, string> = {
  true: "It's true",
  myth: "It's a myth",
  between: "Somewhere in between",
};

/** What a correct guess looks like for each ruling. */
export const ANSWER: Record<Ruling, Guess> = {
  Correct: "true",
  Incorrect: "myth",
  "Under review": "between",
};

export function loadGuesses(): Record<string, Guess> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function saveGuess(path: string, g: Guess) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadGuesses(), [path]: g }));
  } catch {
    /* private mode: the guess just won't persist */
  }
}
