import {
  pad,
  dateName,
  next,
  hm,
  span,
  periods,
  plan,
  checkTime,
  countdown,
  nextEvent,
} from "./schedule.mjs";
// All display strings pass through esc(). Colors and SVG commands are defined locally.
const W = 408;
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c],
  );
const rect = (x, y, w, h, r, fill, stroke = "none", sw = 1) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" rx="' +
  r +
  '" fill="' +
  fill +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  sw +
  '"/>';
const cir = (x, y, r, c) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>';
const path = (d, c, w = 1, fill = "none", op = 1) =>
  '<path d="' +
  d +
  '" stroke="' +
  c +
  '" stroke-width="' +
  w +
  '" fill="' +
  fill +
  '" opacity="' +
  op +
  '" stroke-linejoin="round" stroke-linecap="round"/>';
const t = (x, y, s, size, c, b = 400, anc = "start", spacing = 0) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-size="' +
  size +
  '" fill="' +
  c +
  '" font-weight="' +
  b +
  '" text-anchor="' +
  anc +
  '" letter-spacing="' +
  spacing +
  '">' +
  esc(s) +
  "</text>";
const group = (x, y, s, g) =>
  '<g transform="translate(' + x + " " + y + ") scale(" + s + ')">' + g + "</g>";
const acts = (id, label, stuff) =>
  '<g role="button" tabindex="0" data-do="' +
  id +
  '" aria-label="' +
  esc(label) +
  '" style="cursor:pointer">' +
  stuff +
  "</g>";
