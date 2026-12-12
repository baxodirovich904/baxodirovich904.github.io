"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Download } from "lucide-react";
import type { EditWindow } from "@/lib/editor-layout";
import { cn } from "@/lib/cn";

type Pair = { count: number; sum: number };
type Row = {
  key: string;
  label: string;
  bus: Pair;
  metro: Pair;
};

export type RevenueWidgetId =
  | "dateFrom"
  | "dateTo"
  | "today"
  | "yesterday"
  | "region"
  | "apply"
  | "tableLabels"
  | "tableCounts"
  | "tableSums"
  // Eski saqlangan joylashuvlar uchun (migratsiya qilinadi).
  | "connect"
  | "table";

const TOKEN_KEY = "bm-atto-token";
const API = "https://adminpanel.atto.uz/v1.0/operator/dashboard";
const CITY_NAVOIY = "862315868686647349";

const demoRows: Row[] = [
  { key: "transport", label: "Transport karta", bus: { count: 156, sum: 302000 }, metro: { count: 0, sum: 0 } },
  { key: "bank", label: "Bank karta", bus: { count: 27264, sum: 54430000 }, metro: { count: 0, sum: 0 } },
  { key: "virtual", label: "Virtual karta", bus: { count: 26, sum: 51000 }, metro: { count: 0, sum: 0 } },
  { key: "qr", label: "QR bilet", bus: { count: 0, sum: 0 }, metro: { count: 0, sum: 0 } },
  { key: "aggregator", label: "Agregator", bus: { count: 0, sum: 0 }, metro: { count: 0, sum: 0 } },
  { key: "cash", label: "Naqd tölov", bus: { count: 0, sum: 0 }, metro: { count: 0, sum: 0 } },
  { key: "privilege", label: "Imtiyozli", bus: { count: 221, sum: 0 }, metro: { count: 0, sum: 0 } },
  { key: "tariff", label: "Tarif rejasi", bus: { count: 52, sum: 0 }, metro: { count: 0, sum: 0 } },
];

