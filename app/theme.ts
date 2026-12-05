export const THEME_STORAGE_KEY = "ventilation-theme";

export const initializeTheme = `try {
  const saved = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
  document.documentElement.dataset.theme = saved === "dark" ? "dark" : "light";
} catch {}`;
