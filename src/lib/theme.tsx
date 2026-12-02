"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type Theme = "day" | "night";

const STORAGE_KEY = "bm-theme";

type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: (origin?: HTMLElement | null) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("day");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === "day" || saved === "night") {
          setThemeState(saved);
        }
      } catch {
        // Storage can be unavailable.
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable.
    }
  }, []);

  const toggleTheme = useCallback(
    (origin?: HTMLElement | null) => {
      const next: Theme = theme === "day" ? "night" : "day";

      const rect = origin?.getBoundingClientRect();
      const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;

      document.documentElement.style.setProperty("--wave-x", `${x}px`);
      document.documentElement.style.setProperty("--wave-y", `${y}px`);

      // A real ripple: two expanding rings after the reveal edge.
      const ripple = document.createElement("div");
      ripple.className = "theme-wave-ripple";
      ripple.innerHTML =
        '<span class="theme-wave-ring"></span><span class="theme-wave-ring theme-wave-ring--two"></span>';
      document.body.appendChild(ripple);
      window.setTimeout(() => ripple.remove(), 2000);

      // Apply the theme directly. View Transitions freeze the live page and
      // break backdrop-filter on mobile, so a lightweight overlay is used instead.
      setTheme(next);

      const cover = document.createElement("div");
      cover.className = "theme-wave-cover";
      cover.style.setProperty(
        "--wave-color",
        next === "night" ? "rgba(6, 8, 12, 0.88)" : "rgba(232, 236, 240, 0.45)",
      );
      document.body.appendChild(cover);
      cover.addEventListener("animationend", () => cover.remove());
      window.setTimeout(() => cover.remove(), 2600);
    },
    [setTheme, theme],
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return context;
}
