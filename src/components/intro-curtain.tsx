"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/provider";
import { cn } from "@/lib/cn";

const REVEAL_MS = 620;

type Phase = "loading" | "reveal" | "done";

/**
 * The curtain stays up for the real page load (window "load" + fonts),
 * not for a fixed number of milliseconds.
 */
export function IntroCurtain() {
  const { t } = useLanguage();
  const [phase, setPhase] = useState<Phase>("loading");

  useEffect(() => {
    let cancelled = false;

    const waitForReady = async () => {
      if (document.readyState !== "complete") {
        await new Promise<void>((resolve) => {
          window.addEventListener("load", () => resolve(), { once: true });
        });
      }

      if (document.fonts) {
        try {
          await document.fonts.ready;
        } catch {
          // Fonts may be unavailable; the page is still ready.
        }
      }

      if (!cancelled) {
        setPhase("reveal");
      }
    };

    void waitForReady();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (phase !== "reveal") {
      return;
    }

    const timer = window.setTimeout(() => setPhase("done"), REVEAL_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === "done") {
    return null;
  }

  const revealing = phase === "reveal";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={t.common.loading}
      className={cn("intro-curtain", revealing && "intro-curtain-reveal")}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="login-fon absolute inset-0" />
        <div className="absolute inset-0 bg-black/25 backdrop-blur-[8px]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_16%_14%,rgba(255,255,255,0.08),transparent_55%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_84%_86%,rgba(205,200,192,0.05),transparent_55%)]" />
      </div>

      <div
        aria-hidden="true"
        className={cn(
          "intro-content relative grid place-items-center px-6",
          revealing && "scale-95 opacity-0",
        )}
      >
        <span className="intro-word whitespace-nowrap text-[15px] font-medium tracking-[0.03em] text-white sm:text-[17px]">
          <span className="intro-word-shine">{t.common.loading}</span>
        </span>
      </div>
    </div>
  );
}
