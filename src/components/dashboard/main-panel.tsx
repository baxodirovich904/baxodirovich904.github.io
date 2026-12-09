"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { EditorWindowsLayer } from "@/components/dashboard/editor-windows";
import type { EditWindow, PanelStyle } from "@/lib/editor-layout";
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
  panelStyle: PanelStyle;
  panelSelected: boolean;
  onPanelSelect: () => void;
};

export function MainPanel({
  collapsed,
  ...editor
}: EditorPanelProps & { collapsed: boolean }) {
  const panelRef = useRef<HTMLElement>(null);
  const [size, setSize] = useState({ w: 1100, h: 860 });
  const { onPanelSize } = editor;
  const fullW =
    typeof window === "undefined"
      ? size.w
      : window.innerWidth - (collapsed ? 88 : 320) - 16;
  const fullH =
    typeof window === "undefined" ? size.h : window.innerHeight - 32;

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
        "dashboard-surface main-panel-surface fixed bottom-4 right-4 top-4 z-40 hidden overflow-hidden shadow-[0_40px_120px_-40px_rgba(0,0,0,0.95)] backdrop-blur-2xl transition-[left,width,height] duration-500 ease-out lg:block",
        collapsed ? "left-[88px]" : "left-[320px]",
      )}
      style={
        {
          "--panel-opacity": editor.panelStyle.opacity,
          "--panel-opacity-night": Math.min(
            1,
            editor.panelStyle.opacity * (16 / 9),
          ),
          "--panel-radius": `${editor.panelStyle.radius}px`,
          width:
            editor.panelStyle.w < 1
              ? `${Math.round(editor.panelStyle.w * fullW)}px`
              : undefined,
          height:
            editor.panelStyle.h < 1
              ? `${Math.round(editor.panelStyle.h * fullH)}px`
              : undefined,
        } as CSSProperties
      }
      onClick={editor.onPanelSelect}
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
