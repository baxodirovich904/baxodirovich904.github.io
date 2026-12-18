"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Building2, MapPin, Route as RouteIcon, Search, X } from "lucide-react";
import "leaflet/dist/leaflet.css";
import type { EditWindow } from "@/lib/editor-layout";

export type RouteRow = {
  id: string;
  code: string;
  name: string;
  carrier: string;
  park: string;
  routeType: string;
  up: number;
  down: number;
  status: string;
};

type Station = {
  id: string;
  order: number;
  stationName: string;
  idNumber: string;
  distanceToNextStop: number | null;
  radius: number | null;
  latitude: number | null;
  longitude: number | null;
};

type Schema = {
  up: Station[];
  down: Station[];
};

export type RoutesWidgetId =
  | "search"
  | "carrier"
  | "status"
  | "refresh"
  | "statRoutes"
  | "statStations"
  | "statCarriers"
  | "table"
  | "schema";

const BM_TOKEN_KEY = "bm-dtransport-token";
const BM_API = "https://bmapi.dtransport.uz";
const RM = `${BM_API}/route-management/api/v1`;

type RoutesState = {
  query: string;
  setQuery: (value: string) => void;
  carrier: string;
  setCarrier: (value: string) => void;
  status: string;
  setStatus: (value: string) => void;
  rows: RouteRow[];
  filtered: RouteRow[];
  carriers: string[];
  statuses: string[];
  selectedCode: string | null;
  selectedName: string | null;
  selectRoute: (id: string) => void;
  schemaOpen: boolean;
  closeSchema: () => void;
  schema: Schema | null;
  schemaLoading: boolean;
  direction: "up" | "down";
  setDirection: (value: "up" | "down") => void;
  source: "loading" | "live" | "error";
  refresh: () => void;
};

const RoutesContext = createContext<RoutesState | null>(null);

export function useRoutes() {
  const value = useContext(RoutesContext);
  if (!value) {
    throw new Error("RoutesProvider topilmadi");
  }
  return value;
}

const statusLabel = (status: string) =>
  status === "ACTIVE" ? "Faol" : status === "EXPIRED" ? "Muddati o'tgan" : "Faol emas";

