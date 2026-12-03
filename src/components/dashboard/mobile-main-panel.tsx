"use client";

import { useEffect, useRef, useState } from "react";
import { EditorWindowsLayer } from "@/components/dashboard/editor-windows";
import type { EditorPanelProps } from "@/components/dashboard/main-panel";

export function MobileMainPanel(editor: EditorPanelProps) {
  const panelRef = useRef<HTMLElement>(null);
  const [size, setSize] = useState({ w: 390, h: 700 });
  const { onPanelSize } = editor;

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) {
      return;
    }
    const report = () => {
      const next = { w: panel.clientWidth, h: panel.clientHeight };
      if (next.w > 0 && next.h > 0) {
        setSize(next);
        onPanelSize(next);
      }
    };
    report();
    const observer = new ResizeObserver(report);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [onPanelSize]);

  return (
    <section
      ref={panelRef}
      aria-label="Asosiy oyna"
      className="dashboard-surface fixed left-3 right-3 top-3 z-40 overflow-hidden rounded-[28px] bg-white/[0.09] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.95)] backdrop-blur-2xl lg:hidden"
      style={{ bottom: "calc(var(--dock-height, 60px) + 24px)" }}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.07] via-transparent to-black/25" />
      <EditorWindowsLayer
        windows={editor.windows}
        parentId={editor.parentId}
        selectedId={editor.selectedId}
        onSelect={editor.onSelect}
        onActivate={editor.onActivate}
        onMove={editor.onMove}
        onClearParent={editor.onClearParent}
        bounds={size}
      />
    </section>
  );
}
