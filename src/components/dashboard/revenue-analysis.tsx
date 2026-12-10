"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Download,
  MapPin,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/cn";

type Pair = { count: number; sum: number };
type Row = {
  key: string;
  label: string;
  bus: Pair;
  metro: Pair;
};
type Merchant = {
  name: string;
  unpaid: Pair;
  paid: Pair;
  total: Pair;
};

const TOKEN_KEY = "bm-atto-token";
const API = "https://adminpanel.atto.uz/v1.0/operator/dashboard";
const CITY_NAVOIY = "567693733802278884";

const paymentTypes: Array<{ key: string; label: string }> = [
  { key: "transport", label: "Transport karta" },
  { key: "bank", label: "Bank karta" },
  { key: "virtual", label: "Virtual karta" },
  { key: "qr", label: "QR bilet" },
  { key: "aggregator", label: "Agregator" },
  { key: "cash", label: "Naqd to‘lov" },
  { key: "privilege", label: "Imtiyozli" },
  { key: "tariff", label: "Tarif rejasi" },
];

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

const demoMerchants: Record<string, Merchant[]> = {
  bank: [
    { name: "AVTOBUS", unpaid: { count: 559, sum: 1118000 }, paid: { count: 26721, sum: 53342000 }, total: { count: 27280, sum: 54460000 } },
    { name: "“AXMEDOV GRAND GROUP” MCHJ", unpaid: { count: 111, sum: 222000 }, paid: { count: 4485, sum: 8949200 }, total: { count: 4596, sum: 9171200 } },
    { name: "“NAVOIY TRANSPORT EKSPEDITORLIK” MCHJ", unpaid: { count: 51, sum: 102000 }, paid: { count: 2082, sum: 4156800 }, total: { count: 2133, sum: 4258800 } },
    { name: "“NAVSHAHTRANSXIZMAT” MCHJ", unpaid: { count: 397, sum: 794000 }, paid: { count: 20154, sum: 40236000 }, total: { count: 20551, sum: 41030000 } },
  ],
};

const pad = (n: number) => String(n).padStart(2, "0");
const dateValue = (d: Date) =>
  `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
const timeValue = (d: Date, end = false) =>
  `${dateValue(d)} ${end ? "23:59" : "00:00"}`;
const apiDate = (d: Date, end = false) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${end ? "23:59:59" : "00:00:00"}`;
const parseDate = (text: string) => {
  const m = text.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  if (!m) {
    return new Date();
  }
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
};
const fmt = (n: number) => new Intl.NumberFormat("uz-UZ").format(n);

function pairFrom(value: unknown): Pair {
  const o = value as { paidCount?: number; paidSum?: number; count?: number; sum?: number } | null;
  return {
    count: Number(o?.paidCount ?? o?.count ?? 0),
    sum: Number(o?.paidSum ?? o?.sum ?? 0),
  };
}

function collectRows(...sources: unknown[]): Row[] {
  const map = new Map<string, Row>();
  demoRows.forEach((row) => map.set(row.key, { ...row }));
  for (const source of sources) {
    const data = (source as { data?: Record<string, unknown> })?.data ?? source;
    if (!data || typeof data !== "object") {
      continue;
    }
    const d = data as Record<string, unknown>;
    const set = (key: string, a: unknown, b?: unknown) => {
      const row = map.get(key);
      if (!row) return;
      const v = (pairFrom(a).count || pairFrom(b).count) ? pairFrom(a) : pairFrom(b);
      if (v.count || v.sum) {
        row.bus = v;
        row.metro = pairFrom(b);
      }
    };
    if (d.transportCards) set("transport", (d.transportCards as Record<string, unknown>).bus, (d.transportCards as Record<string, unknown>).metro);
    if (d.bankCards) set("bank", (d.bankCards as Record<string, unknown>).bus, (d.bankCards as Record<string, unknown>).metro);
    if (d.virtualCards) set("virtual", (d.virtualCards as Record<string, unknown>).bus, (d.virtualCards as Record<string, unknown>).metro);
    for (const key of ["qr", "aggregator", "cash", "privilege", "tariff"]) {
      if (d[key]) set(key, (d[key] as Record<string, unknown>).bus, (d[key] as Record<string, unknown>).metro);
    }
  }
  return [...map.values()];
}

