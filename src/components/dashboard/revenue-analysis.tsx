"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Download } from "lucide-react";
import type { EditWindow } from "@/lib/editor-layout";
import { useNarrow } from "@/lib/use-narrow";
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
  | "excel"
  // Eski saqlangan joylashuvlar uchun (migratsiya qilinadi).
  | "connect"
  | "table";

const TOKEN_KEY = "bm-atto-token";
const API = "https://adminpanel.atto.uz/v1.0/operator/dashboard";
const CITY_NAVOIY = "862315868686647349";

const emptyPair = (): Pair => ({ count: 0, sum: 0 });
const emptyRows = (): Row[] =>
  [
    "transport",
    "bank",
    "virtual",
    "qr",
    "aggregator",
    "cash",
    "privilege",
    "tariff",
  ].map((key) => ({ key, label: rowLabelInit(key), bus: emptyPair(), metro: emptyPair() }));

const labels: Record<string, string> = {
  transport: "Transport karta",
  bank: "Bank karta",
  virtual: "Virtual karta",
  qr: "QR bilet",
  aggregator: "Agregator",
  cash: "Naqd tölov",
  privilege: "Imtiyozli",
  tariff: "Tarif rejasi",
};
function rowLabelInit(key: string) {
  return labels[key] ?? key;
}

