export type EditWindow = {
  id: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  opacity: number;
  radius: number;
};

export const EDITOR_KEY = "bm-editor-windows";

export const DEFAULT_STYLE = {
  w: 260,
  h: 150,
  opacity: 0.12,
  radius: 22,
};

export function loadWindows(): EditWindow[] {
  try {
    const raw = window.localStorage.getItem(EDITOR_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as EditWindow[];
    return Array.isArray(parsed) ? parsed : [];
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
