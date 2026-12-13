import { useEffect, useRef, useState } from "react";
import { clock, endpoint, good, next, parseSchedule } from "./schedule.mjs";

const interval = 5 * 60_000;
const cacheKey = "temphub.poe.4.2.v1";

function readCache(today) {
  // Accept only the two dates in view, and never show a previous day's
  // timetable when today's schedule hasn't been supplied.
  const records = {};
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey) || "{}");
    for (const day of [today, next(today)]) {
      const item = saved[day];
      if (item?.day !== day || !good(item.slots)) continue;
      const stamp =
        typeof item.stamp === "string" && /^\d\d\.\d\d о \d\d:\d\d$/.test(item.stamp)
          ? item.stamp
          : null;
      const checkedAt =
        Number.isSafeInteger(item.checkedAt) && item.checkedAt > 0 && item.checkedAt <= Date.now()
          ? item.checkedAt
          : null;
      records[day] = { day, slots: item.slots, stamp, checkedAt };
    }
  } catch {
    /* The page also works with storage disabled. */
  }
  return records;
}

async function fetchDay(day, signal) {
  const seldate = JSON.stringify({ date_in: day.split("-").reverse().join("-") });
  const response = await fetch(endpoint, {
    method: "POST",
    body: new URLSearchParams({ seldate }),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
    redirect: "error",
    signal,
  });
  if (!response.ok) throw Error("Operator unavailable");
  const html = await response.text();
  if (html.length > 1_500_000) throw Error("Unexpected schedule");
  return parseSchedule(html, day);
}

export function useSchedule() {
  const [state, setState] = useState(null);
  const refresh = useRef(null);
  useEffect(() => {
    const lifetime = new AbortController();
    const { signal } = lifetime;
    let time = clock(),
      records = readCache(time.day);
    const status = {},
      checked = {},
      active = new Set();
    let nextCheckAt = 0;
    let dueTimer;
    function update() {
      if (signal.aborted) return;
      const { day, mins } = time,
        tomorrow = next(day);
      setState({
        day,
        mins,
        today: records[day],
        tomorrow: records[tomorrow],
        status: [status[day], status[tomorrow]],
        checked: [
          checked[day] ?? records[day]?.checkedAt,
          checked[tomorrow] ?? records[tomorrow]?.checkedAt,
        ],
        nextCheckAt,
        asOf: Date.now(),
        loading: [active.has(day), active.has(tomorrow)],
      });
    }
    function save() {
      const d = time.day,
        t = next(d);
      const kept = { [d]: records[d], [t]: records[t] };
      records = kept;
      try {
        localStorage.setItem(cacheKey, JSON.stringify(kept));
      } catch {
        /* Optional cache. */
      }
    }
    async function load(day) {
      const request = new AbortController();
      const abort = () => request.abort();
      signal.addEventListener("abort", abort, { once: true });
      const timeout = setTimeout(abort, 18_000);
      try {
        const result = await fetchDay(day, request.signal);
        if (signal.aborted) return;
        // An empty response can mean an unpublished day. It must never
        // overwrite an existing plan or be interpreted as uninterrupted supply.
        if (!result && records[day]) throw Error("Empty update");
        // A successful check can return exactly the same provider timestamp.
        checked[day] = Date.now();
        if (result) {
          records[day] = { ...result, checkedAt: checked[day] };
          save();
        }
        status[day] = result ? "ready" : "empty";
      } catch {
        if (!signal.aborted) status[day] = "error";
      } finally {
        clearTimeout(timeout);
        signal.removeEventListener("abort", abort);
        active.delete(day);
        update();
      }
    }
    function requestDays(force = false) {
      if (signal.aborted || document.hidden) return;
      const now = clock(),
        rolled = now.day !== time.day;
      if (rolled) {
        time = now;
        save();
      } else if (now.mins !== time.mins) {
        time = now;
        update();
      }
      if (!rolled && !force && Date.now() < nextCheckAt) return;
      const days = [time.day, next(time.day)].filter((day) => !active.has(day));
      if (!days.length) return;
      nextCheckAt = Date.now() + interval;
      clearTimeout(dueTimer);
      dueTimer = setTimeout(tick, interval);
      for (const day of days) active.add(day);
      update();
      days.forEach(load);
    }
    refresh.current = () => requestDays(true);
    const tick = () => requestDays();
    const timer = setInterval(tick, 10_000);
    const start = setTimeout(tick, 0);
    document.addEventListener("visibilitychange", tick, { signal });
    window.addEventListener("pageshow", tick, { signal });
    window.addEventListener("online", refresh.current, { signal });
    return () => {
      clearTimeout(dueTimer);
      clearTimeout(start);
      clearInterval(timer);
      lifetime.abort();
      refresh.current = null;
    };
  }, []);
  return [state, refresh];
}