const hit = (x, y, w, h) => rect(x, y, w, h, 5, "transparent");
const shapes = {
  check: "M5 12l4.5 4.5L19 7",
  scale: "M3 6v12M7.5 6v12M12 6v12M16.5 6v12M21 6v12",
  dial: "M12 2.2a9.8 9.8 0 1 0 9.8 9.8H17a5 5 0 1 1-5-5Zm3.3.5v6h6a10 10 0 0 0-6-6Z",
  back: "M19.5 12H4m7-7-7 7 7 7",
  moon: "M20.9 14A9 9 0 0 1 10 3.1 9 9 0 1 0 20.9 14Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.2 2.2M17.8 17.8 20 20M4 20l2.2-2.2M17.8 6.2 20 4",
  pin: "M19.5 10c0 5-7.5 11.7-7.5 11.7S4.5 15 4.5 10a7.5 7.5 0 1 1 15 0Zm-5 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z",
  clock: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 6.3v6.1l3.9 2.2",
  plug: "M8 3v5m8-5v5M5 8h14M6 8v3a6 6 0 0 0 12 0V8M12 17v4",
  bolt: "M14 2 3.8 13.5h7L10 22l10.2-12h-7L14 2Z",
  info: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 16.5V11m0-3.5v.1",
  more: "M9 5l7 7-7 7",
  power: "M6.5 5.7a8.4 8.4 0 1 0 11 0M12 2.3v9",
  history: "M3.5 4.8v5h5M4 9.3a8.5 8.5 0 1 1-.4 5.4M12 7v5l3.5 2.3",
  refresh: "M21 4v6h-6M3 20v-6h6M20.5 9A8.8 8.8 0 0 0 4 8m-.5 7A8.8 8.8 0 0 0 20 16",
  house: "M2.5 10.5 12 2.7l9.5 7.8M5 9v10.5a1.5 1.5 0 0 0 1.5 1.5H10v-7h4v7h3.5a1.5 1.5 0 0 0 1.5-1.5V9",
  external: "M6 18 18 6M7 6h11v11",
  calendar:
    "M8 2v4m8-4v4M3 10h18M5 4h14c1 0 2 .9 2 2v13c0 1.1-1 2-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M8 14h1m6 0h1",
};
function icon(n, x, y, size, c, w = 2, f = "none") {
  return group(x - size / 2, y - size / 2, size / 24, path(shapes[n], c, w, f));
}
function defs(state) {
  const colors =
    state === 2
      ? ["#301b60", "#9e3b7a", "#f9866c"]
      : state === 3
        ? ["#362766", "#86509a", "#ffb05b"]
        : ["#4120a4", "#6842de", "#9c80ff"];
  const ridge = state === 2 ? "#551f53" : state === 3 ? "#503473" : "#4420a5";
  return (
    '<defs><linearGradient id="sky" x1="0%" y1="60%" x2="100%" y2="5%"><stop stop-color="' +
    colors[0] +
    '"/><stop offset=".62" stop-color="' +
    colors[1] +
    '"/><stop offset="1" stop-color="' +
    colors[2] +
    '"/></linearGradient>' +
    '<linearGradient id="field" x1="0%" y1="0%" x2="100%" y2="0%"><stop stop-color="' +
    ridge +
    '" stop-opacity="0"/><stop offset="1" stop-color="' +
    ridge +
    '" stop-opacity=".6"/></linearGradient>' +
    '<radialGradient id="halo"><stop stop-color="#ffe5ae" stop-opacity=".62"/><stop offset="1" stop-color="#fff4d3" stop-opacity="0"/></radialGradient>' +
    '<pattern id="amber" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(32)"><rect width="6" height="6" fill="#ffc456"/><rect width="2.3" height="6" fill="#d58c19"/></pattern>' +
    '<clipPath id="heroClip"><rect x="16" y="81" width="376" height="214" rx="22"/></clipPath></defs>'
  );
}
function landscape(night, off) {
  let s = "";
  const ink = "#231959",
    steel = "#2c1e68",
    pale = "#eceaff";
  const tower = () => {
    let p = path(
      "M-22 1 -7 -84 -4 -110 0 -126 4 -110 7 -84 22 1M-20 -8H20M-15 -38H15M-10 -66H10M-6 -89H6M-4 -110H4",
      ink,
      2.05,
    );
    for (let [l, y, k, z] of [
      [20, -8, 15, -38],
      [15, -38, 10, -66],
      [10, -66, 6, -89],
      [6, -89, 4, -110],
      [4, -110, 0, -125],
    ]) {
      p += path(
        "M" + -l + " " + y + " L" + k + " " + z + " M" + l + " " + y + " L" + -k + " " + z,
        steel,
        1.37,
      );
    }
    for (let [z, w, h] of [
      [-107, 21, 8],
      [-90, 28, 11],
      [-71, 34, 14],
    ]) {
      p += path(
        "M-" +
          w +
          " " +
          z +
          "H" +
          w +
          "L6 " +
          (z - h) +
          "H-6Z M-" +
          w +
          " " +
          z +
          "l17 -1 -6 -4M" +
          w +
          " " +
          z +
          "l-17 -1 6 -4",
        ink,
        1.35,
      );
      for (let sign of [-1, 1]) {
        const x = w * sign;
        p += path("M" + x + " " + z + "v6", ink, 1.25);
        for (let i = 0; i < 3; i++) p += rect(x - 1.6, z + 1.4 + i * 1.5, 3.2, 1, 0.45, ink);
      }
    }
    return p + path("M-24 1h6m36 0h6", ink, 3);
  };
  s += cir(335, 148, 65, "url(#halo)");
  if (night) {
    s += path("M350 124a23 23 0 1 1-27 -29 19.6 19.6 0 0 0 27 29Z", "none", 0, "#fff5d5");
    for (let [x, y, r] of [
      [302, 104, 1.1],
      [247, 107, 0.65],
      [359, 153, 0.7],
      [296, 134, 0.9],
      [228, 126, 1.3],
      [376, 102, 0.8],
      [239, 171, 0.8],
      [259, 147, 1],
      [366, 123, 1],
      [196, 98, 0.7],
      [278, 99, 0.7],
      [268, 114, 0.8],
      [383, 143, 1.1],
      [355, 112, 1.1],
      [309, 161, 1.25],
      [340, 185, 0.8],
      [212, 152, 0.85],
    ])
      s += cir(x, y, r, pale);
    for (let [x, y] of [
      [258, 120],
      [313, 134],
      [370, 110],
    ])
      s += group(x, y, 1, path("M0 -3V3M-2.5 0h5", pale, 0.95));
  } else {
    s += cir(338, 126, 23, "#fff5d6");
  }
  s += path(
    "M122 240Q232 182 241 183T277 179Q305 166 318 177T353 172Q367 169 402 153V242H122Z",
    "none",
    0,
    pale,
    0.14,
  );
  s += path("M147 230Q219 218 254 194T315 196T380 183L398 179V245H145Z", "none", 0, "url(#field)");
  s += path("M142 249Q225 209 264 211T317 218T400 195V260H140Z", "none", 0, "url(#field)");
  for (let [x, y] of [
    [21, 107],
    [28, 90],
    [34, 71],
  ]) {
    const leftX = 296 - x,
      rightX = 296 + x,
      yy = 237 - y + 6;
    s += path(
      "M" + rightX + " " + yy + "Q371 " + (yy + 19) + " 405 " + (yy - 17),
      ink,
      0.95,
      "none",
      0.7,
    );
    s += path(
      "M" + leftX + " " + yy + "Q247 " + (yy + 28) + " 219 " + (195 + (107 - y) * 0.36),
      ink,
      0.8,
      "none",
      0.55,
    );
  }
  s += group(226, 236, 0.365, tower());
  s += group(296, 237, 1, tower());
  s += path("M169 238Q230 222 294 228T407 216L409 253 155 256Z", "none", 0, ink, 0.84);
  for (const [x, y, k] of [
    [378, 224, 1.1],
    [385, 222, 0.9],
    [392, 223, 1.6],
    [204, 233, 0.9],
    [212, 230, 1.35],
    [235, 231, 1],
    [243, 229, 0.75],
    [248, 232, 1.3],
    [259, 230, 0.9],
    [271, 231, 0.8],
    [323, 229, 1.1],
    [319, 229, 0.7],
    [374, 224, 0.65],
  ]) {
    s += group(x, y, k, path("M-3 0l2 -6H-3L-.7 -10H-2L0 -16 2 -10H1L3.2 -6H1L4 0Z", "none", 0, ink));
  }
  s += group(
    327,
    209,
    1,
    path("M0 22V4L13 -2H36L46 7V23Z", "none", 0, ink) +
      path("M-2 5L12 -3H37L46 5H21L12 -2 0 6Z", "none", 0, "#9180ce") +
      rect(6, 11, 6, 10, 0, "#423087"),
  );
  for (let i = 0; i < 4; i++) s += rect(349 + 6 * i, 218, 3.2, 4, 0.45, off ? "#a994c0" : "#ffe093");
  return '<g clip-path="url(#heroClip)">' + s + "</g>";
}
export const statusWords = ["", "Є світло", "Без світла", "Перемикання"];
function eventView(day, mins, tomorrow, dark) {
  const state = day.now.v;
  const event = nextEvent(day, mins, tomorrow);
  const { minutes, until, note } = event;
  const h = Math.floor((minutes ?? 0) / 60);
  const m = (minutes ?? 0) % 60;
  const value = note ?? (until ? "до " + span(minutes) : h ? h + " год " + pad(m) + " хв" : m + " хв");
  const fg = dark
    ? ["", "#87f1cf", "#ffb1b7", "#ffd984"][state]
    : ["", "#047457", "#ba3547", "#8f5003"][state];
  const bg = dark
    ? ["", "#123d37", "#462735", "#4d381d"][state]
    : ["", "#e1f8f0", "#fff0f1", "#fff2d8"][state];
  const status = until ? "до " + until : statusWords[state];
  const w = state === 2 ? 102 : 96;
  const badge = (x, y) =>
    rect(x - w / 2, y - 12.5, w, 25, 12.5, bg) +
    (until ? "" : cir(x - w / 2 + 13, y, 3.6, fg)) +
    t(x + (until ? 0 : 5), y + 4.65, status, 12.5, fg, 700, "middle", -0.21);
  const description = [event.label, value, status, "За графіком"].join(". ");
  return { ...event, h, m, value, fg, badge, description };
}

