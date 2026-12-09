"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  Plus,
  Redo2,
  RotateCcw,
  Settings2,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import {
  DEFAULT_STYLE,
  WINDOW_MARGIN,
  toPxRect,
  type EditWindow,
  type PanelStyle,
} from "@/lib/editor-layout";

type StyleKey = "w" | "h" | "opacity" | "radius";

export function LayoutEditor({
  windows,
  selectedId,
  parentId,
  panelSize,
  collapsed,
  panelStyle,
  panelSelected,
  onPanelStyle,
  onPanelSelect,
  defaults,
  onDefaults,
  canUndo,
  canRedo,
  onAdd,
  onRemove,
  onClear,
  onStyle,
  onSimpleStyle,
  onUndo,
  onRedo,
}: {
  windows: EditWindow[];
  selectedId: string | null;
  parentId: string | null;
  panelSize: { w: number; h: number };
  collapsed: boolean;
  panelStyle: PanelStyle;
  panelSelected: boolean;
  onPanelStyle: (style: PanelStyle) => void;
  onPanelSelect: () => void;
  defaults: typeof DEFAULT_STYLE;
  onDefaults: (defaults: typeof DEFAULT_STYLE) => void;
  canUndo: boolean;
  canRedo: boolean;
  onAdd: () => void;
  onRemove: () => void;
  onClear: () => void;
  onStyle: (id: string, key: "w" | "h", value: number) => void;
  onSimpleStyle: (id: string, key: "opacity" | "radius", value: number) => void;
  onUndo: () => void;
  onRedo: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setPosition({
        x: window.innerWidth - 280,
        y: 16,
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const selected = windows.find((item) => item.id === selectedId);
  const parent = selected?.parentId
    ? windows.find((item) => item.id === selected.parentId)
    : null;
  const isMobile =
    typeof window !== "undefined" && window.innerWidth < 1024;
  const panelBounds = isMobile
    ? { w: window.innerWidth - 24, h: window.innerHeight - 96 }
    : {
        w: window.innerWidth - (collapsed ? 88 : 320) - 16,
        h: window.innerHeight - 32,
      };
  const bounds = selected
    ? parent
      ? { w: parent.w * panelSize.w, h: parent.h * panelSize.h }
      : panelSize
    : panelBounds;
  const style = selected
    ? {
        ...toPxRect(selected, bounds),
        opacity: selected.opacity,
        radius: selected.radius,
      }
    : panelSelected
      ? {
          opacity: panelStyle.opacity,
          radius: panelStyle.radius,
          w: panelStyle.w * panelBounds.w,
          h: panelStyle.h * panelBounds.h,
        }
      : defaults;
  const maxW = Math.max(120, bounds.w - WINDOW_MARGIN * 2);
  const maxH = Math.max(80, bounds.h - WINDOW_MARGIN * 2);

  const setStyle = (key: StyleKey, value: number) => {
    if (!selected) {
      if (panelSelected) {
        if (key === "w") {
          onPanelStyle({ ...panelStyle, w: value / panelBounds.w });
        } else if (key === "h") {
          onPanelStyle({ ...panelStyle, h: value / panelBounds.h });
        } else {
          onPanelStyle({ ...panelStyle, [key]: value });
        }
        return;
      }
      onDefaults({ ...defaults, [key]: value });
      return;
    }
    if (key === "opacity" || key === "radius") {
      onSimpleStyle(selected.id, key, value);
    } else {
      onStyle(selected.id, key, value);
    }
  };

  const pointerDown = (event: PointerEvent<HTMLElement>) => {
    if (
      open &&
      (event.target as HTMLElement).closest("button, input")
    ) {
      return;
    }
    const rect =
      shellRef.current?.getBoundingClientRect() ??
      event.currentTarget.getBoundingClientRect();
    dragRef.current = {
      dx: event.clientX - rect.left,
      dy: event.clientY - rect.top,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic or cancelled pointers may not support capture.
    }
  };

  const pointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!dragRef.current) {
      return;
    }
    const size = shellRef.current?.getBoundingClientRect();
    setPosition({
      x: Math.max(0, Math.min(window.innerWidth - (size?.width ?? 248), event.clientX - dragRef.current.dx)),
      y: Math.max(0, Math.min(window.innerHeight - (size?.height ?? 48), event.clientY - dragRef.current.dy)),
    });
  };

  const pointerUp = (event: PointerEvent<HTMLElement>) => {
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const dragProps = {
    onPointerDown: pointerDown,
    onPointerMove: pointerMove,
    onPointerUp: pointerUp,
    onPointerCancel: pointerUp,
  };

  if (!open) {
    return (
      <button
        type="button"
        {...dragProps}
        onClick={() => setOpen(true)}
        aria-label="Tahrir asboblari"
        className="fixed z-[120] grid size-10 cursor-move place-items-center rounded-full bg-white/15 text-white backdrop-blur-xl transition hover:bg-white/25"
        style={position ? { left: position.x, top: position.y } : { right: 16, top: 16 }}
      >
        <Settings2 className="size-4" />
      </button>
    );
  }

  return (
    <div
      ref={shellRef}
      {...dragProps}
      className="fixed z-[120] w-[248px] cursor-move rounded-[22px] bg-black/45 p-3 text-white shadow-[0_24px_70px_-30px_rgba(0,0,0,0.95)] backdrop-blur-2xl"
      style={position ? { left: position.x, top: position.y } : { right: 16, top: 16 }}
    >
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
          <Settings2 className="size-4" /> Oyna tahriri
        </p>
        <button
          type="button"
          onClick={onPanelSelect}
          className="rounded-lg bg-white/10 px-2 py-1 text-[9px] transition hover:bg-white/20"
        >
          Asosiy oyna
        </button>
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
        {parentId
          ? `Ichiga oyna: ${windows.find((item) => item.id === parentId)?.title ?? ""}`
          : selected
            ? `Tanlangan: ${selected.title}`
            : panelSelected
              ? "Tanlangan: Asosiy oyna"
              : "Yangi oyna uchun sozlamalar"}
      </p>

      <div className="mb-2 grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={onAdd}
          className="flex items-center justify-center gap-1 rounded-xl bg-white/10 py-2 text-[10px] transition hover:bg-white/20"
        >
          <Plus className="size-3.5" /> Oyna
        </button>
        <button
          type="button"
          onClick={onRemove}
          disabled={!selected}
          className="flex items-center justify-center gap-1 rounded-xl bg-white/10 py-2 text-[10px] transition hover:bg-white/20 disabled:opacity-40"
        >
          <Trash2 className="size-3.5" /> O&apos;chir
        </button>
        <button
          type="button"
          onClick={onClear}
          className="flex items-center justify-center gap-1 rounded-xl bg-white/10 py-2 text-[10px] transition hover:bg-white/20"
        >
          <RotateCcw className="size-3.5" /> Tozala
        </button>
      </div>

      <div className="mb-2 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          className="flex items-center justify-center gap-1 rounded-xl bg-white/10 py-2 text-[10px] transition hover:bg-white/20 disabled:opacity-40"
        >
          <Undo2 className="size-3.5" /> Orqaga
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          className="flex items-center justify-center gap-1 rounded-xl bg-white/10 py-2 text-[10px] transition hover:bg-white/20 disabled:opacity-40"
        >
          <Redo2 className="size-3.5" /> Oldinga
        </button>
      </div>

      <div className="space-y-2">
        <Slider
          label="Shaffoflik"
          value={style.opacity}
          min={0.02}
          max={0.3}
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
          min={80}
          max={maxW}
          step={2}
          onChange={(value) => setStyle("w", value)}
        />
        <Slider
          label="Balandlik"
          value={style.h}
          min={60}
          max={maxH}
          step={2}
          onChange={(value) => setStyle("h", value)}
        />
      </div>

      <p className="mt-2 text-[9px] text-white/40">
        Ikki marta bosish — ichiga oyna qo&apos;shish/tahrirlash. Bo&apos;sh joyga bosish — chiqish.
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
    <label className="block">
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
