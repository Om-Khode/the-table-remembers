(() => {
"use strict";
const $ = id => document.getElementById(id), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const LINK = "https://om-khode.github.io/the-table-remembers/", KEY = "table-remembers";
const PREVIEW = location.protocol === "file:";   // opened from disk: every day made so far is open, even before the launch
const today = () => Math.max(1, Core.dayNumber(new Date(), LAUNCH));
const url = name => `photos/${name}.webp`;

// ---------- what the browser remembers ----------
let save = { seen: false, days: {} };
const mark = d => `${d.lamp.name}, ${d.table.name}`;   // which puzzles a saved day belongs to: days can get new ones before they are due
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.days && typeof s.days === "object") save = { seen: !!s.seen, days: s.days }; } catch {}
  for (const [k, r] of Object.entries(save.days)) if (r && typeof r === "object" && !r.of && k >= 1 && k <= 7) r.of = mark(DAYS[k - 1]);   // saved in the first week, before there were marks
}
function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} }
const isPin = p => Array.isArray(p) && p.length === 2 && p.every(v => v >= 0 && v <= 1);
function usable(r, d) {
  const L = r && r.lamp, T = r && r.table, m = d.table.photos.length, lamps = d.lamp.lamps.length;
  return !!(L && T && r.of === mark(d) && Array.isArray(L.pins) && L.pins.length <= lamps && L.pins.every(isPin) && (!L.off || (L.off.length === lamps && L.pins.length === lamps))
    && Core.isOrder(T.order, m) && Array.isArray(T.checks) && T.checks.length <= 3 && T.checks.every(c => Array.isArray(c) && c.length === m) && (T.over || T.checks.length < 3));
}
function record(k, d) {
  return usable(save.days[k], d) ? save.days[k]
    : save.days[k] = { of: mark(d), on: 0, lamp: { pins: [], off: null, secs: 0 }, table: { order: [...d.table.start], checks: [], clues: 0, secs: 0, over: false, won: false } };
}
function touch() { R.on ||= today(); store(); }

// ---------- the day on the table ----------
let n = 1, part = "lamp", D = null, R = null, seen = 0, step = 0, said = "", timer = 0, shownToday = today(), held = null, fresh = 0;
function open(day, want) {
  clearTimeout(timer); n = day; D = DAYS[Core.contentOf(n, DAYS.length) - 1]; R = record(n, D);
  part = want || (R.lamp.off ? "table" : "lamp"); seen = R.table.order[0]; step = 0; said = "";
  for (const p of [...D.lamp.photos, ...D.table.photos]) new Image().src = url(p);
  $("top").style.transition = "none"; draw(); $("top").offsetWidth; $("top").style.transition = ""; scrollTo(0, 0);
}
function show(src, fade) {
  const t = $("top"), u = $("under"); if (t.dataset.src === src) return;
  if (fade && !calm) { u.src = t.src; t.style.transition = "none"; t.style.opacity = 0; t.src = src; t.offsetWidth; t.style.transition = ""; t.style.opacity = 1; }
  else { t.style.transition = "none"; t.src = src; t.style.opacity = 1; t.offsetWidth; t.style.transition = ""; }
  t.dataset.src = src;
}
const pic = (name, more = "") => `<img src="desk/${name}.webp" alt="" ${more}>`;

// Slips and matches are only rebuilt when something changed, so that a new slip lands and a match burns exactly once.
function slips(rules, clues) {
  const box = $("hint"), key = `${n} ${rules.length} ${clues.length}`, [day, , before] = (box.dataset.key || "").split(" "); box.hidden = !(rules.length + clues.length); if (box.dataset.key === key) return;
  box.dataset.key = key; box.replaceChildren(...[...rules.map(t => ["rule", t]), ...clues.map(t => ["clue", t])].map(([c, t]) => { const p = document.createElement("p"); p.className = c; p.textContent = t; return p; }));
  if (+day === n && clues.length > +before) box.lastChild.classList.add("new");
}
function matches(left) {
  const box = $("tries"), key = `${n} ${left}`, [day, before] = (box.dataset.key || "").split(" "); if (box.dataset.key === key) return;
  const burning = +day === n && left < +before; box.dataset.key = key; const words = `${left} ${left === 1 ? "try" : "tries"} left`; box.setAttribute("role", "img"); box.setAttribute("aria-label", words);
  box.innerHTML = `<div>${[0, 1, 2].map(i => `<i class="${i < left ? "" : "used"}${burning && i === left ? " flare" : ""}">${pic(i < left ? "match" : "burnt")}</i>`).join("")}</div><span>${words}</span>`;
}
// What a finished table leaves on the player's own table.
const leaves = (d, r) => r.table.won ? d.table.keep : ["burnt", "Not solved. A burnt match stays on your table."];

