"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Download, HelpCircle } from "lucide-react";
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
  { key: "cash", label: "Naqd to‘lov", bus: { count: 0, sum: 0 }, metro: { count: 0, sum: 0 } },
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
  token: string;
  setToken: (value: string) => void;
  help: boolean;
  setHelp: (value: boolean) => void;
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
  const [rows, setRows] = useState<Row[]>(demoRows);
  const [help, setHelp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demo, setDemo] = useState(true);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState("");

  const setToken = useCallback((value: string) => {
    const clean = normalizeToken(value);
    setTokenState(clean);
    try {
      window.localStorage.setItem(TOKEN_KEY, clean);
    } catch {
      // storage unavailable
    }
  }, []);

  const apply = useCallback(() => {
    if (!token) {
      setError("Token kiritilmagan. ATTO bog‘lash oynasiga tokenni kiriting.");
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
        setError("ATTO ma’lumotlari olinmadi — token noto‘g‘ri yoki eskirgan.");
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
    const head = "To'lov turi,Avtobus sayohatlar,Avtobus summasi\n";
    const body = list.map((row) => [row.label, row.bus.count, row.bus.sum].join(",")).join("\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", head, body], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "tushum-tahlili.csv";
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const value = useMemo<RevenueState>(
    () => ({ from, setFrom, to, setTo, city, rows, token, setToken, help, setHelp, loading, demo, error, updated, apply, quick, exportCsv }),
    [from, to, city, rows, token, setToken, help, loading, demo, error, updated, apply, quick, exportCsv],
  );

  return <RevenueContext.Provider value={value}>{children}</RevenueContext.Provider>;
}

/** Section defaults: each control is a separate, editable window. */
export function revenueDefaultWindows(): EditWindow[] {
  // Standart joylashuv live saytda tartiblab qo'yilgan holatdan olingan.
  const raw: Array<
    [RevenueWidgetId, string, number, number, number, number, number, number]
  > = [
    ["dateFrom", "Dan", 0, 0, 150, 0.06046511627906977, 1658, 40],
    ["dateTo", "Gacha", 158, 0, 150, 0.06046511627906977, 1500, 40],
    ["today", "Bugun", 496, 0, 58, 0.06046511627906977, 1254, 28],
    ["yesterday", "Kecha", 425, 0, 60, 0.06046511627906977, 1323, 28],
    ["region", "Viloyat", 1256, 0, 152, 0.06046511627906977, 400, 28],
    ["apply", "Qo‘llash", 318, 0, 95, 0.06046511627906977, 1395, 28],
    ["connect", "ATTO bog‘lash", 1420, 0, 380, 0.06046511627906977, 8, 40],
    ["table", "Tushum jadvali", 0, 0.07435344827586207, 1800, 0.33189655172413796, 8, 28],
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

function DateField({ which }: { which: "from" | "to" }) {
  const { from, setFrom, to, setTo } = useRevenue();
  return (
    <div className="flex h-full items-center gap-1.5 px-2">
      <span className="shrink-0 text-[9px] text-white/50">{which === "from" ? "Dan" : "Gacha"}</span>
      <input
        data-no-drag="1"
        value={which === "from" ? from : to}
        onChange={(e) => (which === "from" ? setFrom(e.target.value) : setTo(e.target.value))}
        className="min-w-0 flex-1 bg-transparent text-[10px] text-white outline-none"
      />
    </div>
  );
}

function TableWidget() {
  const { rows, demo, error, updated, exportCsv } = useRevenue();
  const total = rows.reduce(
    (acc, row) => ({ count: acc.count + row.bus.count, sum: acc.sum + row.bus.sum }),
    { count: 0, sum: 0 },
  );
  return (
    <div className="flex h-full flex-col p-2">
      <div className="mb-1 flex items-center gap-2">
        <span className="text-[10px] font-semibold text-white/70">To‘lov turlari bo‘yicha sayohatlar</span>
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
        {error && (
          <span className="truncate text-[9px] text-amber-300/90">{error}</span>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full text-left text-[10px]">
          <thead className="sticky top-0 bg-white/[0.04] text-white/45">
            <tr>
              <th className="px-2 py-1">To‘lov turi</th>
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

function ConnectWidget() {
  const { token, setToken, help, setHelp } = useRevenue();
  return (
    <div className="relative flex h-full items-center gap-1.5 px-2">
      <button
        data-no-drag="1"
        type="button"
        title="Token qanday olinadi"
        onClick={() => setHelp(!help)}
        className="grid size-4 shrink-0 place-items-center rounded-full bg-white/15 text-[9px] font-bold"
      >
        <HelpCircle className="size-3" />
      </button>
      <input
        data-no-drag="1"
        value={token}
        onChange={(e) => setToken(e.target.value)}
        placeholder="token"
        className="min-w-0 flex-1 bg-transparent text-[9px] text-white outline-none placeholder:text-white/40"
      />
      {help &&
        createPortal(
          <div
            className="fixed left-4 top-16 z-[200] w-60 rounded-xl border border-white/15 bg-[#0b1018] p-3 text-[10px] leading-relaxed text-white/85 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="mb-1 font-semibold text-white">Token qanday olinadi?</p>
            1. <b>dashboard.atto.uz</b> ga kiring (login + captcha).<br />
            2. <b>F12</b> → <b>Консоль</b> → <b>document.cookie</b> yozing.<br />
            3. <b>token=...</b> qiymatini nusxalang.<br />
            4. Uni shu oynaga kiriting va <b>Qo‘llash</b> bosing.
          </div>,
          document.body,
        )}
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
          {loading ? "..." : "Qo‘llash"}
        </button>
      );
    case "connect":
      return <ConnectWidget />;
    case "table":
      return <TableWidget />;
    default:
      return null;
  }
}