export function RevenueAnalysis() {
  const [token, setToken] = useState(() => {
    try {
      return window.localStorage.getItem(TOKEN_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [tokenDraft, setTokenDraft] = useState(token);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [from, setFrom] = useState(timeValue(new Date()));
  const [to, setTo] = useState(timeValue(new Date(), true));
  const [city, setCity] = useState(CITY_NAVOIY);
  const [cities, setCities] = useState<Array<{ id: string; name: string }>>([
    { id: CITY_NAVOIY, name: "Навоий" },
  ]);
  const [rows, setRows] = useState<Row[]>(demoRows);
  const [type, setType] = useState<string | null>(null);
  const [detail, setDetail] = useState(false);
  const [view, setView] = useState<"grid" | "table">("grid");
  const [loading, setLoading] = useState(false);
  const [demo, setDemo] = useState(true);

  const range = useMemo(() => ({ from: parseDate(from), to: parseDate(to) }), [from, to]);

  const fetchJson = async (url: string) => {
    const response = await fetch(url, {
      headers: { token, language: "uz", Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error(String(response.status));
    }
    return response.json();
  };

  const load = async () => {
    if (!token) {
      setRows(demoRows);
      setDemo(true);
      return;
    }
    setLoading(true);
    const q = `from=${apiDate(range.from)}&to=${apiDate(range.to, true)}&cityIds[]=${city}`;
    try {
      const [cards, qr, agg, cash, privilege, tariffs] = await Promise.allSettled([
        fetchJson(`${API}/main/trans-cards/new/v2?${q}`),
        fetchJson(`${API}/main/qr/ocity?${q}`),
        fetchJson(`${API}/main/aggregator/qr?${q}`),
        fetchJson(`${API}/main/bus-cash-qr/new?${q}`),
        fetchJson(`${API}/main/privilege?${q}`),
        fetchJson(`${API}/main/tariffs?${q}`),
      ]);
      const values = [cards, qr, agg, cash, privilege, tariffs].map((r) =>
        r.status === "fulfilled" ? r.value : null,
      );
      if (!values.some(Boolean)) {
        throw new Error("empty");
      }
      setRows(collectRows(...values));
      setDemo(false);
    } catch {
      setRows(demoRows);
      setDemo(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) {
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      void load();
      fetchJson(`${API}/transaction/cities`)
        .then((json) => {
          const list = (json?.data?.cities ?? json?.data ?? []) as Array<{ id?: string; name?: string }>;
          if (Array.isArray(list) && list.length) {
            setCities(list.map((c) => ({ id: String(c.id ?? ""), name: c.name ?? "—" })));
          }
        })
        .catch(() => undefined);
    });
    return () => window.cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const quick = (kind: string) => {
    const end = new Date();
    const start = new Date(end);
    if (kind === "Kecha") {
      start.setDate(start.getDate() - 1);
      end.setDate(end.getDate() - 1);
    } else if (kind === "Hafta") {
      start.setDate(start.getDate() - 7);
    } else if (kind === "Yarim oy") {
      start.setDate(start.getDate() - 15);
    } else if (kind === "Bir Oy") {
      start.setMonth(start.getMonth() - 1);
    }
    setFrom(timeValue(start));
    setTo(timeValue(end, true));
    window.setTimeout(() => void load(), 0);
  };

  const totals = useMemo(() => {
    const all = rows.reduce(
      (acc, row) => ({
        bus: { count: acc.bus.count + row.bus.count, sum: acc.bus.sum + row.bus.sum },
        metro: { count: acc.metro.count + row.metro.count, sum: acc.metro.sum + row.metro.sum },
      }),
      { bus: { count: 0, sum: 0 }, metro: { count: 0, sum: 0 } },
    );
    return all;
  }, [rows]);

  const current = rows.find((row) => row.key === type);
  const merchants: Merchant[] = useMemo(() => {
    if (!current) return [];
    const source = demoMerchants[current.key] ?? [];
    if (source.length) return source;
    const paid = current.bus;
    const unpaid = { count: Math.round(paid.count * 0.02), sum: Math.round(paid.sum * 0.02) };
    return [
      {
        name: "AVTOBUS",
        unpaid,
        paid: { count: paid.count - unpaid.count, sum: paid.sum - unpaid.sum },
        total: paid,
      },
    ];
  }, [current]);

  const exportCsv = () => {
    const head = "Nomi,To'lanmagan soni,To'lanmagan summa,To'langan soni,To'langan summa,Jami soni,Jami summa\n";
    const body = merchants
      .map((m) =>
        [m.name, m.unpaid.count, m.unpaid.sum, m.paid.count, m.paid.sum, m.total.count, m.total.sum].join(","),
      )
      .join("\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", head, body], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "tushum-tahlili.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const controls = (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-2">
        <span className="text-[10px] text-white/50">Dan</span>
        <input
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="w-[130px] bg-transparent text-[11px] text-white outline-none"
        />
      </label>
      <span className="text-white/35">—</span>
      <label className="flex items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-2">
        <span className="text-[10px] text-white/50">Gacha</span>
        <input
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="w-[130px] bg-transparent text-[11px] text-white outline-none"
        />
      </label>
      <div className="flex flex-wrap gap-1">
        {["Bugun", "Kecha", "Hafta", "Yarim oy", "Bir Oy"].map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => quick(name)}
            className="rounded-lg bg-white/[0.06] px-2 py-1.5 text-[10px] text-white/70 transition hover:bg-white/15"
          >
            {name}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-1 rounded-xl bg-white/[0.06] px-3 py-2 text-[10px] text-white/60">
        <MapPin className="size-3" />
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="max-w-[130px] bg-transparent text-[11px] text-white outline-none"
        >
          {cities.map((c) => (
            <option key={c.id} value={c.id} className="bg-night-900">
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={() => void load()}
        className="flex items-center gap-1 rounded-xl bg-white/15 px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-white/25"
      >
        {loading ? <RefreshCw className="size-3 animate-spin" /> : <CalendarDays className="size-3" />}
        Qo‘llash
      </button>
      <button
        type="button"
        onClick={() => setTokenOpen((value) => !value)}
        className="ml-auto rounded-xl bg-white/[0.06] px-3 py-2 text-[10px] text-white/60 transition hover:bg-white/15"
      >
        {token ? "ATTO ulangan" : "ATTO bog‘lash"}
      </button>
    </div>
  );

  if (tokenOpen) {
    return (
      <div className="mx-auto max-w-xl rounded-[22px] bg-white/[0.07] p-5 text-white">
        <p className="text-sm font-semibold">ATTO bog‘lash</p>
        <p className="mt-1 text-[11px] leading-relaxed text-white/60">
          dashboard.atto.uz saytiga kiring, so‘ng token qiymatini shu yerga kiriting. U faqat shu
          brauzerda saqlanadi.
        </p>
        <input
          value={tokenDraft}
          onChange={(e) => setTokenDraft(e.target.value)}
          placeholder="token"
          className="mt-3 w-full rounded-xl bg-white/10 px-3 py-2 text-xs outline-none"
        />
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => {
              try {
                window.localStorage.setItem(TOKEN_KEY, tokenDraft.trim());
              } catch {
                // storage unavailable
              }
              setToken(tokenDraft.trim());
              setTokenOpen(false);
            }}
            className="rounded-xl bg-white/20 px-4 py-2 text-[11px] font-semibold"
          >
            Saqlash
          </button>
          <button
            type="button"
            onClick={() => setTokenOpen(false)}
            className="rounded-xl bg-white/10 px-4 py-2 text-[11px]"
          >
            Bekor qilish
          </button>
        </div>
      </div>
    );
  }

  if (type && current) {
    return (
      <div className="text-white">
        <button
          type="button"
          onClick={() => setType(null)}
          className="mb-3 flex items-center gap-1 text-[11px] text-white/60 transition hover:text-white"
        >
          <ArrowLeft className="size-3" /> Hamma sayohatlar
        </button>
        <h2 className="text-sm font-bold">{current.label} tranzaksiyalari</h2>
        {controls}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-[11px] text-white/70">
            <input
              type="checkbox"
              checked={detail}
              onChange={(e) => setDetail(e.target.checked)}
              className="accent-white/70"
            />
            Batafsil ko‘rsatish
          </label>
          {(["grid", "table"] as const).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setView(name)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[10px] transition",
                view === name ? "bg-white/20 text-white" : "bg-white/[0.06] text-white/60",
              )}
            >
              {name === "grid" ? "Ustun" : "Jadval"}
            </button>
          ))}
          <button
            type="button"
            onClick={exportCsv}
            className="ml-auto flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-[10px] transition hover:bg-white/20"
          >
            <Download className="size-3" /> Excelga eksport
          </button>
          {demo && <span className="text-[9px] text-white/40">Demo ma’lumotlar</span>}
        </div>

        {view === "grid" ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {merchants.map((m) => (
              <div key={m.name} className="rounded-[20px] bg-white/[0.06] p-4">
                <p className="truncate text-[11px] font-semibold">{m.name}</p>
                <p className="mt-2 text-[10px] text-white/50">Sayohatlar</p>
                <p className="text-lg font-bold">{fmt(m.total.count)}</p>
                {detail && (
                  <p className="text-[10px] text-white/50">
                    To‘langan {fmt(m.paid.count)} · To‘lanmagan {fmt(m.unpaid.count)}
                  </p>
                )}
                <p className="mt-1 text-[10px] text-white/50">Summa</p>
                <p className="text-lg font-bold">{fmt(m.total.sum)}</p>
                {detail && (
                  <p className="text-[10px] text-white/50">
                    To‘langan {fmt(m.paid.sum)} · To‘lanmagan {fmt(m.unpaid.sum)}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[20px] bg-white/[0.05]">
            <table className="w-full text-left text-[10px]">
              <thead className="text-white/50">
                <tr>
                  <th className="px-3 py-2">Nomi</th>
                  <th className="px-3 py-2">To‘lanmagan soni</th>
                  <th className="px-3 py-2">To‘lanmagan summa</th>
                  <th className="px-3 py-2">To‘langan soni</th>
                  <th className="px-3 py-2">To‘langan summa</th>
                  <th className="px-3 py-2">Jami soni</th>
                  <th className="px-3 py-2">Jami summa</th>
                </tr>
              </thead>
              <tbody>
                {merchants.map((m) => (
                  <tr key={m.name} className="border-t border-white/10">
                    <td className="px-3 py-2">{m.name}</td>
                    <td className="px-3 py-2">{fmt(m.unpaid.count)}</td>
                    <td className="px-3 py-2">{fmt(m.unpaid.sum)}</td>
                    <td className="px-3 py-2">{fmt(m.paid.count)}</td>
                    <td className="px-3 py-2">{fmt(m.paid.sum)}</td>
                    <td className="px-3 py-2">{fmt(m.total.count)}</td>
                    <td className="px-3 py-2">{fmt(m.total.sum)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="text-white">
      <h2 className="text-sm font-bold">Hamma sayohatlar</h2>
      <p className="mt-0.5 text-[10px] text-white/50">
        To‘lov turlari bo‘yicha sayohatlar va summasi
      </p>
      {controls}
      <div className="overflow-x-auto rounded-[20px] bg-white/[0.05]">
        <table className="w-full text-left text-[11px]">
          <thead className="text-white/50">
            <tr>
              <th className="px-3 py-2">To‘lov turi</th>
              <th className="px-3 py-2">Avtobus: sayohatlar</th>
              <th className="px-3 py-2">Avtobus: summa</th>
              <th className="px-3 py-2">Metro: sayohatlar</th>
              <th className="px-3 py-2">Metro: summa</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-t border-white/10 hover:bg-white/[0.06]">
                <td className="px-3 py-2 font-semibold">
                  <button type="button" onClick={() => setType(row.key)} className="text-left">
                    {row.label}
                  </button>
                </td>
                <td className="px-3 py-2">
                  <button type="button" onClick={() => setType(row.key)}>{fmt(row.bus.count)}</button>
                </td>
                <td className="px-3 py-2">
                  <button type="button" onClick={() => setType(row.key)}>{fmt(row.bus.sum)}</button>
                </td>
                <td className="px-3 py-2">{fmt(row.metro.count)}</td>
                <td className="px-3 py-2">{fmt(row.metro.sum)}</td>
              </tr>
            ))}
            <tr className="border-t border-white/15 bg-white/[0.06] font-bold">
              <td className="px-3 py-2">Baarcha sayohatlar</td>
              <td className="px-3 py-2">{fmt(totals.bus.count)}</td>
              <td className="px-3 py-2">{fmt(totals.bus.sum)}</td>
              <td className="px-3 py-2">{fmt(totals.metro.count)}</td>
              <td className="px-3 py-2">{fmt(totals.metro.sum)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {demo && (
        <p className="mt-2 text-[9px] text-white/40">
          Demo ma’lumotlar — jonli ma’lumot uchun ATTO tokenini bog‘lang.
        </p>
      )}
    </div>
  );
}

export const paymentTypeCount = paymentTypes.length;
