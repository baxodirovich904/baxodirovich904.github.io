"use client";

import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/cn";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const night = theme === "night";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={night}
      aria-label={night ? "Kunduzgi rejimga o'tish" : "Tungi rejimga o'tish"}
      title={night ? "Kunduzgi rejim" : "Tungi rejim"}
      onClick={(event) => toggleTheme(event.currentTarget)}
      className="theme-switch relative h-[22px] w-10 shrink-0 rounded-full bg-white/10 transition-colors duration-300 hover:bg-white/20"
    >
      <span
        className={cn(
          "theme-switch__knob absolute left-0 top-[3px] size-4 rounded-full bg-white/90 shadow-[0_2px_6px_rgba(0,0,0,0.45)] transition-[translate] duration-300 ease-out",
          night ? "translate-x-[21px]" : "translate-x-[3px]",
        )}
      />
    </button>
  );
}