const pad = (n: number) => String(n).padStart(2, "0");
const dateValue = (d: Date) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
const timeValue = (d: Date, end = false) => `${dateValue(d)} ${end ? "23:59" : "00:00"}`;
const apiDate = (d: Date, end = false) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${end ? "23:59:59" : "00:00:00"}`;
const parseDate = (text: string) => {
  const m = text.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : new Date();
};
/** "12.12.2026 09:30" <-> datetime-local ("2026-12-12T09:30"). */
const toInputValue = (text: string) => {
  const d = parseDate(text);
  const time = text.match(/(\d{2}):(\d{2})/);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${time ? `${time[1]}:${time[2]}` : "00:00"}`;
};
const fromInputValue = (value: string) => {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}` : value;
};
const fmt = (n: number) => new Intl.NumberFormat("uz-UZ").format(n);
const normalizeToken = (value: string) =>
  value
    .trim()
    .replace(/^token\s*[=:]\s*/i, "")
    .replace(/^['"ʼ;\s]+|['"ʼ;\s]+$/g, "");

function pairFrom(value: unknown): Pair {
  const o = value as { paidCount?: number; paidSum?: number; count?: number; sum?: number } | null;
  return {
    count: Number(o?.paidCount ?? o?.count ?? 0),
    sum: Number(o?.paidSum ?? o?.sum ?? 0),
  };
}

const rowLabel = (key: string) =>
  demoRows.find((row) => row.key === key)?.label ?? key;

/** API javoblaridan haqiqiy qiymatlarni oladi (demo bilan aralashtirmaydi). */
function collectRows(...sources: unknown[]): Row[] {
  const map = new Map<string, Row>();
  const read = (key: string, a: unknown, b?: unknown) => {
    const row = map.get(key) ?? {
      key,
      label: rowLabel(key),
      bus: { count: 0, sum: 0 },
      metro: { count: 0, sum: 0 },
    };
    const bus = pairFrom(a);
    const metro = pairFrom(b);
    map.set(key, {
      ...row,
      bus: { count: row.bus.count + bus.count, sum: row.bus.sum + bus.sum },
      metro: { count: row.metro.count + metro.count, sum: row.metro.sum + metro.sum },
    });
  };
  for (const source of sources) {
    const d = ((source as { data?: Record<string, unknown> })?.data ?? source) as
      | Record<string, unknown>
      | null;
    if (!d || typeof d !== "object") continue;
    const bus = d.bus as Record<string, unknown> | undefined;
    const metro = d.metro as Record<string, unknown> | undefined;
    if (d.transportCards) {
      const c = d.transportCards as Record<string, unknown>;
      read("transport", c.bus, c.metro);
    }
    if (d.bankCards) {
      const c = d.bankCards as Record<string, unknown>;
      read("bank", c.bus, c.metro);
    }
    if (d.virtualCards) {
      const c = d.virtualCards as Record<string, unknown>;
      read("virtual", c.bus, c.metro);
    }
    // Boshqa manbalar (qr, agregator, naqd, imtiyoz, tarif) {bus, metro} beradi.
    if (bus || metro) {
      read((d.key as string) ?? "other", bus, metro);
    }
  }
  return [...map.values()];
}

type RevenueState = {
  from: string;
  setFrom: (value: string) => void;
  to: string;
  setTo: (value: string) => void;
  city: string;
  rows: Row[];
  loading: boolean;
  demo: boolean;
  error: string;
  updated: string;
  apply: () => void;
  quick: (kind: "Bugun" | "Kecha") => void;
  exportCsv: (rows: Row[]) => void;
};

const RevenueContext = createContext<RevenueState | null>(null);

export function useRevenue() {
  const value = useContext(RevenueContext);
  if (!value) {
    throw new Error("RevenueProvider topilmadi");
  }
  return value;
}

export function RevenueProvider({ children }: { children: ReactNode }) {
  const [token] = useState(() => {
    try {
      return normalizeToken(window.localStorage.getItem(TOKEN_KEY) ?? "");
    } catch {
      return "";
    }
  });
  const [from, setFrom] = useState(() => timeValue(new Date()));
  const [to, setTo] = useState(() => timeValue(new Date(), true));
  const [city] = useState(CITY_NAVOIY);
  const [rows, setRows] = useState<Row[]>(demoRows);
  const [loading, setLoading] = useState(false);
  const [demo, setDemo] = useState(true);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState("");

  const apply = useCallback(() => {
    if (!token) {
      setError("Token kiritilmagan.");
      setRows(demoRows);
      setDemo(true);
      return;
    }
    setError("");
    const start = parseDate(from);
    const end = parseDate(to);
    const q = `from=${apiDate(start)}&to=${apiDate(end, true)}&cityIds[]=${city}`;
    const get = async (url: string) => {
      const response = await fetch(url, {
        headers: { token, language: "uz", Accept: "application/json" },
      });
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    };
    setLoading(true);
    Promise.allSettled([
      get(`${API}/main/trans-cards/new/v2?${q}`),
      get(`${API}/main/qr/ocity?${q}`),
      get(`${API}/main/aggregator/qr?${q}`),
      get(`${API}/main/bus-cash-qr/new?${q}`),
      get(`${API}/main/privilege?${q}`),
      get(`${API}/main/tariffs?${q}`),
    ])
      .then((results) => {
        const values = results.map((r) => (r.status === "fulfilled" ? r.value : null));
        if (!values.some(Boolean)) throw new Error("empty");
        const keys = ["cards", "qr", "aggregator", "cash", "privilege", "tariff"];
        const tagged = values.map((value, i) => {
          if (!value) return null;
          const data = (value as { data?: Record<string, unknown> }).data ?? value;
          return { data: { ...(data as Record<string, unknown>), key: keys[i] } };
        });
        setRows(collectRows(...tagged));
        setDemo(false);
        setUpdated(
          new Date().toLocaleTimeString("uz-UZ", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        );
      })
      .catch(() => {
        setError("ATTO maʼlumotlari olinmadi — token noto‘g‘ri yoki eskirgan.");
        setRows(demoRows);
        setDemo(true);
      })
      .finally(() => setLoading(false));
  }, [token, from, to, city]);

  const quick = useCallback((kind: "Bugun" | "Kecha") => {
    const day = new Date();
    if (kind === "Kecha") day.setDate(day.getDate() - 1);
    setFrom(timeValue(day));
    setTo(timeValue(day, true));
  }, []);

  const exportCsv = useCallback((list: Row[]) => {
    const head = "Tölov turi,Avtobus sayohatlar,Avtobus summasi\n";
    const body = list.map((row) => [row.label, row.bus.count, row.bus.sum].join(",")).join("\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", head, body], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "tuşum-tahlili.csv";
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const value = useMemo<RevenueState>(
    () => ({ from, setFrom, to, setTo, city, rows, loading, demo, error, updated, apply, quick, exportCsv }),
    [from, to, city, rows, loading, demo, error, updated, apply, quick, exportCsv],
  );

  return <RevenueContext.Provider value={value}>{children}</RevenueContext.Provider>;
}

const TABLE_Y = 0.07435344827586207;
const TABLE_H = 1 - TABLE_Y;

/** Section defaults: each control is a separate, editable window. */
export function revenueDefaultWindows(): EditWindow[] {
  const raw: Array<
    [RevenueWidgetId, string, number, number, number, number, number, number]
  > = [
    ["dateFrom", "Dan", 0, 0, 150, 0.06046511627906977, 1658, 40],
    ["dateTo", "Gacha", 158, 0, 150, 0.06046511627906977, 1500, 40],
    ["today", "Bugun", 496, 0, 58, 0.06046511627906977, 1254, 28],
    ["yesterday", "Kecha", 425, 0, 60, 0.06046511627906977, 1323, 28],
    ["region", "Viloyat", 1420, 0, 380, 0.06046511627906977, 8, 28],
    ["apply", "Qöllaş", 318, 0, 95, 0.06046511627906977, 1395, 28],
    ["tableLabels", "Tölov turi", 0, TABLE_Y, 600, TABLE_H, 1200, 28],
    ["tableCounts", "Sayohatlar", 600, TABLE_Y, 600, TABLE_H, 600, 28],
    ["tableSums", "Summasi", 1200, TABLE_Y, 600, TABLE_H, 0, 28],
  ];
  return raw.map(([widget, title, x, y, w, h, right, radius]) => ({
    id: `rev-${widget}`,
    title,
    x,
    y,
    w,
    h,
    opacity: 0.09,
    radius,
    parentId: null,
    right,
    v: 2,
    widget,
    fixedLeft: true,
  }));
}

/** Eski joylashuvni yangi oynalarga o'tkazadi (idempotent). */
export function migrateRevenueWindows(list: EditWindow[]): EditWindow[] {
  let out = list.map((item) => ({ ...item }));

  if (out.some((item) => item.widget === "connect")) {
    const connect = out.find((item) => item.widget === "connect")!;
    out = out.filter((item) => item.widget !== "connect" && item.widget !== "region");
    out.push({
      ...connect,
      id: "rev-region",
      widget: "region",
      title: "Viloyat",
    });
  }

  const table = out.find((item) => item.widget === "table");
  if (table) {
    out = out.filter((item) => item.widget !== "table");
    const third = table.w / 3;
    const h = Math.max(table.h, 1 - table.y);
    const parts: Array<[RevenueWidgetId, string]> = [
      ["tableLabels", "Tölov turi"],
      ["tableCounts", "Sayohatlar"],
      ["tableSums", "Summasi"],
    ];
    parts.forEach(([widget, title], i) => {
      const x = table.x + third * i;
      out.push({
        ...table,
        id: `rev-${widget}`,
        widget,
        title,
        x,
        w: third,
        h,
        right: Math.max(0, 1800 - x - third),
      });
    });
  }

  return out;
}

function DateField({ which }: { which: "from" | "to" }) {
  const { from, setFrom, to, setTo } = useRevenue();
  const value = which === "from" ? from : to;
  return (
    <div className="flex h-full items-center gap-1.5 px-2">
      <span className="shrink-0 text-[9px] text-white/50">{which === "from" ? "Dan" : "Gacha"}</span>
      <input
        data-no-drag="1"
        type="datetime-local"
        value={toInputValue(value)}
        onChange={(e) => {
          const next = fromInputValue(e.target.value);
          if (which === "from") setFrom(next);
          else setTo(next);
        }}
        className="min-w-0 flex-1 bg-transparent text-[10px] text-white outline-none"
      />
    </div>
  );
}

function useTotal() {
  const { rows } = useRevenue();
  return rows.reduce(
    (acc, row) => ({ count: acc.count + row.bus.count, sum: acc.sum + row.bus.sum }),
    { count: 0, sum: 0 },
  );
}

function HeaderBadges() {
  const { demo, error, updated } = useRevenue();
  return (
    <>
      {demo && <span className="text-[8px] text-white/40">Demo</span>}
      {!demo && updated && (
        <span className="text-[8px] text-emerald-300/80">Jonli · {updated}</span>
      )}
      {error && <span className="truncate text-[9px] text-amber-300/90">{error}</span>}
    </>
  );
}

const rowClass =
  "flex h-[24px] items-center border-t border-white/10 px-2 text-[10px]";

function ColumnWidget({ part }: { part: "labels" | "counts" | "sums" }) {
  const { rows, exportCsv } = useRevenue();
  const total = useTotal();
  const head = part === "labels" ? "Tölov turi" : part === "counts" ? "Sayohatlar" : "Summasi";

  const valueOf = (row: Row) =>
    part === "labels" ? row.label : part === "counts" ? fmt(row.bus.count) : fmt(row.bus.sum);
  const totalOf = () =>
    part === "labels" ? "Baarcha sayohatlar" : part === "counts" ? fmt(total.count) : fmt(total.sum);

  return (
    <div className="flex h-full flex-col p-1.5">
      <div className="mb-1 flex items-center gap-2">
        <span className="text-[10px] font-semibold text-white/70">{head}</span>
        {part === "labels" && (
          <>
            <button
              data-no-drag="1"
              type="button"
              onClick={() => exportCsv(rows)}
              className="ml-auto flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[9px] transition hover:bg-white/20"
            >
              <Download className="size-3" /> Excel
            </button>
            <HeaderBadges />
          </>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {rows.map((row) => (
          <div key={row.key} className={rowClass}>
            <span className="truncate">{valueOf(row)}</span>
          </div>
        ))}
        <div className={cn(rowClass, "border-t-white/20 font-bold")}>{totalOf()}</div>
      </div>
    </div>
  );
}

function TableWidget() {
  const { rows, demo, error, updated, exportCsv } = useRevenue();
  const total = useTotal();
  return (
    <div className="flex h-full flex-col p-2">
      <div className="mb-1 flex items-center gap-2">
        <span className="text-[10px] font-semibold text-white/70">Tölov turlari böyiça sayohatlar</span>
        <button
          data-no-drag="1"
          type="button"
          onClick={() => exportCsv(rows)}
          className="ml-auto flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[9px] transition hover:bg-white/20"
        >
          <Download className="size-3" /> Excel
        </button>
        {demo && <span className="text-[8px] text-white/40">Demo</span>}
        {!demo && updated && (
          <span className="text-[8px] text-emerald-300/80">Jonli · {updated}</span>
        )}
        {error && <span className="truncate text-[9px] text-amber-300/90">{error}</span>}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full text-left text-[10px]">
          <thead className="sticky top-0 bg-white/[0.04] text-white/45">
            <tr>
              <th className="px-2 py-1">Tölov turi</th>
              <th className="px-2 py-1">Sayohatlar</th>
              <th className="px-2 py-1">Summasi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-t border-white/10">
                <td className="px-2 py-1">{row.label}</td>
                <td className="px-2 py-1">{fmt(row.bus.count)}</td>
                <td className="px-2 py-1">{fmt(row.bus.sum)}</td>
              </tr>
            ))}
            <tr className="border-t border-white/20 font-bold">
              <td className="px-2 py-1">Baarcha sayohatlar</td>
              <td className="px-2 py-1">{fmt(total.count)}</td>
              <td className="px-2 py-1">{fmt(total.sum)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function RevenueWidget({ widget }: { widget: RevenueWidgetId }) {
  const { apply, quick, loading } = useRevenue();
  switch (widget) {
    case "dateFrom":
      return <DateField which="from" />;
    case "dateTo":
      return <DateField which="to" />;
    case "today":
      return (
        <button
          data-no-drag="1"
          type="button"
          onClick={() => quick("Bugun")}
          className="h-full w-full text-[10px] transition hover:bg-white/10"
        >
          Bugun
        </button>
      );
    case "yesterday":
      return (
        <button
          data-no-drag="1"
          type="button"
          onClick={() => quick("Kecha")}
          className="h-full w-full text-[10px] transition hover:bg-white/10"
        >
          Kecha
        </button>
      );
    case "region":
      return (
        <div className={cn("flex h-full items-center gap-1 px-2 text-[10px]")}>
          <span className="text-white/50">Viloyat:</span>
          <span className="truncate text-white">Navoiy</span>
        </div>
      );
    case "apply":
      return (
        <button
          data-no-drag="1"
          type="button"
          onClick={apply}
          className="h-full w-full text-[10px] font-semibold transition hover:bg-white/15"
        >
          {loading ? "..." : "Qöllaş"}
        </button>
      );
    case "tableLabels":
      return <ColumnWidget part="labels" />;
    case "tableCounts":
      return <ColumnWidget part="counts" />;
    case "tableSums":
      return <ColumnWidget part="sums" />;
    case "table":
      return <TableWidget />;
    default:
      return null;
  }
}