const pad = (n: number) => String(n).padStart(2, "0");
const dateValue = (d: Date) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
const timeValue = (d: Date, end = false) => `${dateValue(d)} ${end ? "23:59" : "00:00"}`;
const apiDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
const parseDate = (text: string) => {
  const m = text.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  const d = m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : new Date();
  const time = text.match(/(\d{2}):(\d{2})/);
  if (time) {
    d.setHours(Number(time[1]), Number(time[2]), 0, 0);
  }
  return d;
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

const rowLabel = (key: string) => labels[key] ?? key;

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
    // ATTO javoblarida ba'zi turlar ichma-ich kalit bilan keladi:
    // data.qr.{bus,metro}, data.tariffs.{bus,metro}.
    if (d.qr) {
      const c = d.qr as Record<string, unknown>;
      read("qr", c.bus, c.metro);
    }
    if (d.tariffs) {
      const c = d.tariffs as Record<string, unknown>;
      read("tariff", c.bus, c.metro);
    }
    // Boshqa manbalar (qr, agregator, naqd, imtiyoz, tarif) {bus, metro} beradi.
    if (bus || metro) {
      read((d.key as string) ?? "other", bus, metro);
    }
  }
  // ATTO dagi barcha qatorlar doim ko'rinadi (javob kelmasa 0 bilan).
  const order = ["transport", "bank", "virtual", "qr", "aggregator", "cash", "privilege", "tariff"];
  return order.map(
    (key) =>
      map.get(key) ?? {
        key,
        label: rowLabel(key),
        bus: emptyPair(),
        metro: emptyPair(),
      },
  );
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
  apply: (checkToken?: boolean) => void;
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
  const [token, setTokenState] = useState(() => {
    try {
      return normalizeToken(window.localStorage.getItem(TOKEN_KEY) ?? "");
    } catch {
      return "";
    }
  });
  const [from, setFrom] = useState(() => timeValue(new Date()));
  const [to, setTo] = useState(() => timeValue(new Date(), true));
  const [city] = useState(CITY_NAVOIY);
  const [rows, setRows] = useState<Row[]>(emptyRows);
  const [loading, setLoading] = useState(false);
  const [demo, setDemo] = useState(true);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState("");
  const [tokenVersion, setTokenVersion] = useState(0);

  const apply = useCallback((checkToken = false) => {
    if (checkToken) {
      try {
        // Kengaytma ATTO ni tekshirib, yangi token keltirsa qayta ishga tushadi.
        window.dispatchEvent(new Event("bm-atto-open-login"));
      } catch {
        // Kengaytma yo'q bo'lsa shunchaki hech narsa bo'lmaydi.
      }
    }
    if (!token) {
      setError("Token kiritilmagan.");
      setRows(emptyRows());
      setDemo(true);
      return;
    }
    setError("");
    const start = parseDate(from);
    const end = parseDate(to);
    const q = `from=${apiDate(start)}&to=${apiDate(end)}&cityIds[]=${city}`;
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
        setRows(emptyRows());
        setDemo(true);
      })
      .finally(() => setLoading(false));
  }, [token, from, to, city]);

  // Brauzer kengaytmasi tokenni shu xabar orqali uzatadi.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) {
        return;
      }
      const data = event.data as {
        source?: string;
        type?: string;
        token?: string;
      } | null;
      if (
        data?.source !== "bm-atto-extension" ||
        data.type !== "atto-token" ||
        typeof data.token !== "string"
      ) {
        return;
      }
      const clean = normalizeToken(data.token);
      if (!clean) {
        return;
      }
      setTokenState(clean);
      try {
        window.localStorage.setItem(TOKEN_KEY, clean);
      } catch {
        // storage unavailable
      }
      // Yangi token keldi: Qöllaş avtomatik qayta bosiladi.
      setTokenVersion((value) => value + 1);
    };
    window.addEventListener("message", onMessage);
    window.dispatchEvent(new Event("bm-atto-request"));
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Token bo'lsa, sayt ochilganda bugungi kun natijalari avtomatik olinadi.
  const autoRan = useRef(false);
  useEffect(() => {
    if (autoRan.current || !token) {
      return;
    }
    autoRan.current = true;
    const frame = window.requestAnimationFrame(() => apply());
    return () => window.cancelAnimationFrame(frame);
  }, [token, apply]);

  // Kengaytma ATTO dan yangi token olib kelsa, so'rov yana avtomatik ketadi.
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  }, [apply]);
  useEffect(() => {
    if (!tokenVersion) {
      return;
    }
    const frame = window.requestAnimationFrame(() => applyRef.current());
    return () => window.cancelAnimationFrame(frame);
  }, [tokenVersion]);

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
  // Foydalanuvchi tartiblagan joylashuv (standart holat).
  const raw: Array<
    [RevenueWidgetId, string, number, number, number, number, number, number]
  > = [
    ["dateFrom", "Dan", 0, 0, 166, 0.06, 1410, 40],
    ["dateTo", "Gacha", 175, 0, 174, 0.06, 1227, 40],
    ["today", "Bugun", 649, 0, 108, 0.06, 819, 28],
    ["yesterday", "Kecha", 530, 0, 108, 0.06, 938, 28],
    ["region", "Viloyat", 1468, 0, 108, 0.06, 0, 28],
    ["apply", "Qöllaş", 358, 0, 160, 0.06, 1058, 28],
    ["excel", "Excel", 1351, 0, 108, 0.06, 117, 28],
    ["tableLabels", "Tölov turi", 0, TABLE_Y, 518, TABLE_H, 1058, 28],
    ["tableCounts", "Sayohatlar", 529, TABLE_Y, 518, TABLE_H, 529, 28],
    ["tableSums", "Summasi", 1058, TABLE_Y, 518, TABLE_H, 0, 28],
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
    <div className="flex h-full items-center justify-center gap-1.5 px-2">
      <span className="shrink-0 text-[11px] text-white/50">{which === "from" ? "Dan:" : "Gaça:"}</span>
      <input
        data-no-drag="1"
        type="datetime-local"
        value={toInputValue(value)}
        onChange={(e) => {
          const next = fromInputValue(e.target.value);
          if (which === "from") setFrom(next);
          else setTo(next);
        }}
        className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none"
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

function ColumnWidget({ part }: { part: "labels" | "counts" | "sums" }) {
  const { rows, loading } = useRevenue();
  const narrow = useNarrow();
  const total = useTotal();
  const head = part === "labels" ? "Tölov turi" : part === "counts" ? "Sayohatlar" : "Summasi";

  const valueOf = (row: Row) =>
    part === "labels" ? row.label : part === "counts" ? fmt(row.bus.count) : fmt(row.bus.sum);
  const totalOf = () =>
    part === "labels" ? "Umumiy" : part === "counts" ? fmt(total.count) : fmt(total.sum);

  const cell = "flex flex-1 items-center justify-center px-1 text-center";
  const size: CSSProperties = { fontSize: "clamp(9px, 2.6cqh, 20px)" };

  // Tor ekranda har bir yozuv kartochka bo'lib chiqadi.
  if (narrow) {
    return (
      <div className="flex h-full flex-col gap-1 overflow-auto p-1 text-[11px]">
        {rows.map((row) => (
          <div
            key={row.key}
            className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.06] px-2 py-1"
          >
            <span className="truncate text-white/60">
              {part === "labels" ? row.label : row.label}
            </span>
            {part !== "labels" && (
              <span className="shrink-0 text-white/90">{valueOf(row)}</span>
            )}
          </div>
        ))}
        <div className="flex items-center justify-between gap-2 rounded-lg bg-white/10 px-2 py-1 font-bold">
          <span>Umumiy</span>
          {part !== "labels" && <span>{totalOf()}</span>}
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      <div
        className={cn(
          "flex h-full flex-col transition-[filter,opacity] duration-300",
          loading && "opacity-40 blur-[3px]",
        )}
      >
        <div
          className={cn(cell, "text-white/40 uppercase tracking-wide")}
          style={{ fontSize: "clamp(8px, 1.8cqh, 12px)" }}
        >
          {head}
        </div>
        {rows.map((row) => (
          <div key={row.key} className={cn(cell, "text-white/90")} style={size}>
            <span className="truncate">{valueOf(row)}</span>
          </div>
        ))}
        <div className={cn(cell, "font-bold")} style={size}>
          {totalOf()}
        </div>
      </div>
      {loading && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="loading-pulse text-[11px] font-medium uppercase tracking-[0.2em] text-slate-400">
            <span className="intro-word-shine">Yuklanmoqda...</span>
          </span>
        </div>
      )}
    </div>
  );
}

