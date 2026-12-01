"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/dashboard/sidebar";
import { MainPanel } from "@/components/dashboard/main-panel";
import { IntroCurtain } from "@/components/intro-curtain";
import { LoadingLabel } from "@/components/loading-label";
import { MobileDock } from "@/components/dashboard/mobile-dock";
import { MobileMainPanel } from "@/components/dashboard/mobile-main-panel";
import {
  clearSession,
  readSession,
  type Session,
} from "@/lib/auth";

export function DashboardScreen() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [section, setSection] = useState("Bosh sahifa");
  const [displaySection, setDisplaySection] = useState("Bosh sahifa");
  const [leaving, setLeaving] = useState(false);
  const transitionRef = useRef<number | null>(null);
  const [dockHeight, setDockHeight] = useState(60);
  const [intro, setIntro] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const stored = readSession();

      if (!stored) {
        router.replace("/");
        return;
      }

      setSession(stored);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [router]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        if (window.sessionStorage.getItem("bm-intro") === "1") {
          window.sessionStorage.removeItem("bm-intro");
          setIntro(true);
        }
      } catch {
        // Storage can be unavailable.
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  const handleDockHeight = useCallback((height: number) => {
    setDockHeight(height);
  }, []);

  const handleSelect = useCallback(
    (next: string) => {
      if (next === displaySection) {
        return;
      }

      if (transitionRef.current !== null) {
        window.clearTimeout(transitionRef.current);
      }

      setSection(next);
      setLeaving(true);

      transitionRef.current = window.setTimeout(() => {
        setDisplaySection(next);
        setLeaving(false);
        transitionRef.current = null;
      }, 300);
    },
    [displaySection],
  );

  useEffect(
    () => () => {
      if (transitionRef.current !== null) {
        window.clearTimeout(transitionRef.current);
      }
    },
    [],
  );

  if (!session) {
    return (
      <div className="fixed inset-0 grid place-items-center">
        <div className="login-fon absolute inset-0" />
        <div className="bg-night-overlay absolute inset-0 bg-black/25" />
        <div className="relative">
          <LoadingLabel />
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="pointer-events-none fixed inset-0">
        <div className="login-fon absolute inset-0" />
        <div className="bg-night-overlay absolute inset-0 bg-black/25" />
      </div>

      {intro && <IntroCurtain />}

      <Sidebar
        open
        session={session}
        collapsed={collapsed}
        reveal={!intro}
        onToggle={() => setCollapsed((value) => !value)}
        activeSection={section}
        onSelect={handleSelect}
        onClose={() => {}}
        onLogout={() => {
          clearSession();
          router.push("/");
        }}
      />

      <MainPanel
        collapsed={collapsed}
        section={displaySection}
        leaving={leaving}
      />

      <MobileMainPanel
        bottom={dockHeight + 24}
        section={displaySection}
        leaving={leaving}
      />

      <MobileDock
        session={session}
        activeSection={section}
        onSelect={handleSelect}
        onHeightChange={handleDockHeight}
        onLogout={() => {
          clearSession();
          router.push("/");
        }}
      />
    </>
  );
}
