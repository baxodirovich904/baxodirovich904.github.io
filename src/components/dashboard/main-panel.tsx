"use client";

import { useEffect, useRef, useState } from "react";
import { EditorScrollPanel } from "@/components/dashboard/editor-scroll-panel";
import { RevenueAnalysis } from "@/components/dashboard/revenue-analysis";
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
  section: string;
  showTitles: boolean;
  readOnly: boolean;
  /** Oynalar animatsiyasi: "stagger" — ketma-ket paydo bo'lish, "idle" — oddiy, "out" — yo'qolish. */
  motion: "stagger" | "idle" | "out";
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
        "fixed bottom-4 right-4 top-4 z-40 hidden overflow-hidden transition-[left] duration-500 ease-out lg:block",
        collapsed ? "left-[88px]" : "left-[320px]",
      )}
    >
      <EditorScrollPanel editor={editor} size={size} />
      {editor.section === "Tushum tahlili" && (
        <div
          className={cn(
            "absolute inset-0 z-20 overflow-y-auto p-4 sm:p-6",
            editor.readOnly
              ? "pointer-events-auto bg-[#070b12]/92 backdrop-blur-2xl"
              : "pointer-events-none bg-[#070b12]/45 opacity-60",
          )}
        >
          <RevenueAnalysis />
        </div>
      )}
    </section>
  );
}
