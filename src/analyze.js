// The one function most callers want: give it a password, get back everything
// the lab knows — a score, the guess estimate, crack times, the patterns it
// found, and advice. Runs entirely locally; the password never leaves here.

import { estimateGuesses } from "./guesses.js";
import { scorePassword, SCORE_LABELS, crackTimes, feedback } from "./estimate.js";

export function analyze(password) {
  password = String(password ?? "");
  const { guesses, sequence, cardinality } = estimateGuesses(password);
  const score = scorePassword(guesses, password);
  const times = crackTimes(guesses);

  // the recognised patterns, as a tidy list for display
  const patterns = sequence
    .filter((s) => s.type !== "bruteforce")
    .map((s) => ({
      type: s.type,
      token: s.token,
      i: s.i,
      j: s.j,
      detail: describe(s)
    }));

  return {
    password,
    length: password.length,
    guesses,
    guessesLog10: password.length ? Math.log10(guesses) : 0,
    score,
    label: SCORE_LABELS[score],
    cardinality,
    crackTimeSeconds: times.seconds,
    crackTimeDisplay: times.display,
    patterns,
    ...feedback(sequence, password, score)
  };
}

function describe(s) {
  switch (s.type) {
    case "dictionary":
      return s.leet
        ? `“${s.word}” in disguise (${s.dict === "passwords" ? "common password" : "dictionary word"})`
        : `${s.dict === "passwords" ? "common password" : "dictionary word"} “${s.word}”`;
    case "alpharun":
      return "a word-like run of letters";
    case "keyboard":
      return `keyboard walk on the ${s.layout}${s.turns ? `, ${s.turns} turn${s.turns === 1 ? "" : "s"}` : ""}`;
    case "date":
      return s.hasFullDate ? `a date (${s.year})` : `the year ${s.year}`;
    case "sequence":
      return `${s.ascending ? "ascending" : "descending"} sequence`;
    case "repeat":
      return `“${s.unit}” repeated ${s.reps}×`;
    default:
      return s.type;
  }
}