export function RoutesProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  const [carrier, setCarrier] = useState("");
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState<RouteRow[]>([]);
  const [source, setSource] = useState<"loading" | "live" | "error">("loading");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [schema, setSchema] = useState<Schema | null>(null);
  const [schemaLoading, setSchemaLoading] = useState(false);
  const [direction, setDirection] = useState<"up" | "down">("up");
  const [token, setToken] = useState(() => {
    try {
      return window.localStorage.getItem(BM_TOKEN_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const requested = useRef(false);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const payload = event.data as { source?: string; type?: string; token?: string } | null;
      if (
        payload?.source !== "bm-dtransport-extension" ||
        payload.type !== "bm-token" ||
        typeof payload.token !== "string"
      ) {
        return;
      }
      const clean = payload.token.trim();
      if (!clean) return;
      setToken(clean);
      try {
        window.localStorage.setItem(BM_TOKEN_KEY, clean);
      } catch {
        // storage unavailable
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const load = useCallback(async (tok: string) => {
    setSource("loading");
    const H = {
      Authorization: `Bearer ${tok}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    };
    try {
      const [treeRes, historyRes] = await Promise.all([
        fetch(`${RM}/route-variants/tree?isBrutto=true`, { headers: H }),
        fetch(`${RM}/route-variants/history?page=0&size=500`, {
          method: "POST",
          headers: H,
          body: "{}",
        }),
      ]);
      if (!treeRes.ok || !historyRes.ok) throw new Error("http");
      const tree = await treeRes.json();
      const history = await historyRes.json();
      const carrierByCode = new Map<string, { carrier: string; park: string }>();
      const walk = (node: Record<string, unknown>, carrier = "", park = "") => {
        const type = node.entityType as string | undefined;
        const name = String(node.name ?? "");
        const nextCarrier = type === "ORG" ? name : carrier;
        const nextPark = type === "PARK" ? name : park;
        if (type === "ROUTE") {
          carrierByCode.set(name, { carrier: nextCarrier, park: nextPark });
        }
        ((node.children as Array<Record<string, unknown>>) ?? []).forEach((child) =>
          walk(child, nextCarrier, nextPark),
        );
      };
      ((tree?.data ?? []) as Array<Record<string, unknown>>).forEach((node) => walk(node));
      // Faqat brutto shartnomadagi yo'nalishlar kerak.
      const content = ((history?.data?.content ?? []) as Array<Record<string, unknown>>).filter(
        (item) => carrierByCode.has(String(item.routeCode ?? "")),
      );
      const mapped: RouteRow[] = content.map((item) => {
        const code = String(item.routeCode ?? "");
        const extra = carrierByCode.get(code) ?? { carrier: "", park: "" };
        return {
          id: String(item.id ?? ""),
          code,
          name: String(item.routeName ?? ""),
          carrier: extra.carrier,
          park: extra.park,
          routeType: String(item.routeType ?? ""),
          up: Number(item.upCount ?? 0),
          down: Number(item.downCount ?? 0),
          status: String(item.status ?? ""),
        };
      });
      mapped.sort((a, b) => a.code.localeCompare(b.code, "uz", { numeric: true }));
      setRows(mapped);
      setSource("live");
    } catch {
      setRows([]);
      setSource("error");
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    const frame = window.requestAnimationFrame(() => void load(token));
    return () => window.cancelAnimationFrame(frame);
  }, [token, load]);

  // Bo'limga kirganda token holatini tekshirish.
  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    const frame = window.requestAnimationFrame(() => {
      try {
        window.dispatchEvent(new Event("bm-dtransport-open-login"));
      } catch {
        // Kengaytma yo'q
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const [schemaOpen, setSchemaOpen] = useState(false);

  const selectRoute = useCallback(
    (id: string) => {
      setSelectedId(id);
      setSchemaOpen(true);
      setSchema(null);
      if (!token) return;
      setSchemaLoading(true);
      fetch(`${RM}/route-variants/schema-by-route/${id}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      })
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error("http"))))
        .then((json) => {
          const data = json?.data ?? {};
          const toList = (value: unknown): Station[] =>
            ((value as { routeStations?: Array<Record<string, unknown>> })?.routeStations ?? []).map(
              (station) => ({
                id: String(station.id ?? ""),
                order: Number(station.order ?? 0),
                stationName: String(station.stationName ?? ""),
                idNumber: String(station.idNumber ?? ""),
                distanceToNextStop: station.distanceToNextStop
                  ? Number(station.distanceToNextStop)
                  : null,
                radius: station.radius ? Number(station.radius) : null,
                latitude: (station.location as { latitude?: number } | null)?.latitude ?? null,
                longitude: (station.location as { longitude?: number } | null)?.longitude ?? null,
              }),
            );
          setSchema({ up: toList(data.UP), down: toList(data.DOWN ?? data.REVERSE) });
        })
        .catch(() => setSchema({ up: [], down: [] }))
        .finally(() => setSchemaLoading(false));
    },
    [token],
  );

  const carriers = useMemo(
    () => [...new Set(rows.map((row) => row.carrier).filter(Boolean))].sort(),
    [rows],
  );
  const statuses = useMemo(
    () => [...new Set(rows.map((row) => row.status).filter(Boolean))],
    [rows],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (carrier && row.carrier !== carrier) return false;
      if (status && row.status !== status) return false;
      if (!q) return true;
      return `${row.code} ${row.name} ${row.carrier} ${row.park}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, query, carrier, status]);

  const selected = rows.find((row) => row.id === selectedId) ?? null;

  const refresh = useCallback(() => {
    if (token) {
      void load(token);
      return;
    }
    try {
      window.dispatchEvent(new Event("bm-dtransport-open-login"));
    } catch {
      // Kengaytma yo'q
    }
  }, [token, load]);

  const value = useMemo<RoutesState>(
    () => ({
      query,
      setQuery,
      carrier,
      setCarrier,
      status,
      setStatus,
      rows,
      filtered,
      carriers,
      statuses,
      selectedCode: selected?.code ?? null,
      selectedName: selected?.name ?? null,
      selectRoute,
      schemaOpen,
      closeSchema: () => setSchemaOpen(false),
      schema,
      schemaLoading,
      direction,
      setDirection,
      source,
      refresh,
    }),
    [
      query,
      carrier,
      status,
      rows,
      filtered,
      carriers,
      statuses,
      selected,
      selectRoute,
      schemaOpen,
      schema,
      schemaLoading,
      direction,
      source,
      refresh,
    ],
  );

  return (
    <RoutesContext.Provider value={value}>
      {children}
      {schemaOpen && <SchemaOverlay />}
    </RoutesContext.Provider>
  );
}

/** Bo'lim uchun standart oynalar. */
export function routesDefaultWindows(): EditWindow[] {
  const top = 0.06;
  const buttons: Array<[RoutesWidgetId, string, number, number]> = [
    ["search", "Qidiruv", 0, 170],
    ["carrier", "Taşuvçilar", 180, 190],
    ["status", "Status", 380, 150],
    ["refresh", "Yangilaş", 540, 110],
  ];
  const base = (widget: string, title: string, x: number, y: number, w: number, h: number) => ({
    id: `rt-${widget}`,
    title,
    x,
    y,
    w,
    h,
    opacity: 0.09,
    radius: 28,
    parentId: null,
    right: 1800 - x - w,
    v: 2,
    widget: `rt-${widget}`,
    fixedLeft: true,
  });
  const stats: Array<[RoutesWidgetId, string, number, number]> = [
    ["statRoutes", "Yo'nalishlar soni", 0, 190],
    ["statStations", "Bekatlar soni", 200, 280],
    ["statCarriers", "Taşuvçilar soni", 490, 190],
  ];
  return [
    ...buttons.map(([widget, title, x, w]) => ({
      ...base(widget, title, x, 0, w, top),
      pinned: true,
    })),
    ...stats.map(([widget, title, x, w]) => ({
      ...base(widget, title, x, 0.0665, w, 0.085),
      pinned: true,
    })),
    {
      ...base("table", "Yo'nalishlar jadvali", 0, 0.1565, 1800, 0.5),
      autoHeight: true,
    },
  ];
}

export function migrateRoutesWindows(list: EditWindow[]): EditWindow[] {
  const items = list.map((item) => ({ ...item }));
  const pinnedWidgets = new Set([
    "rt-search",
    "rt-carrier",
    "rt-status",
    "rt-refresh",
  ]);
  items.forEach((item) => {
    if (pinnedWidgets.has(item.widget ?? "")) {
      item.pinned = true;
    }
  });
  // Sxema endi alohida oyna emas: jadvaldagi ikonka orqali ustidan ochiladi.
  const filtered = items.filter((item) => item.widget !== "rt-schema");
  const table = filtered.find((item) => item.widget === "rt-table");
  if (table) {
    table.autoHeight = true;
    table.x = 0;
    table.w = 1800;
    table.right = 0;
    table.y = Math.max(table.y, 0.1565);
  }
  const statWidgets: Array<[string, string, number, number]> = [
    ["rt-statRoutes", "Yo'nalishlar soni", 0, 190],
    ["rt-statStations", "Bekatlar soni", 200, 280],
    ["rt-statCarriers", "Taşuvçilar soni", 490, 190],
  ];
  statWidgets.forEach(([widget, title, x, w]) => {
    if (!filtered.some((item) => item.widget === widget)) {
      filtered.push({
        id: widget,
        title,
        x,
        y: 0.0665,
        w,
        h: 0.085,
        opacity: 0.09,
        radius: 28,
        parentId: null,
        right: 1800 - x - w,
        v: 2,
        widget,
        fixedLeft: true,
        pinned: true,
      });
    }
  });
  filtered.forEach((item) => {
    if (/^rt-stat/.test(item.widget ?? "")) {
      item.pinned = true;
    }
  });
  return filtered;
}

function SearchWidget() {
  const { query, setQuery } = useRoutes();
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
  labels,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  all: string;
  labels?: (option: string) => string;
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
            {labels ? labels(option) : option}
          </option>
        ))}
      </select>
    </div>
  );
}

export function StatusDot({ status }: { status: string }) {
  const color =
    status === "ACTIVE"
      ? "bg-emerald-400"
      : status === "EXPIRED"
        ? "bg-rose-400"
        : "bg-white/40";
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className={`size-2 rounded-full ${color}`} />
      <span className="truncate">{statusLabel(status)}</span>
    </span>
  );
}

function RefreshWidget() {
  const { refresh, source } = useRoutes();
  const dot =
    source === "live"
      ? "bg-emerald-400"
      : source === "error"
        ? "bg-rose-400"
        : "bg-amber-300/80";
  return (
    <button
      data-no-drag="1"
      type="button"
      onClick={refresh}
      className="flex h-full w-full items-center justify-center gap-1.5 text-xs transition hover:bg-white/15"
    >
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot}`} />
      Yangilaş
    </button>
  );
}

