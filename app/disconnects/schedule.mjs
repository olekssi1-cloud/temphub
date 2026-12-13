const tz = "Europe/Kyiv",
  provider = "https://www.poe.pl.ua/disconnection/power-outages/",
  endpoint = "https://www.poe.pl.ua/customs/newgpv-info.php";
const months = [
  "січня",
  "лютого",
  "березня",
  "квітня",
  "травня",
  "червня",
  "липня",
  "серпня",
  "вересня",
  "жовтня",
  "листопада",
  "грудня",
];
const pad = (n) => ("0" + n).slice(-2);
function clock(date = new Date()) {
  const v = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return { day: v.year + "-" + v.month + "-" + v.day, mins: +v.hour * 60 + +v.minute };
}
function next(day) {
  let x = new Date(day + "T12:00:00Z");
  x.setUTCDate(x.getUTCDate() + 1);
  return x.toISOString().slice(0, 10);
}

function dateName(d) {
  return Number(d.slice(-2)) + " " + months[Number(d.slice(5, 7)) - 1];
}
function hm(m) {
  return pad(Math.floor(m / 60)) + ":" + pad(m % 60);
}

export function checkTime(timestamp, today) {
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0 || timestamp > 8.64e15) return "—";
  const instant = new Date(timestamp);
  const { day, mins } = clock(instant);
  const date = day === today ? "" : day.slice(8) + "." + day.slice(5, 7) + " ";
  return date + hm(mins) + ":" + pad(instant.getUTCSeconds());
}

export function countdown(deadline, now) {
  if (!deadline || !now) return "—";
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  return Math.floor(seconds / 60) + " хв " + pad(seconds % 60) + " с";
}

function span(m) {
  return [m >= 60 ? Math.floor(m / 60) + " год" : "", m % 60 || !m ? (m % 60) + " хв" : ""]
    .filter(Boolean)
    .join(" ");
}
const good = (s) => typeof s === "string" && /^[123]{48}$/.test(s);
// Parse only the requested date and queue. Never inject operator HTML into the page.
// 1 = on, 2 = scheduled outage, 3 = switching (supply uncertain).
function parseSchedule(html, date) {
  if (!html.trim()) return null;
  const dateWord = new RegExp(
    "(?:^|[^0-9])0?" + dateName(date) + " " + date.slice(0, 4) + "(?:[^0-9]|$)",
    "iu",
  );
  // The request for today can also include tomorrow, with its own 4.2 row
  // and publication time. Match the schedule heading, not the update date.
  const clean = html
    .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  const sections = clean.split(/<div\b[^>]*\sclass\s*=\s*["'][^"']*\bgpvinfodetail\b[^"']*["'][^>]*>/i);
  // Older responses contain a single schedule without the day wrapper.
  if (sections.length > 1) sections.shift();
  const plainText = (s) =>
    s.replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/gi, " ").replace(/\s+/g, " ");
  const matching = sections.filter((section) => {
    const heading = section.split(/<table\b|<tr\b|Оновлено/i, 1)[0];
    return dateWord.test(plainText(heading).slice(0, 600));
  });
  if (matching.length !== 1) throw Error("day");
  const [section] = matching;
  const plain = plainText(section);
  let groups = [];
  for (const m of section.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const row = m[1],
      cells = [...row.matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/gi)];
    if (cells.length < 49 || cells[0][2].replace(/<[^>]*>/g, "").trim() !== "4.2") continue;
    const slots = cells
      .slice(1)
      .map((cell, i) => {
        const cl = cell[1].match(/class\s*=\s*["']([^"']*)["']/i);
        const k = cl && cl[1].match(/(?:^|\s)(?:gpv-s|light_)([123])(?:\s|$)/);
        const t = cell[1].match(/title="([\d.]+):\s*(\d\d:\d\d)[–-](\d\d:\d\d)/);
        if (t && (t[1] !== "4.2" || t[2] !== hm(i * 30) || t[3] !== hm((i + 1) * 30)))
          throw Error("interval");
        return k ? k[1] : "?";
      })
      .join("");
    if (!good(slots)) throw Error("slots");
    groups.push(slots);
  }
  if (groups.length !== 1) throw Error("format");
  let stamp = null;
  const updated = plain.match(/Оновлено\s*:?\s*(\d{1,2}) ([а-яїіє]+) (\d{4}) (\d{2}:\d{2})/iu);
  if (updated && months.includes(updated[2]))
    stamp = pad(updated[1]) + "." + pad(months.indexOf(updated[2]) + 1) + " о " + updated[4];
  return { day: date, slots: groups[0], stamp };
}
function periods(s) {
  let a = [];
  if (!good(s)) return a;
  for (let i = 0; i < 48; i++) {
    const v = +s[i],
      p = a[a.length - 1];
    if (!p || p.v !== v) a.push({ v, start: i * 30, end: i * 30 + 30 });
    else p.end += 30;
  }
  return a;
}
function plan(data, minute) {
  // Keep the operator's original slots in storage. For this queue the local
  // schedule counts switching (3) as on (1), starting at the end of red.
  const slots = good(data?.slots) ? data.slots.replaceAll("3", "1") : "";
  const list = periods(slots);
  const off = list.filter((t) => t.v === 2),
    now = list.find((p) => p.start <= minute && minute < p.end);
  const future = off.find((p) => p.end > minute);
  return { slots, list, off, now, future, total: off.reduce((s, p) => s + p.end - p.start, 0) };
}

// Midnight is a data boundary. Only use it as a target if the next day
// confirms the end of this outage. Return minutes relative to today's start.
export function restorationMinute(outage, tomorrow) {
  if (outage.end < 1440) return outage.end;
  const first = plan(tomorrow, 0).now;
  if (!first || (first.v === 2 && first.end === 1440)) return null;
  return first.v === 2 ? 1440 + first.end : 1440;
}

export function nextEvent({ now, future }, minute, tomorrow) {
  if (!now) return null;
  if (now.v === 1) {
    const start = future?.start ?? plan(tomorrow, 0).future?.start;
    if (start == null) return { label: "До кінця доби", note: "Без відключень" };
    return { label: "До відключення", minutes: (future ? 0 : 1440) + start - minute };
  }
  const end = restorationMinute(now, tomorrow);
  if (end === null) return { label: "Ввімкнення", note: "Час невідомий" };
  return { label: "До ввімкнення", minutes: end - minute };
}

export { pad, clock, next, dateName, hm, span, good, parseSchedule, plan, periods, provider, endpoint };
