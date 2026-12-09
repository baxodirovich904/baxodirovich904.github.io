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
};

export const EDITOR_KEY = "bm-editor-windows";
export const PANEL_KEY = "bm-panel-style";
export const WINDOW_MARGIN = 16;

export const DEFAULT_PANEL_STYLE = {
  opacity: 0.09,
  radius: 28,
  w: 1,
  h: 1,
};

export type PanelStyle = typeof DEFAULT_PANEL_STYLE;

export function loadPanelStyle(): PanelStyle {
  try {
    const raw = window.localStorage.getItem(PANEL_KEY);
    if (!raw) {
      return { ...DEFAULT_PANEL_STYLE };
    }
    const parsed = JSON.parse(raw) as Partial<PanelStyle>;
    return {
      opacity:
        typeof parsed.opacity === "number"
          ? Math.max(0.02, Math.min(0.3, parsed.opacity))
          : DEFAULT_PANEL_STYLE.opacity,
      radius:
        typeof parsed.radius === "number"
          ? Math.max(6, Math.min(40, parsed.radius))
          : DEFAULT_PANEL_STYLE.radius,
      w: typeof parsed.w === "number" ? Math.max(0.2, Math.min(1, parsed.w)) : 1,
      h: typeof parsed.h === "number" ? Math.max(0.2, Math.min(1, parsed.h)) : 1,
    };
  } catch {
    return { ...DEFAULT_PANEL_STYLE };
  }
}

export function savePanelStyle(style: PanelStyle) {
  try {
    window.localStorage.setItem(PANEL_KEY, JSON.stringify(style));
  } catch {
    // Storage can be unavailable.
  }
}
export const REFERENCE_PANEL = { w: 1100, h: 860 };

export const DEFAULT_STYLE = {
  w: 260,
  h: 150,
  opacity: 0.09,
  radius: 28,
};

export function loadWindows(): EditWindow[] {
  try {
    const raw = window.localStorage.getItem(EDITOR_KEY);
    if (!raw) {
      return [];
    }
    const stored = JSON.parse(raw) as EditWindow[];
    if (!Array.isArray(stored)) {
      return [];
    }
    // Drop the old default section windows saved by earlier deployments.
    const parsed = stored.filter((item) => !String(item.id).startsWith("section-"));
    return parsed.map((item) => {
      const normalized =
        item.w > 1 || item.h > 1
          ? {
              x: item.x / REFERENCE_PANEL.w,
              y: item.y / REFERENCE_PANEL.h,
              w: Math.max(80, item.w) / REFERENCE_PANEL.w,
              h: Math.max(60, item.h) / REFERENCE_PANEL.h,
            }
          : item;
      return {
        ...item,
        ...normalized,
        parentId: item.parentId ?? null,
      };
    });
  } catch {
    return [];
  }
}

export function saveWindows(windows: EditWindow[]) {
  try {
    window.localStorage.setItem(EDITOR_KEY, JSON.stringify(windows));
  } catch {
    // Storage can be unavailable.
  }
}

export function toPxRect(
  item: Pick<EditWindow, "x" | "y" | "w" | "h">,
  bounds: { w: number; h: number },
) {
  return {
    x: item.x * bounds.w,
    y: item.y * bounds.h,
    w: item.w * bounds.w,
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
    x: bounds.w > 0 ? rect.x / bounds.w : 0,
    y: bounds.h > 0 ? rect.y / bounds.h : 0,
    w: bounds.w > 0 ? rect.w / bounds.w : 0.2,
    h: bounds.h > 0 ? rect.h / bounds.h : 0.2,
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