function draw(fade) {
  document.body.classList.toggle("lit", !!R.lamp.off);
  const lamp = part === "lamp", all = Core.finished(R), now = today();
  $("page").classList.toggle("lamp", lamp); $("page").classList.toggle("old", n !== now); $("page").classList.toggle("over", !lamp && R.table.over);
  $("tabLamp").setAttribute("aria-pressed", lamp); $("tabTable").setAttribute("aria-pressed", !lamp); $("tabLamp").classList.toggle("done", !!R.lamp.off); $("tabTable").classList.toggle("done", R.table.over);
  const w = Core.weekday(n, LAUNCH), [dd, mm] = Core.date(n, LAUNCH).split(" ");
  $("day").innerHTML = `<span class="wd">${w.slice(0, 3)}<span class="full">${w.slice(3)}</span> </span>${dd} ${mm.slice(0, 3)}<span class="full">${mm.slice(3)}</span>, day ${n}`; $("toToday").hidden = n === now;
  if (lamp) drawLamp(fade); else drawTable(fade);
  $("said").textContent = said; $("said").classList.toggle("twice", all && !lamp && R.table.won); $("result").hidden = !all || lamp; if (all && !lamp) drawResult(); marks();
}
function drawLamp(fade) {
  const L = D.lamp, over = !!R.lamp.off, many = L.lamps.length > 1, need = L.lamps.length - R.lamp.pins.length;
  show(url(L.photos[over ? 1 : 0]), fade); $("top").alt = over ? "The same table with the lamp back in its place" : "A table at night, lit by a lamp that is not in the photo";
  $("title").textContent = L.name; $("hint").hidden = $("tries").hidden = $("second").hidden = true;
  $("text").hidden = false; $("text").textContent = over ? L.why : `${L.ask} Tap the spot on the table where ${many ? "each lamp" : "it"} stood. Hold to look closer. You get one guess.`;
  $("edge").textContent = over ? Core.away(R.lamp.off) : need === L.lamps.length ? "" : need ? "one more" : many ? "here and here" : "here";
  if (over) said = `${Core.praise(R.lamp.off)} ${Core.away(R.lamp.off)}.`;
  $("go").textContent = over ? (R.table.over ? "Back to Six Moments" : "On to Six Moments") : many ? "Light both lamps" : "Light the lamp"; $("go").disabled = !over && need > 0;
  $("frame").tabIndex = over ? -1 : 0; $("frame").setAttribute("aria-label", over ? "Photo" : "Photo. Arrow keys move your cross, Enter adds one.");
}
function drawTable(fade) {
  const T = D.table, r = R.table, m = T.photos.length, k = r.order.indexOf(seen), left = 3 - r.checks.length;
  show(url(T.photos[r.over ? step : seen]), fade); $("top").alt = `Photo ${(r.over ? step : k) + 1}`; $("frame").tabIndex = -1;
  $("title").textContent = T.name;
  $("text").textContent = r.over ? T.rule : `${{ 4: "Four", 5: "Five", 6: "Six" }[m]} photos of one table, shuffled. Drag them into order, earliest first. Tap one to see it big, and hold the big photo to look closer.${T.note ? " " + T.note : ""}`;
  if (!r.over && r.clues) $("text").textContent = T.note || ""; $("text").hidden = !$("text").textContent;   // the slips need the room
  slips(r.over ? [] : [T.hint].filter(Boolean), r.over ? [] : T.clues.slice(0, r.clues));
  $("edge").textContent = r.over ? T.film[step] : `photo ${k + 1}`;
  $("tries").hidden = r.over; matches(left);
  $("go").disabled = false; $("go").textContent = !r.over ? "Check order" : R.lamp.off ? "Share result" : "Now find the lamp";
  $("second").hidden = !r.over && r.clues >= T.clues.length; $("second").textContent = r.over ? "Show it again" : r.clues ? "Last clue" : "Open a clue";
  strip();
}
function drawResult() {
  const r = R.table, s = Core.streak(save.days, today());
  $("result").innerHTML = `<dl><dt>Lamp</dt><dd>${Core.away(R.lamp.off)}</dd><dt>Moments</dt><dd>${[r.won ? `try ${r.checks.length}` : "not solved", Core.clues(r.clues), Core.span(r.secs)].filter(Boolean).join(", ")}
    <div class="dots" aria-hidden="true">${r.checks.map(c => `<span>${c.map(x => `<i class="${x ? "in" : ""}"></i>`).join("")}</span>`).join("")}</div></dd></dl>
    <p>${r.won && r.checks.length === 1 ? "Green: photo in the right place." : "One row per try. Green: right place."}</p>
    <p>${R.on === n ? `${s > 1 ? `${s} days in a row. ` : ""}New photos at midnight.` : "Old days do not add to your days in a row."}</p>`
    + (([b, line]) => `<button class="left" id="left"><span>${pic(b, `style="width:${Math.round(BITS[b] * 900)}px"`)}</span>${line}</button>`)(leaves(D, R));
}

