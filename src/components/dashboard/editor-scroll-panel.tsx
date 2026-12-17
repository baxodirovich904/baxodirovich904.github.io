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
}: {
  editor: EditorPanelProps;
  size: { w: number; h: number };
}) {
  const bottom = editor.windows
    .filter((item) => item.parentId === null && !item.pinned && !item.autoHeight)
    .reduce((max, item) => Math.max(max, (item.y + item.h) * size.h), 0);
  const contentH = bottom > size.h + 1 ? Math.ceil(bottom) + 16 : size.h;

  const layerProps = {
    windows: editor.windows,
    parentId: editor.parentId,
    selectedId: editor.selectedId,
    onSelect: editor.onSelect,
    onActivate: editor.onActivate,
    onMove: editor.onMove,
    onClearParent: editor.onClearParent,
    bounds: size,
    showTitles: editor.showTitles,
    readOnly: editor.readOnly,
    motion: editor.motion,
  };

  return (
    <>
      {/* Qotirilgan oynalar scroll qatlamidan tashqarida turadi. */}
      <EditorWindowsLayer {...layerProps} limitH={contentH} pinnedOnly />
      <ScrollArea className="absolute inset-0" barClassName="right-1.5">
        <div className="relative" style={{ height: contentH }}>
          <EditorWindowsLayer {...layerProps} limitH={contentH} />
        </div>
      </ScrollArea>
    </>
  );
}
