// Turning matches into a number. Each match carries a guess cost — how many
// tries an attacker who knows the trick would need. The whole password is then
// explained as the cheapest chain of matches, with any leftover characters
// brute-forced. That minimal product is our guess estimate.
//
// The approach is the one zxcvbn popularised, simplified and re-implemented
// from scratch here. It is an estimate, not a proof.

import { allMatches } from "./matchers.js";

const YEAR_SPACE = 127; // plausible years, roughly 1900..today

// Size of the alphabet an attacker must brute-force, from the classes present.
export function cardinality(password) {
  let lower = 0, upper = 0, digit = 0, symbol = 0, other = 0;
  for (const ch of password) {
    if (ch >= "a" && ch <= "z") lower = 26;
    else if (ch >= "A" && ch <= "Z") upper = 26;
    else if (ch >= "0" && ch <= "9") digit = 10;
    else if (ch.charCodeAt(0) < 128) symbol = 33;
    else other = 100;
  }
  return Math.max(10, lower + upper + digit + symbol + other);
}

function binom(n, k) {
  if (k < 0 || k > n) return 0;
  k = Math.min(k, n - k);
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
}

// How much capitalisation adds. "summer" = 1, "Summer" = 2, "sUmMer" = many.
export function capVariations(token) {
  const letters = [...token].filter((c) => /[a-zA-Z]/.test(c));
  if (!letters.length) return 1;
  const upper = letters.filter((c) => c >= "A" && c <= "Z").length;
  const lower = letters.length - upper;
  if (upper === 0 || lower === 0) return 1; // all one case
  const firstCap = token[0] >= "A" && token[0] <= "Z";
  const lastCap = token[token.length - 1] >= "A" && token[token.length - 1] <= "Z";
  if (upper === 1 && (firstCap || lastCap)) return 2; // Capitalised / capitaliseD
  let ways = 0;
  for (let i = 1; i <= Math.min(upper, lower); i++) ways += binom(letters.length, i);
  return Math.max(2, Math.min(ways, 1e6));
}

// How much a leet disguise adds. Predictable, so: not much.
export function leetVariations(subs) {
  return Math.max(2, subs + 1);
}

// Guesses for a single match.
export function matchGuesses(m, card) {
  switch (m.type) {
    case "dictionary": {
      let g = m.rank * (m.dict === "words" ? 2 : 1);
      g *= capVariations(m.token);
      if (m.leet) g *= leetVariations(m.subs);
      return Math.max(g, 1);
    }
    case "keyboard":
      return 100 * m.token.length * (m.turns + 1);
    case "date":
      return m.hasFullDate ? 365 * YEAR_SPACE : YEAR_SPACE;
    case "sequence": {
      const first = m.token[0];
      const base = /[a1z0]/i.test(first) ? 4 : /[0-9]/.test(first) ? 10 : 26;
      return base * m.token.length * (m.ascending ? 1 : 2);
    }
    case "repeat": {
      const unitGuess = m.unit.length === 1 ? card : Math.min(Math.pow(card, m.unit.length), 1e8);
      return unitGuess * m.reps;
    }
    case "alpharun":
      return m.guesses;
    default:
      return Math.pow(card, m.token.length);
  }
}

// A run of letters that reads like a word is drawn from a far smaller space than
// 26^n random letters — even when it isn't in our word list. This catches the
// long tail ("rainbow", "swordfish", an obscure or foreign word) so a plain
// lowercase word never scores as if it were random noise.
function isPronounceable(run) {
  const n = run.length;
  if (n < 4) return false;
  const vowels = (run.match(/[aeiouy]/g) || []).length;
  const vr = vowels / n;
  if (vr < 0.12 || vr > 0.85) return false;       // all consonants or all vowels → looks random
  if (/[bcdfghjklmnpqrstvwxz]{5,}/.test(run)) return false; // 5+ consonants in a row
  return true;
}

function alphaRunGuesses(run) {
  // ~200 openings, then a modest branching factor per extra letter — far below 26^n.
  return Math.min(Math.pow(26, run.length), 200 * Math.pow(7, Math.max(0, run.length - 3)));
}

// Word-like letter runs, added as candidates so the decomposition can price them
// as language rather than as random characters.
function alphaRunMatches(password) {
  const out = [];
  const re = /[a-zA-Z]{4,}/g;
  let m;
  while ((m = re.exec(password))) {
    const token = m[0], lower = token.toLowerCase();
    if (!isPronounceable(lower)) continue;
    const i = m.index, j = i + token.length - 1;
    out.push({ i, j, type: "alpharun", token, guesses: alphaRunGuesses(lower) * capVariations(token) });
  }
  return out;
}

// The minimal-guess decomposition, by forward dynamic programming in log space
// (products of guesses become sums, so "cheapest cover" is a shortest path).
export function estimateGuesses(password) {
  const n = password.length;
  if (n === 0) return { guesses: 1, sequence: [], cardinality: 0 };

  const card = cardinality(password);
  const lnCard = Math.log(card);

  const starts = Array.from({ length: n }, () => []);
  for (const m of [...allMatches(password), ...alphaRunMatches(password)]) starts[m.i].push(m);

  const minLn = new Array(n + 1).fill(Infinity);
  const back = new Array(n + 1).fill(null);
  minLn[0] = 0;

  for (let k = 0; k < n; k++) {
    if (!isFinite(minLn[k])) continue;
    // option 1: brute-force the single character at k
    if (minLn[k] + lnCard < minLn[k + 1]) {
      minLn[k + 1] = minLn[k] + lnCard;
      back[k + 1] = { type: "bruteforce", i: k, j: k, token: password[k], guesses: card };
    }
    // option 2: take any match that starts at k
    for (const m of starts[k]) {
      const g = matchGuesses(m, card);
      const cand = minLn[k] + Math.log(g);
      if (cand < minLn[m.j + 1]) {
        minLn[m.j + 1] = cand;
        back[m.j + 1] = { ...m, guesses: g };
      }
    }
  }

  // walk the back-pointers to recover the chosen segments, left to right
  const sequence = [];
  for (let k = n; k > 0; ) {
    const seg = back[k];
    sequence.unshift(seg);
    k = seg.i;
  }
  return { guesses: Math.exp(minLn[n]), sequence, cardinality: card };
}
