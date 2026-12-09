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
  fromPxRect,
  toPxRect,
  loadWindows,
  saveWindows,
  loadPanelStyle,
  savePanelStyle,
  type EditWindow,
  type PanelStyle,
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
  const [panelStyle, setPanelStyle] = useState<PanelStyle>({
    opacity: DEFAULT_STYLE.opacity,
    radius: DEFAULT_STYLE.radius,
    w: 1,
    h: 1,
  });
  const [panelSelected, setPanelSelected] = useState(true);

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
      setPanelStyle(loadPanelStyle());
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
    setPanelSelected(true);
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
    setPanelSelected(true);
  };

  // Geometry is stored as fractions of the panel so windows keep their shape
  // and proportions when the sidebar opens/closes.
  const toPxList = () => {
    const ordered = [...windows].sort(
      (a, b) => (a.parentId ? 1 : 0) - (b.parentId ? 1 : 0),
    );
    const pxList: EditWindow[] = [];
    ordered.forEach((item) => {
      const parentPx = item.parentId
        ? pxList.find((entry) => entry.id === item.parentId)
        : null;
      const bounds = parentPx
        ? { w: parentPx.w, h: parentPx.h }
        : panelSize;
      pxList.push({ ...item, ...toPxRect(item, bounds) });
    });
    return pxList;
  };

  const fromPxList = (pxList: EditWindow[]) => {
    const ordered = [...pxList].sort(
      (a, b) => (a.parentId ? 1 : 0) - (b.parentId ? 1 : 0),
    );
    return ordered.map((pxItem) => {
      const source = windows.find((entry) => entry.id === pxItem.id) ?? pxItem;
      const parentPx = pxItem.parentId
        ? ordered.find((entry) => entry.id === pxItem.parentId)
        : null;
      const bounds = parentPx
        ? { w: parentPx.w, h: parentPx.h }
        : panelSize;
      return fromPxRect({ ...source, ...pxItem }, pxItem, bounds);
    });
  };

  // Keep windows from stacking: a moved/resized window pushes its siblings
  // into the nearest free place instead of being blocked.
  const resolveCollisions = (list: EditWindow[], changedId: string) => {
    const result = list.map((item) => ({ ...item }));
    const changed = result.find((item) => item.id === changedId);
    if (!changed) {
      return result;
    }

    const parentPx = changed.parentId
      ? result.find((item) => item.id === changed.parentId)
      : null;
    const bounds = parentPx ? { w: parentPx.w, h: parentPx.h } : panelSize;

    result
      .filter((item) => item.parentId === changed.parentId && item.id !== changedId)
      .forEach((other) => {
        if (!collides(changed, other)) {
          return;
        }
        const spot = freeSpot(
          result.filter((entry) => entry.id !== other.id),
          other.parentId,
          other.w,
          other.h,
          bounds.w,
          bounds.h,
        );
        other.x = spot.x;
        other.y = spot.y;
      });

    result
      .filter((item) => item.parentId === changedId)
      .forEach((child) => {
        child.w = Math.min(child.w, changed.w - 16);
        child.h = Math.min(child.h, changed.h - 16);
        child.x = Math.max(8, Math.min(changed.w - child.w - 8, child.x));
        child.y = Math.max(8, Math.min(changed.h - child.h - 8, child.y));
      });

    return result;
  };

  const moveWindow = (id: string, x: number, y: number) => {
    const pxList = toPxList();
    const mapped = pxList.map((item) => {
      if (item.id !== id) {
        return item;
      }
      const parentPx = item.parentId
        ? pxList.find((entry) => entry.id === item.parentId)
        : null;
      const bounds = parentPx ? { w: parentPx.w, h: parentPx.h } : panelSize;
      const min = item.parentId ? 8 : WINDOW_MARGIN;
      return {
        ...item,
        x: Math.max(min, Math.min(Math.max(min, bounds.w - item.w - min), x)),
        y: Math.max(min, Math.min(Math.max(min, bounds.h - item.h - min), y)),
      };
    });
    const next = fromPxList(resolveCollisions(mapped, id));
    if (JSON.stringify(next) !== JSON.stringify(windows)) {
      commit(next);
    }
  };

  const simpleStyle = (id: string, key: "opacity" | "radius", value: number) => {
    const next = windows.map((item) =>
      item.id === id ? { ...item, [key]: value } : item,
    );
    if (JSON.stringify(next) !== JSON.stringify(windows)) {
      commit(next);
    }
  };

  const changePanelStyle = (next: PanelStyle) => {
    setPanelStyle(next);
    savePanelStyle(next);
    setDefaults({
      ...defaults,
      opacity: next.opacity,
      radius: next.radius,
    });
  };

  const styleWindow = (id: string, key: StyleKey, value: number) => {
    const pxList = toPxList();
    const mapped = pxList.map((item) => {
      if (item.id !== id) {
        return item;
      }
      const parentPx = item.parentId
        ? pxList.find((entry) => entry.id === item.parentId)
        : null;
      const bounds = parentPx ? { w: parentPx.w, h: parentPx.h } : panelSize;
      const min = item.parentId ? 8 : WINDOW_MARGIN;
      const candidate = { ...item, [key]: value };
      if (key === "w") {
        candidate.w = Math.max(80, Math.min(bounds.w - min * 2, value));
      }
      if (key === "h") {
        candidate.h = Math.max(60, Math.min(bounds.h - min * 2, value));
      }
      candidate.x = Math.max(min, Math.min(bounds.w - candidate.w - min, candidate.x));
      candidate.y = Math.max(min, Math.min(bounds.h - candidate.h - min, candidate.y));
      return candidate;
    });
    const next = fromPxList(resolveCollisions(mapped, id));
    if (JSON.stringify(next) !== JSON.stringify(windows)) {
      commit(next);
    }
  };

  const addWindow = () => {
    const target = parentId;
    const pxList = toPxList();
    const parentPx = target
      ? pxList.find((item) => item.id === target)
      : null;
    const bounds = parentPx ? { w: parentPx.w, h: parentPx.h } : panelSize;
    const min = target ? 8 : WINDOW_MARGIN;
    const size = {
      w: Math.max(80, Math.min(defaults.w, bounds.w - min * 2)),
      h: Math.max(60, Math.min(defaults.h, bounds.h - min * 2)),
      opacity: panelStyle.opacity,
      radius: panelStyle.radius,
    };
    const spot = freeSpot(
      pxList,
      target,
      size.w,
      size.h,
      bounds.w,
      bounds.h,
    );
    const id = `w-${Date.now()}`;
    const source: EditWindow = {
      id,
      title: `Oyna ${windows.length + 1}`,
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      opacity: size.opacity,
      radius: size.radius,
      parentId: target,
    };
    const item = fromPxRect(source, { ...size, ...spot }, bounds);
    commit([...windows, item]);
    setSelectedId(id);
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
    panelStyle,
    panelSelected,
    onSelect: (id: string) => {
      setSelectedId(id);
      setPanelSelected(false);
    },
    onActivate: (id: string) => {
      setSelectedId(id);
      setParentId(id);
      setPanelSelected(false);
    },
    onMove: moveWindow,
    onClearParent: () => {
      setParentId(null);
      setSelectedId(null);
      setPanelSelected(true);
    },
    onPanelSelect: () => setPanelSelected(true),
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
          collapsed={collapsed}
          panelStyle={panelStyle}
          panelSelected={panelSelected}
          onPanelStyle={changePanelStyle}
          onPanelSelect={() => setPanelSelected(true)}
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
          onSimpleStyle={simpleStyle}
          onUndo={undo}
          onRedo={redo}
        />
      )}
    </>
  );
}