function StatRoutes() {
  const { filtered } = useRoutes();
  return (
    <div className="flex h-full items-center gap-2 px-3 text-xs">
      <RouteIcon className="size-4 shrink-0 text-white/60" />
      <div className="min-w-0">
        <p className="truncate text-[10px] text-white/50">Yo&apos;nalishlar soni</p>
        <p className="text-sm font-bold">{filtered.length}</p>
      </div>
      <svg viewBox="0 0 44 20" className="ml-auto h-4 w-11 text-emerald-300/80" fill="none" aria-hidden="true">
        <path d="M1 17 C8 16, 10 6, 17 9 S28 16, 34 6 S40 8, 43 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function StatStations() {
  const { filtered } = useRoutes();
  const up = filtered.reduce((sum, row) => sum + row.up, 0);
  const down = filtered.reduce((sum, row) => sum + row.down, 0);
  const total = up + down;
  const share = total ? Math.round((up / total) * 100) : 50;
  return (
    <div className="flex h-full flex-col justify-center px-3 text-xs">
      <p className="flex items-center gap-1.5 truncate text-[10px] text-white/50">
        <MapPin className="size-3.5 shrink-0" /> Bekatlar: borish / qaytish
      </p>
      <p className="mt-0.5 text-sm font-bold">
        {up} / {down} · jami {total}
      </p>
      <div className="mt-1 flex h-1 overflow-hidden rounded-full bg-white/15">
        <span className="bg-emerald-300/80" style={{ width: `${share}%` }} />
        <span className="bg-sky-300/80" style={{ width: `${100 - share}%` }} />
      </div>
    </div>
  );
}

function StatCarriers() {
  const { filtered } = useRoutes();
  const names = [...new Set(filtered.map((row) => row.carrier).filter(Boolean))];
  return (
    <div className="flex h-full items-center gap-2 px-3 text-xs">
      <Building2 className="size-4 shrink-0 text-white/60" />
      <div className="min-w-0">
        <p className="truncate text-[10px] text-white/50">Taşuvçilar soni</p>
        <p className="text-sm font-bold">{names.length}</p>
      </div>
      <div className="ml-auto flex -space-x-1">
        {names.slice(0, 4).map((name) => (
          <span
            key={name}
            title={name}
            className="size-3 rounded-full border border-white/30 bg-white/20"
          />
        ))}
      </div>
    </div>
  );
}

function RoutesTable() {
  const { filtered, selectRoute, selectedCode } = useRoutes();
  const cell = "border-b border-white/10 px-2 py-1 text-center";
  return (
    <div className="h-full overflow-auto">
      <table className="w-full border-collapse text-[11px] text-white/90">
        <thead className="sticky top-0 z-10 bg-white/[0.05] text-[10px] uppercase tracking-wide text-white/50 backdrop-blur-2xl">
          <tr>
            <th className={cell}>№</th>
            <th className={cell}>Raqami</th>
            <th className={cell}>Yönaliş nomi</th>
            <th className={cell}>Taşuvçi</th>
            <th className={cell}>Avtopark</th>
            <th className={cell}>Turi</th>
            <th className={cell}>Borish</th>
            <th className={cell}>Qaytish</th>
            <th className={cell}>Status</th>
            <th className={cell}>Sxema</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((row, index) => (
            <tr
              key={row.id}
              className={`transition hover:bg-white/[0.06] ${
                selectedCode === row.code ? "bg-white/[0.08]" : ""
              }`}
            >
              <td className={cell}>{index + 1}</td>
              <td className={cell}>{row.code}</td>
              <td className={`${cell} max-w-[260px] truncate text-left`}>{row.name}</td>
              <td className={`${cell} max-w-[200px] truncate text-left`}>{row.carrier}</td>
              <td className={`${cell} max-w-[160px] truncate text-left`}>{row.park}</td>
              <td className={cell}>{row.routeType}</td>
              <td className={cell}>{row.up}</td>
              <td className={cell}>{row.down}</td>
              <td className={cell}>
                <StatusDot status={row.status} />
              </td>
              <td className={cell}>
                <button
                  type="button"
                  title="Yönaliş sxemasi"
                  onClick={(event) => {
                    event.stopPropagation();
                    selectRoute(row.id);
                  }}
                  className="inline-grid place-items-center text-white/60 transition hover:text-white"
                >
                  <RouteIcon className="size-3.5" />
                </button>
              </td>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <td className={`${cell} text-white/40`} colSpan={10}>
                Maʼlumot yoʼq
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Valhalla polyline6 javobini koordinatalarga aylantiradi. */
function decodePolyline(encoded: string, factor = 1e6): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  let index = 0;
  let lat = 0;
  let lon = 0;
  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lon += result & 1 ? ~(result >> 1) : result >> 1;
    points.push([lat / factor, lon / factor]);
  }
  return points;
}

/** Yandex/OSM xaritada bekatlar va geozonalar. */
function RouteMap({
  stations,
  direction,
}: {
  stations: Station[];
  direction: "up" | "down";
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | null = null;
    let cancelled = false;
    void import("leaflet").then((module) => {
      if (cancelled || !hostRef.current) {
        return;
      }
      const L = module.default;
      const instance = L.map(hostRef.current, { zoomControl: true });
      map = instance;
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(instance);

      const points = stations.filter(
        (station) => station.latitude !== null && station.longitude !== null,
      );
      const latlngs = points.map(
        (station) =>
          [station.latitude as number, station.longitude as number] as [
            number,
            number,
          ],
      );
      if (latlngs.length === 0) {
        instance.setView([40.1, 65.37], 12);
        return;
      }
      // Yo'l bo'ylab chiziq: marshrut xizmatidan olinadi va ortiqcha
      // "kirib-chiqish" burilishlari tozalanadi. Borish - yashil, qaytish - qizil.
      const lineColor = direction === "up" ? "#34d399" : "#fb7185";
      const straight = L.polyline(latlngs, {
        color: lineColor,
        weight: 3,
        opacity: 0.85,
        lineJoin: "round",
        lineCap: "round",
      }).addTo(instance);

      // Chiziq o'z ustiga qaytib qolgan joylarni (mayda ko'chaga kirib chiqish)
      // olib tashlaydi: 15 m dan yaqin ikki nuqta orasidagi ortiqcha qism o'chadi.
      const cleanLoops = (line: Array<[number, number]>) => {
        const result = [...line];
        const meters = (a: [number, number], b: [number, number]) => {
          const kx = Math.cos((a[0] * Math.PI) / 180) * 111320;
          return Math.hypot((b[0] - a[0]) * 110540, (b[1] - a[1]) * kx);
        };
        let changed = true;
        while (changed) {
          changed = false;
          outer: for (let i = 0; i < result.length - 5; i++) {
            const limit = Math.min(result.length - 1, i + 60);
            for (let j = limit; j > i + 4; j--) {
              if (meters(result[i], result[j]) < 15) {
                result.splice(i + 1, j - i - 1);
                changed = true;
                break outer;
              }
            }
          }
        }
        return result;
      };

      // Bekatlar koridoridan uzoqlashgan qismlarni (mayda ko'chalar) olib
      // tashlaydi: chiziq bekatlar orasidagi asosiy yo'ldan chiqmaydi.
      const clipToCorridor = (
        line: Array<[number, number]>,
        corridor: Array<[number, number]>,
        maxDev = 35,
      ) => {
        const lat0 = (corridor[0][0] * Math.PI) / 180;
        const kx = Math.cos(lat0) * 111320;
        const ky = 110540;
        const segDist = (p: [number, number], a: [number, number], b: [number, number]) => {
          const px = p[1] * kx,
            py = p[0] * ky;
          const ax = a[1] * kx,
            ay = a[0] * ky,
            bx = b[1] * kx,
            by = b[0] * ky;
          const dx = bx - ax,
            dy = by - ay;
          const len = dx * dx + dy * dy;
          const t = len
            ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len))
            : 0;
          return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
        };
        const distToCorridor = (p: [number, number]) => {
          let best = Number.POSITIVE_INFINITY;
          for (let i = 0; i < corridor.length - 1; i++) {
            best = Math.min(best, segDist(p, corridor[i], corridor[i + 1]));
          }
          return best;
        };
        const result: Array<[number, number]> = [];
        let run: Array<[number, number]> = [];
        for (const point of line) {
          if (distToCorridor(point) > maxDev) {
            run.push(point);
            continue;
          }
          // Uzoq qism tugadi: uni tashlab, koridorga yaqin nuqtalar bilan davom etamiz.
          run = [];
          result.push(point);
        }
        if (run.length && result.length) {
          // Oxiridagi uzoq qismni ham tashlab yuboramiz.
          run = [];
        }
        const finalLine = result.length > 1 ? result : line;
        const worst = finalLine.reduce(
          (max, point) => Math.max(max, distToCorridor(point)),
          0,
        );
        return { line: finalLine, maxDev: worst };
      };

      const setRoad = (line: Array<[number, number]>) => {
        if (cancelled || line.length < 2) {
          return;
        }
        instance.removeLayer(straight);
        const { line: cleaned, maxDev } = clipToCorridor(cleanLoops(line), latlngs);
        if (hostRef.current) {
          hostRef.current.setAttribute("data-route-dev", String(Math.round(maxDev)));
        }
        L.polyline(cleaned, {
          color: lineColor,
          weight: 3,
          opacity: 0.85,
          lineJoin: "round",
          lineCap: "round",
        }).addTo(instance);
      };

      void (async () => {
        try {
          const response = await fetch("https://valhalla1.openstreetmap.de/route", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              locations: points.map((station) => ({
                lat: station.latitude,
                lon: station.longitude,
              })),
              costing: "auto",
            }),
          });
          const json = await response.json();
          const legs = (json?.trip?.legs ?? []) as Array<{ shape?: string }>;
          const line = legs.flatMap((leg) => decodePolyline(leg.shape ?? ""));
          if (line.length > 1) {
            setRoad(line);
            return;
          }
        } catch {
          // OSRM ga o'tamiz
        }
        try {
          const response = await fetch(
            `https://router.project-osrm.org/route/v1/driving/${points
              .map((station) => `${station.longitude},${station.latitude}`)
              .join(";")}?overview=full&geometries=geojson`,
          );
          const json = await response.json();
          const geometry = (json?.routes?.[0]?.geometry?.coordinates ?? []) as Array<
            [number, number]
          >;
          setRoad(geometry.map(([lon, lat]) => [lat, lon] as [number, number]));
        } catch {
          // to'g'ri chiziq qoladi
        }
      })();
      points.forEach((station, index) => {
        const position: [number, number] = [
          station.latitude as number,
          station.longitude as number,
        ];
        const color =
          index === 0 ? "#34d399" : index === points.length - 1 ? "#fb7185" : "#e5e7eb";
        L.circle(position, {
          radius: station.radius ?? 30,
          color,
          weight: 1,
          fillColor: color,
          fillOpacity: 0.15,
        }).addTo(instance);
        L.circleMarker(position, {
          radius: 4,
          color: "#fff",
          weight: 1,
          fillColor: color,
          fillOpacity: 1,
        })
          .bindTooltip(`${station.order}. ${station.stationName}`)
          .addTo(instance);
      });
      instance.fitBounds(L.latLngBounds(latlngs).pad(0.15));
    });
    return () => {
      cancelled = true;
      if (map) {
        map.remove();
      }
    };
  }, [stations, direction]);

  return (
    <div
      ref={hostRef}
      className="h-full min-h-[300px] w-full overflow-hidden rounded-xl bg-white/5"
    />
  );
}

