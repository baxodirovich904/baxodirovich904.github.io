"use client";

import { EditorWindowsLayer } from "@/components/dashboard/editor-windows";
import type { EditorPanelProps } from "@/components/dashboard/main-panel";
import { ScrollArea } from "@/components/ui/scroll-area";

/**
 * Oynalar joylashgan asosiy maydon. Oyna balandligi kattalashsa, sahifa
 * pastga cho'ziladi va scroll-bar paydo bo'ladi.
 */
export function EditorScrollPanel({
  editor,
  size,
  minWidth = 0,
  compact = false,
}: {
  editor: EditorPanelProps;
  size: { w: number; h: number };
  /** Maydonning eng kam kengligi: tor ekranda gorizontal scroll beradi. */
  minWidth?: number;
  /** Tor ekran rejimi: oynalar ustma-ust joylashadi. */
  compact?: boolean;
}) {
  const bounds = { w: Math.max(size.w, minWidth), h: size.h };
  const bottom = editor.windows
    .filter((item) => item.parentId === null && !item.pinned && !item.autoHeight)
    .reduce((max, item) => Math.max(max, (item.y + item.h) * bounds.h), 0);
  const contentH = bottom > bounds.h + 1 ? Math.ceil(bottom) + 16 : bounds.h;

  const layerProps = {
    windows: editor.windows,
    parentId: editor.parentId,
    selectedId: editor.selectedId,
    onSelect: editor.onSelect,
    onActivate: editor.onActivate,
    onMove: editor.onMove,
    onClearParent: editor.onClearParent,
    bounds,
    showTitles: editor.showTitles,
    readOnly: editor.readOnly,
    motion: editor.motion,
  };

  if (compact) {
    return (
      <ScrollArea className="absolute inset-0" barClassName="right-1.5">
        <EditorWindowsLayer {...layerProps} limitH={contentH} compact />
      </ScrollArea>
    );
  }

  return (
    <>
      {/* Qotirilgan oynalar scroll qatlamidan tashqarida turadi. */}
      <EditorWindowsLayer {...layerProps} limitH={contentH} pinnedOnly />
      <ScrollArea className="absolute inset-0" barClassName="right-1.5">
        <div
          className="relative w-full"
          style={{ height: contentH, minWidth: minWidth || undefined }}
        >
          <EditorWindowsLayer {...layerProps} limitH={contentH} />
        </div>
      </ScrollArea>
    </>
  );
}
