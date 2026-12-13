// Run with node --test app/disconnects/schedule.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { nextEvent, checkTime, countdown, clock, hm, next, parseSchedule, plan } from "./schedule.mjs";
import { render } from "./graphic.mjs";

const date = "2026-12-13";
const slots = "311111111222231111111222223111111222222311111222";
const row = (id, states) =>
  "<tr><td>" +
  id +
  "</td>" +
  [...states]
    .map(
      (v, i) =>
        '<td class="gpv-c gpv-s' +
        v +
        ' gpv-h" title="' +
        id +
        ": " +
        hm(i * 30) +
        "–" +
        hm(i * 30 + 30) +
        '"></td>',
    )
    .join("") +
  "</tr>";
const table =
  "<b>13 грудня 2026 року</b>" +
  row("4.1", "1".repeat(48)) +
  row("4.2", slots) +
  "<div>Оновлено: 13 грудня 2026 03:00</div>";
const today = { day: date, slots, stamp: "13.12 о 03:00" };

test("select only the intended queue, day and correctly ordered slots", () => {
  assert.deepEqual(parseSchedule(table, date), today);
  assert.equal(parseSchedule("", date), null);
  assert.throws(() => parseSchedule(table, next(date)));
  assert.throws(() => parseSchedule(table.replace(">4.2<", ">4.4<"), date));
  assert.throws(() => parseSchedule(table.replace("4.2: 04:30", "4.2: 04:00"), date));
  assert.throws(() => parseSchedule(table.replace("gpv-s3", "gpv-s9"), date));
  assert.throws(() => parseSchedule(table + row("4.2", slots), date));
  assert.throws(() => parseSchedule("<b>13 грудня 2026</b>" + row("4.2", slots.slice(1)), date));
});

test("switching is separate from planned outages, including boundary minutes", () => {
  for (let m = 0; m < 1440; m++) assert.equal(plan(today, m).now.v, Number(slots[Math.floor(m / 30)]));
  const p = plan(today, 269);
  assert.deepEqual(p.future, { v: 2, start: 270, end: 390 });
  assert.deepEqual(p.change, { v: 3, start: 390, end: 420 });
  assert.equal(p.total, 540);
  assert.equal(plan(today, 390).future.start, 630);
  assert.equal(plan(today, 420).now.v, 1);
  assert.equal(plan(null, 0).now, undefined);
});

test("Kyiv date rolls over at local midnight", () => {
  assert.deepEqual(clock(new Date("2026-12-12T22:00:00Z")), { day: date, mins: 0 });
  assert.equal(next("2026-12-31"), "2027-01-01");
});

test("both modes agree and never assume a missing day has power", () => {
  const m = { day: date, today, mins: 200, tab: 0 };
  for (const mode of ["spiral", "scale"]) {
    const screen = render({ ...m, mode });
    assert.match(screen, /04:30 – 06:30/);
    assert.match(screen, /06:30–07:00/);
    assert.match(screen, /9 год/);
    assert.doesNotMatch(screen, /NaN|undefined/);
    assert.match(render({ ...m, mode, tab: 1 }), /Графік ще не опубліковано/);
    assert.match(render({ ...m, mode, today: null, failed: true }), /Графік недоступний/);
    assert.match(render({ ...m, mode, mins: 1439 }), /Немає даних/);
    assert.match(
      render({ ...m, mode, mins: 1439, tomorrow: { day: next(date), slots } }),
      /00:00–00:30/,
    );
  }
});

