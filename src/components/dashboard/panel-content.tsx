"use client";

import type { CSSProperties } from "react";
import {
  ArrowUpRight,
  BusFront,
  CalendarDays,
  CircleUserRound,
  Route,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/cn";

const stats = [
  { title: "Faol avtobuslar", value: "12", change: "+4%" },
  { title: "Kunlik tushum", value: "48.2m", change: "+12%" },
  { title: "Qatnovlar", value: "164", change: "-2%" },
  { title: "Yo'lovchilar", value: "86%", change: "+7%" },
];

const bars = [42, 68, 50, 92, 74, 58, 80, 46, 64, 88];

const rows = [
  { name: "Toshkent — Samarqand", icon: Route, time: "08:40" },
  { name: "Toshkent — Buxoro", icon: BusFront, time: "10:15" },
  { name: "Samarqand — Qarshi", icon: Route, time: "12:30" },
  { name: "Toshkent — Andijon", icon: CircleUserRound, time: "15:05" },
];

function delay(ms: number) {
  return { "--delay": `${ms}ms` } as CSSProperties;
}

export function PanelContent({
  section,
  leaving,
}: {
  section: string;
  leaving: boolean;
}) {
  return (
    <div
      key={section}
      className={cn(
        "panel-content relative h-full w-full overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-7",
        leaving && "panel-content--leaving",
      )}
    >
      <div
        className="panel-window relative mb-4 rounded-[22px] px-4 py-3"
        style={delay(0)}
      >
        <p className="text-lg font-bold tracking-tight text-white">{section}</p>
        <p className="mt-0.5 text-[11px] text-white/55">
          Bugungi holat va so‘nggi ma’lumotlar
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3">
        {stats.map((stat, index) => (
          <div
            key={stat.title}
            className="panel-window relative overflow-hidden rounded-[22px] px-3.5 py-3 sm:px-4 sm:py-3.5"
            style={delay(90 + index * 80)}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-[10px] text-white/60 sm:text-[11px]">{stat.title}</p>
              <ArrowUpRight className="size-3.5 text-white/45" />
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-white sm:text-2xl">
              {stat.value}
            </p>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="text-[10px] font-semibold text-emerald-300">
                {stat.change}
              </span>
              <svg viewBox="0 0 80 20" className="h-4 w-16 text-white/40" fill="none">
                <path
                  d="M0 16 C12 14, 16 6, 28 9 S44 15, 54 6 S68 10, 80 2"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 grid gap-2.5 lg:grid-cols-[1.5fr_1fr] lg:gap-3">
        <div
          className="panel-window relative overflow-hidden rounded-[22px] px-4 py-3.5"
          style={delay(90 + stats.length * 80)}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-white">Tushum dinamikasi</p>
              <p className="mt-0.5 text-[10px] text-white/50">
                So‘nggi 10 kun bo‘yicha
              </p>
            </div>
            <TrendingUp className="size-4 text-white/50" />
          </div>
          <div className="mt-4 flex h-24 items-end gap-1.5 sm:h-32 sm:gap-2">
            {bars.map((height, index) => (
              <span
                key={index}
                className="panel-bar flex-1 rounded-full bg-white/15"
                style={{
                  height: `${height}%`,
                  animationDelay: `${520 + index * 45}ms`,
                }}
              />
            ))}
          </div>
        </div>

        <div
          className="panel-window relative overflow-hidden rounded-[22px] px-4 py-3.5"
          style={delay(90 + (stats.length + 1) * 80)}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-white">Qatnov jadvali</p>
            <CalendarDays className="size-4 text-white/50" />
          </div>
          <div className="mt-3 space-y-2">
            {rows.map((row, index) => {
              const Icon = row.icon;
              return (
                <div
                  key={row.name}
                  className="panel-row flex items-center gap-2.5"
                  style={{ animationDelay: `${600 + index * 90}ms` }}
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-xl bg-white/10 text-white/70">
                    <Icon className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[11px] text-white/75">
                    {row.name}
                  </span>
                  <span className="text-[10px] text-white/45">{row.time}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
