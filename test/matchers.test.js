import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dictionaryMatches, leetDictionaryMatches, keyboardMatches,
  dateMatches, sequenceMatches, repeatMatches
} from "../src/matchers.js";

const has = (matches, pred) => matches.some(pred);

test("dictionary: finds a whole common password", () => {
  const m = dictionaryMatches("password");
  assert.ok(has(m, (x) => x.word === "password" && x.i === 0 && x.j === 7));
});

test("dictionary: finds a word inside a longer password", () => {
  const m = dictionaryMatches("Summer2024!");
  const summer = m.find((x) => x.word === "summer");
  assert.ok(summer, "should find summer");
  assert.equal(summer.token, "Summer"); // original casing preserved
  assert.equal(summer.i, 0);
});

test("dictionary: lower-ranked passwords get a smaller rank number", () => {
  const m = dictionaryMatches("password");
  assert.equal(m.find((x) => x.word === "password").rank, 1);
});

test("leet: de-substitutes @ 0 and finds the hidden word", () => {
  const m = leetDictionaryMatches("p@ssw0rd");
  const hit = m.find((x) => x.word === "password");
  assert.ok(hit, "should see through p@ssw0rd");
  assert.equal(hit.leet, true);
  assert.equal(hit.subs, 2); // @ and 0
});

test("leet: a clean word produces no leet matches", () => {
  assert.equal(leetDictionaryMatches("password").length, 0);
});

test("keyboard: qwerty is a straight walk", () => {
  const m = keyboardMatches("qwerty");
  const walk = m.find((x) => x.i === 0 && x.j === 5);
  assert.ok(walk, "qwerty should be one walk");
  assert.equal(walk.turns, 0);
});

test("keyboard: random letters are not a walk", () => {
  assert.equal(keyboardMatches("qpwoei").length, 0);
});

test("keyboard: 1qaz2wsx is recognised as a walk", () => {
  const m = keyboardMatches("1qaz2wsx");
  assert.ok(m.length > 0);
});

test("keyboard: a path that changes direction records a turn", () => {
  const m = keyboardMatches("qwsx"); // across, then down
  assert.ok(m.some((x) => x.turns >= 1));
});

test("date: a bare plausible year", () => {
  const m = dateMatches("2024");
  assert.equal(m.length, 1);
  assert.equal(m[0].year, 2024);
  assert.equal(m[0].hasFullDate, false);
});

test("date: a full 8-digit date", () => {
  const m = dateMatches("01011990");
  assert.ok(m.some((x) => x.hasFullDate && x.year === 1990));
});

test("date: 1700 is not a plausible year", () => {
  assert.equal(dateMatches("1700").length, 0);
});

test("sequence: ascending and descending", () => {
  assert.ok(sequenceMatches("abc").some((x) => x.ascending));
  assert.ok(sequenceMatches("321").some((x) => !x.ascending));
});

test("sequence: non-sequential is ignored", () => {
  assert.equal(sequenceMatches("acb").length, 0);
});

test("repeat: single char and repeated unit", () => {
  assert.ok(repeatMatches("aaaa").some((x) => x.unit === "a" && x.reps === 4));
  assert.ok(repeatMatches("abcabc").some((x) => x.reps === 2));
});
