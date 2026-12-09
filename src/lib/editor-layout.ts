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
  /** Distance from the panel's right edge, in pixels. Keeps that edge fixed. */
  right?: number;
};

export const EDITOR_KEY = "bm-editor-windows";
export const WINDOW_MARGIN = 16;
export const REFERENCE_PANEL = { w: 1100, h: 860 };

export const DEFAULT_STYLE = {
  w: 260,
  h: 150,
  opacity: 0.09,
  radius: 28,
};

export type WindowsBySection = Record<string, EditWindow[]>;

function normalizeList(list: EditWindow[]): EditWindow[] {
  // Drop the old default section windows saved by earlier deployments.
  return list
    .filter((item) => !String(item.id).startsWith("section-"))
    .map((item) => {
      const legacy = item.w <= 1 && item.h <= 1;
      const x = legacy ? item.x * REFERENCE_PANEL.w : item.x;
      const y = legacy ? item.y * REFERENCE_PANEL.h : item.y;
      const w = legacy
        ? Math.max(80, item.w * REFERENCE_PANEL.w)
        : Math.max(80, item.w);
      const h = legacy
        ? Math.max(60, item.h * REFERENCE_PANEL.h)
        : Math.max(60, item.h);
      return {
        ...item,
        x,
        y,
        w,
        h,
        parentId: item.parentId ?? null,
        right:
          typeof item.right === "number"
            ? item.right
            : Math.max(0, REFERENCE_PANEL.w - x - w),
      };
    });
}

export function loadWindowsBySection(): WindowsBySection {
  try {
    const raw = window.localStorage.getItem(EDITOR_KEY);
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

export function saveWindowsBySection(map: WindowsBySection) {
  try {
    window.localStorage.setItem(EDITOR_KEY, JSON.stringify(map));
  } catch {
    // Storage can be unavailable.
  }
}

export function toPxRect(
  item: Pick<EditWindow, "x" | "y" | "w" | "h" | "right">,
  bounds: { w: number; h: number },
) {
  return {
    x:
      typeof item.right === "number"
        ? bounds.w - item.right - item.w
        : item.x,
    y: item.y,
    w: item.w,
    h: item.h,
  };
}

export function fromPxRect(
  item: EditWindow,
  rect: { x: number; y: number; w: number; h: number },
  bounds: { w: number; h: number },
): EditWindow {
  return {
    ...item,
    x: rect.x,
    y: rect.y,
    w: rect.w,
    h: rect.h,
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
