"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/dashboard/sidebar";
import { MainPanel } from "@/components/dashboard/main-panel";
import { IntroCurtain } from "@/components/intro-curtain";
import { LoadingLabel } from "@/components/loading-label";
import { MobileDock } from "@/components/dashboard/mobile-dock";
import { MobileMainPanel } from "@/components/dashboard/mobile-main-panel";
import { LayoutEditor } from "@/components/dashboard/layout-editor";
import {
  loadWindows,
  saveWindows,
  type EditWindow,
} from "@/lib/editor-layout";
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
  const [intro, setIntro] = useState(false);
  const [editorVisible, setEditorVisible] = useState(false);
  const [windows, setWindows] = useState<EditWindow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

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

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setEditorVisible(
        window.location.hostname === "localhost" ||
          window.location.hostname === "127.0.0.1",
      );
      setWindows(loadWindows());
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  const changeWindows = (next: EditWindow[]) => {
    setWindows(next);
    saveWindows(next);
  };

  const moveWindow = (id: string, x: number, y: number) => {
    const next = windows.map((item) =>
      item.id === id ? { ...item, x, y } : item,
    );
    changeWindows(next);
  };

  if (!session) {
    return (
      <div className="dashboard-bg fixed inset-0 grid place-items-center">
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
      <div className="dashboard-bg pointer-events-none fixed inset-0">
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
        onSelect={setSection}
        onClose={() => {}}
        onLogout={() => {
          clearSession();
          router.push("/");
        }}
      />

      <MainPanel
        collapsed={collapsed}
        windows={windows}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onMove={moveWindow}
      />

      <MobileMainPanel
        windows={windows}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onMove={moveWindow}
      />

      {editorVisible && (
        <LayoutEditor
          windows={windows}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onChange={changeWindows}
        />
      )}

      <MobileDock
        session={session}
        activeSection={section}
        onSelect={setSection}
        onLogout={() => {
          clearSession();
          router.push("/");
        }}
      />
    </>
  );
}
