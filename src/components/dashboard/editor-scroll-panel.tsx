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
    .filter((item) => item.parentId === null)
    .reduce((max, item) => Math.max(max, (item.y + item.h) * size.h), 0);
  const contentH = bottom > size.h + 1 ? Math.ceil(bottom) + 16 : size.h;

  return (
    <ScrollArea className="absolute inset-0" barClassName="right-1.5">
      <div className="relative" style={{ height: contentH }}>
        <EditorWindowsLayer
          windows={editor.windows}
          parentId={editor.parentId}
          selectedId={editor.selectedId}
          onSelect={editor.onSelect}
          onActivate={editor.onActivate}
          onMove={editor.onMove}
          onClearParent={editor.onClearParent}
          bounds={size}
          limitH={contentH}
          showTitles={editor.showTitles}
          readOnly={editor.readOnly}
          motion={editor.motion}
        />
      </div>
    </ScrollArea>
  );
}