// ---------- red pencil ----------
function rough(x, y, rx, ry, seed = 1) {
  let d = ""; for (let i = 0; i <= 60; i++) { const a = -2.2 + i / 56 * 6.4, k = 1 + .05 * Math.sin(a * 2 + seed) + .012 * i / 12; d += (i ? "L" : "M") + (x + rx * k * Math.cos(a)).toFixed(1) + " " + (y + ry * k * Math.sin(a)).toFixed(1); }
  return d;
}
function marks() {
  const P = ([x, y]) => `${(x * 1000).toFixed(1)} ${(y * 750).toFixed(1)}`, twice = d => `<path class="under" d="${d}"/><path d="${d}"/>`; let h = "";
  if (part === "lamp") {
    const { pins, off } = R.lamp;
    if (off) { const which = Core.match(D.lamp.H, pins, D.lamp.lamps); D.lamp.lamps.forEach((l, k) => {
      for (const [tip, foot] of l.lines) h += `<path class="ray draw${k ? " b" : ""}" pathLength="1" d="M${P(tip)}L${P(foot)}L${P(l.pic)}"/>`;
      const d = `M${P(pins[which[k]])}L${P(l.pic)}`; h += `<path class="under" d="${d}"/><path class="gone" d="${d}"/>`; }); }
    for (const [x, y] of pins) { const X = x * 1000, Y = y * 750; h += twice(`M${X - 17} ${Y - 15}L${X + 16} ${Y + 17}M${X + 18} ${Y - 17}L${X - 16} ${Y + 15}`); }
  } else if (R.table.over && D.table.marks && D.table.marks[step]) for (const [x, a, b, word] of D.table.marks[step]) {
    const X = x * 10, A = a * 7.5, B = b * 7.5; h += twice(`M${X + 17} ${A - 2}L${X + 1} ${A + 3}L${X - 2} ${B - 4}L${X + 16} ${B + 1}`) + `<text x="${X - 14}" y="${(A + B) / 2 + 14}" text-anchor="end">${word}</text>`;
  }
  $("mark").innerHTML = h;
}

