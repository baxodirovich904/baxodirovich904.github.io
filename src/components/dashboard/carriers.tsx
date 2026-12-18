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
import { Download, Search } from "lucide-react";
import type { EditWindow } from "@/lib/editor-layout";

export type Row = {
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
  | "refresh"
  | "excel"
  | "table";

const BM_TOKEN_KEY = "bm-dtransport-token";
const BM_API = "https://bmapi.dtransport.uz";

// Jadval ustunlari eni (barcha oynalarda bir xil).
export const COL_W = [44, 44, 230, 260, 110, 120, 90, 150];
export const TOTAL_W = COL_W.reduce((sum, width) => sum + width, 0);
const COL_TITLES = [
  "T/r",
  "№",
  "Taşuvçi korxona nomi",
  "Yönaliş nomi",
  "Yönaliş raqami",
  "Avtobus davlat raqami",
  "GPS ID",
  "Avtobus modeli",
];

type CarriersState = {
  query: string;
  setQuery: (value: string) => void;
  carrier: string;
  setCarrier: (value: string) => void;
  route: string;
  setRoute: (value: string) => void;
  bus: string;
  setBus: (value: string) => void;
  rows: Row[];
  filtered: Row[];
  carriers: string[];
  routes: string[];
  token: string;
  live: boolean;
  source: "loading" | "live" | "sample" | "error";
  refresh: () => void;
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
  const [token, setToken] = useState(() => {
    try {
      return window.localStorage.getItem(BM_TOKEN_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [rows, setRows] = useState<Row[]>([]);
  const [live, setLive] = useState(false);
  const [source, setSource] = useState<"loading" | "live" | "sample" | "error">(
    "loading",
  );
  const requested = useRef(false);

  // bm.dtransport.uz «Avtopark» ma'lumotlarini oladi.
  const fetchRows = useCallback(async (tok: string) => {
    setSource("loading");
    try {
      const response = await fetch(
        `${BM_API}/brutto-management/api/v1/vehicles?page=0&size=500`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${tok}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: "{}",
        },
      );
      if (!response.ok) {
        throw new Error(String(response.status));
      }
      const json = await response.json();
      const content = (json?.data?.content ?? []) as Array<
        Record<string, unknown>
      >;
      const mapped = content.map((vehicle) => {
        const plateRaw = String(vehicle.plateNumber ?? "");
        const plate =
          plateRaw.replace(/^(\d{2})(\d{3})([A-Z]+)$/, "$1 $2 $3") || plateRaw;
        return {
          no: 0,
          seq: "",
          carrier: String(vehicle.organizationName ?? ""),
          routeName: String(vehicle.routeVariantName ?? ""),
          routeNum: String(vehicle.routeVariantNumber ?? ""),
          plate,
          gps: vehicle.gpsImei ? String(vehicle.gpsImei) : null,
          model: String(vehicle.vehicleModel ?? ""),
        } as Row;
      });
      // Yo'nalish raqami bo'yicha: ШЙ-1, ШЙ-2, ... keyin korxona va avtobus.
      // numeric: true - ШЙ-2 dan keyin ШЙ-10 to'g'ri keladi.
      mapped.sort(
        (a, b) =>
          a.routeNum.localeCompare(b.routeNum, "uz", { numeric: true }) ||
          a.carrier.localeCompare(b.carrier, "uz") ||
          a.plate.localeCompare(b.plate, "uz"),
      );
      const counters = new Map<string, number>();
      mapped.forEach((row, index) => {
        const groupKey = `${row.carrier}|${row.routeNum}`;
        const seq = (counters.get(groupKey) ?? 0) + 1;
        counters.set(groupKey, seq);
        row.no = index + 1;
        row.seq = String(seq);
      });
      setRows(mapped);
      setLive(true);
      setSource("live");
    } catch {
      setRows([]);
      setLive(false);
      setSource("error");
      // Token eskirgan bo'lishi mumkin: kengaytmadan yangisini so'raymiz.
      try {
        window.dispatchEvent(new Event("bm-dtransport-open-login"));
      } catch {
        // Kengaytma yo'q bo'lsa hech narsa bo'lmaydi.
      }
    }
  }, []);

  useEffect(() => {
    if (!token) {
      return;
    }
    const frame = window.requestAnimationFrame(() => void fetchRows(token));
    return () => window.cancelAnimationFrame(frame);
  }, [token, fetchRows]);

  // Kengaytma token uzatadi.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) {
        return;
      }
      const payload = event.data as {
        source?: string;
        type?: string;
        token?: string;
      } | null;
      if (
        payload?.source !== "bm-dtransport-extension" ||
        payload.type !== "bm-token" ||
        typeof payload.token !== "string"
      ) {
        return;
      }
      const clean = payload.token.trim();
      if (!clean) {
        return;
      }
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

  // Bo'limga kirganda bm.dtransport.uz dan ma'lumot olish uchun tekshiruv.
  useEffect(() => {
    if (requested.current) {
      return;
    }
    requested.current = true;
    const frame = window.requestAnimationFrame(() => {
      try {
        window.dispatchEvent(new Event("bm-dtransport-open-login"));
      } catch {
        // Kengaytma yo'q bo'lsa hech narsa bo'lmaydi.
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const carriers = useMemo(
    () => [...new Set(rows.map((row) => row.carrier).filter(Boolean))].sort(),
    [rows],
  );
  const routes = useMemo(
    () => [...new Set(rows.map((row) => row.routeNum).filter(Boolean))].sort(),
    [rows],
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
  }, [rows, query, carrier, route, bus]);

  // Yangilash: token bo'lsa qayta so'raydi, bo'lmasa kengaytmadan ulashni so'raydi.
  const refresh = useCallback(() => {
    if (token) {
      void fetchRows(token);
      return;
    }
    try {
      window.dispatchEvent(new Event("bm-dtransport-open-login"));
    } catch {
      // Kengaytma yo'q bo'lsa hech narsa bo'lmaydi.
    }
  }, [token, fetchRows]);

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
      rows,
      filtered,
      carriers,
      routes,
      token,
      live,
      source,
      refresh,
    }),
    [
      query,
      carrier,
      route,
      bus,
      rows,
      filtered,
      carriers,
      routes,
      token,
      live,
      source,
      refresh,
    ],
  );

  return (
    <CarriersContext.Provider value={value}>{children}</CarriersContext.Provider>
  );
}

/** Bo'lim uchun standart oynalar. */
export function carriersDefaultWindows(): EditWindow[] {
  const top = 0.06;
  const buttons: Array<[CarriersWidgetId, string, number, number]> = [
    ["search", "Qidiruv", 0, 170],
    ["carrier", "Taşuvçilar", 180, 190],
    ["route", "Yönaliş raqami", 380, 160],
    ["bus", "Avtobus raqami", 550, 160],
    ["refresh", "Yangilaş", 720, 110],
    ["excel", "Excel", 840, 100],
  ];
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
      pinned: true,
    })),
    {
      id: "car-table",
      title: "Avtopark jadvali",
      x: 0,
      y: 0.0665,
      w: 1800,
      h: 0.5,
      opacity: 0.09,
      radius: 28,
      parentId: null,
      right: 0,
      v: 2,
      widget: "car-table",
      fixedLeft: true,
      autoHeight: true,
    },
  ];
}

