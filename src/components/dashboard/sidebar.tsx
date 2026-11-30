"use client";

import {
  Bell,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileBarChart,
  Gauge,
  Home,
  Map,
  Route,
  Settings,
  Ticket,
  Timer,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ProfileCard } from "@/components/dashboard/profile-card";
import type { Session } from "@/lib/auth";
import { cn } from "@/lib/cn";

type NavItem = {
  label: string;
  icon: LucideIcon;
  group: string;
};

export const navItems: NavItem[] = [
  { label: "Bosh sahifa", icon: Home, group: "ASOSIY" },
  { label: "Hisobot shakillantirish", icon: FileBarChart, group: "ASOSIY" },
  { label: "Tushum tahlili", icon: TrendingUp, group: "TAHLIL" },
  { label: "Kilometr tahlili", icon: Gauge, group: "TAHLIL" },
  { label: "Qatnov tahlili", icon: Ticket, group: "TAHLIL" },
  { label: "Yo'lovchi oqimi tahlili", icon: Users, group: "TAHLIL" },
  { label: "Tashuvchilar", icon: Building2, group: "JADVAL" },
  { label: "Yo'nalishlar", icon: Map, group: "JADVAL" },
  { label: "Kunlik jadval", icon: CalendarDays, group: "JADVAL" },
  { label: "Harakat jadvali", icon: Timer, group: "JADVAL" },
  { label: "Yo'nalish jadvali", icon: Route, group: "JADVAL" },
  { label: "Sozlamalar", icon: Settings, group: "TIZIM" },
  { label: "Bildirishnomalar", icon: Bell, group: "TIZIM" },
];

export const groups = ["ASOSIY", "TAHLIL", "JADVAL", "TIZIM"];

export function Sidebar({
  open,
  collapsed,
  reveal = true,
  onToggle,
  activeSection,
  onSelect,
  session,
  onClose,
  onLogout,
}: {
  open: boolean;
  collapsed: boolean;
  reveal?: boolean;
  onToggle: () => void;
  activeSection: string;
  onSelect: (label: string) => void;
  session: Session;
  onClose: () => void;
  onLogout: () => void;
}) {
  const visibleGroups = groups.map((group) => ({
    group,
    items: navItems.filter((item) => item.group === group),
  }));

  const appear = (index: number) => ({
    animationDelay: `${140 + index * 45}ms`,
  });

  let order = 0;

  return (
    <aside
      className={cn(
        "fixed left-4 z-50 hidden flex-col overflow-hidden rounded-[28px] bg-white/[0.09] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.95)] backdrop-blur-2xl transition-[width,top,bottom,transform] duration-500 ease-out lg:flex",
        collapsed ? "bottom-6 top-6 w-[56px]" : "bottom-4 top-4 w-[288px]",
        open ? "translate-x-0" : "-translate-x-full",
        "lg:translate-x-0",
      )}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.07] via-transparent to-black/25" />

      <div
        className={cn(
          "sidebar-head relative flex h-[72px] shrink-0 items-center transition-all duration-300",
          collapsed ? "justify-center px-0" : "gap-2 px-4",
        )}
      >
        <p
          className={cn(
            "sidebar-title min-w-0 flex-1 truncate text-[15px] font-bold tracking-tight text-white",
            collapsed && "sidebar-title--hidden",
          )}
        >
          Bus Management
        </p>
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Menyuni ochish" : "Menyuni yopish"}
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20",
            collapsed && "size-10",
          )}
        >
          {collapsed ? (
            <ChevronRight className="size-4" />
          ) : (
            <ChevronLeft className="size-4" />
          )}
        </button>
      </div>

      <nav
        className={cn(
          "sidebar-nav relative min-h-0 flex-1 pb-2 pt-1 transition-[padding] duration-300",
          collapsed ? "px-1.5" : "px-3",
        )}
      >
        {visibleGroups.map(({ group, items }) => {
          const groupIndex = order++;

          return (
            <div key={group}>
              <p
                className={cn(
                  "sidebar-group mb-1 mt-1 overflow-hidden px-3 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/45",
                  collapsed && "sidebar-group--hidden",
                  reveal && "nav-appear",
                )}
                style={appear(groupIndex)}
              >
                {group}
              </p>
              <div
                className={cn(
                  "space-y-0.5",
                  collapsed && "flex flex-col items-center gap-1 space-y-0",
                )}
              >
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.label === activeSection;
                  const itemIndex = order++;

                  return (
                    <button
                      key={item.label}
                      type="button"
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => {
                        onSelect(item.label);
                        onClose();
                      }}
                      style={appear(itemIndex)}
                      className={cn(
                        "sidebar-item relative flex items-center text-xs font-medium transition-[background-color,color,gap,border-radius] duration-300 ease-out",
                        collapsed
                          ? cn(
                              "size-11 justify-center gap-0 rounded-full px-0",
                              isActive
                                ? "bg-white/[0.12] text-white"
                                : "text-white/75 hover:text-white",
                            )
                          : cn(
                              "sidebar-item--open h-9 w-full gap-3 rounded-2xl px-3",
                              isActive
                                ? "bg-white/[0.12] text-white"
                                : "text-white/75 hover:text-white",
                            ),
                        reveal && "nav-appear",
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-[18px] shrink-0 transition-transform duration-300 ease-out",
                          collapsed && "scale-110",
                          isActive ? "text-white" : "text-white/70",
                        )}
                      />
                      <span
                        className={cn(
                          "sidebar-label truncate",
                          collapsed && "sidebar-label--hidden",
                        )}
                      >
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div
        className={cn(
          "relative shrink-0 px-3 transition-all duration-300 ease-out",
          collapsed ? "h-[76px] pb-2" : "h-[172px] pb-3",
        )}
      >
        <ProfileCard
          session={session}
          onLogout={onLogout}
          onOpen={onToggle}
          collapsed={collapsed}
        />
      </div>
    </aside>
  );
}
