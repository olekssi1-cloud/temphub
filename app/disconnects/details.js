import { dateName, hm, span, plan, restorationMinute } from "./schedule.mjs";
import { statusWords as types } from "./graphic.mjs";

function describeTime(p, tomorrow) {
  const end = restorationMinute(p, tomorrow);
  return [
    "Тривалість за добу — " + span(p.end - p.start) + ".",
    end === null
      ? "Час відновлення після опівночі ще невідомий."
      : "Планове ввімкнення " + (end >= 1440 ? "наступного дня " : "") + "о " + hm(end % 1440) + ".",
  ];
}

export function showDetails(key, m, openDetail) {
  const { tab, mode } = m,
    shown = tab ? m.tomorrow : m.today,
    following = tab ? null : m.tomorrow,
    chosen = plan(shown, m.mins);
  if (key === "return") {
    const { future } = plan(m.today, m.mins);
    if (future)
      openDetail(
        "Відключення " + hm(future.start) + "–" + hm(future.end),
        describeTime(future, m.tomorrow),
      );
    else
      openDetail("Зелений Кут · 4.2", [
        "Графік публікує АТ «Полтаваобленерго». Час київський.",
      ]);
    return;
  }
  if (!shown) return;
  if (key === "legend") {
    const intro =
      mode === "spiral"
        ? "Північ угорі. Читай за годинниковою стрілкою. Один сектор — 30 хвилин. Натисни на сектор, щоб побачити весь період."
        : "Один блок — 30 хвилин. Верхній рядок показує час до полудня, нижній — після полудня.";
    openDetail("Як читати графік", [
      intro + (tab ? "" : " Риска з крапкою позначає поточний час у Києві."),
      "Є світло — " + span(1440 - chosen.total) + ".",
      "Без світла — " + span(chosen.total) + ".",
    ]);
    return;
  }
  if (key.startsWith("slot")) {
    const moment = Number(key.slice(4)) * 30;
    const p = chosen.list.find((z) => z.start <= moment && moment < z.end);
    if (!p) return;
    const details =
      p.v === 2
        ? describeTime(p, following)
        : ["Тривалість за графіком — " + span(p.end - p.start) + "."];
    openDetail(types[p.v] + " · " + hm(p.start) + "–" + hm(p.end), [
      dateName(shown.day) + " · " + hm(moment) + "–" + hm(moment + 30) + " · за Києвом",
      ...details,
    ]);
    return;
  }
  if (key.startsWith("dialhour")) key = key.slice(4);
  if (key.startsWith("period")) {
    const p = chosen.off[+key.slice(6)];
    if (p) openDetail("Без світла " + hm(p.start) + "–" + hm(p.end), describeTime(p, following));
    return;
  }
  if (key.startsWith("hour")) {
    const t0 = Number(key.slice(4)) * 60;
    const z = chosen.list.filter((p) => p.end > t0 && p.start < t0 + 60);
    openDetail(
      dateName(shown.day) + " · " + hm(t0) + "–" + hm(t0 + 60),
      z.map((p) => hm(p.start) + "–" + hm(p.end) + " · " + types[p.v]),
    );
  }
}
