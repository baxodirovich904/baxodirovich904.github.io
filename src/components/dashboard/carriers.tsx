"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Download, Search } from "lucide-react";
import type { EditWindow } from "@/lib/editor-layout";
import { cn } from "@/lib/cn";
import data from "../../../public/data/brutto-navoiy.json";

type Row = {
  no: number;
  seq: string;
  carrier: string;
  routeName: string;
  routeNum: string;
  plate: string;
  gps: string | null;
  model: string;
};

export type CarriersWidgetId =
  | "search"
  | "carrier"
  | "route"
  | "bus"
  | "excel"
  | "colNo"
  | "colSeq"
  | "colCarrier"
  | "colRouteName"
  | "colRouteNum"
  | "colPlate"
  | "colGps"
  | "colModel";

const rows = data as Row[];

export const ROW_H = 22;
export const HEAD_H = 26;

type CarriersState = {
  query: string;
  setQuery: (value: string) => void;
  carrier: string;
  setCarrier: (value: string) => void;
  route: string;
  setRoute: (value: string) => void;
  bus: string;
  setBus: (value: string) => void;
  filtered: Row[];
  carriers: string[];
  routes: string[];
};

const CarriersContext = createContext<CarriersState | null>(null);

export function useCarriers() {
  const value = useContext(CarriersContext);
  if (!value) {
    throw new Error("CarriersProvider topilmadi");
  }
  return value;
}

export function CarriersProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  const [carrier, setCarrier] = useState("");
  const [route, setRoute] = useState("");
  const [bus, setBus] = useState("");

  const carriers = useMemo(
    () => [...new Set(rows.map((row) => row.carrier).filter(Boolean))].sort(),
    [],
  );
  const routes = useMemo(
    () => [...new Set(rows.map((row) => row.routeNum).filter(Boolean))].sort(),
    [],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const b = bus.trim().toLowerCase();
    return rows.filter((row) => {
      if (carrier && row.carrier !== carrier) return false;
      if (route && row.routeNum !== route) return false;
      if (b && !String(row.plate ?? "").toLowerCase().includes(b)) return false;
      if (!q) return true;
      return [
        row.carrier,
        row.routeName,
        row.routeNum,
        row.plate,
        row.model,
        row.gps,
      ]
        .map((value) => String(value ?? ""))
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [query, carrier, route, bus]);

  const value = useMemo<CarriersState>(
    () => ({
      query,
      setQuery,
      carrier,
      setCarrier,
      route,
      setRoute,
      bus,
      setBus,
      filtered,
      carriers,
      routes,
    }),
    [query, carrier, route, bus, filtered, carriers, routes],
  );

  return (
    <CarriersContext.Provider value={value}>{children}</CarriersContext.Provider>
  );
}

/** Bo'lim uchun standart oynalar (har ustun alohida oyna). */
export function carriersDefaultWindows(): EditWindow[] {
  const top = 0.06;
  const y = 0.0744;
  const columns: Array<[CarriersWidgetId, string, number, number]> = [
    ["colNo", "T/r", 0, 60],
    ["colSeq", "№", 60, 60],
    ["colCarrier", "Taşuvçi korxona", 120, 280],
    ["colRouteName", "Yönaliş nomi", 400, 300],
    ["colRouteNum", "Yönaliş raqami", 700, 150],
    ["colPlate", "Davlat raqami", 850, 150],
    ["colGps", "GPS ID", 1000, 120],
    ["colModel", "Avtobus modeli", 1120, 180],
  ];
  const buttons: Array<[CarriersWidgetId, string, number, number]> = [
    ["search", "Qidiruv", 0, 170],
    ["carrier", "Taşuvçilar", 180, 190],
    ["route", "Yönaliş raqami", 380, 160],
    ["bus", "Avtobus raqami", 550, 160],
    ["excel", "Excel", 720, 100],
  ];
  const totalH = columns.length ? (HEAD_H + rows.length * ROW_H) / 860 : 1;
  return [
    ...buttons.map(([widget, title, x, w]) => ({
      id: `car-${widget}`,
      title,
      x,
      y: 0,
      w,
      h: top,
      opacity: 0.09,
      radius: 28,
      parentId: null,
      right: 1800 - x - w,
      v: 2,
      widget: `car-${widget}`,
      fixedLeft: true,
    })),
    ...columns.map(([widget, title, x, w]) => ({
      id: `car-${widget}`,
      title,
      x,
      y,
      w,
      h: totalH,
      opacity: 0.09,
      radius: 28,
      parentId: null,
      right: 1800 - x - w,
      v: 2,
      widget: `car-${widget}`,
      fixedLeft: true,
    })),
  ];
}

export function migrateCarriersWindows(list: EditWindow[]): EditWindow[] {
  return list.map((item) => ({ ...item }));
}

function useColumnCell() {
  const style: CSSProperties = {
    fontSize: "clamp(8px, 1.6cqh, 14px)",
    height: ROW_H,
  };
  return style;
}

function Column({ part }: { part: keyof Row | "no" }) {
  const { filtered } = useCarriers();
  const cell = useColumnCell();
  const valueOf = (row: Row) => {
    const value = row[part as keyof Row];
    return value === null || value === undefined || value === "" ? "–" : String(value);
  };
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div
        className="flex items-center justify-center px-1 text-center text-[9px] uppercase tracking-wide text-white/40"
        style={{ height: HEAD_H }}
      >
        {part === "no"
          ? "T/r"
          : part === "seq"
            ? "№"
            : part === "carrier"
              ? "Taşuvçi"
              : part === "routeName"
                ? "Yönaliş nomi"
                : part === "routeNum"
                  ? "Raqami"
                  : part === "plate"
                    ? "Davlat raqami"
                    : part === "gps"
                      ? "GPS ID"
                      : "Modeli"}
      </div>
      {filtered.map((row) => (
        <div
          key={row.no}
          className="flex items-center justify-center px-1 text-center text-white/90"
          style={cell}
        >
          <span className="truncate">{valueOf(row)}</span>
        </div>
      ))}
    </div>
  );
}