function ExcelButton() {
  const { rows, exportCsv } = useRevenue();
  return (
    <button
      data-no-drag="1"
      type="button"
      onClick={() => exportCsv(rows)}
      className="flex h-full w-full items-center justify-center gap-1 text-xs transition hover:bg-white/15"
    >
      <Download className="size-3" /> Excel
    </button>
  );
}

function TableWidget() {
  const { rows, demo, error, updated, exportCsv } = useRevenue();
  const total = useTotal();
  return (
    <div className="flex h-full flex-col p-2">
      <div className="mb-1 flex items-center gap-2">
        <span className="text-xs font-semibold text-white/70">Tölov turlari böyiça sayohatlar</span>
        <button
          data-no-drag="1"
          type="button"
          onClick={() => exportCsv(rows)}
          className="ml-auto flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] transition hover:bg-white/20"
        >
          <Download className="size-3" /> Excel
        </button>
        {demo && <span className="text-[10px] text-white/40">Demo</span>}
        {!demo && updated && (
          <span className="text-[10px] text-emerald-300/80">Jonli · {updated}</span>
        )}
        {error && <span className="truncate text-[10px] text-amber-300/90">{error}</span>}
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
              <td className="px-2 py-1">Umumiy</td>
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
  const { apply, quick, loading, error, demo, updated } = useRevenue();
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
          className="h-full w-full text-xs transition hover:bg-white/10"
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
          className="h-full w-full text-xs transition hover:bg-white/10"
        >
          Kecha
        </button>
      );
    case "region":
      return (
        <div className={cn("flex h-full items-center justify-center gap-1 px-2 text-xs")}>
          <span className="text-white/50">Viloyat:</span>
          <span className="truncate text-white">Navoiy</span>
        </div>
      );
    case "apply": {
      const status = error
        ? "xato"
        : loading
          ? "yuklanmoqda"
          : demo
            ? "Demo"
            : updated
              ? `Jonli ${updated}`
              : "";
      return (
        <button
          data-no-drag="1"
          type="button"
          onClick={() => apply(true)}
          title={error || undefined}
          className="flex h-full w-full items-center justify-center gap-1 text-xs font-semibold transition hover:bg-white/15"
        >
          Qöllaş
          {status && (
            <span className="truncate text-[10px] font-normal text-white/55">
              · {status}
            </span>
          )}
        </button>
      );
    }
    case "excel": {
      return <ExcelButton />;
    }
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
