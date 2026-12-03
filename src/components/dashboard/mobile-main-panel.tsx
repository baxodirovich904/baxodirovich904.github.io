"use client";

import { EditorWindowsLayer } from "@/components/dashboard/editor-windows";
import type { EditWindow } from "@/lib/editor-layout";

export function MobileMainPanel({
  windows,
  selectedId,
  onSelect,
  onMove,
}: {
  windows: EditWindow[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onMove: (id: string, x: number, y: number) => void;
}) {
  return (
    <section
      aria-label="Asosiy oyna"
      className="dashboard-surface fixed left-3 right-3 top-3 z-40 overflow-hidden rounded-[28px] bg-white/[0.09] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.95)] backdrop-blur-2xl lg:hidden"
      style={{ bottom: "calc(var(--dock-height, 60px) + 24px)" }}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.07] via-transparent to-black/25" />
      <EditorWindowsLayer
        windows={windows}
        selectedId={selectedId}
        onSelect={onSelect}
        onMove={onMove}
      />
    </section>
  );
}
