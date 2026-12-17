"use client";

import { useEffect, useRef, useState } from "react";
import { EditorScrollPanel } from "@/components/dashboard/editor-scroll-panel";
import type { EditorPanelProps } from "@/components/dashboard/main-panel";

export function MobileMainPanel(
  editor: EditorPanelProps & { active: boolean },
) {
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
      {editor.active && (
        <EditorScrollPanel editor={editor} size={size} minWidth={1100} />
      )}
    </section>
  );
}
