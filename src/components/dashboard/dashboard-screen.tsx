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
  migrateRevenueWindows,
} from "@/components/dashboard/revenue-analysis";
import {
  CarriersProvider,
  carriersDefaultWindows,
  migrateCarriersWindows,
} from "@/components/dashboard/carriers";
import {
  RoutesProvider,
  routesDefaultWindows,
  migrateRoutesWindows,
} from "@/components/dashboard/routes";
import {
  DEFAULT_STYLE,
  WINDOW_MARGIN,
  WINDOW_RADIUS,
  freeSpot,
  fromPxRect,
  toPxRect,
  loadWindowsBySection,
  saveWindowsBySection,
  loadSectionMap,
  saveSectionMap,
  SAVED_KEY,
  DEFAULT_KEY,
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
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem("bm-sidebar-collapsed") === "1";
    } catch {
      return false;
    }
  });
  const [section, setSection] = useState(() => {
    try {
      return window.localStorage.getItem("bm-section") ?? "Bosh sahifa";
    } catch {
      return "Bosh sahifa";
    }
  });
  const [intro, setIntro] = useState(false);
  // Bo'lim almashganda oynalar animatsiyasi: eski oynalar yo'qoladi ("out"),
  // yangilari ketma-ket paydo bo'ladi ("stagger"), keyin "idle".
  const [motion, setMotion] = useState<"stagger" | "idle" | "out">("stagger");
  const [targetSection, setTargetSection] = useState<string | null>(null);
  const switchTimer = useRef<number | null>(null);

  const [localServer, setLocalServer] = useState(false);
  const [editing, setEditing] = useState(false);
  const [savedBySection, setSavedBySection] = useState<WindowsBySection>({});
  const [defaultBySection, setDefaultBySection] = useState<WindowsBySection>({});
  const [windowsBySection, setWindowsBySection] = useState<WindowsBySection>({});
  const windows = windowsBySection[section] ?? [];
  const lastCommit = useRef<{ key: string; at: number } | null>(null);
  const historyRef = useRef<Record<string, EditWindow[][]>>({});
  const historyIndexRef = useRef<Record<string, number>>({});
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
  const [isDesktop, setIsDesktop] = useState(true);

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

  // Faqat ko'rinib turgan panel oynalarni chizadi (ikki marta render bo'lmasin).
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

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
      setLocalServer(
        window.location.hostname === "localhost" ||
          window.location.hostname === "127.0.0.1",
      );
      const saved = loadWindowsBySection();
      if (saved["Tushum tahlili"]) {
        const migrated = migrateRevenueWindows(saved["Tushum tahlili"]);
        if (JSON.stringify(migrated) !== JSON.stringify(saved["Tushum tahlili"])) {
          saved["Tushum tahlili"] = migrated;
          saveWindowsBySection(saved);
        }
      }
      if (saved["Tashuvchilar"]) {
        const migrated = migrateCarriersWindows(saved["Tashuvchilar"]);
        if (JSON.stringify(migrated) !== JSON.stringify(saved["Tashuvchilar"])) {
          saved["Tashuvchilar"] = migrated;
          saveWindowsBySection(saved);
        }
      }
      if (saved["Yo'nalishlar"]) {
        const migrated = migrateRoutesWindows(saved["Yo'nalishlar"]);
        if (JSON.stringify(migrated) !== JSON.stringify(saved["Yo'nalishlar"])) {
          saved["Yo'nalishlar"] = migrated;
          saveWindowsBySection(saved);
        }
      }
      if (
        (section === "Tushum tahlili" ||
          section === "Tashuvchilar" ||
          section === "Yo'nalishlar") &&
        (!saved[section] || saved[section].length === 0)
      ) {
        // Faqat bo'sh bo'lsa standart joylashuv qo'yiladi; saqlangan
        // o'zgartirishlar hech qachon ustidan yozilmaydi.
        saved[section] =
          section === "Tushum tahlili"
            ? revenueDefaultWindows()
            : section === "Tashuvchilar"
              ? carriersDefaultWindows()
              : routesDefaultWindows();
      }
      setWindowsBySection(saved);
      setSavedBySection(loadSectionMap(SAVED_KEY));
      const storedDefaults = loadSectionMap(DEFAULT_KEY);
      Object.entries(saved).forEach(([key, list]) => {
        if (!storedDefaults[key] && list?.length) {
          storedDefaults[key] = list.map((item) => ({ ...item }));
        }
      });
      saveSectionMap(DEFAULT_KEY, storedDefaults);
      setDefaultBySection(storedDefaults);
      const initial = { [section]: [saved[section] ?? []] };
      historyRef.current = initial;
      historyIndexRef.current = { [section]: 0 };
      setHistoryMap(initial);
      setHistoryIndexMap({ [section]: 0 });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [section]);

  useEffect(() => {
    try {
      window.localStorage.setItem("bm-section", section);
      window.localStorage.setItem("bm-sidebar-collapsed", collapsed ? "1" : "0");
    } catch {
      // Storage can be unavailable.
    }
  }, [section, collapsed]);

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
    const count = windows.filter((item) => !item.parentId).length;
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

  const commit = (next: EditWindow[], key?: string) => {
    const map = { ...windowsBySection, [section]: next };
    setWindowsBySection(map);
    saveWindowsBySection(map);
    const current = historyRef.current[section] ?? [windows];
    const index = historyIndexRef.current[section] ?? 0;
    const now = Date.now();
    const coalesce =
      key &&
      lastCommit.current &&
      lastCommit.current.key === `${section}:${key}` &&
      now - lastCommit.current.at < 1200 &&
      index > 0;
    const nextHistory = coalesce
      ? (() => {
          const replaced = [...current];
          replaced[index] = next;
          return { ...historyRef.current, [section]: replaced };
        })()
      : {
          ...historyRef.current,
          [section]: [...current.slice(0, index + 1), next],
        };
    if (!coalesce) {
      historyIndexRef.current = {
        ...historyIndexRef.current,
        [section]: index + 1,
      };
      setHistoryIndexMap(historyIndexRef.current);
    }
    historyRef.current = nextHistory;
    setHistoryMap(nextHistory);
    lastCommit.current = key ? { key: `${section}:${key}`, at: now } : null;
  };

  const handleSave = () => {
    const current = windows.map((item) => ({ ...item }));
    const map = { ...savedBySection, [section]: current };
    setSavedBySection(map);
    saveSectionMap(SAVED_KEY, map);
    const defaults = { ...defaultBySection, [section]: current };
    setDefaultBySection(defaults);
    saveSectionMap(DEFAULT_KEY, defaults);
  };

  const handleReset = () => {
    const original =
      defaultBySection[section] ??
      (section === "Tushum tahlili" ? revenueDefaultWindows() : []);
    const restored =
      section === "Tushum tahlili"
        ? migrateRevenueWindows(original)
        : original;
    const map = { ...windowsBySection, [section]: restored };
    setWindowsBySection(map);
    saveWindowsBySection(map);
    historyRef.current = { ...historyRef.current, [section]: [restored] };
    historyIndexRef.current = { ...historyIndexRef.current, [section]: 0 };
    setHistoryMap(historyRef.current);
    setHistoryIndexMap(historyIndexRef.current);
    lastCommit.current = null;
    setSelectedId(null);
    setParentId(null);
  };

  const duplicateWindow = () => {
    if (!editing) {
      return;
    }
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
    const index = historyIndexRef.current[section] ?? 0;
    if (index === 0) {
      return;
    }
    const next = (historyRef.current[section] ?? [windows])[index - 1];
    const indices = { ...historyIndexRef.current, [section]: index - 1 };
    historyIndexRef.current = indices;
    lastCommit.current = null;
    setHistoryIndexMap(indices);
    setWindowsBySection({ ...windowsBySection, [section]: next });
    saveWindowsBySection({ ...windowsBySection, [section]: next });
    setSelectedId(null);
    setParentId(null);
  };

  const redo = () => {
    const list = historyRef.current[section] ?? [windows];
    const index = historyIndexRef.current[section] ?? 0;
    if (index >= list.length - 1) {
      return;
    }
    const next = list[index + 1];
    const indices = { ...historyIndexRef.current, [section]: index + 1 };
    historyIndexRef.current = indices;
    lastCommit.current = null;
    setHistoryIndexMap(indices);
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

  // Turgan oynalar hech qachon siljimaydi: harakatlanayotgan yoki
  // o'lchami o'zgarayotgan oyna qo'shni oynaning chegarasida to'xtaydi.
  const neighbours = (list: EditWindow[], item: EditWindow) =>
    list.filter(
      (other) => other.id !== item.id && other.parentId === item.parentId,
    );

  const stopBefore = (
    list: EditWindow[],
    item: EditWindow,
    original: EditWindow,
    desiredX: number,
    desiredY: number,
  ) => {
    const others = neighbours(list, item);
    const row = others.filter(
      (o) => o.y < original.y + item.h && o.y + o.h > original.y,
    );
    const dx = desiredX - original.x;
    const dy = desiredY - original.y;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (dx > 0) {
        const blockers = row.filter((o) => o.x + o.w > original.x + item.w - 1);
        if (blockers.length) {
          desiredX = Math.min(desiredX, ...blockers.map((o) => o.x - item.w));
        }
      } else if (dx < 0) {
        const blockers = row.filter((o) => o.x < original.x + 1);
        if (blockers.length) {
          desiredX = Math.max(desiredX, ...blockers.map((o) => o.x + o.w));
        }
      }
    } else {
      const col = others.filter(
        (o) => o.x < original.x + item.w && o.x + o.w > original.x,
      );
      if (dy > 0) {
        const blockers = col.filter((o) => o.y + o.h > original.y + item.h - 1);
        if (blockers.length) {
          desiredY = Math.min(desiredY, ...blockers.map((o) => o.y - item.h));
        }
      } else if (dy < 0) {
        const blockers = col.filter((o) => o.y < original.y + 1);
        if (blockers.length) {
          desiredY = Math.max(desiredY, ...blockers.map((o) => o.y + o.h));
        }
      }
    }
    return { x: desiredX, y: desiredY };
  };

  const limitSize = (
    list: EditWindow[],
    item: EditWindow,
    dimension: "w" | "h",
    value: number,
  ) => {
    const blockers = neighbours(list, item).filter((o) => {
      if (dimension === "w") {
        return (
          o.x > item.x &&
          o.y < item.y + item.h &&
          o.y + o.h > item.y
        );
      }
      return o.y > item.y && o.x < item.x + item.w && o.x + o.w > item.x;
    });
    if (!blockers.length) return value;
    return Math.max(
      40,
      Math.min(value, ...blockers.map((o) => (dimension === "w" ? o.x - item.x : o.y - item.y))),
    );
  };

  const moveWindow = (id: string, x: number, y: number) => {
    if (!editing) {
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
    const original = pxList.find((item) => item.id === id);
    const target = mapped.find((item) => item.id === id);
    if (original && target) {
      const stopped = stopBefore(mapped, target, original, target.x, target.y);
      target.x = stopped.x;
      target.y = stopped.y;
    }
    const next = fromPxList(mapped);
    if (JSON.stringify(next) !== JSON.stringify(windows)) {
      commit(next, `move:${id}`);
    }
  };

  const simpleStyle = (id: string, key: "opacity" | "radius", value: number) => {
    if (!editing) {
      return;
    }
    const next = windows.map((item) =>
      item.id === id ? { ...item, [key]: value } : item,
    );
    if (JSON.stringify(next) !== JSON.stringify(windows)) {
      commit(next, `style:${id}:${key}`);
    }
  };

  const styleWindow = (id: string, key: StyleKey, value: number) => {
    if (!editing) {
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
    const sized = mapped.find((item) => item.id === id);
    if (sized && (key === "w" || key === "h")) {
      sized[key] = limitSize(mapped, sized, key, sized[key]);
    }
    const next = fromPxList(mapped);
    if (JSON.stringify(next) !== JSON.stringify(windows)) {
      commit(next, `style:${id}:${key}`);
    }
  };

  const addWindow = () => {
    if (!editing) {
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
    if (!editing || !selectedId) {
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
    showTitles: localServer,
    readOnly: !editing,
    motion,
  };

  return (
    <RevenueProvider>
      <CarriersProvider>
        <RoutesProvider>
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

      <MainPanel collapsed={collapsed} active={isDesktop} {...editorProps} />

      <MobileMainPanel active={!isDesktop} {...editorProps} />

      <MobileDock
        session={session}
        activeSection={targetSection ?? section}
        onSelect={selectSection}
        onLogout={() => {
          clearSession();
          router.push("/");
        }}
      />

      <LayoutEditor
        windows={windows}
        selectedId={selectedId}
        parentId={parentId}
        panelSize={panelSize}
        onEditingChange={setEditing}
        defaults={defaults}
        onDefaults={setDefaults}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        onAdd={addWindow}
        onDuplicate={duplicateWindow}
        onSave={handleSave}
        onReset={handleReset}
        onRemove={removeWindow}
        onStyle={styleWindow}
        onSimpleStyle={simpleStyle}
        onUndo={undo}
        onRedo={redo}
      />
        </RoutesProvider>
      </CarriersProvider>
    </RevenueProvider>
  );
}
