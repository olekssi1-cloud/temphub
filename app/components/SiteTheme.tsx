"use client";

import { useSyncExternalStore } from "react";
import { THEME_STORAGE_KEY } from "../theme";

const themeChange = "ventilation-theme-change";

function isDark() {
  return document.documentElement.dataset.theme === "dark";
}

function subscribe(onChange: () => void) {
  function syncStorage(event: StorageEvent) {
    if (event.key === THEME_STORAGE_KEY || event.key === null) {
      document.documentElement.dataset.theme = event.newValue === "dark" ? "dark" : "light";
      onChange();
    }
  }

  window.addEventListener(themeChange, onChange);
  window.addEventListener("storage", syncStorage);
  return () => {
    window.removeEventListener(themeChange, onChange);
    window.removeEventListener("storage", syncStorage);
  };
}

export const siteTheme = {
  bg: "var(--background)",
  card: "var(--surface)",
  nav: "var(--surface)",
  text: "var(--foreground)",
  muted: "var(--muted)",
  border: "var(--line)",
  input: "var(--surface)",
  header: "var(--surface-raised)",
};

export type SiteTheme = typeof siteTheme;

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);

  function toggle() {
    const theme = isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // The theme still applies while this page is open if storage is blocked.
    }
    window.dispatchEvent(new Event(themeChange));
  }

  return (
    <button
      type="button"
      className="site-theme-toggle"
      aria-label="Темна тема"
      aria-pressed={dark}
      onClick={toggle}
    >
      <span className="site-theme-sun" aria-hidden="true">☀️</span>
      <span className="site-theme-moon" aria-hidden="true">🌙</span>
    </button>
  );
}
