"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/dashboard/sidebar";
import { MainPanel } from "@/components/dashboard/main-panel";
import { IntroCurtain } from "@/components/intro-curtain";
import { LoadingLabel } from "@/components/loading-label";
import { MobileDock } from "@/components/dashboard/mobile-dock";
import { MobileMainPanel } from "@/components/dashboard/mobile-main-panel";
import { LayoutEditor } from "@/components/dashboard/layout-editor";
import {
  RevenueProvider,
  revenueDefaultWindows,
} from "@/components/dashboard/revenue-analysis";
import {
  DEFAULT_STYLE,
  WINDOW_MARGIN,
  WINDOW_RADIUS,
  collides,
  freeSpot,
  fromPxRect,
  toPxRect,
  loadWindowsBySection,
  saveWindowsBySection,
  loadSectionMap,
  saveSectionMap,
  SAVED_KEY,
  CONFIRMED_KEY,
  MODE_KEY,
  type EditWindow,
  type WindowsBySection,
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
  // Bo'lim almashganda oynalar animatsiyasi: eski oynalar yo'qoladi ("out"),
  // yangilari ketma-ket paydo bo'ladi ("stagger"), keyin "idle".
  const [motion, setMotion] = useState<"stagger" | "idle" | "out">("stagger");
  const [targetSection, setTargetSection] = useState<string | null>(null);
  const switchTimer = useRef<number | null>(null);

  const [editorVisible, setEditorVisible] = useState(false);
  const [mode, setMode] = useState<"edit" | "view">("edit");
  const [savedBySection, setSavedBySection] = useState<WindowsBySection>({});
  const [confirmedBySection, setConfirmedBySection] =
    useState<WindowsBySection>({});
  const [windowsBySection, setWindowsBySection] = useState<WindowsBySection>({});
  const activeWindows =
    mode === "view"
      ? confirmedBySection[section] ?? []
      : windowsBySection[section] ?? [];
  const windows = activeWindows;
  const savedIds = new Set(
    (savedBySection[section] ?? []).map((item) => item.id),
  );
  const [historyMap, setHistoryMap] = useState<
    Record<string, EditWindow[][]>
  >({});
  const [historyIndexMap, setHistoryIndexMap] = useState<Record<string, number>>(
    {},
  );
  const history = historyMap[section] ?? [windows];
  const historyIndex = historyIndexMap[section] ?? 0;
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
      const saved = loadWindowsBySection();
      if (section === "Tushum tahlili" && !(section in saved)) {
        saved[section] = revenueDefaultWindows();
      }
      setWindowsBySection(saved);
      setSavedBySection(loadSectionMap(SAVED_KEY));
      setConfirmedBySection(loadSectionMap(CONFIRMED_KEY));
      setMode(
        window.localStorage.getItem(MODE_KEY) === "view" ? "view" : "edit",
      );
      setHistoryMap({ [section]: [saved[section] ?? []] });
      setHistoryIndexMap({ [section]: 0 });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [section]);

  useEffect(() => {
    if (motion !== "stagger") {
      return;
    }
    const timer = window.setTimeout(() => setMotion("idle"), 1200);
    return () => window.clearTimeout(timer);
  }, [motion]);

  useEffect(
    () => () => {
      if (switchTimer.current !== null) {
        window.clearTimeout(switchTimer.current);
      }
    },
    [],
  );

  const selectSection = (next: string) => {
    if (next === (targetSection ?? section)) {
      return;
    }
    if (switchTimer.current !== null) {
      window.clearTimeout(switchTimer.current);
      switchTimer.current = null;
    }
    setSelectedId(null);
    setParentId(null);
    const count = activeWindows.filter((item) => !item.parentId).length;
    if (count === 0 || next === section) {
      setSection(next);
      setTargetSection(null);
      setMotion("stagger");
      return;
    }
    setTargetSection(next);
    setMotion("out");
    const wait = 340 + Math.min(count - 1, 8) * 35 + 40;
    switchTimer.current = window.setTimeout(() => {
      switchTimer.current = null;
      setSection(next);
      setTargetSection(null);
      setMotion("stagger");
    }, wait);
  };

  // Asosiy maydon balandligi: oynalar pastga cho'zilganda sahifa ham cho'ziladi.
  const topExtent = (pxList: EditWindow[]) =>
    pxList
      .filter((item) => !item.parentId)
      .reduce((max, item) => Math.max(max, item.y + item.h), panelSize.h);

  const commit = (next: EditWindow[]) => {
    const map = { ...windowsBySection, [section]: next };
    setWindowsBySection(map);
    saveWindowsBySection(map);
    const current = historyMap[section] ?? [windows];
    const index = historyIndexMap[section] ?? 0;
    setHistoryMap({
      ...historyMap,
      [section]: [...current.slice(0, index + 1), next],
    });
    setHistoryIndexMap({ ...historyIndexMap, [section]: index + 1 });
  };

  const changeMode = (next: "edit" | "view") => {
    setMode(next);
    try {
      window.localStorage.setItem(MODE_KEY, next);
    } catch {
      // Storage can be unavailable.
    }
  };

  const handleSave = () => {
    const map = {
      ...savedBySection,
      [section]: windows.map((item) => ({ ...item })),
    };
    setSavedBySection(map);
    saveSectionMap(SAVED_KEY, map);
  };

  const handleConfirm = () => {
    const saved = savedBySection[section] ?? [];
    const confirmedMap = {
      ...confirmedBySection,
      [section]: saved.map((item) => ({ ...item })),
    };
    setConfirmedBySection(confirmedMap);
    saveSectionMap(CONFIRMED_KEY, confirmedMap);
    const draft = { ...windowsBySection, [section]: [] };
    setWindowsBySection(draft);
    saveWindowsBySection(draft);
    setSelectedId(null);
    setParentId(null);
    changeMode("view");
  };

  const handleEdit = () => {
    const confirmed = confirmedBySection[section] ?? [];
    const draft = {
      ...windowsBySection,
      [section]: confirmed.map((item) => ({ ...item })),
    };
    setWindowsBySection(draft);
    saveWindowsBySection(draft);
    const savedMap = {
      ...savedBySection,
      [section]: confirmed.map((item) => ({ ...item })),
    };
    setSavedBySection(savedMap);
    saveSectionMap(SAVED_KEY, savedMap);
    setHistoryMap({ ...historyMap, [section]: [draft[section]] });
    setHistoryIndexMap({ ...historyIndexMap, [section]: 0 });
    changeMode("edit");
  };

  const duplicateWindow = () => {
    const source = windows.find((item) => item.id === selectedId);
    if (!source) {
      return;
    }
    const id = `w-${Date.now()}-${windows.length}`;
    const copy: EditWindow = {
      ...source,
      id,
      title: `${source.title} nusxasi`,
      x: source.x + 24,
      y: source.y + 24,
    };
    commit([...windows, copy]);
    setSelectedId(copy.id);
  };

  const undo = () => {
    if (historyIndex === 0) {
      return;
    }
    const next = history[historyIndex - 1];
    setHistoryIndexMap({ ...historyIndexMap, [section]: historyIndex - 1 });
    setWindowsBySection({ ...windowsBySection, [section]: next });
    saveWindowsBySection({ ...windowsBySection, [section]: next });
    setSelectedId(null);
    setParentId(null);
  };

  const redo = () => {
    if (historyIndex >= history.length - 1) {
      return;
    }
    const next = history[historyIndex + 1];
    setHistoryIndexMap({ ...historyIndexMap, [section]: historyIndex + 1 });
    setWindowsBySection({ ...windowsBySection, [section]: next });
    saveWindowsBySection({ ...windowsBySection, [section]: next });
    setSelectedId(null);
    setParentId(null);
  };

  // Left/right offsets are in pixels like the panel's own sides: the left
  // follows the sidebar, the right stays put and the window widens with it.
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
    const extent = topExtent(result);

    result
      .filter(
        (item) =>
          item.parentId === changed.parentId &&
          item.id !== changedId &&
          !savedIds.has(item.id),
      )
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
          parentPx ? bounds.h : extent + other.h + 24,
        );
        other.x = spot.x;
        other.y = spot.y;
      });

    result
      .filter((item) => item.parentId === changedId && !savedIds.has(item.id))
      .forEach((child) => {
        child.w = Math.min(child.w, changed.w - 16);
        child.h = Math.min(child.h, changed.h - 16);
        child.x = Math.max(8, Math.min(changed.w - child.w - 8, child.x));
        child.y = Math.max(8, Math.min(changed.h - child.h - 8, child.y));
      });

    return result;
  };

  const moveWindow = (id: string, x: number, y: number) => {
    if (mode === "view") {
      return;
    }
    const pxList = toPxList();
    const mapped = pxList.map((item) => {
      if (item.id !== id) {
        return item;
      }
      const parentPx = item.parentId
        ? pxList.find((entry) => entry.id === item.parentId)
        : null;
      const bounds = parentPx
        ? { w: parentPx.w, h: parentPx.h }
        : { w: panelSize.w, h: topExtent(pxList) };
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
    if (mode === "view") {
      return;
    }
    const next = windows.map((item) =>
      item.id === id ? { ...item, [key]: value } : item,
    );
    if (JSON.stringify(next) !== JSON.stringify(windows)) {
      commit(next);
    }
  };

  const styleWindow = (id: string, key: StyleKey, value: number) => {
    if (mode === "view") {
      return;
    }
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
        // Asosiy maydondagi oyna balandligi cheklanmaydi: sahifa pastga cho'ziladi.
        const maxH = parentPx ? bounds.h - min * 2 : panelSize.h * 8;
        candidate.h = Math.max(60, Math.min(maxH, value));
      }
      candidate.x = Math.max(min, Math.min(bounds.w - candidate.w - min, candidate.x));
      candidate.y = parentPx
        ? Math.max(min, Math.min(bounds.h - candidate.h - min, candidate.y))
        : Math.max(min, candidate.y);
      return candidate;
    });
    const next = fromPxList(resolveCollisions(mapped, id));
    if (JSON.stringify(next) !== JSON.stringify(windows)) {
      commit(next);
    }
  };

  const addWindow = () => {
    if (mode === "view") {
      return;
    }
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
      opacity: defaults.opacity,
      // Yangi oynaning burchagi doim chap menyu bilan bir xil.
      radius: WINDOW_RADIUS,
    };
    const spot = freeSpot(
      pxList,
      target,
      size.w,
      size.h,
      bounds.w,
      target ? bounds.h : topExtent(pxList) + size.h + 24,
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
    if (mode === "view" || !selectedId) {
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
    showTitles: editorVisible,
    readOnly: mode === "view" || !editorVisible,
    motion,
  };

  return (
    <RevenueProvider>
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
        activeSection={targetSection ?? section}
        onSelect={selectSection}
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
        activeSection={targetSection ?? section}
        onSelect={selectSection}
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
          mode={mode}
          defaults={defaults}
          onDefaults={setDefaults}
          canUndo={historyIndex > 0}
          canRedo={historyIndex < history.length - 1}
          onAdd={addWindow}
          onDuplicate={duplicateWindow}
          onSave={handleSave}
          onConfirm={handleConfirm}
          onEdit={handleEdit}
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
    </RevenueProvider>
  );
}
