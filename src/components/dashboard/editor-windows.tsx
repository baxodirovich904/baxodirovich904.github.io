"use client";

import {
  useRef,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
} from "react";
import {
  WINDOW_MARGIN,
  isGluedRight,
  toPxRect,
  type EditWindow,
} from "@/lib/editor-layout";
import { cn } from "@/lib/cn";
import {
  RevenueWidget,
  type RevenueWidgetId,
} from "@/components/dashboard/revenue-analysis";
import {
  CarriersWidget,
  type CarriersWidgetId,
} from "@/components/dashboard/carriers";
import {
  RoutesWidget,
  type RoutesWidgetId,
} from "@/components/dashboard/routes";

export function EditorWindowsLayer({
  windows,
  parentId = null,
  selectedId,
  onSelect,
  onActivate,
  onMove,
  onClearParent,
  bounds,
  limitH,
  showTitles = true,
  readOnly = false,
  motion = "idle",
  pinnedOnly = false,
  compact = false,
}: {
  windows: EditWindow[];
  parentId?: string | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onActivate: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onClearParent: () => void;
  bounds: { w: number; h: number };
  /** Sahifa balandligi (scroll bilan cho'zilgan). Berilmasa, bounds.h ishlatiladi. */
  limitH?: number;
  showTitles?: boolean;
  readOnly?: boolean;
  motion?: "stagger" | "idle" | "out";
  /** Faqat qotirilgan oynalarni (scroll qatlamidan tashqarida) chizish. */
  pinnedOnly?: boolean;
  /** Tor ekran uchun: oynalarni ustma-ust, to'liq kenglikda chizish. */
  compact?: boolean;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const items = windows.filter((item) => item.parentId === parentId);
  const pinned = parentId ? [] : items.filter((item) => item.pinned);
  const normal = items.filter((item) => !pinned.includes(item));
  const rendered = pinnedOnly ? pinned : normal;

  const renderItem = (item: EditWindow, index: number, isPinned: boolean) => (
    <WindowItem
      key={item.id}
      index={index}
      motion={parentId ? "idle" : motion}
      limitH={limitH ?? bounds.h}
      item={item}
      windows={windows}
      selectedId={selectedId}
      onSelect={onSelect}
      onActivate={onActivate}
      onMove={onMove}
      bounds={parentId ? bounds : { w: bounds.w, h: bounds.h }}
      layerRef={layerRef}
      showTitles={showTitles}
      readOnly={readOnly}
      pinned={isPinned}
      compact={compact}
    />
  );

  // Tor ekranda: boshqaruv tugmalari yonma-yon (o'ralib), jadval oynalari
  // ustma-ust to'liq kenglikda chiqadi.
  if (compact) {
    const stacked = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
    const controls = stacked.filter(
      (item) => item.pinned || item.h <= 0.08,
    );
    const content = stacked.filter((item) => !controls.includes(item));
    return (
      <div
        ref={layerRef}
        className="flex flex-col gap-2 p-2"
        onClick={onClearParent}
      >
        <div className="grid grid-cols-2 gap-2">
          {controls.map((item, index) => renderItem(item, index, false))}
        </div>
        {content.map((item, index) =>
          renderItem(item, controls.length + index, false),
        )}
      </div>
    );
  }

  return (
    <div
      ref={layerRef}
      className={cn("absolute inset-0", pinnedOnly ? "pointer-events-none z-20" : "z-10")}
      onClick={onClearParent}
    >
      {rendered.map((item, index) => renderItem(item, index, pinnedOnly))}
    </div>
  );
}

function WindowItem({
  index,
  motion,
  limitH,
  item,
  windows,
  selectedId,
  onSelect,
  onActivate,
  onMove,
  bounds,
  layerRef,
  showTitles,
  readOnly,
  pinned,
  compact,
}: {
  index: number;
  motion: "stagger" | "idle" | "out";
  limitH: number;
  item: EditWindow;
  windows: EditWindow[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onActivate: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  bounds: { w: number; h: number };
  layerRef: React.RefObject<HTMLDivElement | null>;
  showTitles: boolean;
  readOnly: boolean;
  pinned: boolean;
  compact: boolean;
}) {
  const itemRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const nested = windows.filter((child) => child.parentId === item.id);
  const margin = item.parentId ? 8 : WINDOW_MARGIN;
  const px = toPxRect(item, bounds);

  const stop = (event: MouseEvent | PointerEvent) => event.stopPropagation();

  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    stop(event);
    if (compact) {
      onSelect(item.id);
      return;
    }
    const rect = layerRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }
    dragRef.current = {
      dx: event.clientX - rect.left - px.x,
      dy: event.clientY - rect.top - px.y,
    };
    onSelect(item.id);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic or cancelled pointers may not support capture.
    }
  };

  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    stop(event);
    if (!dragRef.current || !layerRef.current) {
      return;
    }
    const rect = layerRef.current.getBoundingClientRect();
    const x = Math.max(
      margin,
      Math.min(bounds.w - px.w - margin, event.clientX - rect.left - dragRef.current.dx),
    );
    const y = Math.max(
      margin,
      Math.min(limitH - px.h - margin, event.clientY - rect.top - dragRef.current.dy),
    );
    onMove(item.id, Math.round(x), Math.round(y));
  };

  const pointerUp = (event: PointerEvent<HTMLDivElement>) => {
    stop(event);
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div
      ref={itemRef}
      onPointerDown={readOnly ? undefined : pointerDown}
      onPointerMove={readOnly ? undefined : pointerMove}
      onPointerUp={readOnly ? undefined : pointerUp}
      onPointerCancel={readOnly ? undefined : pointerUp}
      onClick={stop}
      onDoubleClick={
        readOnly
          ? undefined
          : (event) => {
              stop(event);
              onActivate(item.id);
            }
      }
      className={`editor-window ${compact ? "relative w-full" : "absolute"} text-white transition-[background-color,border-radius,box-shadow] duration-200 ${item.autoHeight || compact ? "overflow-y-auto overflow-x-auto [scrollbar-width:thin]" : "overflow-hidden"} ${readOnly ? "cursor-default" : "cursor-move"} ${pinned ? "pointer-events-auto" : ""} ${motion === "out" ? "win-exit" : "win-enter"}`}
      style={{
        // O'ng chetga tegib turgan oyna: o'ng tomoni CSS bilan qat'iy turadi,
        // chap tomoni esa boshqalar kabi chap menyu bilan siljiydi (kenglik
        // avtomatik). CSS min() tufayli oyna ekrandan chiqib ketmaydi.
        left: compact
          ? undefined
          : isGluedRight(item)
            ? item.x
            : typeof item.right === "number" && !item.fixedLeft
              ? px.x
              : item.x,
        right:
          compact
            ? undefined
            : isGluedRight(item) || (typeof item.right === "number" && !item.fixedLeft)
              ? item.right
              : undefined,
        top: compact ? undefined : px.y,
        width: compact
          ? "100%"
          : isGluedRight(item) ||
              (typeof item.right === "number" && !item.fixedLeft)
            ? undefined
            : px.w,
        height: compact
          ? item.autoHeight
            ? "auto"
            : Math.min(420, Math.max(44, px.h))
          : item.autoHeight
            ? "auto"
            : px.h,
        maxHeight: item.autoHeight
          ? compact
            ? "none"
            : Math.max(120, bounds.h - px.y)
          : undefined,
        minWidth: compact ? 0 : 40,
        borderRadius: item.radius,
        "--editor-opacity": item.opacity,
        // Oyna tagida soya yo'q; faqat tanlangan oynada tahrirlash ramkasi ko'rinadi.
        boxShadow:
          selectedId === item.id && !readOnly
            ? "inset 0 0 0 1px rgba(255,255,255,0.35)"
            : "none",
        "--i": motion === "stagger" ? Math.min(index, 8) : 0,
      } as CSSProperties}
    >
      {showTitles && !item.widget && (
        <span className="block px-3 py-2 text-[11px] font-semibold opacity-80">
          {item.title}
        </span>
      )}
      {item.widget && (
        <div
          className={`w-full ${item.autoHeight ? "" : "h-full"} ${readOnly ? "" : "pointer-events-none select-none"}`}
          style={{ containerType: item.autoHeight ? "inline-size" : "size" }}
        >
          {item.widget.startsWith("car-") ? (
            <CarriersWidget
              widget={item.widget.slice(4) as CarriersWidgetId}
            />
          ) : item.widget.startsWith("rt-") ? (
            <RoutesWidget widget={item.widget.slice(3) as RoutesWidgetId} />
          ) : (
            <RevenueWidget widget={item.widget as RevenueWidgetId} />
          )}
        </div>
      )}
      {nested.length > 0 && (
        <EditorWindowsLayer
          windows={windows}
          parentId={item.id}
          selectedId={selectedId}
          onSelect={onSelect}
          onActivate={onActivate}
          onMove={onMove}
          onClearParent={stop as () => void}
          bounds={{ w: px.w, h: px.h }}
          showTitles={showTitles}
          readOnly={readOnly}
        />
      )}
    </div>
  );
}
