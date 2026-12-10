"use client";

import { useEffect, useRef, useState } from "react";
import { EditorScrollPanel } from "@/components/dashboard/editor-scroll-panel";
import { RevenueAnalysis } from "@/components/dashboard/revenue-analysis";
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
      className="fixed left-3 right-3 top-3 z-40 overflow-hidden lg:hidden"
      style={{ bottom: "calc(var(--dock-height, 60px) + 24px)" }}
    >
      <EditorScrollPanel editor={editor} size={size} />
      {editor.section === "Tushum tahlili" && (
        <div
          className={`absolute inset-0 z-20 overflow-y-auto p-4 ${
            editor.readOnly
              ? "pointer-events-auto bg-[#070b12]/92 backdrop-blur-2xl"
              : "pointer-events-none bg-[#070b12]/45 opacity-60"
          }`}
        >
          <RevenueAnalysis />
        </div>
      )}
    </section>
  );
}
