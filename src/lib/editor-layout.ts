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
export const WINDOW_MARGIN = 16;

export const DEFAULT_STYLE = {
  w: 260,
  h: 150,
  opacity: 0.09,
  radius: 22,
};

export function loadWindows(): EditWindow[] {
  try {
    const raw = window.localStorage.getItem(EDITOR_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as EditWindow[];
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.map((item) => ({ ...item, parentId: item.parentId ?? null }));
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

  for (let y = minY; y <= limitH - h; y += step) {
    for (let x = minX; x <= limitW - w; x += step) {
      const candidate = { x, y, w, h };
      if (!siblings.some((item) => collides(candidate, item))) {
        return { x, y };
      }
    }
  }
  return { x: minX, y: minY };
}
