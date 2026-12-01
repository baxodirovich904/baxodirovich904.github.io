"use client";

import { PanelContent } from "@/components/dashboard/panel-content";

export function MobileMainPanel({
  bottom,
  section,
  leaving,
}: {
  bottom: number;
  section: string;
  leaving: boolean;
}) {
  return (
    <section
      aria-label="Asosiy oyna"
      className="dashboard-surface fixed left-3 right-3 top-3 z-40 overflow-hidden rounded-[28px] bg-white/[0.09] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.95)] backdrop-blur-2xl transition-[bottom] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:hidden"
      style={{ bottom }}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.07] via-transparent to-black/25" />
      <PanelContent section={section} leaving={leaving} />
    </section>
  );
}
