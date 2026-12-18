export type EditWindow = {
  id: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  opacity: number;
  radius: number;
  parentId: string | null;
  /** Pixels from the panel's right edge, like the panel's own right side. */
  right?: number;
  /** Saqlash formati: 2 — y va h panel balandligiga nisbatan ulush (1 dan katta bo'lishi mumkin). */
  v?: number;
  /** Bo'lim ichidagi maxsus boshqaruv elementi (tushum tahlili kabi). */
  widget?: string;
  /** Oyna sahifa bilan birga aylanmaydi (yuqorida qotib turadi). */
  pinned?: boolean;
  /** Balandlik mazmun bo'yicha (jadval o'lchamiga moslashadi). */
  autoHeight?: boolean;
  /** Chapga bog'langan oyna: kengligi piksel, o'ng qirraga bog'lanmaydi. */
  fixedLeft?: boolean;
};

export const EDITOR_KEY = "bm-editor-windows";
export const WINDOW_MARGIN = 0;
export const REFERENCE_PANEL = { w: 1100, h: 860 };

/** Chap menyu (sidebar, mobile dock) va yangi oynalar uchun yagona burchak radiusi. */
export const WINDOW_RADIUS = 28;

export const DEFAULT_STYLE = {
  w: 260,
  h: 150,
  opacity: 0.09,
  radius: WINDOW_RADIUS,
};

export type WindowsBySection = Record<string, EditWindow[]>;
export const SAVED_KEY = "bm-editor-saved";
export const DEFAULT_KEY = "bm-editor-default";
export const CONFIRMED_KEY = "bm-editor-confirmed";
export const MODE_KEY = "bm-editor-mode";

function normalizeList(list: EditWindow[]): EditWindow[] {
  // Drop the old default section windows saved by earlier deployments.
  return list
    .filter((item) => !String(item.id).startsWith("section-"))
    .map((item) => {
      // Joriy format (v: 2) — qiymatlar o'zgarishsiz qoladi. Oldin h ni
      // qayta yuklashda 60 ga almashtirib yuborish oyna pastini cho'zib yuborar edi.
      if (item.v === 2) {
        return { ...item, parentId: item.parentId ?? null };
      }
      const anchored = typeof item.right === "number";
      const x = anchored ? item.x : item.x * REFERENCE_PANEL.w;
      // Eski formatlar: y/h piksel bilan saqlangan bo'lishi mumkin (1 dan katta).
      const y = item.y > 1 ? item.y / REFERENCE_PANEL.h : item.y;
      const w = anchored
        ? item.w
        : Math.max(80, item.w * REFERENCE_PANEL.w);
      const h = item.h > 1 ? item.h / REFERENCE_PANEL.h : item.h;
      return {
        ...item,
        x,
        y,
        w,
        h,
        v: 2,
        parentId: item.parentId ?? null,
        right:
          typeof item.right === "number"
            ? item.right
            : Math.max(0, REFERENCE_PANEL.w - x - w),
      };
    });
}

export function loadSectionMap(key: string): WindowsBySection {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw) as EditWindow[] | WindowsBySection;
    if (Array.isArray(parsed)) {
      return parsed.length ? { "Bosh sahifa": normalizeList(parsed) } : {};
    }
    if (parsed && typeof parsed === "object") {
      const result: WindowsBySection = {};
      Object.entries(parsed).forEach(([section, list]) => {
        if (Array.isArray(list)) {
          result[section] = normalizeList(list as EditWindow[]);
        }
      });
      return result;
    }
  } catch {
    // Storage can be unavailable or corrupt.
  }
  return {};
}

export function saveSectionMap(key: string, map: WindowsBySection) {
  try {
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Storage can be unavailable.
  }
}

export function loadWindowsBySection() {
  return loadSectionMap(EDITOR_KEY);
}

export function saveWindowsBySection(map: WindowsBySection) {
  saveSectionMap(EDITOR_KEY, map);
}

/** O'ng qirrasi ekran chetiga yopishgan oyna (right kichik). */
export const GLUED_GAP = 24;

export function isGluedRight(item: Pick<EditWindow, "right">) {
  return typeof item.right === "number" && item.right <= GLUED_GAP;
}

export function toPxRect(
  item: Pick<EditWindow, "x" | "y" | "w" | "h" | "right" | "fixedLeft">,
  bounds: { w: number; h: number },
) {
  if (item.fixedLeft) {
    if (isGluedRight(item)) {
      // Ekranning o'ng qirrasiga yopishgan oyna: o'ng qirra qat'iy turadi.
      // Panel tor bo'lsa, oyna ekrandan chiqib ketmasligi uchun chapga suriladi.
      const x =
        item.x > bounds.w - 40
          ? Math.max(0, bounds.w - Math.max(40, Math.min(item.w, bounds.w)))
          : item.x;
      return {
        x,
        y: item.y * bounds.h,
        w: Math.max(40, bounds.w - x - (item.right ?? 0)),
        h: item.h * bounds.h,
      };
    }
    const x = Math.max(0, Math.min(item.x, Math.max(0, bounds.w - 48)));
    return {
      x,
      y: item.y * bounds.h,
      w: Math.max(40, Math.min(item.w, bounds.w - x - 8)),
      h: item.h * bounds.h,
    };
  }
  const right = item.right ?? 0;
  const x = Math.min(item.x, Math.max(0, bounds.w - right - 40));
  return {
    x,
    y: item.y * bounds.h,
    w: Math.max(40, bounds.w - x - right),
    h: item.h * bounds.h,
  };
}

export function fromPxRect(
  item: EditWindow,
  rect: { x: number; y: number; w: number; h: number },
  bounds: { w: number; h: number },
): EditWindow {
  return {
    ...item,
    v: 2,
    x: rect.x,
    y: bounds.h > 0 ? rect.y / bounds.h : 0,
    w: rect.w,
    h: bounds.h > 0 ? rect.h / bounds.h : 0.2,
    right: bounds.w - rect.x - rect.w,
  };
}

export function collides(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
) {
  const gap = 4;
  return (
    a.x < b.x + b.w + gap &&
    a.x + a.w + gap > b.x &&
    a.y < b.y + b.h + gap &&
    a.y + a.h + gap > b.y
  );
}

export function freeSpot(
  windows: EditWindow[],
  parentId: string | null,
  w: number,
  h: number,
  maxW: number,
  maxH: number,
) {
  const siblings = windows.filter((item) => item.parentId === parentId);
  const minX = parentId ? 8 : WINDOW_MARGIN;
  const minY = parentId ? 8 : WINDOW_MARGIN;
  const limitW = Math.max(minX + 40, maxW - minX);
  const limitH = Math.max(minY + 40, maxH - minY);
  const step = 24;

  let best = { x: minX, y: minY };
  let bestScore = Number.POSITIVE_INFINITY;

  for (let y = minY; y <= Math.max(minY, limitH - h); y += step) {
    for (let x = minX; x <= Math.max(minX, limitW - w); x += step) {
      const candidate = { x, y, w, h };
      if (!siblings.some((item) => collides(candidate, item))) {
        return { x, y };
      }
      const score = siblings.reduce((total, item) => {
        if (!collides(candidate, item)) {
          return total;
        }
        const overlapX = Math.min(candidate.x + candidate.w, item.x + item.w) - Math.max(candidate.x, item.x);
        const overlapY = Math.min(candidate.y + candidate.h, item.y + item.h) - Math.max(candidate.y, item.y);
        return total + Math.max(0, overlapX) * Math.max(0, overlapY);
      }, 0);
      if (score < bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  return best;
}