/** Yo'nalish sxemasi: bekatlar geozonalari bilan bitta yo'l sifatida. */
function SchemaOverlay() {
  const {
    selectedCode,
    selectedName,
    schema,
    schemaLoading,
    direction,
    setDirection,
    closeSchema,
  } = useRoutes();
  const list = schema ? (direction === "up" ? schema.up : schema.down) : [];
  const total = list.reduce((sum, s) => sum + (s.distanceToNextStop ?? 0), 0);

  const tab = (key: "up" | "down", text: string) => (
    <button
      type="button"
      onClick={() => setDirection(key)}
      className={`rounded-lg px-3 py-1 text-xs transition ${
        direction === key ? "bg-white/20 text-white" : "bg-white/[0.05] text-white/60"
      }`}
    >
      {text}
    </button>
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[140] grid place-items-center bg-black/35 p-4"
      onClick={closeSchema}
    >
      <div
        className="dashboard-surface flex max-h-[82vh] w-[min(1080px,94vw)] flex-col overflow-hidden rounded-[28px] bg-white/[0.09] text-white shadow-[0_40px_120px_-40px_rgba(0,0,0,0.95)] backdrop-blur-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {selectedCode ? `${selectedCode} · ${selectedName ?? ""}` : "Yönaliş"}
            </p>
            <p className="text-[10px] text-white/50">
              {list.length} bekat · {total.toLocaleString("uz-UZ")} m
            </p>
          </div>
          <div className="ml-auto flex gap-1">
            {tab("up", "Borish")}
            {tab("down", "Qaytish")}
          </div>
          <button
            type="button"
            onClick={closeSchema}
            aria-label="Yopish"
            className="ml-1 text-white/60 transition hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3 md:flex-row">
          {/* Chap oyna: bekatlar jadvali */}
          <div className="min-h-0 flex-1 overflow-auto rounded-xl bg-white/[0.03] p-2">
            {schemaLoading && <p className="text-xs text-white/50">Yuklanmoqda...</p>}
            {!schemaLoading && list.length === 0 && (
              <p className="text-xs text-white/40">Stansiyalar yöq</p>
            )}
            <table className="w-full text-left text-[11px]">
              <thead className="text-[10px] uppercase tracking-wide text-white/50">
                <tr>
                  <th className="px-1 py-1">№</th>
                  <th className="px-1 py-1">Bekat</th>
                  <th className="px-1 py-1">ID</th>
                  <th className="px-1 py-1 text-right">Radius</th>
                  <th className="px-1 py-1 text-right">Masofa</th>
                </tr>
              </thead>
              <tbody>
                {list.map((station, index) => (
                  <tr key={station.id} className="border-t border-white/10">
                    <td className="px-1 py-1 text-white/50">{station.order}</td>
                    <td className="px-1 py-1">
                      <span className="mr-1 inline-block size-1.5 rounded-full align-middle" style={{ backgroundColor: index === 0 ? "#34d399" : index === list.length - 1 ? "#fb7185" : "rgba(255,255,255,0.7)" }} />
                      {station.stationName}
                    </td>
                    <td className="px-1 py-1 text-white/50">{station.idNumber}</td>
                    <td className="px-1 py-1 text-right text-white/50">
                      {station.radius ? `${station.radius} m` : "–"}
                    </td>
                    <td className="px-1 py-1 text-right text-white/50">
                      {station.distanceToNextStop ? `${station.distanceToNextStop} m` : "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* O'ng oyna: xarita */}
          <div className="min-h-[320px] flex-1 overflow-hidden rounded-xl">
            <RouteMap stations={list} direction={direction} />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function RoutesWidget({ widget }: { widget: RoutesWidgetId }) {
  const { carriers, statuses, carrier, setCarrier, status, setStatus } = useRoutes();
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
    case "status":
      return (
        <SelectWidget
          value={status}
          onChange={setStatus}
          options={statuses}
          all="Barcha holatlar"
          labels={statusLabel}
        />
      );
    case "refresh":
      return <RefreshWidget />;
    case "statRoutes":
      return <StatRoutes />;
    case "statStations":
      return <StatStations />;
    case "statCarriers":
      return <StatCarriers />;
    case "table":
      return <RoutesTable />;
    default:
      return null;
  }
}
