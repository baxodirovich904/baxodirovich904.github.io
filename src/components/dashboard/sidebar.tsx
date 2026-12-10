"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Session } from "@/lib/auth";
import { cn } from "@/lib/cn";

type NavItem = {
  /** Bo'lim kaliti (saqlangan oynalar shu kalit bilan bog'langan) — o'zgartirilmaydi. */
  label: string;
  /** Ekranda ko'rinadigan nom (yangi alifbo). */
  title: string;
  icon: LucideIcon;
  group: string;
};

export const navItems: NavItem[] = [
  { label: "Bosh sahifa", title: "Boş sahifa", icon: Home, group: "ASOSIY" },
  { label: "Hisobot shakillantirish", title: "Hisobot şakillantiriş", icon: FileBarChart, group: "ASOSIY" },
  { label: "Tushum tahlili", title: "Tuşum tahlili", icon: TrendingUp, group: "TAHLIL" },
  { label: "Kilometr tahlili", title: "Kilometr tahlili", icon: Gauge, group: "TAHLIL" },
  { label: "Qatnov tahlili", title: "Qatnov tahlili", icon: Ticket, group: "TAHLIL" },
  { label: "Yo'lovchi oqimi tahlili", title: "Yölovçi oqimi tahlili", icon: Users, group: "TAHLIL" },
  { label: "Tashuvchilar", title: "Taşuvçilar", icon: Building2, group: "ASOSIY" },
  { label: "Yo'nalishlar", title: "Yönalişlar", icon: Map, group: "ASOSIY" },
  { label: "Kunlik jadval", title: "Kunlik jadval", icon: CalendarDays, group: "JADVAL" },
  { label: "Harakat jadvali", title: "Harakat jadvali", icon: Timer, group: "JADVAL" },
  { label: "Yo'nalish jadvali", title: "Yönaliş jadvali", icon: Route, group: "JADVAL" },
  { label: "Sozlamalar", title: "Sozlamalar", icon: Settings, group: "TIZIM" },
  { label: "Bildirishnomalar", title: "Bildirişnomalar", icon: Bell, group: "TIZIM" },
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

  const navRef = useRef<HTMLElement>(null);
  const [indicatorStyle, setIndicatorStyle] = useState<CSSProperties>({
    opacity: 0,
  });

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) {
      return;
    }
    const update = () => {
      const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!active) {
        setIndicatorStyle({ opacity: 0 });
        return;
      }
      setIndicatorStyle({
        opacity: 1,
        top: active.offsetTop,
        left: active.offsetLeft,
        width: active.offsetWidth,
        height: active.offsetHeight,
      });
    };
    const frame = window.requestAnimationFrame(update);
    const observer = new ResizeObserver(update);
    observer.observe(nav);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [activeSection, collapsed, reveal]);

  const appear = (index: number) => ({
    animationDelay: `${140 + index * 45}ms`,
  });

  let order = 0;

  return (
    <aside
      className={cn(
        "dashboard-surface fixed left-4 top-1/2 z-50 hidden max-h-[calc(100vh-2rem)] -translate-y-1/2 flex-col overflow-hidden rounded-[28px] bg-white/[0.09] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.95)] backdrop-blur-2xl transition-[width,transform] duration-500 ease-out lg:flex",
        collapsed ? "w-[56px]" : "w-[288px]",
        open ? "translate-x-0" : "-translate-x-full",
        "lg:translate-x-0",
      )}
    >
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
          aria-label={collapsed ? "Menyuni oçiş" : "Menyuni yopiş"}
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

      <ScrollArea className="relative shrink" showBar={!collapsed}>
      <nav ref={navRef} className="relative px-3 pb-2 pt-1">
        <span
          aria-hidden="true"
          style={indicatorStyle}
          className={cn(
            "pointer-events-none absolute z-0 bg-white/[0.12] transition-[top,left,width,height,opacity] duration-300 ease-out",
            collapsed ? "rounded-full" : "rounded-2xl",
          )}
        />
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
              <div className={cn("space-y-0.5", collapsed && "space-y-1")}>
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
                        "sidebar-item group relative z-10 flex items-center text-xs font-medium transition-[width,margin,background-color,color,border-radius,padding] duration-300 ease-out",
                        collapsed
                          ? cn(
                              "ml-[-2px] size-9 justify-start gap-0 rounded-full pl-[9px] pr-0",
                              isActive
                                ? "text-white"
                                : "text-white/75 hover:text-white",
                            )
                          : cn(
                              "sidebar-item--open h-9 w-full gap-3 rounded-2xl px-3",
                              isActive
                                ? "text-white"
                                : "text-white/75 hover:text-white",
                            ),
                        reveal && "nav-appear",
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-[18px] shrink-0 transition-transform duration-300 ease-out",
                          collapsed
                            ? "scale-110 group-hover:scale-150"
                            : "group-hover:scale-150",
                          isActive ? "text-white" : "text-white/70",
                        )}
                      />
                      <span
                        className={cn(
                          "sidebar-label truncate",
                          collapsed
                            ? "sidebar-label--hidden"
                            : "origin-left group-hover:scale-[1.12]",
                        )}
                      >
                        {item.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
      </ScrollArea>

      <div
        className={cn(
          "relative shrink-0 px-0 transition-all duration-500 ease-out",
          collapsed ? "pb-2 pt-2" : "pb-3 pt-2",
        )}
      >
        <ProfileCard
          session={session}
          onLogout={onLogout}
          onOpen={onToggle}
          collapsed={collapsed}
          reveal={reveal}
          fixedWidth={264}
        />
      </div>
    </aside>
  );
}
