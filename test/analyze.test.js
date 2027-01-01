import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyze.js";
import {
  scoreFromGuesses, humanTime, crackTimeSeconds, ATTACK_SPEEDS
} from "../src/estimate.js";
import { estimateGuesses, cardinality, capVariations } from "../src/guesses.js";

test("common passwords score 0 and carry a warning", () => {
  for (const p of ["password", "123456", "qwerty", "iloveyou"]) {
    const r = analyze(p);
    assert.equal(r.score, 0, `${p} should be very weak`);
    assert.ok(r.warning, `${p} should warn`);
  }
});

test("a long random string scores 4", () => {
  const r = analyze("Xk9#mP2$vL8qR");
  assert.equal(r.score, 4);
  assert.equal(r.patterns.length, 0);
});

test("Summer2024! is caught as a dictionary word plus a date", () => {
  const r = analyze("Summer2024!");
  const types = r.patterns.map((p) => p.type);
  assert.ok(types.includes("dictionary"));
  assert.ok(types.includes("date"));
  assert.ok(r.score <= 2, "should not be rated strong");
});

test("a leet disguise doesn't save a weak word", () => {
  const r = analyze("P@ssw0rd");
  assert.ok(r.score <= 1);
  assert.ok(r.patterns.some((p) => p.type === "dictionary"));
});

test("longer beats shorter for the same kind of secret", () => {
  const short = analyze("Xk9#mP2$").guesses;
  const long = analyze("Xk9#mP2$vL8qR4!wZ").guesses;
  assert.ok(long > short);
});

test("score thresholds are monotonic", () => {
  assert.equal(scoreFromGuesses(10), 0);
  assert.equal(scoreFromGuesses(1e4), 1);
  assert.equal(scoreFromGuesses(1e7), 2);
  assert.equal(scoreFromGuesses(1e9), 3);
  assert.equal(scoreFromGuesses(1e12), 4);
});

test("a faster attacker always cracks sooner", () => {
  const g = 1e12;
  const slow = crackTimeSeconds(g, ATTACK_SPEEDS.online_throttled);
  const fast = crackTimeSeconds(g, ATTACK_SPEEDS.offline_fast_hash);
  assert.ok(fast < slow);
});

test("humanTime reads sensibly at both ends", () => {
  assert.equal(humanTime(0.1), "instant");
  assert.equal(humanTime(90), "2 minutes");
  assert.equal(humanTime(60 * 60 * 24 * 365 * 1e6), "centuries");
});

test("cardinality grows with character variety", () => {
  assert.ok(cardinality("ABCdef123!") > cardinality("abcdef"));
  assert.equal(cardinality("abc"), 26);
});

test("capitalisation adds a little, not a lot", () => {
  assert.equal(capVariations("summer"), 1);
  assert.equal(capVariations("Summer"), 2);
  assert.ok(capVariations("sUmMeR") > 2);
});

test("empty password doesn't throw", () => {
  const r = analyze("");
  assert.equal(r.length, 0);
  assert.equal(r.score, 0);
});

test("the decomposition covers the whole password exactly", () => {
  const { sequence } = estimateGuesses("Summer2024!");
  let next = 0;
  for (const seg of sequence) {
    assert.equal(seg.i, next, "segments must be contiguous");
    next = seg.j + 1;
  }
  assert.equal(next, "Summer2024!".length, "segments must cover the whole string");
});

test("weak passwords always get at least one suggestion", () => {
  for (const p of ["abc123", "qwerty", "summer"]) {
    assert.ok(analyze(p).suggestions.length > 0);
  }
});
