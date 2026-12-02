"use client";

import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/cn";

export function LoginThemeButton({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { theme, toggleTheme } = useTheme();
  const night = theme === "night";

  return (
    <button
      type="button"
      onClick={(event) => toggleTheme(event.currentTarget)}
      aria-label={night ? "Kunduzgi rejimga o'tish" : "Tungi rejimga o'tish"}
      title={night ? "Kunduzgi rejim" : "Tungi rejim"}
      className={cn(
        "grid shrink-0 place-items-center text-white/80 transition-colors duration-300 hover:text-white",
        compact ? "size-10" : "h-11 w-11",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        data-active={night}
        aria-hidden="true"
        className={cn(
          "login-theme-icon absolute size-[18px] transition-[opacity,transform] duration-500",
          night ? "opacity-100 rotate-0" : "pointer-events-none opacity-0 -rotate-90",
        )}
      >
        <path
          d="M3 12.8A9 9 0 1 0 12.8 3a7 7 0 0 1-9.8 9.8Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={100}
        />
      </svg>

      <svg
        viewBox="0 0 24 24"
        data-active={!night}
        aria-hidden="true"
        className={cn(
          "login-theme-icon absolute size-[18px] transition-[opacity,transform] duration-500",
          night ? "pointer-events-none opacity-0 rotate-90" : "opacity-100 rotate-0",
        )}
      >
        <circle
          cx="12"
          cy="12"
          r="4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          pathLength={100}
        />
        <path
          d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          pathLength={100}
        />
      </svg>
    </button>
  );
}
