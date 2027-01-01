// Password Strength Lab — the browser front end. The analysis engine is the
// exact same code that ships as the CLI and the npm package; here it just runs
// on every keystroke. Nothing leaves the page.

import { analyze } from "./src/index.js";

const $ = (id) => document.getElementById(id);
const pw = $("pw");
const result = document.querySelector(".result");
const meter = document.querySelector(".meter");
const segs = [...meter.querySelectorAll(".seg")];

const TYPE_LABEL = {
  dictionary: "dictionary",
  alpharun: "word-like",
  keyboard: "keyboard walk",
  date: "date",
  sequence: "sequence",
  repeat: "repeat"
};

function esc(ch) {
  return ch === "&" ? "&amp;" : ch === "<" ? "&lt;" : ch === ">" ? "&gt;" : ch;
}

// Render the password with each recognised span tinted by its pattern type.
function renderPassword(r) {
  const box = $("pw-render");
  if (!r.password) { box.innerHTML = ""; return; }
  const covered = new Array(r.password.length).fill(null);
  for (const p of r.patterns) for (let k = p.i; k <= p.j; k++) covered[k] = p.type;

  let html = "", k = 0;
  while (k < r.password.length) {
    const type = covered[k];
    if (!type) { html += `<span class="ch">${esc(r.password[k])}</span>`; k++; continue; }
    let j = k;
    while (j < r.password.length && covered[j] === type) j++;
    const token = r.password.slice(k, j).split("").map(esc).join("");
    html += `<span class="ch tok tok-${type}" title="${TYPE_LABEL[type]}">${token}</span>`;
    k = j;
  }
  box.innerHTML = html;
}

function render() {
  const value = pw.value;
  const r = analyze(value);

  // meter + label
  segs.forEach((s, i) => s.classList.toggle("on", !!value && i <= r.score));
  meter.dataset.score = value ? r.score : "";
  $("label").textContent = value ? r.label : "—";
  $("label").dataset.score = r.score;
  $("guesses").textContent = value ? `~10^${r.guessesLog10.toFixed(1)} guesses` : "";

  if (!value) { result.hidden = true; $("pw-render").innerHTML = ""; return; }
  result.hidden = false;

  // crack times
  $("ct-throttled").textContent = r.crackTimeDisplay.online_throttled;
  $("ct-online").textContent = r.crackTimeDisplay.online_unthrottled;
  $("ct-slow").textContent = r.crackTimeDisplay.offline_slow_hash;
  $("ct-fast").textContent = r.crackTimeDisplay.offline_fast_hash;

  // breakdown
  renderPassword(r);
  const list = $("patterns");
  list.innerHTML = "";
  for (const p of r.patterns) {
    const li = document.createElement("li");
    li.className = `pat pat-${p.type}`;
    li.innerHTML = `<span class="pat-tok">${p.token.split("").map(esc).join("")}</span>` +
                   `<span class="pat-detail">${p.detail}</span>`;
    list.appendChild(li);
  }
  $("no-patterns").hidden = r.patterns.length > 0;

  // advice
  const warn = $("warning");
  warn.hidden = !r.warning;
  warn.textContent = r.warning || "";
  const sugg = $("suggestions");
  sugg.innerHTML = "";
  for (const s of r.suggestions) {
    const li = document.createElement("li");
    li.textContent = s;
    sugg.appendChild(li);
  }
}

pw.addEventListener("input", render);

// reveal / hide
$("toggle").addEventListener("click", () => {
  const show = pw.type === "password";
  pw.type = show ? "text" : "password";
  $("toggle").textContent = show ? "hide" : "show";
  $("toggle").setAttribute("aria-pressed", String(show));
  $("toggle").setAttribute("aria-label", show ? "Hide password" : "Show password");
  pw.focus();
});

// example chips
for (const chip of document.querySelectorAll(".chip")) {
  chip.addEventListener("click", () => {
    pw.value = chip.dataset.pw;
    render();
    pw.focus();
  });
}

render();
