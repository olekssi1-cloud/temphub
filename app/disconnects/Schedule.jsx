"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { THEME_STORAGE_KEY } from "../theme";
import { render } from "./graphic.mjs";
import { countdown, provider, dateName, next } from "./schedule.mjs";
import { showDetails } from "./details";
import { useSchedule } from "./useSchedule";
import styles from "./schedule.module.css";

const modeKey = "temphub.outages.chart.v1";
const change = "ventilation-theme-change";
function listenTheme(callback) {
  const storage = (event) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    document.documentElement.dataset.theme = event.newValue === "dark" ? "dark" : "light";
    callback();
  };
  window.addEventListener(change, callback);
  window.addEventListener("storage", storage);
  return () => {
    window.removeEventListener(change, callback);
    window.removeEventListener("storage", storage);
  };
}
function isDark() {
  return document.documentElement.dataset.theme === "dark";
}
function remember(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Preferences are optional. */
  }
}
function readMode() {
  try {
    return localStorage.getItem(modeKey) === "scale" ? "scale" : "spiral";
  } catch {
    return "spiral";
  }
}

export default function Schedule() {
  const router = useRouter();
  const [state, refresh] = useSchedule();
  const [tab, setTab] = useState(0);
  const [mode, setMode] = useState(readMode);
  const dark = useSyncExternalStore(listenTheme, isDark, () => false);
  const [detail, setDetail] = useState(null);
  const dialog = useRef(null);
  const screen = useRef(null);
  const deadline = state?.nextCheckAt;
  useEffect(() => {
    if (!deadline) return;
    // Update just the clock inside the generated SVG, without replacing the
    // chart, moving keyboard focus or triggering any new network requests.
    const tick = () => {
      if (document.hidden) return;
      const label = screen.current?.querySelector("[data-countdown] text");
      if (label) label.textContent = countdown(deadline, Date.now());
    };
    const timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    tick();
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline, tab, mode, dark, state]);
  useEffect(() => {
    const sheet = dialog.current;
    if (detail && sheet && !sheet.open) sheet.showModal();
  }, [detail]);

  if (!state)
    return (
      <p role="status" className={styles.loading}>
        Завантажуємо графік для Зеленого Кута…
      </p>
    );
  const { day, today, tomorrow, status, loading } = state;
  const problem = status[tab] === "error";
  const model = {
    ...state,
    tab,
    mode,
    dark,
    failed: problem,
    failedToday: status[0] === "error",
    pendingToday: loading[0],
    fetching: loading[tab],
  };
  const warnings = [];
  for (const i of tab ? [0, 1] : [0]) {
    const record = i ? tomorrow : today,
      date = dateName(i ? next(day) : day);
    if (status[i] === "error")
      warnings.push(
        record
          ? "Не вдалося оновити графік за " + date + ". Показано збережену версію."
          : "Дані за " + date + " недоступні.",
      );
    else if (!status[i] && record)
      warnings.push("Збережений графік за " + date + ". Перевіряємо зміни…");
  }

  function action(event) {
    const key = event.target.closest("[data-do]")?.dataset.do;
    if (!key) return;
    if (event.type === "keydown") {
      if (!["Enter", " "].includes(event.key)) return;
      event.preventDefault();
    }
    switch (key) {
      case "home":
        router.push("/");
        return;
      case "source":
        window.open(provider, "_blank", "noopener,noreferrer");
        return;
      case "theme": {
        const theme = dark ? "light" : "dark";
        remember(THEME_STORAGE_KEY, theme);
        document.documentElement.setAttribute("data-theme", theme);
        window.dispatchEvent(new Event(change));
        return;
      }
      case "spiral":
      case "scale":
        setMode(key);
        remember(modeKey, key);
        return;
      case "tab0":
      case "tab1":
        setTab(key === "tab1" ? 1 : 0);
        return;
      case "top":
        setTab(0);
        window.scrollTo(0, 0);
        return;
      case "reload":
        if (!loading[tab]) refresh.current?.();
        return;
      default:
        showDetails(key, model, (title, lines) => setDetail({ title, lines }));
    }
  }
  return (
    <div className={styles.page} data-dark={dark}>
      <div className={styles.phone}>
        {warnings.length > 0 && (
          <aside role="status" className={styles.warning}>
            {warnings.join(" ")}
          </aside>
        )}
        {/* Only generated SVG goes here. Text and aria labels are escaped in graphic.mjs. */}
        <div
          ref={screen}
          className={styles.screen}
          onClick={action}
          onKeyDown={action}
          dangerouslySetInnerHTML={{ __html: render(model) }}
        />
        <dialog
          ref={dialog}
          className={styles.sheet}
          aria-labelledby="period-title"
          onClose={() => setDetail(null)}
          onClick={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.close();
          }}
        >
          <section>
            <h2 id="period-title">{detail?.title}</h2>
            {detail?.lines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
            <button type="button" onClick={() => dialog.current.close()}>
              Закрити
            </button>
          </section>
        </dialog>
      </div>
    </div>
  );
}
