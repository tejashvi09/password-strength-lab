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

export function scoreFromGuesses(guesses) {
  if (guesses < 1e3) return 0;
  if (guesses < 1e6) return 1;
  if (guesses < 1e8) return 2;
  if (guesses < 1e10) return 3;
  return 4;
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

  if (topDict) {
    warning = "This is one of the most common passwords in the world.";
  } else if (sequence.length === 1 && sequence[0].type === "dictionary") {
    warning = "This is a single dictionary word — the first thing any cracker tries.";
  } else if (types.has("keyboard")) {
    warning = "Keyboard patterns like “qwerty” or “1qaz” are well known to crackers.";
  } else if (types.has("date")) {
    warning = "Dates and years are easy to guess — there aren't many of them.";
  }

  if (types.has("dictionary")) {
    const leet = sequence.some((s) => s.type === "dictionary" && s.leet);
    suggestions.push(leet
      ? "Predictable substitutions like “@” for “a” or “0” for “o” barely slow anyone down."
      : "Avoid common words, names and passwords.");
  }
  if (types.has("keyboard")) suggestions.push("Avoid straight runs across the keyboard.");
  if (types.has("date")) suggestions.push("Keep birthdays, anniversaries and years out of it.");
  if (types.has("sequence")) suggestions.push("Avoid sequences like “abc” or “1234”.");
  if (types.has("repeat")) suggestions.push("Avoid repeated characters like “aaa” or “abcabc”.");
  if (password.length < 12) suggestions.push("Make it longer — aim for at least 12 characters.");

  if (score >= 3 && !warning) {
    if (!suggestions.length) suggestions.push("Looks solid. A password manager can store it so you never retype it.");
  } else if (!suggestions.length) {
    suggestions.push("Use a passphrase of 3–4 unrelated words — long, strong and easy to remember.");
  }

  return { warning, suggestions };
}
