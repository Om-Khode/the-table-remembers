const test = require("node:test"), is = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const C = require("../core.js"), L = [2026, 12, 14];
const { DAYS, LAUNCH } = new Function(fs.readFileSync(path.join(__dirname, "../days.js"), "utf8") + ";return { DAYS, LAUNCH }")();

test("day 1 is the launch day, and a day changes at local midnight", () => {
  is.equal(C.dayNumber(new Date(2026, 11, 14, 0, 0, 1), L), 1);
  is.equal(C.dayNumber(new Date(2026, 11, 14, 23, 59, 59), L), 1);
  is.equal(C.dayNumber(new Date(2026, 11, 15, 0, 0, 0), L), 2);
  is.equal(C.dayNumber(new Date(2027, 0, 1), L), 19);
  is.equal(C.dayNumber(new Date(2026, 11, 13), L), 0);
});
test("clock changes in spring and autumn neither skip nor repeat a day", () => {
  const seen = []; for (let i = 0; i < 400; i++) seen.push(C.dayNumber(new Date(2026, 11, 14 + i, 0, 30), L));
  is.deepEqual(seen, [...Array(400).keys()].map(i => i + 1));
});
test("after the last day it starts again and keeps its weekdays", () => {
  is.equal(C.contentOf(30, 30), 30); is.equal(C.contentOf(31, 30), 3);
  for (let n = 1; n < 400; n++) { const k = C.contentOf(n, 30); is.ok(k >= 1 && k <= 30); is.equal(C.weekday(k, L), C.weekday(n, L)); }
  is.equal(C.contentOf(5, 4), 1);
});
test("weekday and date of a day", () => { is.equal(C.weekday(14, L) + " " + C.date(14, L), "Sunday 27 December"); is.equal(C.date(19, L), "1 January"); is.equal(C.weekday(1, L), "Monday"); is.equal(C.weekday(7, L), "Sunday"); });
test("orders are checked before they are trusted", () => {
  is.ok(C.isOrder([2, 0, 1], 3)); for (const bad of [[0, 1], [0, 0, 1], [0, 1, 3], null, "012"]) is.ok(!C.isOrder(bad, 3));
  is.deepEqual(C.placed([0, 2, 1, 3]), [true, false, false, true]);
});
test("a cross on the lamp is 0 cm away, and two crosses may come in any order", () => {
  for (const d of DAYS) {
    const pins = d.lamp.lamps.map(l => l.pic); d.lamp.lamps.forEach((l, i) => is.ok(C.centimetres(d.lamp.H, pins[i], l.at) < .2));
    is.deepEqual(C.match(d.lamp.H, pins, d.lamp.lamps), pins.map((_, i) => i));
    if (pins.length === 2) is.deepEqual(C.match(d.lamp.H, [...pins].reverse(), d.lamp.lamps), [1, 0]);
  }
});
test("wording of results", () => {
  is.equal(C.away([3.14, 12.6]), "3.1 and 13 cm away"); is.equal(C.away([9.96]), "10 cm away"); is.equal(C.praise([1, 30]), "A long way off."); is.equal(C.praise([0]), "Spot on.");
  is.equal(C.span(59), "59 s"); is.equal(C.span(60), "1 min"); is.equal(C.span(143), "2 min 23 s"); is.equal(C.clues(1), "1 clue"); is.equal(C.clues(0), "");
});
const day = (on, over = true) => ({ on, lamp: { off: [1] }, table: { over } });
test("days in a row count only days played on their own day", () => {
  is.equal(C.streak({}, 5), 0);
  is.equal(C.streak({ 3: day(3), 4: day(4), 5: day(5) }, 5), 3);
  is.equal(C.streak({ 3: day(3), 4: day(4) }, 5), 2);
  is.equal(C.streak({ 3: day(3), 4: day(4), 5: day(5, false) }, 5), 2);
  is.equal(C.streak({ 3: day(3), 4: day(5), 5: day(5) }, 5), 1);
  is.equal(C.streak({ 3: day(3) }, 5), 0);
});
test("the shared result gives nothing away", () => {
  const r = { lamp: { off: [5.41] }, table: { won: true, over: true, clues: 1, secs: 192, checks: [[false, true, false, false], [true, true, true, true]] } };
  is.equal(C.shareText(12, r, "https://example.org/"), "The Table Remembers, day 12\nLamp: 5.4 cm away\nSix Moments: try 2, 1 clue, 3 min 12 s\n⚪🟢⚪⚪\n🟢🟢🟢🟢\nhttps://example.org/");
  is.match(C.shareText(1, { ...r, table: { ...r.table, won: false, clues: 0 } }, "x"), /Six Moments: not solved, 3 min 12 s/);
});
test("every day has its photos, a shuffle without a gift, and two clues", () => {
  is.equal(C.weekday(1, LAUNCH), "Monday"); const seen = new Set();
  for (const { lamp, table: t } of DAYS) {
    is.ok(C.isOrder(t.start, t.photos.length)); is.ok(!C.placed(t.start).includes(true)); is.equal(t.clues.length, 2); is.equal(t.film.length, t.photos.length);
    for (const p of [...lamp.photos, ...t.photos]) is.ok(fs.existsSync(path.join(__dirname, `../photos/${p}.webp`)), p);
    is.ok(fs.existsSync(path.join(__dirname, `../photos/small/${t.photos[t.start[0]]}.webp`))); for (const p of t.photos) { is.ok(!seen.has(p)); seen.add(p); }
  }
});
test("a month of days, and from day 8 on no lamp photo comes twice", () => {
  is.ok(DAYS.length >= 30); const lamps = DAYS.slice(6).map(d => d.lamp.photos[0]); is.equal(new Set(lamps).size, lamps.length);
  is.equal(new Set(DAYS.map(d => d.table.name)).size, DAYS.length); is.equal(new Set(DAYS.map(d => d.table.keep[0])).size, DAYS.length);
  DAYS.forEach((d, i) => is.equal(d.lamp.lamps.length, i % 7 === 6 ? 2 : 1));   // two lamps on Sundays only
});
test("the page asks for the files as they are now (if not: python tools/stamp.py)", () => {
  const { readFileSync } = require("node:fs"), { createHash } = require("node:crypto"), { join } = require("node:path"), at = f => join(__dirname, "..", f), page = readFileSync(at("index.html"), "utf8");
  for (const f of ["style.css", "days.js", "core.js", "app.js"]) is.ok(page.includes(`"${f}?v=${createHash("sha1").update(readFileSync(at(f), "latin1").replaceAll("\r\n", "\n"), "latin1").digest("hex").slice(0, 8)}"`), f);
});
