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
  DEFAULT_STYLE,
  WINDOW_MARGIN,
  collides,
  freeSpot,
  loadWindows,
  saveWindows,
  type EditWindow,
} from "@/lib/editor-layout";
import {
  clearSession,
  readSession,
  type Session,
} from "@/lib/auth";

type StyleKey = "w" | "h" | "opacity" | "radius";

export function DashboardScreen() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [section, setSection] = useState("Bosh sahifa");
  const [intro, setIntro] = useState(false);

  const [editorVisible, setEditorVisible] = useState(false);
  const [windows, setWindows] = useState<EditWindow[]>([]);
  const [history, setHistory] = useState<EditWindow[][]>([[]]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [parentId, setParentId] = useState<string | null>(null);
  const [defaults, setDefaults] = useState(DEFAULT_STYLE);
  const [panelSize, setPanelSize] = useState({ w: 1100, h: 860 });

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
      const saved = loadWindows();
      setWindows(saved);
      setHistory([saved]);
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  const commit = (next: EditWindow[]) => {
    setWindows(next);
    saveWindows(next);
    setHistory((current) => [...current.slice(0, historyIndex + 1), next]);
    setHistoryIndex((index) => index + 1);
  };

  const undo = () => {
    if (historyIndex === 0) {
      return;
    }
    const next = history[historyIndex - 1];
    setHistoryIndex(historyIndex - 1);
    setWindows(next);
    saveWindows(next);
    setSelectedId(null);
    setParentId(null);
  };

  const redo = () => {
    if (historyIndex >= history.length - 1) {
      return;
    }
    const next = history[historyIndex + 1];
    setHistoryIndex(historyIndex + 1);
    setWindows(next);
    saveWindows(next);
    setSelectedId(null);
    setParentId(null);
  };

  const boundsFor = (item: EditWindow) => {
    if (!item.parentId) {
      return panelSize;
    }
    const parent = windows.find((entry) => entry.id === item.parentId);
    return { w: parent?.w ?? panelSize.w, h: parent?.h ?? panelSize.h };
  };

  const moveWindow = (id: string, x: number, y: number) => {
    const next = windows.map((item) => {
      if (item.id !== id) {
        return item;
      }
      const bounds = boundsFor(item);
      const min = item.parentId ? 8 : WINDOW_MARGIN;
      const candidate = {
        ...item,
        x: Math.max(min, Math.min(bounds.w - item.w - min, x)),
        y: Math.max(min, Math.min(bounds.h - item.h - min, y)),
      };
      const clash = windows.some(
        (other) =>
          other.id !== id &&
          other.parentId === item.parentId &&
          collides(candidate, other),
      );
      return clash ? item : candidate;
    });
    if (JSON.stringify(next) !== JSON.stringify(windows)) {
      commit(next);
    }
  };

  const styleWindow = (id: string, key: StyleKey, value: number) => {
    const next = windows.map((item) => {
      if (item.id !== id) {
        return item;
      }
      const bounds = boundsFor(item);
      const min = item.parentId ? 8 : WINDOW_MARGIN;
      const candidate = { ...item, [key]: value };
      if (key === "w") {
        candidate.w = Math.max(80, Math.min(bounds.w - min * 2, value));
      }
      if (key === "h") {
        candidate.h = Math.max(60, Math.min(bounds.h - min * 2, value));
      }
      const clash = windows.some(
        (other) =>
          other.id !== id &&
          other.parentId === item.parentId &&
          collides(candidate, other),
      );
      return clash ? item : candidate;
    });
    if (JSON.stringify(next) !== JSON.stringify(windows)) {
      commit(next);
    }
  };

  const addWindow = () => {
    const target = parentId;
    const parent = target ? windows.find((item) => item.id === target) : null;
    const size = {
      w: Math.min(defaults.w, (parent?.w ?? panelSize.w) - WINDOW_MARGIN * 2),
      h: Math.min(defaults.h, (parent?.h ?? panelSize.h) - WINDOW_MARGIN * 2),
      opacity: defaults.opacity,
      radius: defaults.radius,
    };
    const spot = freeSpot(
      windows,
      target,
      size.w,
      size.h,
      parent?.w ?? panelSize.w,
      parent?.h ?? panelSize.h,
    );
    const item: EditWindow = {
      id: `w-${Date.now()}`,
      title: `Oyna ${windows.length + 1}`,
      ...size,
      ...spot,
      parentId: target,
    };
    commit([...windows, item]);
    setSelectedId(item.id);
  };

  const removeWindow = () => {
    if (!selectedId) {
      return;
    }
    const ids = new Set([selectedId]);
    let changed = true;
    while (changed) {
      changed = false;
      windows.forEach((item) => {
        if (item.parentId && ids.has(item.parentId) && !ids.has(item.id)) {
          ids.add(item.id);
          changed = true;
        }
      });
    }
    commit(windows.filter((item) => !ids.has(item.id)));
    setSelectedId(null);
    setParentId(null);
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

  const editorProps = {
    windows,
    selectedId,
    parentId,
    onSelect: (id: string) => setSelectedId(id),
    onActivate: (id: string) => {
      setSelectedId(id);
      setParentId(id);
    },
    onMove: moveWindow,
    onClearParent: () => {
      setParentId(null);
      setSelectedId(null);
    },
    onPanelSize: setPanelSize,
  };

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

      <MainPanel collapsed={collapsed} {...editorProps} />

      <MobileMainPanel {...editorProps} />

      <MobileDock
        session={session}
        activeSection={section}
        onSelect={setSection}
        onLogout={() => {
          clearSession();
          router.push("/");
        }}
      />

      {editorVisible && (
        <LayoutEditor
          windows={windows}
          selectedId={selectedId}
          parentId={parentId}
          panelSize={panelSize}
          defaults={defaults}
          onDefaults={setDefaults}
          canUndo={historyIndex > 0}
          canRedo={historyIndex < history.length - 1}
          onAdd={addWindow}
          onRemove={removeWindow}
          onClear={() => {
            commit([]);
            setSelectedId(null);
            setParentId(null);
          }}
          onStyle={styleWindow}
          onUndo={undo}
          onRedo={redo}
        />
      )}
    </>
  );
}
