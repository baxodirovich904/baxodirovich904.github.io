"use client";

import { useState } from "react";
import { Plus, RotateCcw, Settings2, Trash2, X } from "lucide-react";
import {
  DEFAULT_STYLE,
  type EditWindow,
} from "@/lib/editor-layout";
import { cn } from "@/lib/cn";

export function LayoutEditor({
  windows,
  selectedId,
  onSelect,
  onChange,
}: {
  windows: EditWindow[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChange: (windows: EditWindow[]) => void;
}) {
  const [open, setOpen] = useState(true);
  const [defaults, setDefaults] = useState(DEFAULT_STYLE);

  const selected = windows.find((item) => item.id === selectedId);
  const style = selected ?? defaults;

  const setStyle = (key: "w" | "h" | "opacity" | "radius", value: number) => {
    if (selected) {
      onChange(
        windows.map((item) =>
          item.id === selected.id ? { ...item, [key]: value } : item,
        ),
      );
    } else {
      setDefaults((current) => ({ ...current, [key]: value }));
    }
  };

  const addWindow = () => {
    const index = windows.length + 1;
    const item: EditWindow = {
      id: `w-${Date.now()}`,
      title: `Oyna ${index}`,
      x: 24 + (index % 3) * 24,
      y: 24 + (index % 3) * 20,
      ...defaults,
    };
    onChange([...windows, item]);
    onSelect(item.id);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Tahrir asboblari"
        className="fixed right-4 top-4 z-[120] grid size-11 place-items-center rounded-full bg-white/15 text-white backdrop-blur-xl transition hover:bg-white/25"
      >
        <Settings2 className="size-5" />
      </button>
    );
  }

  return (
    <div className="fixed right-4 top-4 z-[120] w-[248px] rounded-[22px] bg-black/45 p-3 text-white shadow-[0_24px_70px_-30px_rgba(0,0,0,0.95)] backdrop-blur-2xl">
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
          <Settings2 className="size-4" /> Oyna tahriri
        </p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Yopish"
          className="text-white/60 transition hover:text-white"
        >
          <X className="size-4" />
        </button>
      </div>

      <p className="mb-2 text-[10px] text-white/50">
        {selected ? `Tanlangan: ${selected.title}` : "Yangi oyna uchun sozlamalar"}
      </p>

      <div className="mb-2 grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={addWindow}
          className="flex items-center justify-center gap-1 rounded-xl bg-white/10 py-2 text-[10px] transition hover:bg-white/20"
        >
          <Plus className="size-3.5" /> Oyna
        </button>
        <button
          type="button"
          onClick={() => {
            if (!selected) {
              return;
            }
            onChange(windows.filter((item) => item.id !== selected.id));
            onSelect(null);
          }}
          className="flex items-center justify-center gap-1 rounded-xl bg-white/10 py-2 text-[10px] transition hover:bg-white/20 disabled:opacity-40"
          disabled={!selected}
        >
          <Trash2 className="size-3.5" /> O&apos;chir
        </button>
        <button
          type="button"
          onClick={() => {
            onChange([]);
            onSelect(null);
            setDefaults(DEFAULT_STYLE);
          }}
          className="flex items-center justify-center gap-1 rounded-xl bg-white/10 py-2 text-[10px] transition hover:bg-white/20"
        >
          <RotateCcw className="size-3.5" /> Tozala
        </button>
      </div>

      <div className="space-y-2">
        <Slider
          label="Shaffoflik"
          value={style.opacity}
          min={0.04}
          max={0.5}
          step={0.01}
          onChange={(value) => setStyle("opacity", value)}
        />
        <Slider
          label="Burchak"
          value={style.radius}
          min={6}
          max={40}
          step={1}
          onChange={(value) => setStyle("radius", value)}
        />
        <Slider
          label="Kenglik"
          value={style.w}
          min={120}
          max={640}
          step={4}
          onChange={(value) => setStyle("w", value)}
        />
        <Slider
          label="Balandlik"
          value={style.h}
          min={60}
          max={360}
          step={4}
          onChange={(value) => setStyle("h", value)}
        />
      </div>

      <p className="mt-2 text-[9px] text-white/40">
        Oynani sudrab harakatlantiring. O&apos;zgarishlar saqlanadi.
      </p>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className={cn("block")}>
      <span className="mb-1 flex justify-between text-[10px] text-white/65">
        {label} <span className="text-white/45">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-1 w-full cursor-pointer accent-white/70"
      />
    </label>
  );
}
