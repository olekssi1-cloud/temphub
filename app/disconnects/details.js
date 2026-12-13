import { dateName, hm, span, plan } from "./schedule.mjs";
import { statusWords as types } from "./graphic.mjs";
function describeTime(p, list) {
  const sw = list.find((e) => e.start === p.end && e.v === 3);
  const s = ["Тривалість за графіком — " + span(p.end - p.start) + "."];
  if (sw)
    s.push(
      "Від " +
        hm(sw.start) +
        " до " +
        hm(sw.end) +
        " триває перемикання. У цей час світла ще може не бути.",
    );
  else if (p.end === 1440)
    s.push(
      "Опівночі закінчується цей добовий графік. Перевірте початок наступного дня, щоб уточнити час відновлення.",
    );
  else s.push("Планове завершення відключення о " + hm(p.end) + ".");
  s.push("Графік може змінитися. Фактичну наявність напруги він не підтверджує.");
  return s;
}
export function showDetails(key, m, openDetail) {
  const { tab, mode } = m,
    shown = tab ? m.tomorrow : m.today,
    chosen = plan(shown, m.mins),
    current = plan(m.today, m.mins);
  if (key === "return") {
    if (current.now?.v === 3)
      openDetail("Час перемикання", [
        "До " + hm(current.now.end) + " світла ще може не бути.",
        "Статус показаний за розкладом. Фактичний час відновлення може змінитися.",
      ]);
    else if (current.future)
      openDetail(
        "Відключення " + hm(current.future.start) + "–" + hm(current.future.end),
        describeTime(current.future, current.list),
      );
    else
      openDetail("Зелений Кут · 4.2", [
        "Розклад публікує АТ «Полтаваобленерго». Час київський. Під час аварійних відключень цей графік може не діяти.",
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
      ...[1, 2, 3].map(
        (i) => types[i] + " — " + span([...shown.slots].filter((c) => +c === i).length * 30) + ".",
      ),
      "Жовті смужки показують час перемикання, коли напруги може ще не бути. Цей час не входить у суму планових відключень.",
    ]);
    return;
  }
  if (key.startsWith("slot")) {
    const moment = Number(key.slice(4)) * 30;
    const p = chosen.list.find((z) => z.start <= moment && moment < z.end);
    if (!p) return;
    const details =
      p.v === 2
        ? describeTime(p, chosen.list)
        : [
            "Тривалість за графіком — " + span(p.end - p.start) + ".",
            p.v === 3
              ? "У цей час світла може ще не бути."
              : "У цей період планових відключень для черги 4.2 немає. Фактична наявність світла може відрізнятися від графіка.",
          ];
    openDetail(types[p.v] + " · " + hm(p.start) + "–" + hm(p.end), [
      dateName(shown.day) + " · " + hm(moment) + "–" + hm(moment + 30) + " · за Києвом",
      ...details,
    ]);
    return;
  }
  if (key.startsWith("dialhour")) key = key.slice(4);
  if (key.startsWith("period")) {
    const p = chosen.off[+key.slice(6)];
    if (p) openDetail("Без світла " + hm(p.start) + "–" + hm(p.end), describeTime(p, chosen.list));
    return;
  }
  if (key.startsWith("hour")) {
    const t0 = Number(key.slice(4)) * 60;
    const z = chosen.list.filter((p) => p.end > t0 && p.start < t0 + 60);
    openDetail(
      dateName(shown.day) + " · " + hm(t0) + "–" + hm(t0 + 60),
      z
        .map((p) => hm(p.start) + "–" + hm(p.end) + " · " + types[p.v])
        .concat(
          z.some((p) => p.v === 3)
            ? ["Під час перемикання світла може не бути."]
            : ["Показано повні інтервали, що охоплюють вибрану годину."],
        ),
    );
    return;
  }
}
