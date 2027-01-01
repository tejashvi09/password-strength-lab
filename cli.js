#!/usr/bin/env node
// Password Strength Lab — command line.
//
//   password-strength-lab "Summer2024!"        check one password
//   password-strength-lab a b c                 check several
//   echo "hunter2" | password-strength-lab -    read from stdin, one per line
//   password-strength-lab --json "p@ss"         machine-readable output
//   password-strength-lab --min 3 wordlist…     exit 1 if any scores below 3 (for CI)
//
// Everything runs locally. Passwords are never sent anywhere.

import { analyze, SCORE_LABELS } from "./src/index.js";

const args = process.argv.slice(2);
const opts = { json: false, quiet: false, min: null, echo: true };
const inputs = [];

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--json") opts.json = true;
  else if (a === "--quiet" || a === "-q") opts.quiet = true;
  else if (a === "--no-echo") opts.echo = false;
  else if (a === "--min") {
    opts.min = Number(args[++i]);
    if (!(opts.min >= 0 && opts.min <= 4)) usage(`--min needs a score 0–4`);
  } else if (a === "-h" || a === "--help") { help(); process.exit(0); }
  else if (a === "-") opts.stdin = true;
  else if (a.startsWith("--")) usage(`unknown option ${a}`);
  else inputs.push(a);
}

function usage(msg) {
  process.stderr.write(`password-strength-lab: ${msg}\n`);
  process.stderr.write(`try --help\n`);
  process.exit(2);
}

function help() {
  process.stdout.write(`Password Strength Lab — estimate how hard a password is to guess.

Usage:
  password-strength-lab <password>...        check one or more passwords
  password-strength-lab -                    read passwords from stdin (one per line)

Options:
  --json         machine-readable JSON (an array)
  --quiet, -q    one line each: score<TAB>label<TAB>password
  --min <0-4>    exit 1 if any password scores below this (handy in CI)
  --no-echo      don't print the password back
  --help, -h     this help

Scores: 0 ${SCORE_LABELS[0]} · 1 ${SCORE_LABELS[1]} · 2 ${SCORE_LABELS[2]} · 3 ${SCORE_LABELS[3]} · 4 ${SCORE_LABELS[4]}
Everything runs locally; passwords are never sent anywhere.
`);
}

async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString("utf8");
}

const tty = process.stdout.isTTY;
const color = (c, s) => (tty ? `\x1b[${c}m${s}\x1b[0m` : s);
const SCORE_COLOR = [31, 31, 33, 32, 32]; // red, red, yellow, green, green

function bar(score) {
  const filled = "●".repeat(score + 1);
  const empty = "○".repeat(4 - score);
  return color(SCORE_COLOR[score], filled) + color(90, empty);
}

function render(r) {
  const out = [];
  if (opts.echo) out.push(color(1, r.password || "(empty)"));
  out.push(`  ${bar(r.score)}  ${color(SCORE_COLOR[r.score], r.label)}   ·   ~10^${r.guessesLog10.toFixed(1)} guesses`);
  out.push(`  crack time`);
  out.push(`    throttled online      ${r.crackTimeDisplay.online_throttled}`);
  out.push(`    offline, fast hash     ${r.crackTimeDisplay.offline_fast_hash}`);
  if (r.patterns.length) {
    out.push(`  found`);
    for (const p of r.patterns) out.push(`    ${color(90, "·")} ${p.detail}  ${color(90, `[${p.token}]`)}`);
  } else {
    out.push(color(90, `  no obvious patterns`));
  }
  if (r.warning) out.push(`  ${color(31, "!")} ${r.warning}`);
  for (const s of r.suggestions) out.push(`  ${color(36, "→")} ${s}`);
  return out.join("\n");
}

const texts = [...inputs];
if (opts.stdin || (inputs.length === 0 && !tty)) {
  const raw = await readStdin();
  for (const line of raw.split(/\r?\n/)) if (line.length) texts.push(line);
}
if (texts.length === 0) { help(); process.exit(0); }

const results = texts.map(analyze);

if (opts.json) {
  process.stdout.write(JSON.stringify(results, null, 2) + "\n");
} else if (opts.quiet) {
  for (const r of results) process.stdout.write(`${r.score}\t${r.label}\t${opts.echo ? r.password : ""}\n`);
} else {
  process.stdout.write(results.map(render).join("\n\n") + "\n");
}

if (opts.min !== null) {
  const worst = Math.min(...results.map((r) => r.score));
  if (worst < opts.min) {
    process.stderr.write(`\n${results.filter((r) => r.score < opts.min).length} password(s) scored below ${opts.min}.\n`);
    process.exit(1);
  }
}
