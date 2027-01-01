// The matchers. Each one scans a password and returns the spans it recognises
// as a match object: { i, j, type, token, ... } where i..j are inclusive
// 0-based indices. They may overlap freely — guesses.js picks the cheapest
// non-overlapping cover, so a matcher's job is only to spot everything it can.

import { COMMON_PASSWORDS, COMMON_WORDS, QWERTY_ROWS, KEYPAD_ROWS, LEET_MAP } from "./data.js";

// --- dictionary ------------------------------------------------------------

// Every place a known password or word appears as a substring (case-insensitive).
export function dictionaryMatches(password) {
  const lower = password.toLowerCase();
  const out = [];
  const scan = (list, dict) => {
    for (let rank = 0; rank < list.length; rank++) {
      const w = list[rank];
      if (w.length < 3 && w.length < password.length) continue; // skip trivial fragments
      let from = 0;
      for (;;) {
        const i = lower.indexOf(w, from);
        if (i < 0) break;
        const j = i + w.length - 1;
        out.push({ i, j, type: "dictionary", dict, rank: rank + 1,
          token: password.slice(i, j + 1), word: w });
        from = i + 1;
      }
    }
  };
  scan(COMMON_PASSWORDS, "passwords");
  scan(COMMON_WORDS, "words");
  return out;
}

// --- leet-aware dictionary -------------------------------------------------