// ---------- Six Moments: the row of prints ----------
let cards = [], cardsFor = null;   // one card per photo, kept for the whole puzzle: a touch dies if its element is replaced
function strip() {
  const T = D.table, r = R.table, m = T.photos.length, S = $("strip"); S.style.setProperty("--n", m);
  if (cardsFor !== r) { cardsFor = r; cards = T.photos.map((p, v) => { const li = document.createElement("li"); li.innerHTML = `<button class="shot" data-v="${v}" style="--lean:${((v * 37 + n * 13) % 50 - 25) / 11}deg"><img src="${url(p)}" alt="" draggable="false"><b><span></span><span></span></b></button>`; return li; }); }
  const row = (r.over ? T.photos.map((_, i) => i) : r.order).map(v => cards[v]); if (S.children.length !== m || row.some((c, i) => S.children[i] !== c)) S.replaceChildren(...row);
  row.forEach((c, i) => { const b = c.firstChild, v = +b.dataset.v, [a, z] = b.querySelectorAll("span"); b.classList.remove("hole"); b.setAttribute("aria-pressed", r.over ? i === step : v === seen); b.setAttribute("aria-label", `Photo in place ${i + 1}`); a.textContent = i + 1; z.textContent = i === 0 ? "first" : i === m - 1 ? "last" : ""; });
}
const card = v => cards[v].firstChild, still = () => cards.forEach(c => c.firstChild.getAnimations().forEach(a => a.cancel()));
function check() {
  const r = R.table, right = Core.placed(r.order), k = right.filter(Boolean).length, m = right.length;
  r.checks.push(right); r.won = k === m; r.over = r.won || r.checks.length === 3; if (r.over) fresh = n; touch();
  if (!r.over) { said = k === 0 ? "None of them is in the right place yet." : `${k} of ${m} ${k === 1 ? "is" : "are"} in the right place.`; return draw(); }
  said = !r.won ? "Out of tries. This is how it went." : r.checks.length === 1 ? "Right, first try." : `Right, on try ${r.checks.length}.`; step = 0; draw(true); film();
}
function film() { clearTimeout(timer); timer = setTimeout(() => { if (part === "table" && step < D.table.photos.length - 1) { step++; draw(true); film(); } }, D.table.marks ? 4200 : 2800); }
function move(from, to) {
  const o = R.table.order; if (to < 0 || to >= o.length || to === from) return; const was = cards.map(c => c.firstChild.getBoundingClientRect());
  still(); o.splice(to, 0, o.splice(from, 1)[0]); said = ""; $("said").textContent = ""; $("edge").textContent = `photo ${o.indexOf(seen) + 1}`; strip(); touch();
  if (!calm) cards.forEach((c, v) => { const a = was[v], b = c.firstChild.getBoundingClientRect(); if (a.left !== b.left || a.top !== b.top) c.firstChild.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: "none" }], { duration: 170, easing: "ease-out" }); });
}
$("strip").addEventListener("pointerdown", e => {
  const b = e.target.closest(".shot"); if (!b || e.button || held) return; const v = +b.dataset.v;
  if (R.table.over) { clearTimeout(timer); step = v; draw(true); return; }
  const r = b.getBoundingClientRect(); held = { v, id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, el: null, slots: [] };
  if (seen !== v) { seen = v; draw(); }
});
addEventListener("pointermove", e => {
  if (!held || e.pointerId !== held.id) return;
  if (!held.el) {
    if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 7) return; still();
    held.slots = R.table.order.map(v => { const r = card(v).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    held.el = card(held.v).cloneNode(true); held.el.classList.add("held"); held.el.style.width = held.w + "px"; document.body.append(held.el); card(held.v).classList.add("hole");
  }
  held.el.style.left = e.clientX - held.dx + "px"; held.el.style.top = e.clientY - held.dy + "px";
  const cx = e.clientX - held.dx + held.w / 2, cy = e.clientY - held.dy + held.w * .45; let best = 0, near = 1e9;
  held.slots.forEach(([x, y], i) => { const d = Math.hypot(x - cx, y - cy); if (d < near) { near = d; best = i; } });
  const from = R.table.order.indexOf(held.v); if (best !== from) { move(from, best); card(held.v).classList.add("hole"); }
});
function drop() { if (!held) return; const el = held.el; held = null; if (el) { el.remove(); still(); draw(); } }
addEventListener("pointerup", drop); addEventListener("pointercancel", drop);

// ---------- Find the Lamp: hold to look closer, let go to put a cross ----------
const F = $("frame"), G = $("loupe"); let looking = false;
const spot = e => { const r = F.getBoundingClientRect(), in01 = v => Math.min(1, Math.max(0, v)); return [in01((e.clientX - r.left) / r.width), in01((e.clientY - r.top) / r.height), r]; };
function look(e) {
  const [x, y, r] = spot(e), z = 2.3, w = G.offsetWidth - 10, v = G.parentElement.getBoundingClientRect(); let X = r.left - v.left + x * r.width, Y = r.top - v.top + y * r.height;
  if (e.pointerType === "touch") { if (r.top + y * r.height > 180) Y -= 108; else X += x < .5 ? 118 : -118; }  // keep it clear of the finger
  Object.assign(G.style, { left: X + "px", top: Y + "px", backgroundImage: `url(${$("top").src})`, backgroundSize: `${r.width * z}px ${r.height * z}px`, backgroundPosition: `${w / 2 - x * r.width * z}px ${w / 2 - y * r.height * z}px` });
}
function cross(x, y) {
  const p = R.lamp.pins, far = q => Math.hypot(q[0] - x, q[1] - y);
  if (p.length < D.lamp.lamps.length) p.push([x, y]); else p[p.length > 1 && far(p[1]) < far(p[0]) ? 1 : 0] = [x, y];
  touch(); draw();
}
function guess() {
  const { H, lamps } = D.lamp, r = R.lamp, which = Core.match(H, r.pins, lamps); r.off = lamps.map((l, k) => +Core.centimetres(H, r.pins[which[k]], l.at).toFixed(2)); touch(); draw(true);
  const b = document.body.classList; b.add("lighting"); setTimeout(() => b.remove("lighting"), 1600);
}
F.onpointerdown = e => { if (e.button) return; e.preventDefault(); looking = true; F.setPointerCapture(e.pointerId); G.hidden = false; look(e); };
F.onpointermove = e => { if (looking) look(e); };
F.onpointerup = e => { if (!looking) return; looking = false; G.hidden = true; if (part === "lamp" && !R.lamp.off) cross(...spot(e).slice(0, 2)); };
F.onpointercancel = () => { looking = false; G.hidden = true; };
F.oncontextmenu = e => e.preventDefault();
// A flicked touch leaves the browser gliding, and it then swallows the next tap on a button. These touches are ours.
for (const [box, what] of [[$("strip"), ".shot"], [F, "*"]]) box.addEventListener("touchstart", e => { if (e.cancelable && e.target.closest(what)) e.preventDefault(); }, { passive: false });

// ---------- buttons and keys ----------
async function share() {
  const text = Core.shareText(n, R, LINK); let ok = false;
  if (navigator.share && matchMedia("(pointer: coarse)").matches) try { await navigator.share({ text }); return; } catch (e) { if (e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(text); ok = true; } catch { const a = document.createElement("textarea"); a.value = text; document.body.append(a); a.select(); ok = document.execCommand("copy"); a.remove(); }
  $("go").textContent = ok ? "Copied" : "Could not copy"; setTimeout(() => draw(), 1800);
}
function tab(want) { clearTimeout(timer); part = want; said = ""; step = 0; draw(); }
$("go").onclick = () => {
  if (part === "lamp") return R.lamp.off ? tab("table") : guess();
  if (!R.table.over) return check();
  if (R.lamp.off) share(); else tab("lamp");
};
$("second").onclick = () => { if (R.table.over) { step = 0; draw(true); film(); } else { R.table.clues++; touch(); draw(); } };
$("tabLamp").onclick = () => tab("lamp"); $("tabTable").onclick = () => tab("table");
$("home").onclick = $("toToday").onclick = () => open(today());
const help = () => { $("help").querySelector(".go").textContent = save.seen ? "Close" : "Start"; $("help").showModal(); };
$("openHelp").onclick = help; const table = () => { things(); sheet(); $("days").showModal(); $("days").scrollTop = 0; };
$("openDays").onclick = table; $("result").onclick = e => { if (e.target.closest("#left")) table(); };
$("help").addEventListener("close", () => { if (!save.seen) { save.seen = true; store(); } });
for (const d of document.querySelectorAll("dialog")) d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || held || document.querySelector("dialog[open]")) return; const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (part === "lamp") {
    if (document.activeElement !== F || R.lamp.off || !(go || e.key === "Enter")) return; e.preventDefault(); const p = R.lamp.pins;
    if (!go || !p.length) { if (p.length < D.lamp.lamps.length) cross(.5, .5); return; }
    const q = p[p.length - 1], s = e.shiftKey ? .002 : .01; q[0] = Math.min(1, Math.max(0, q[0] + go[0] * s)); q[1] = Math.min(1, Math.max(0, q[1] + go[1] * s)); touch(); return draw();
  }
  if (!go || !go[0]) return; e.preventDefault(); const m = D.table.photos.length;
  if (R.table.over) { clearTimeout(timer); step = Math.min(m - 1, Math.max(0, step + go[0])); return draw(true); }
  const i = R.table.order.indexOf(seen); if (e.shiftKey) move(i, i + go[0]); else { seen = R.table.order[Math.min(m - 1, Math.max(0, i + go[0]))]; draw(); }
  card(seen).focus({ preventScroll: true });
});

