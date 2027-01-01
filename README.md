# Password Strength Lab

[![tests](https://github.com/tejashvi09/password-strength-lab/actions/workflows/test.yml/badge.svg)](https://github.com/tejashvi09/password-strength-lab/actions/workflows/test.yml)

A password strength estimator that measures the thing that actually matters — **how many guesses** a cracker needs — instead of counting character classes. It finds the shortcuts real crackers try first (dictionary words, keyboard walks, leet swaps, dates), explains your password as the cheapest chain of those, and turns the result into a crack time.

**▶ Live lab: https://tejashvi09.github.io/password-strength-lab/** — type a password and watch it get taken apart, pattern by pattern.

Runs in the browser, on the command line, and as a dependency-free library. Build #005 of [100 Builds](https://tejashvitiwari.com/builds/).

> `P@ssw0rd` passes every "8 characters, a number, a symbol" rule — and falls in well under a second. Counting dots doesn't measure strength. Counting *guesses* does.

## What it catches

- **Dictionary words** — a list of common passwords and words, matched anywhere inside the password (the `summer` in `Summer2024!`).
- **Leet disguises** — `@→a`, `0→o`, `3→e`, `1→i/l`, `$→s` … de-substituted, then re-checked against the dictionary. `P@ssw0rd` is just `password`.
- **Keyboard walks** — runs that trace neighbouring keys on QWERTY or the number pad (`qwerty`, `asdf`, `1qaz2wsx`), counting direction changes.
- **Dates** — plausible years, and 6/8-digit runs that parse as a real calendar date.
- **Sequences and repeats** — `abc`, `4321`, `aaaa`, `abcabc`.
- **Word-like runs** — even a word that isn't in the list (`swordfish`, an obscure or foreign word) is priced as language, not as random letters, as long as it reads like a word.

Everything left over is treated as brute-force, priced by the character classes used.

It grades strictly on purpose. The score is also capped by length and variety, because a short or single-case password is never strong no matter what the raw guess count says: **"very strong" needs at least 12 characters and three character types**, a single character class can't beat "fair", and anything under 6 characters is "very weak". So `rainbow7` is weak, not strong.

## CLI

```bash
# one password
npx password-strength-lab "Summer2024!"

# several at once
npx password-strength-lab correct-horse-battery-staple hunter2

# read a list from stdin, one per line
cat passwords.txt | npx password-strength-lab -

# machine-readable
npx password-strength-lab --json "p@ss"

# fail CI if any password scores below 3 (0–4 scale)
npx password-strength-lab --min 3 "$CANDIDATE"
```

```
Summer2024!
  ●●○○○  weak   ·   ~10^5.8 guesses
  crack time
    throttled online      5 months
    offline, fast hash     instant
  found
    · dictionary word “summer”  [Summer]
    · the year 2024  [2024]
  ! Dates and years are easy to guess — there aren't many of them.
  → Avoid common words, names and passwords.
  → Make it longer — aim for at least 12 characters.
```

## Library

```js
import { analyze } from "password-strength-lab";

const r = analyze("Summer2024!");
r.score;              // 1  (0 very weak … 4 very strong)
r.label;              // "weak"
r.guesses;            // ~630000
r.crackTimeDisplay;   // { online_throttled: "5 months", offline_fast_hash: "instant", … }
r.patterns;           // [{ type: "dictionary", token: "Summer", detail: … }, { type: "date", … }]
r.warning;            // the single biggest problem, if any
r.suggestions;        // concrete ways to improve it
```

Named matchers and the guess model are exported too (`allMatches`, `estimateGuesses`, `cardinality`, `crackTimes`, …) if you want the pieces.

## How it works

Each matcher reports every pattern it can see, with a **guess cost** — how many tries someone who knows the trick would need (a top-ranked common password ≈ its rank; a bare year ≈ 127; a keyboard walk scales with length and turns). A short dynamic program then finds the cheapest way to cover the whole password with matches, brute-forcing any gaps, and multiplies the costs together. That product is the guess estimate; the score and crack times fall out of it.

A run of letters that reads like a word but isn't in the list is priced as language rather than as random characters, so an unknown word never scores as if it were noise. Finally the raw score is capped by length and character variety (see above), so a short or low-variety password is never rated strong.

Crack time assumes an attacker expects to succeed after about half the space, at four illustrative speeds — from a rate-limited login form (100/hour) to a stolen fast-hash database on a GPU (10¹⁰/second).

The approach is the one [zxcvbn](https://github.com/dropbox/zxcvbn) popularised, re-implemented from scratch and deliberately compact — the word lists are a small honest sample, not the real thing. It's an estimate to learn from, not a guarantee.

## Develop

```bash
npm ci
npm test       # node --test, no build step
npm start -- "a password"
```

No dependencies, no build — plain ES modules that the browser, CLI and tests all import directly.

## License

MIT