function dialTimer(cx, cy, event, txt, sub) {
  const { h, m, label, note, until, value, fg, badge } = event;
  let body = t(cx, cy - 31.5, label, label.length > 14 ? 13 : 13.75, sub, 700, "middle", -0.38);
  if (note || until) {
    body += t(
      cx,
      cy + 7,
      value,
      note ? 15.5 : value.length > 9 ? 17 : 22,
      until ? fg : txt,
      700,
      "middle",
      -0.55,
    );
  } else if (h) {
    // Leave room for a two-digit hour count without shrinking short waits.
    const shift = h > 9 ? 7 : 0;
    body +=
      t(cx - 39 + shift, cy + 10, h, h > 9 ? 27 : 33, txt, 700, "end", -1.2) +
      t(cx - 35 + shift, cy + 9, "год", 14.2, sub, 700, "start", -0.42) +
      t(cx + 36 + shift / 2, cy + 10, pad(m), h > 9 ? 29 : 32, txt, 700, "end", -1.55) +
      t(cx + 40 + shift / 2, cy + 9, "хв", 14.2, sub, 700, "start", -0.4);
  } else {
    const split = cx + (m < 10 ? -5 : 6);
    body += t(split, cy + 10, m, 36, txt, 700, "end", -1.3) + t(split + 5, cy + 10, "хв", 17, sub, 700);
  }
  return body + badge(cx, cy + 36);
}