test("site checks and the operator's update remain separate even for unchanged plans", () => {
  const seen = Date.parse("2026-12-13T08:50:39Z");
  const m = {
    day: date,
    today,
    mins: 650,
    tab: 0,
    checked: [seen, seen + 3000],
    asOf: seen + 28_000,
    nextCheckAt: seen + 300_000,
  };
  for (const mode of ["spiral", "scale"]) {
    const view = render({ ...m, mode });
    assert.match(view, /10:50:39/);
    assert.match(view, /4 хв 32 с/);
    assert.match(view, /Оновлено 13.12 о 03:00/);
    const updated = render({ ...m, mode, checked: [seen + 300_000] });
    assert.match(updated, /10:55:39/);
    assert.match(updated, /Оновлено 13.12 о 03:00/);
    const failed = render({ ...m, mode, failed: true });
    assert.match(failed, /Перевірка не вдалася/);
    assert.match(failed, /10:50:39/);
    const pending = render({ ...m, mode, fetching: true });
    assert.match(pending, /Перевіряємо графік/);
    assert.match(pending, /10:50:39/);
    const empty = render({ ...m, mode, tab: 1 });
    assert.match(empty, /10:50:42/);
    assert.doesNotMatch(empty, /Оновлено 13.12 о 03:00/);
  }
});

test("previous checks use Kyiv time, show the date across midnight and never count below zero", () => {
  const t = Date.parse("2026-12-13T21:59:55Z");
  assert.equal(checkTime(t, date), "23:59:55");
  assert.equal(checkTime(t, next(date)), "13.12 23:59:55");
  assert.equal(checkTime(null, date), "—");
  assert.equal(countdown(t + 300_000, t), "5 хв 00 с");
  assert.equal(countdown(t + 100, t), "0 хв 01 с");
  assert.equal(countdown(t, t + 1000), "0 хв 00 с");
});

test("the dial and timeline share the remaining time, including the switch window", () => {
  const day = { ...today, slots: "311111111222231111111222231111111222222311111222" };
  for (const [mins, label, wait, tag] of [
    [869, "До відключення", "2 год 01 хв", "Є світло"],
    [989, "До відключення", "1 хв", "Є світло"],
    [990, "До ввімкнення", "3 год 00 хв", "Без світла"],
    [1105, "До ввімкнення", "1 год 05 хв", "Без світла"],
    [1169, "До ввімкнення", "1 хв", "Без світла"],
    [1170, "Перемикання", "до 30 хв", "до 20:00"],
    [1175, "Перемикання", "до 25 хв", "до 20:00"],
    [1200, "До відключення", "2 год 30 хв", "Є світло"],
  ]) {
    for (const mode of ["spiral", "scale"])
      for (const dark of [false, true]) {
        const svg = render({ day: date, today: day, tab: 0, mode, mins, dark });
        assert.ok(svg.includes([label, wait, tag, "За графіком"].join(". ")));
        assert.ok(svg.includes(">" + label + "<"));
        assert.ok(svg.includes(">" + tag + "<"));
        if (mode === "scale")
          assert.ok(svg.includes(">Зараз " + hm(mins) + "<") && svg.includes(">" + wait + "<"));
        else assert.ok(!svg.includes(">Зараз<"));
        assert.doesNotMatch(svg, /NaN|undefined/);
      }
  }
});

test("only count beyond midnight when the next publication supports it", () => {
  const atNight = plan(today, 1435);
  const schedule = (slots) => ({ day: next(date), slots });
  assert.equal(nextEvent(atNight, 1435, null).note, "Час невідомий");
  assert.equal(nextEvent(atNight, 1435, schedule("2".repeat(48))).note, "Час невідомий");
  assert.equal(nextEvent(atNight, 1435, schedule("221" + "1".repeat(45))).minutes, 65);
  assert.equal(nextEvent(atNight, 1435, schedule("3" + "1".repeat(47))).minutes, 5);
  assert.equal(nextEvent(atNight, 1435, schedule("1".repeat(48))).minutes, 5);
  const continuous = plan({ slots: "1".repeat(48) }, 1435);
  assert.equal(nextEvent(continuous, 1435, null).note, "Без відключень");
  assert.equal(nextEvent(continuous, 1435, schedule("112" + "1".repeat(45))).minutes, 65);
  const tomorrowView = render({ day: date, today, mins: 1105, tomorrow: schedule(slots), tab: 1 });
  assert.doesNotMatch(tomorrowView, /До відключення|До ввімкнення/);
  assert.match(tomorrowView, /14 грудня/);
});
