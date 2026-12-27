// The rules of the calendar, the scores and the result to share. No page needed, so test/core.test.js can run it.
(function (root) {
  const utc = (y, m, d) => Date.UTC(y, m, d) / 864e5;
  const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  // Day 1 is the launch day, on the player's own calendar.
  const dayNumber = (now, launch) => utc(now.getFullYear(), now.getMonth(), now.getDate()) - utc(launch[0], launch[1] - 1, launch[2]) + 1;
  const dateOf = (n, launch) => new Date((utc(launch[0], launch[1] - 1, launch[2]) + n - 1) * 864e5);
  const weekday = (n, launch) => WEEK[dateOf(n, launch).getUTCDay()];
  const date = (n, launch) => `${dateOf(n, launch).getUTCDate()} ${MONTH[dateOf(n, launch).getUTCMonth()]}`;
  // Past the last day the photos start again, in whole weeks, so Monday stays gentle and Sunday stays hard.
  const contentOf = (n, total) => n <= total ? n : (n - 1) % (Math.floor(total / 7) * 7 || total) + 1;

  const isOrder = (order, n) => Array.isArray(order) && order.length === n && [...order].sort((a, b) => a - b).every((v, i) => v === i);
  const placed = order => order.map((v, i) => v === i);

  // H turns a point of the photo (0 to 1) into a point on the table in metres.
  function centimetres(H, pin, lamp) {
    const [u, v] = pin, w = H[6] * u + H[7] * v + H[8];
    return Math.hypot((H[0] * u + H[1] * v + H[2]) / w - lamp[0], (H[3] * u + H[4] * v + H[5]) / w - lamp[1]) * 100;
  }
  // Which cross belongs to which lamp: the pairing with the smaller sum.
  function match(H, pins, lamps) {
    if (pins.length < 2) return [0];
    const d = (p, l) => centimetres(H, pins[p], lamps[l].at);
    return d(0, 0) + d(1, 1) <= d(1, 0) + d(0, 1) ? [0, 1] : [1, 0];
  }
  const cm = d => d < 9.95 ? d.toFixed(1) : String(Math.round(d));
  const away = off => off.map(cm).join(" and ") + " cm away";
  function praise(off) {
    const d = Math.max(...off);
    return d <= 2 ? "Spot on." : d <= 5 ? "Very close." : d <= 10 ? "Close." : d <= 20 ? "Not far." : "A long way off.";
  }

  const span = s => s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}`;
  const clues = n => n ? `${n} ${n === 1 ? "clue" : "clues"}` : "";
  const finished = r => !!(r && r.lamp && r.lamp.off && r.table && r.table.over);

  // Days in a row, counting only days played on their own day. Today does not break it while it is still open.
  function streak(days, today) {
    const ok = n => finished(days[n]) && days[n].on === n; let n = ok(today) ? today : today - 1, c = 0;
    while (ok(n)) { c++; n--; }
    return c;
  }

  function shareText(n, r, link) {
    const t = r.table, rows = t.checks.map(c => c.map(x => x ? "🟢" : "⚪").join(""));
    const how = [t.won ? `try ${t.checks.length}` : "not solved", clues(t.clues), span(t.secs)].filter(Boolean).join(", ");
    return [`The Table Remembers, day ${n}`, `Lamp: ${away(r.lamp.off)}`, `Six Moments: ${how}`, ...rows, link].join("\n");
  }

  const Core = { dayNumber, weekday, date, contentOf, isOrder, placed, centimetres, match, cm, away, praise, span, clues, finished, streak, shareText };
  if (typeof module !== "undefined") module.exports = Core; else root.Core = Core;
})(this);