// ---------- my table and the film of all days ----------
function things() {
  const total = DAYS.length; let h = "", solved = 0, played = 0;
  for (let k = 1; k <= total; k++) {
    const d = DAYS[k - 1], r = save.days[k]; if (!usable(r, d) || !r.table.over) continue; played++; if (r.table.won) solved++;
    const [b, line] = leaves(d, r), [x, y, turn] = PLACES[k - 1];
    h += `<button class="${k === fresh ? "new" : ""}" data-n="${k}" style="left:${x}%;top:${y}%;--w:${(BITS[b] / .56 * 100).toFixed(1)};--turn:${turn}deg" aria-label="${line} Open day ${k}." title="Day ${k}, ${d.table.name}">${pic(b)}</button>`;
  }
  $("things").innerHTML = h; fresh = 0; $("count").textContent = !played ? "Still empty. Every table you solve leaves something behind here." : `${solved} ${solved === 1 ? "table" : "tables"} solved. Tap a thing to see the day it came from.`;
}
function sheet() {
  const last = PREVIEW ? DAYS.length : Math.min(today(), DAYS.length); let h = `<div class="names">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => `<span>${d}</span>`).join("")}</div>`;
  for (let w = Math.floor((last - 1) / 7); w >= 0; w--) {
    h += `<div class="week">`;
    for (let k = w * 7 + 1; k <= w * 7 + 7; k++) {
      if (k > last) { h += `<span class="cell"></span>`; continue; }
      const T = DAYS[k - 1].table, r = usable(save.days[k], DAYS[k - 1]) ? save.days[k] : null, done = Core.finished(r), how = !done ? (r && r.on ? "started" : "not played") : r.table.won ? `solved on try ${r.table.checks.length}` : "not solved";
      h += `<button class="cell${done ? " done" : ""}" data-n="${k}" aria-label="Day ${k}, ${Core.weekday(k, LAUNCH)} ${Core.date(k, LAUNCH)}, ${how}"><img src="photos/small/${T.photos[T.start[0]]}.webp" alt="">${done ? `<svg class="${r.table.won ? "won" : ""}" viewBox="0 0 80 60" aria-hidden="true"><path d="${r.table.won ? rough(40, 30, 33, 23, k) : "M20 13L61 48M60 12L19 47"}"/></svg>` : ""}${k}</button>`;
    }
    h += "</div>";
  }
  $("sheet").innerHTML = h + `<p class="legend">Green circle: solved. Red cross: not solved. Old days are open to play, but do not add to your days in a row.</p>`;
}
$("days").addEventListener("click", e => { const b = e.target.closest("button[data-n]"); if (b) { $("days").close(); open(+b.dataset.n); } });

// ---------- time ----------
setInterval(() => {
  if (!document.hidden && !document.querySelector("dialog[open]")) { if (part === "lamp" ? !R.lamp.off : !R.table.over) R[part].secs++; }
  if (today() !== shownToday && !held) { shownToday = today(); draw(); }
}, 1000);
const keep = () => { if (R.on) store(); };
addEventListener("pagehide", keep); document.addEventListener("visibilitychange", () => { if (document.hidden) keep(); });
addEventListener("storage", e => { if (e.key === KEY && !held) { load(); open(n, part); } });   // the game is open in a second tab
$("top").onerror = () => { said = "This photo did not load. Check your connection and reload the page."; $("said").textContent = said; };

load(); open(today()); if (!save.seen) help();
})();