function clockFace({ data, mins, tab, day, event, dark, sub, txt, panel, acc, line, values }) {
  const cx = 204,
    cy = 597,
    outer = 130,
    inner = 83;
  // Minutes from midnight increase clockwise, with 00:00 at the top.
  const pos = (m, r) =>
    [cx + r * Math.sin((m * Math.PI) / 720), cy - r * Math.cos((m * Math.PI) / 720)].map(
      (v) => Math.round(v * 100) / 100,
    );
  const at = (m, r) => pos(m, r).join(" ");
  const segment = (m, r, R) =>
    "M" +
    at(m, r) +
    " L" +
    at(m, R) +
    " A" +
    R +
    " " +
    R +
    " 0 0 1 " +
    at(m + 30, R) +
    " L" +
    at(m + 30, r) +
    " A" +
    r +
    " " +
    r +
    " 0 0 0 " +
    at(m, r) +
    "Z";
  let chart = "",
    taps = "";
  for (let i = 0; i < 48; i++) {
    const m = i * 30,
      k = +data.slots[i];
    chart += path(segment(m, inner, outer), panel, 0.85, values[k]);
    taps += acts(
      "slot" + i,
      hm(m) + "–" + hm(m + 30) + " · " + statusWords[k],
      path(segment(m, inner - 5, outer + 12), "none", 0, "transparent"),
    );
  }
  for (let h = 0; h < 24; h++) {
    const m = h * 60,
      major = h % 6 === 0,
      [x, y] = pos(m, 154);
    chart += path("M" + at(m, inner - 0.25) + "L" + at(m, outer + 0.25), panel, 1.9);
    chart += path(
      "M" + at(m, outer + 4) + "L" + at(m, outer + (major ? 11 : 8)),
      major ? acc : sub,
      major ? 2 : 1.1,
      "none",
      major ? 1 : 0.55,
    );
    chart += t(
      x,
      y + (major ? 5 : 4.6),
      pad(h),
      major ? 14.8 : 13.7,
      major ? acc : txt,
      700,
      "middle",
      -0.35,
    );
    taps += acts("dialhour" + h, "Година " + hm(m), cir(x, y, 15.5, "transparent"));
  }
  chart +=
    '<circle cx="' +
    cx +
    '" cy="' +
    cy +
    '" r="77.8" fill="' +
    panel +
    '" stroke="' +
    line +
    '" stroke-width="1"/>';
  if (!tab) {
    const [mx, my] = pos(mins, 106.5);
    const stroke = dark ? "#fff" : "#1d1840",
      fill = dark ? "#1d1840" : "#fff";
    const sw = "M" + at(mins, inner - 2) + "L" + at(mins, outer + 2);
    chart +=
      path(sw, fill, 5.5) +
      path(sw, stroke, 3) +
      cir(mx, my, 8.2, fill) +
      cir(mx, my, 6.8, stroke) +
      cir(mx, my, 3.4, fill);
    chart += dialTimer(cx, cy, event, txt, dark ? sub : "#515c72");
    taps += acts("slot" + Math.floor(mins / 30), event.description, cir(cx, cy, 76, "transparent"));
  } else {
    const total = span(day.total);
    chart +=
      t(cx, cy - 27, "Без світла", 14, sub, 400, "middle") +
      t(cx, cy + 9, total, total.length > 7 ? 19.3 : 28, txt, 700, "middle", -0.8) +
      t(cx, cy + 37, dateName(data.day), 13, acc, 700, "middle");
  }
  return chart + taps;
}
export function render(model) {
  const { today, tomorrow, mins, dark, tab, fetching } = model,
    data = tab ? tomorrow : today;
  const P = plan(today, mins),
    day = plan(data, mins),
    d0 = model.day,
    d1 = next(d0);
  const bg = dark ? "#0e1422" : "#f5f6fb",
    panel = dark ? "#182135" : "#ffffff",
    txt = dark ? "#f7f8ff" : "#191f33",
    sub = dark ? "#b4bfd4" : "#59647a",
    line = dark ? "#303b53" : "#e3e6f0",
    soft = dark ? "#2d2851" : "#eeebff",
    acc = dark ? "#b9a7ff" : "#6941d9",
    link = dark ? "#bbafff" : "#5f37ce",
    red = dark ? "#ff737d" : "#ee535f",
    jade = dark ? "#32cea3" : "#19b68c",
    love = dark ? "#40232f" : "#fff0f1",
    white = "#fff",
    light = "#edeaff",
    gold = "url(#amber)";
  const box = (x, y, w, h, r) =>
    rect(x, y + 2, w, h, r, dark ? "#0b101d" : "#edf0f7") + rect(x, y, w, h, r, panel, line, 0.88);
  const sep = (x, y, w) => path("M" + x + " " + y + "h" + w, line, 0.85);
  const state = P.now?.v || 0,
    night = mins < 7 * 60 || mins >= 17 * 60;
  let s = defs(state);
  s += acts(
    "home",
    "Головна сторінка вентиляції",
    box(16, 19, 40, 40, 14) + icon("back", 36, 39, 21, txt, 2.15),
  );
  s += acts(
    "theme",
    dark ? "Світла тема" : "Темна тема",
    box(352, 19, 40, 40, 14) + icon(dark ? "sun" : "moon", 372, 39, 20, txt, 1.9),
  );
  s += t(204, 34, "Графік відключень", 20, txt, 700, "middle", -0.6);
  s +=
    icon("pin", 111, 54, 14.5, sub, 1.9) +
    t(123, 58.5, "Зелений Кут", 13, sub, 400) +
    cir(209, 54, 1.65, sub) +
    t(220, 58.5, "Черга 4.2", 13, acc, 700);
  const status =
    state === 1
      ? "За графіком світло є"
      : state === 2
        ? "За графіком без світла"
        : state === 3
          ? "Час перемикання"
          : "Стан невідомий";
  const color = ["#cbc9df", "#68ffd4", "#ffb0ad", "#ffda78"][state];
  const active = P.future;
  let lbl, main, bottom, bar, windowTime;
  if (state === 1 && active) {
    lbl = "Наступне відключення";
    main = hm(active.start);
    bottom = "Через " + span(active.start - mins);
    bar = "Очікуване відновлення";
    windowTime =
      active.end === 1440 ? "Немає даних" : hm(active.end) + (P.change ? "–" + hm(P.change.end) : "");
  } else if (state === 2) {
    lbl = "Очікуване відновлення";
    main =
      active.end === 1440 ? "Уточнюється" : hm(active.end) + (P.change ? "–" + hm(P.change.end) : "");
    bottom =
      active.end === 1440
        ? "Без світла з " + hm(active.start)
        : "Ще " + span(active.end - mins) + " за планом";
    bar = "Тривалість за графіком";
    windowTime = span(active.end - active.start);
  } else if (state === 3) {
    lbl = "Перемикання до";
    main = hm(P.now.end);
    bottom = "Світла може не бути";
    bar = "Наступне відключення";
    windowTime = active ? hm(active.start) : "Немає даних";
  } else {
    lbl = state ? "Відключень до кінця доби" : "Графік на сьогодні";
    main = state
      ? "Не заплановано"
      : model.pendingToday
        ? "Перевіряємо…"
        : model.failedToday
          ? "Недоступний"
          : "Ще немає";
    bottom = state ? "За даними обленерго" : model.pendingToday ? "Полтаваобленерго" : "Оновіть пізніше";
    bar = "Наступний графік";
    windowTime = tomorrow ? "Опубліковано" : "Очікуємо";
  }
  const nextFirst = plan(tomorrow, 0).list[0];
  if (active?.end === 1440 && state !== 3) {
    let w = "Немає даних";
    if (nextFirst?.v === 3) w = "00:00–" + hm(nextFirst.end);
    if (nextFirst?.v === 1) w = "00:00";
    if (nextFirst?.v === 2) {
      const sc = periods(tomorrow.slots)[1];
      w =
        nextFirst.end === 1440
          ? "Немає даних"
          : hm(nextFirst.end) + (sc?.v === 3 ? "–" + hm(sc.end) : "");
    }
    if (state === 2) main = w;
    else windowTime = w;
  }
  s += rect(16, 84, 376, 214, 22, dark ? "#101729" : "#dddbf4");
  s += rect(16, 81, 376, 214, 22, "url(#sky)") + landscape(night, state === 2);
  s +=
    cir(40, 106, 8.1, "#ffffff28") +
    cir(40, 106, 4.5, color) +
    t(54, 111, status, 14, white, 700, "start", -0.08);
  s += t(34, 143, lbl, 14, light, 400);
  s += t(
    32,
    191,
    main,
    main.length > 13 ? 20 : main.length > 11 ? 25 : main.length > 5 ? 29 : 49,
    white,
    700,
    "start",
    main.length > 5 ? -0.85 : -1.8,
  );
  s +=
    icon("clock", 42.5, 213.5, 16.5, light, 2.15) +
    t(
      57,
      218.5,
      bottom,
      bottom.length > 21 ? 12.4 : bottom.length > 18 ? 13.15 : 14.4,
      white,
      700,
      "start",
      -0.15,
    );
  s +=
    '<g clip-path="url(#heroClip)">' +
    rect(16, 238, 376, 57, 0, "#281656") +
    path("M16 238.5h376", "#ffffff", 1, "none", 0.16) +
    "</g>";
  s += acts(
    "return",
    "Пояснення часу перемикання",
    hit(16, 238, 376, 57) +
      icon("plug", 43, 266.5, 21, "#dfd9ff", 2.1) +
      t(60, 271, bar, 13.15, light, 400, "start", -0.16) +
      t(345, 272, windowTime, windowTime.length > 11 ? 15 : 17.2, white, 700, "end", -0.38) +
      icon("info", 364, 266.5, 17, "#d8d1f9", 1.9),
  );
  s += box(16, 309, 376, 47, 15);
  for (let i = 0; i < 2; i++) {
    const x = 20 + i * 184,
      selected = tab === i;
    s += acts(
      "tab" + i,
      i ? "На завтра" : "На сьогодні",
      rect(x, 313, 184, 39, 11, selected ? "#6b41db" : "transparent") +
        t(
          x + 92,
          337.5,
          (i ? "Завтра, " : "Сьогодні, ") + dateName(i ? d1 : d0),
          13.4,
          selected ? white : sub,
          700,
          "middle",
          -0.25,
        ),
    );
  }
  const n = day.off.length,
    extra = Math.max(0, n - 4) * 48;
  const event = !tab && day.now ? eventView(day, mins, tomorrow, dark) : null;
  const spiral = model.mode !== "scale",
    lengthen = data ? (spiral ? 267 : event ? 94 : 22) : 0;
  const bottomY = 808 + extra + lengthen,
    navY = bottomY + 140,
    full = navY + 82;
  if (data) {
    s += box(16, 370, 376, 171 + lengthen, 18);
    s += t(32, spiral ? 405 : 395, "Добовий графік", 15.9, txt, 700, "start", -0.42);
    if (!spiral)
      s += t(32, 415, tab ? dateName(d1) : "Зараз " + hm(mins), 13, link, 700, "start", -0.18);
    s += rect(173, 380, 208, 41, 13, bg, line, 0.8);
    for (const [i, name] of ["Шкала", "Спіраль"].entries()) {
      const x = 176 + i * 101,
        selected = spiral === !!i,
        fg = selected ? link : sub;
      const control =
        rect(
          x,
          383,
          101,
          35,
          10,
          selected ? soft : "transparent",
          selected ? (dark ? "#59448e" : "#d9ceff") : "none",
          0.85,
        ) +
        icon(i ? "dial" : "scale", x + (i ? 18 : 22), 400.5, 18.5, fg, 2.05) +
        t(x + (i ? 60 : 61), 405.4, name, 13.5, fg, 700, "middle", -0.14) +
        hit(x, 378, 101, 45);
      s += acts(i ? "spiral" : "scale", name, control).replace(
        'role="button"',
        'role="button" aria-pressed="' + selected + '"',
      );
    }
    const dx = 344 / 24,
      values = [null, jade, red, gold];
    if (spiral) {
      s += clockFace({ data, mins, tab, day, event, dark, sub, txt, panel, acc, line, values });
      s += '<g transform="translate(0 ' + lengthen + ')">';
    } else {
      if (event) {
        s += acts(
          "slot" + Math.floor(mins / 30),
          event.description,
          rect(32, 433, 344, 60, 13, bg, line, 0.8) +
            t(46, 454, event.label, 13.2, sub, 700, "start", -0.24) +
            t(
              45,
              483,
              event.value,
              event.note ? 18 : 24,
              event.until ? event.fg : txt,
              700,
              "start",
              -0.65,
            ) +
            event.badge(311, 463),
        );
      }
      s += '<g transform="translate(0 ' + lengthen + ')">';
      for (let h = 0; h < 2; h++) {
        const y = 415 + h * 47;
        for (let i = 0; i < 24; i++) {
          let idx = i + h * 24,
            val = data.slots[idx],
            x = 32 + i * dx;
          s += rect(x + 0.68, y, dx - 1.36, 20, 3.2, values[+val]);
        }
        for (let i = 0; i <= 12; i += 3)
          s += t(
            32 + 2 * dx * i,
            y + 34,
            pad(h * 12 + i) + ":00",
            10.6,
            sub,
            400,
            i === 0 ? "start" : i === 12 ? "end" : "middle",
            -0.05,
          );
        if (!tab && Math.floor(mins / 720) === h) {
          const cx = 32 + ((mins % 720) / 30) * dx;
          s +=
            path("M" + cx + " " + (y - 2) + "v24", panel, 4.3) +
            path("M" + cx + " " + (y - 2) + "v24", txt, 2.2) +
            cir(cx, y - 2, 4.5, panel) +
            cir(cx, y - 2, 3.2, txt);
        }
        for (let j = 0; j < 12; j++) {
          s += acts(
            "hour" + (h * 12 + j),
            "Періоди біля " + hm((h * 12 + j) * 60),
            hit(32 + 2 * dx * j, y - 4, 2 * dx + 0.1, 43),
          );
        }
      }
    }
    s += acts(
      "legend",
      "Що позначають кольори на графіку",
      hit(23, 502, 362, 35) +
        rect(32, 513, 11, 11, 3.2, jade) +
        t(49, 523, "Є світло", 12.35, sub, 400) +
        rect(124, 513, 11, 11, 3.2, red) +
        t(141, 523, "Без світла", 12.35, sub, 400) +
        rect(226, 513, 11, 11, 3.2, gold) +
        t(243, 523, "Перемикання", 12.35, sub, 400) +
        icon("info", 367, 518, 15, sub, 1.75),
    );
    s +=
      box(16, 555, 376, 239 + extra, 18) +
      t(32, 584, "Без світла за добу", 16.45, txt, 700, "start", -0.36) +
      rect(256, 567, 120, 25, 10, love) +
      t(316, 584, span(day.total), 13.2, dark ? "#ffadb5" : "#c63347", 700, "middle", -0.2) +
      sep(32, 602, 344);
    day.off.forEach((p, i) => {
      const cy = 626 + i * 48,
        current = !tab && p === day.future && mins >= p.start,
        up = !tab && day.future === p && !current,
        past = !tab && p.end <= mins;
      let row = hit(20, cy - 24, 368, 48);
      row +=
        rect(32, cy - 15, 30, 30, 10, past ? bg : love) +
        icon("power", 47, cy, 17, past ? sub : red, 2.2);
      row += t(
        74,
        cy + 5.2,
        hm(p.start) + " – " + hm(p.end),
        15.1,
        past ? sub : txt,
        700,
        "start",
        -0.28,
      );
      if (current || up)
        row +=
          rect(184, cy - 10, 57, 20, 7, current ? love : soft) +
          t(212.5, cy + 3.8, current ? "Триває" : "Далі", 11.1, current ? red : link, 700, "middle");
      row +=
        t(352, cy + 4.6, span(p.end - p.start), 13.2, sub, 400, "end", -0.23) +
        icon("more", 370, cy, 15, sub, 1.85);
      if (i + 1 < n) row += sep(73, cy + 24, 303);
      s += acts(
        "period" + i,
        "Відключення з " +
          hm(p.start) +
          " до " +
          hm(p.end) +
          ". " +
          span(p.end - p.start) +
          ". Докладніше",
        row,
      );
    });
    if (n < 4) {
      let pos = 602 + 48 * n + (4 - n) * 24;
      if (n === 0) s += icon("calendar", 204, pos - 30, 28, acc);
      s += t(
        204,
        pos + (n ? 4 : 6),
        n ? "Інших відключень не заплановано" : "Планових відключень немає",
        13,
        sub,
        400,
        "middle",
      );
    }
    s += "</g>";
  } else {
    s +=
      box(16, 370, 376, 424, 18) +
      cir(204, 492, 39, soft) +
      icon("calendar", 204, 492, 38, acc, 1.75) +
      t(204, 574, dateName(tab ? d1 : d0), 19, txt, 700, "middle") +
      t(
        204,
        609,
        fetching
          ? "Перевіряємо графік…"
          : model.failed
            ? "Графік недоступний"
            : "Графік ще не опубліковано",
        16,
        txt,
        700,
        "middle",
      ) +
      t(204, 638, "Це не означає, що світло буде весь день.", 13.2, sub, 400, "middle") +
      acts(
        "reload",
        "Оновити",
        rect(101, 675, 206, 45, 13, "#6b41db") +
          t(204, 703, "Перевірити ще раз", 14, white, 700, "middle"),
      );
  }
  // Site checks and provider updates are independent, including on the empty tomorrow tab.
  const checkedAt = model.checked?.[tab];
  const previous = checkTime(checkedAt, d0);
  const checkColor = model.failed
    ? dark
      ? "#ffd166"
      : "#975405"
    : fetching
      ? link
      : dark
        ? "#73e8bc"
        : "#057759";
  const title = fetching
    ? "Перевіряємо графік…"
    : model.failed
      ? "Перевірка не вдалася"
      : data
        ? "Графік отримано"
        : "Графік ще не опубліковано";
  const statusText = fetching || model.failed ? "Остання успішна перевірка" : "Остання перевірка сайтом";
  const indicator = fetching ? "refresh" : model.failed ? "info" : "check";
  const badge = fetching
    ? soft
    : model.failed
      ? dark
        ? "#493420"
        : "#fff2d8"
      : dark
        ? "#123d37"
        : "#e1f8f0";
  const sourceStamp = data?.stamp
    ? "Оновлено " + data.stamp
    : data
      ? "Час оновлення невідомий"
      : "Графік на " + dateName(tab ? d1 : d0);
  s += box(16, bottomY, 376, 126, 18);
  s += cir(42, bottomY + 25, 11, badge) + icon(indicator, 42, bottomY + 25, 16, checkColor, 2.5);
  s += t(61, bottomY + 30, title, 15, checkColor, 700, "start", -0.32);
  s += t(32, bottomY + 55, statusText, 13, sub, 400, "start", -0.25);
  s += t(321, bottomY + 55, previous, previous.length > 8 ? 13 : 15, txt, 700, "end", -0.28);
  s += t(32, bottomY + 78, "Наступна перевірка через", 13, sub, 400, "start", -0.25);
  s +=
    '<g data-countdown="true" role="timer" aria-live="off" style="font-variant-numeric:tabular-nums">' +
    t(321, bottomY + 78, countdown(model.nextCheckAt, model.asOf), 14, link, 700, "end", -0.25) +
    "</g>";
  s += acts(
    "reload",
    "Перевірити дані обленерго",
    rect(334, bottomY + 24, 44, 44, 14, soft) + icon("refresh", 356, bottomY + 46, 21, link, 2.1),
  );
  s += sep(32, bottomY + 90, 344);
  s += acts(
    "source",
    "Полтаваобленерго. " + sourceStamp + ". Відкрити офіційний графік",
    hit(18, bottomY + 90, 370, 36) +
      t(32, bottomY + 113, "Полтаваобленерго", 13.1, link, 700, "start", -0.19) +
      icon("external", 171, bottomY + 108.5, 15, link, 2) +
      t(376, bottomY + 113, sourceStamp, 12.8, sub, 400, "end", -0.19),
  );
  s += box(16, navY, 376, 66, 17) + path("M204 " + (navY + 1) + "v64", line, 0.9);
  s += acts(
    "home",
    "Повернутися до вентиляції",
    hit(16, navY, 188, 66) +
      icon("house", 110, navY + 22, 22, sub, 1.9) +
      t(110, navY + 51, "Головна", 13, sub, 700, "middle", -0.1),
  );
  s += acts(
    "top",
    "Відключення, догори",
    hit(204, navY, 188, 66) +
      rect(270, navY + 0.3, 56, 3, 1.5, acc) +
      icon("bolt", 298, navY + 22, 22, acc, 1.4, acc) +
      t(298, navY + 51, "Відключення", 13, acc, 700, "middle", -0.1),
  );
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    W +
    '" height="' +
    full +
    '" viewBox="0 0 ' +
    W +
    " " +
    full +
    '" font-family="inherit" aria-label="Планові відключення. Зелений Кут. Підчерга 4.2">' +
    rect(0, 0, W, full, 0, bg) +
    s +
    "</svg>"
  )
    .replaceAll('fill="transparent"', 'fill="#000000" fill-opacity="0"')
    .replaceAll('fill="#ffffff28"', 'fill="#ffffff" fill-opacity="0.16"');
}
