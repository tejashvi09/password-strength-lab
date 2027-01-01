// From a guess count to the things people actually want: a 0–4 score, how long
// a crack would take under different attacks, and plain-English advice built
// from the exact patterns the matcher found.

export const SCORE_LABELS = ["very weak", "weak", "fair", "strong", "very strong"];

// Attacker speeds, in guesses per second.
export const ATTACK_SPEEDS = {
  online_throttled: 100 / 3600,   // 100 guesses per hour (a login form that rate-limits)
  online_unthrottled: 10,         // 10 guesses per second (a login form that doesn't)
  offline_slow_hash: 1e4,         // a stolen bcrypt/argon2 database
  offline_fast_hash: 1e10         // a stolen MD5/SHA database on a GPU rig
};

// Raw score purely from the guess estimate. Thresholds are deliberately strict:
// an offline GPU attack does ~10^10 guesses a second, so anything under ~10^12
// is not genuinely safe against a leaked-database attacker.
export function scoreFromGuesses(guesses) {
  if (guesses < 1e3) return 0;
  if (guesses < 1e6) return 1;
  if (guesses < 1e9) return 2;
  if (guesses < 1e12) return 3;
  return 4;
}

// How many character classes a password draws on.
export function charClasses(password) {
  let c = 0;
  if (/[a-z]/.test(password)) c++;
  if (/[A-Z]/.test(password)) c++;
  if (/[0-9]/.test(password)) c++;
  if (/[^a-zA-Z0-9]/.test(password)) c++;
  return c;
}

// The score a user actually sees: the raw guess score, then capped by length and
// variety so a short or low-variety password can never read as strong. Length
// and variety aren't strength on their own — but a password that lacks them is
// never strong, whatever the guess count says.
export function scorePassword(guesses, password) {
  let s = scoreFromGuesses(guesses);
  const n = password.length;
  const c = charClasses(password);
  if (n < 6) return Math.min(s, 0);
  if (n < 8) s = Math.min(s, 1);
  else if (n < 10) s = Math.min(s, 2);
  else if (n < 12) s = Math.min(s, 3);   // "very strong" needs at least 12 characters
  if (s >= 4 && c < 3) s = 3;            // ...and at least three character types
  if (c <= 1) s = Math.min(s, 2);        // a single character type caps at "fair"
  return s;
}

// An attacker expects to find it after about half the space.
export function crackTimeSeconds(guesses, speed) {
  return guesses / 2 / speed;
}

export function humanTime(seconds) {
  if (seconds < 1) return "instant";
  const units = [
    ["century", 60 * 60 * 24 * 365 * 100],
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
    ["second", 1]
  ];
  for (const [name, secs] of units) {
    if (seconds >= secs) {
      const n = Math.round(seconds / secs);
      if (name === "century") {
        if (n === 1) return "1 century";
        return n > 100 ? "centuries" : `${n} centuries`;
      }
      return `${n} ${name}${n === 1 ? "" : "s"}`;
    }
  }
  return "instant";
}

export function crackTimes(guesses) {
  const seconds = {}, display = {};
  for (const [name, speed] of Object.entries(ATTACK_SPEEDS)) {
    const s = crackTimeSeconds(guesses, speed);
    seconds[name] = s;
    display[name] = humanTime(s);
  }
  return { seconds, display };
}

// Advice drawn from the actual decomposition, worst problem first.
export function feedback(sequence, password, score) {
  const suggestions = [];
  let warning = "";
  const types = new Set(sequence.map((s) => s.type));
  const topDict = sequence.find((s) => s.type === "dictionary" && s.dict === "passwords" && s.rank <= 50);
  const words = sequence.filter((s) => s.type === "dictionary" || s.type === "alpharun");
  // a single word (in our list or just word-like) plus maybe a digit or symbol
  const justAWord = words.length === 1 &&
    sequence.every((s) => ["dictionary", "alpharun", "date", "bruteforce"].includes(s.type));
  const classes = charClasses(password);

  if (topDict) {
    warning = "This is one of the most common passwords in the world.";
  } else if (justAWord) {
    warning = "This is basically a single word — the first thing any cracker tries, digit on the end or not.";
  } else if (types.has("keyboard")) {
    warning = "Keyboard patterns like “qwerty” or “1qaz” are well known to crackers.";
  } else if (types.has("date")) {
    warning = "Dates and years are easy to guess — there aren't many of them.";
  }

  if (types.has("dictionary") || types.has("alpharun")) {
    const leet = sequence.some((s) => s.type === "dictionary" && s.leet);
    suggestions.push(leet
      ? "Predictable substitutions like “@” for “a” or “0” for “o” barely slow anyone down."
      : "Avoid real words and names — crackers start with a dictionary.");
  }
  if (types.has("keyboard")) suggestions.push("Avoid straight runs across the keyboard.");
  if (types.has("date")) suggestions.push("Keep birthdays, anniversaries and years out of it.");
  if (types.has("sequence")) suggestions.push("Avoid sequences like “abc” or “1234”.");
  if (types.has("repeat")) suggestions.push("Avoid repeated characters like “aaa” or “abcabc”.");
  if (password.length < 12) suggestions.push("Make it longer — aim for at least 12 characters.");
  if (classes <= 2 && password.length >= 6) suggestions.push("Mix in upper and lower case, digits and a symbol.");

  if (score >= 4 && !warning) {
    if (!suggestions.length) suggestions.push("Looks solid. A password manager can store it so you never retype it.");
  } else if (!suggestions.length) {
    suggestions.push("Use a passphrase of 4–5 unrelated words, or let a password manager generate one.");
  }

  return { warning, suggestions };
}
