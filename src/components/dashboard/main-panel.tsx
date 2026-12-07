"use client";

import { useEffect, useRef, useState } from "react";
import { EditorWindowsLayer } from "@/components/dashboard/editor-windows";
import type { EditWindow } from "@/lib/editor-layout";
import { cn } from "@/lib/cn";

export type EditorPanelProps = {
  windows: EditWindow[];
  selectedId: string | null;
  parentId: string | null;
  onSelect: (id: string) => void;
  onActivate: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onClearParent: () => void;
  onPanelSize: (size: { w: number; h: number }) => void;
};

export function MainPanel({
  collapsed,
  ...editor
}: EditorPanelProps & { collapsed: boolean }) {
  const panelRef = useRef<HTMLElement>(null);
  const [size, setSize] = useState({ w: 1100, h: 860 });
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
      className={cn(
        "dashboard-surface fixed bottom-4 right-4 top-4 z-40 hidden overflow-hidden rounded-[28px] bg-white/[0.09] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.95)] backdrop-blur-2xl transition-[left] duration-500 ease-out lg:block",
        collapsed ? "left-[88px]" : "left-[320px]",
      )}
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