function SearchWidget() {
  const { query, setQuery } = useCarriers();
  return (
    <div className="flex h-full items-center gap-1.5 px-2">
      <Search className="size-3 shrink-0 text-white/40" />
      <input
        data-no-drag="1"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Qidiruv"
        className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-white/40"
      />
    </div>
  );
}

function SelectWidget({
  value,
  onChange,
  options,
  all,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  all: string;
}) {
  return (
    <div className="flex h-full items-center px-2">
      <select
        data-no-drag="1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-w-0 bg-transparent text-xs text-white outline-none [&>option]:bg-[#0b1018]"
      >
        <option value="">{all}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}

function BusWidget() {
  const { bus, setBus } = useCarriers();
  return (
    <div className="flex h-full items-center px-2">
      <input
        data-no-drag="1"
        value={bus}
        onChange={(e) => setBus(e.target.value)}
        placeholder="85 209 LBA"
        className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-white/40"
      />
    </div>
  );
}

export function CarriersWidget({ widget }: { widget: CarriersWidgetId }) {
  const { carriers, routes } = useCarriers();
  const { carrier, setCarrier, route, setRoute } = useCarriers();
  switch (widget) {
    case "search":
      return <SearchWidget />;
    case "carrier":
      return (
        <SelectWidget
          value={carrier}
          onChange={setCarrier}
          options={carriers}
          all="Barcha taşuvçilar"
        />
      );
    case "route":
      return (
        <SelectWidget
          value={route}
          onChange={setRoute}
          options={routes}
          all="Barcha yönalişlar"
        />
      );
    case "bus":
      return <BusWidget />;
    case "excel":
      return (
        <a
          data-no-drag="1"
          href="/data/brutto-shartnoma-navoiy.xlsx"
          download="Brutto-Shartnoma Navoiy.xlsx"
          className={cn(
            "flex h-full w-full items-center justify-center gap-1 text-xs transition hover:bg-white/15",
          )}
        >
          <Download className="size-3" /> Excel
        </a>
      );
    case "colNo":
      return <Column part="no" />;
    case "colSeq":
      return <Column part="seq" />;
    case "colCarrier":
      return <Column part="carrier" />;
    case "colRouteName":
      return <Column part="routeName" />;
    case "colRouteNum":
      return <Column part="routeNum" />;
    case "colPlate":
      return <Column part="plate" />;
    case "colGps":
      return <Column part="gps" />;
    case "colModel":
      return <Column part="model" />;
    default:
      return null;
  }
}