export function migrateCarriersWindows(list: EditWindow[]): EditWindow[] {
  const items = list.map((item) => ({ ...item }));
  const pinnedWidgets = new Set([
    "car-search",
    "car-carrier",
    "car-route",
    "car-bus",
    "car-refresh",
    "car-excel",
  ]);
  // Tepadagi tugma oynalari qotiriladi.
  items.forEach((item) => {
    if (pinnedWidgets.has(item.widget ?? "")) {
      item.pinned = true;
    }
  });

  // Yangilash tugmasi bo'lmasa, Excel yoniga qo'shiladi.
  if (!items.some((item) => item.widget === "car-refresh")) {
    const excel = items.find((item) => item.widget === "car-excel");
    items.push({
      id: "car-refresh",
      title: "Yangilaş",
      x: excel ? excel.x : 720,
      y: excel ? excel.y : 0,
      w: 110,
      h: excel ? excel.h : 0.06,
      opacity: excel ? excel.opacity : 0.09,
      radius: excel ? excel.radius : 28,
      parentId: null,
      right: 1800 - (excel ? excel.x : 720) - 110,
      v: 2,
      widget: "car-refresh",
      fixedLeft: true,
      pinned: true,
    });
    if (excel) {
      excel.x += 120;
      excel.right = Math.max(0, (excel.right ?? 0) - 120);
    }
  }

  // Eski ko'rinishda jadval 8 ta alohida ustun oynasi edi.
  const columns = items.filter((item) => /^car-col/.test(item.widget ?? ""));
  const base = columns[0];
  const filtered = items.filter((item) => !/^car-col/.test(item.widget ?? ""));
  if (columns.length > 0) {
    const left = Math.min(...columns.map((item) => item.x));
    const top = Math.min(...columns.map((item) => item.y));
    const right = Math.max(...columns.map((item) => item.x + item.w));
    filtered.push({
      id: "car-table",
      title: "Avtopark jadvali",
      x: left,
      y: top + 0.03,
      w: Math.max(400, right - left),
      h: 1.75,
      opacity: base.opacity ?? 0.09,
      radius: base.radius ?? 28,
      parentId: null,
      right: Math.max(0, 1800 - right),
      v: 2,
      widget: "car-table",
      fixedLeft: true,
      autoHeight: true,
    });
  }

  // Sarlavha endi jadvalning o'zida; alohida sarlavha oynasi olib tashlanadi.
  const withoutHead = filtered.filter(
    (item) => item.widget !== "car-tableHead",
  );
  const table = withoutHead.find((item) => item.widget === "car-table");
  if (table) {
    table.autoHeight = true;
    const toolbarBottom = withoutHead
      .filter((item) => pinnedWidgets.has(item.widget ?? ""))
      .reduce((max, item) => Math.max(max, item.y + item.h), 0.06);
    // Tugmalar ostidan boshlanadi va sahifaning o'ng chetigacha cho'ziladi.
    table.y = Math.max(table.y, toolbarBottom);
    table.x = 0;
    table.w = 1800;
    table.right = 0;
  }
  return withoutHead;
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

function RefreshWidget() {
  const { refresh, source } = useCarriers();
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
      title={
        source === "live"
          ? "bm.dtransport.uz dan olindi"
          : source === "error"
            ? "Ma'lumot olinmadi"
            : "Yuklanmoqda"
      }
      className="flex h-full w-full items-center justify-center gap-1.5 text-xs transition hover:bg-white/15"
    >
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot}`} />
      Yangilaş
    </button>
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

/** Excel kabi birlashtirilgan katakli jadval (bitta oyna ichida). */
function MergedTable() {
  const { filtered } = useCarriers();

  const spans = useMemo(() => {
    const carrier = new Array(filtered.length).fill(0);
    const routeName = new Array(filtered.length).fill(0);
    const routeNum = new Array(filtered.length).fill(0);
    let i = 0;
    while (i < filtered.length) {
      let j = i;
      while (
        j < filtered.length &&
        filtered[j].carrier === filtered[i].carrier
      ) {
        j++;
      }
      carrier[i] = j - i;
      i = j;
    }
    i = 0;
    while (i < filtered.length) {
      let j = i;
      const key = `${filtered[i].carrier}|${filtered[i].routeName}|${filtered[i].routeNum}`;
      while (
        j < filtered.length &&
        `${filtered[j].carrier}|${filtered[j].routeName}|${filtered[j].routeNum}` === key
      ) {
        j++;
      }
      routeName[i] = j - i;
      routeNum[i] = j - i;
      i = j;
    }
    return { carrier, routeName, routeNum };
  }, [filtered]);

  const cell =
    "border border-white/10 px-1 py-0.5 text-center align-middle";
  const value = (v: string | null | undefined) =>
    v === null || v === undefined || v === "" ? "" : v;

  return (
    <div className="w-full">
      <div>
        <table
          className="w-full table-fixed border-collapse text-white/90 [&_thead_tr>*]:border-t-0 [&_tfoot_tr>*]:border-b-0 [&_tr>*:first-child]:border-l-0 [&_tr>*:last-child]:border-r-0"
          style={{ fontSize: "clamp(8px, 1.1cqw, 12px)", minWidth: TOTAL_W }}
        >
          <colgroup>
            {COL_W.map((width, i) => (
              <col key={i} style={{ width }} />
            ))}
          </colgroup>
          <thead className="sticky top-0 z-10 bg-white/[0.05] text-[10px] uppercase tracking-wide text-white/75 backdrop-blur-2xl">
            <tr>
              {COL_TITLES.map((title) => (
                <th key={title} className={cell}>
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((row, i) => (
              <tr key={row.no} className="h-[24px]">
                <td className={cell}>{i + 1}</td>
                <td className={cell}>{row.seq}</td>
                {spans.carrier[i] > 0 && (
                  <td className={cell} rowSpan={spans.carrier[i]}>
                    {row.carrier}
                  </td>
                )}
                {spans.routeName[i] > 0 && (
                  <td className={cell} rowSpan={spans.routeName[i]}>
                    {row.routeName}
                  </td>
                )}
                {spans.routeNum[i] > 0 && (
                  <td className={cell} rowSpan={spans.routeNum[i]}>
                    {row.routeNum}
                  </td>
                )}
                <td className={cell}>{value(row.plate)}</td>
                <td className={cell}>{value(row.gps)}</td>
                <td className={cell}>{value(row.model)}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td className={cell} colSpan={8}>
                  Maʼlumot yoʼq
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className="sticky bottom-0 z-10 bg-white/[0.05] font-semibold backdrop-blur-2xl">
            <tr>
              <td className={cell} colSpan={5}>
                JAMI AVTOBUSLAR SONI:
              </td>
              <td className={cell} colSpan={3}>
                {filtered.length}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

export function CarriersWidget({ widget }: { widget: CarriersWidgetId }) {
  const { carriers, routes, carrier, setCarrier, route, setRoute } =
    useCarriers();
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
    case "refresh":
      return <RefreshWidget />;
    case "excel":
      return (
        <a
          data-no-drag="1"
          href="/data/brutto-shartnoma-navoiy.xlsx"
          download="Brutto-Shartnoma Navoiy.xlsx"
          className="flex h-full w-full items-center justify-center gap-1 text-xs transition hover:bg-white/15"
        >
          <Download className="size-3" /> Excel
        </a>
      );
    case "table":
      return <MergedTable />;
    default:
      return null;
  }
}