// De-substitute leet characters (@->a, 0->o, 3->e, ...) and re-run the
// dictionary. Positions are preserved because every substitution is 1:1.
export function leetDictionaryMatches(password) {
  const lower = password.toLowerCase();
  const leetPositions = [];
  const distinct = new Map(); // leet char -> options
  for (let k = 0; k < lower.length; k++) {
    const opts = LEET_MAP[lower[k]];
    if (opts) {
      leetPositions.push(k);
      if (!distinct.has(lower[k])) distinct.set(lower[k], opts);
    }
  }
  if (!distinct.size) return [];

  // Enumerate letter choices for each distinct leet char, capped so a password
  // full of leet doesn't explode combinatorially.
  const chars = [...distinct.keys()];
  let combos = [new Map()];
  for (const c of chars) {
    const next = [];
    for (const base of combos) {
      for (const letter of distinct.get(c)) {
        const m = new Map(base); m.set(c, letter); next.push(m);
      }
    }
    combos = next;
    if (combos.length > 128) { combos = combos.slice(0, 128); break; }
  }

  const seen = new Set();
  const out = [];
  for (const choice of combos) {
    const arr = lower.split("");
    for (const k of leetPositions) {
      const letter = choice.get(lower[k]);
      if (letter) arr[k] = letter;
    }
    const deleeted = arr.join("");
    for (const m of dictionaryMatches(deleeted)) {
      // how many of the matched characters were actually leet substitutions
      let subs = 0;
      for (let k = m.i; k <= m.j; k++) if (LEET_MAP[lower[k]]) subs++;
      if (subs === 0) continue; // a plain match; the normal matcher already has it
      const key = `${m.i}:${m.j}:${m.word}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ i: m.i, j: m.j, type: "dictionary", dict: m.dict, rank: m.rank,
        token: password.slice(m.i, m.j + 1), word: m.word, leet: true, subs });
    }
  }
  return out;
}

// --- keyboard walks --------------------------------------------------------

function buildLayout(rows) {
  const pos = new Map();
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch !== " ") pos.set(ch, [r, c]);
    }
  });
  return pos;
}
const LAYOUTS = { qwerty: buildLayout(QWERTY_ROWS), keypad: buildLayout(KEYPAD_ROWS) };

function adjacent(a, b) {
  if (!a || !b) return null;
  const dr = b[0] - a[0], dc = b[1] - a[1];
  if (Math.abs(dr) <= 1 && Math.abs(dc) <= 1 && (dr || dc)) return dr + "," + dc;
  return null;
}

// Runs of length >= 3 whose keys are physically neighbours on a layout.
export function keyboardMatches(password) {
  const lower = password.toLowerCase();
  const out = [];
  for (const [name, pos] of Object.entries(LAYOUTS)) {
    let i = 0;
    while (i < lower.length - 2) {
      let j = i, turns = 0, lastDir = null;
      while (j + 1 < lower.length) {
        const dir = adjacent(pos.get(lower[j]), pos.get(lower[j + 1]));
        if (!dir) break;
        if (lastDir !== null && dir !== lastDir) turns++;
        lastDir = dir;
        j++;
      }
      if (j - i + 1 >= 3) {
        out.push({ i, j, type: "keyboard", layout: name, turns,
          token: password.slice(i, j + 1) });
        i = j; // don't restart inside the walk we just took
      } else {
        i++;
      }
    }
  }
  return out;
}

// --- dates -----------------------------------------------------------------

const NOW_YEAR = 2026;
function plausibleYear(y) { return y >= 1900 && y <= NOW_YEAR + 5; }

// Four-digit years, and 6/8-digit runs that parse as a real calendar date.
export function dateMatches(password) {
  const out = [];
  const re = /\d{4,8}/g;
  let m;
  while ((m = re.exec(password))) {
    const run = m[0], i = m.index, j = i + run.length - 1;
    // a bare 4-digit year
    if (run.length === 4) {
      const y = +run;
      if (plausibleYear(y)) out.push({ i, j, type: "date", token: run, year: y, hasFullDate: false });
    }
    // 6 or 8 digits: try day/month/year splits
    if (run.length === 6 || run.length === 8) {
      const date = parseDate(run);
      if (date) out.push({ i, j, type: "date", token: run, year: date.year, hasFullDate: true });
    }
  }
  return out;
}

function parseDate(run) {
  const yLen = run.length === 8 ? 4 : 2;
  // try (dmY), (mdY), (Ymd)
  const tries = [];
  tries.push([run.slice(0, 2), run.slice(2, 4), run.slice(4)]);              // dd mm yyyy
  tries.push([run.slice(0, run.length - yLen).slice(0, 2),
              run.slice(0, run.length - yLen).slice(2),
              run.slice(run.length - yLen)]);                                 // generic
  if (yLen === 4) tries.push([run.slice(4, 6), run.slice(6, 8), run.slice(0, 4)]); // yyyy mm dd
  for (const [a, b, c] of tries) {
    let d = +a, mo = +b, y = +c;
    if (yLen === 2) y += y < 30 ? 2000 : 1900;
    // allow either (day,month) order
    for (const [dd, mm] of [[d, mo], [mo, d]]) {
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31 && plausibleYear(y)) {
        return { day: dd, month: mm, year: y };
      }
    }
  }
  return null;
}

// --- sequences and repeats -------------------------------------------------

function charClassOf(ch) {
  if (ch >= "a" && ch <= "z") return "lower";
  if (ch >= "A" && ch <= "Z") return "upper";
  if (ch >= "0" && ch <= "9") return "digit";
  return "other";
}

// Runs of >= 3 whose code points step by a constant +1 or -1 (abc, 987, xyz).
export function sequenceMatches(password) {
  const out = [];
  let i = 0;
  while (i < password.length - 2) {
    const delta = password.charCodeAt(i + 1) - password.charCodeAt(i);
    if (delta === 1 || delta === -1) {
      const cls = charClassOf(password[i]);
      let j = i + 1;
      while (j + 1 < password.length &&
             password.charCodeAt(j + 1) - password.charCodeAt(j) === delta &&
             charClassOf(password[j + 1]) === cls) j++;
      if (j - i + 1 >= 3 && cls !== "other") {
        out.push({ i, j, type: "sequence", ascending: delta === 1,
          token: password.slice(i, j + 1) });
        i = j; continue;
      }
    }
    i++;
  }
  return out;
}

// Runs of >= 3 built from a repeated unit (aaaa, abcabcabc).
export function repeatMatches(password) {
  const out = [];
  let i = 0;
  while (i < password.length - 2) {
    let found = null;
    // try unit lengths from 1 up to half the remaining length
    for (let u = 1; u <= (password.length - i) / 2; u++) {
      const unit = password.slice(i, i + u);
      let j = i + u;
      while (j + u <= password.length && password.slice(j, j + u) === unit) j += u;
      const reps = (j - i) / u;
      if (reps >= 2 && j - i >= 3) { found = { j: j - 1, unit, reps }; break; }
    }
    if (found) {
      out.push({ i, j: found.j, type: "repeat", unit: found.unit, reps: found.reps,
        token: password.slice(i, found.j + 1) });
      i = found.j + 1;
    } else {
      i++;
    }
  }
  return out;
}

// All matchers together.
export function allMatches(password) {
  return [
    ...dictionaryMatches(password),
    ...leetDictionaryMatches(password),
    ...keyboardMatches(password),
    ...dateMatches(password),
    ...sequenceMatches(password),
    ...repeatMatches(password)
  ];
}
