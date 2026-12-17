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
    />
  );

  return (
    <div
      ref={layerRef}
      className={cn("absolute inset-0", pinnedOnly ? "pointer-events-none z-20" : "z-10")}
      onClick={onClearParent}
    >
      {rendered.map((item, index) => renderItem(item, index, pinnedOnly))}
      {/* Qotirilgan qism ostidan o'tayotgan jadval xiralashib yo'qoladi. */}
      {pinnedOnly && rendered.length > 0 && (
        <div
          className="pointer-events-none absolute inset-x-0"
          style={{
            top: rendered.reduce(
              (max, item) => Math.max(max, (item.y + item.h) * bounds.h),
              0,
            ),
            height: 52,
            backdropFilter: "blur(8px)",
            WebkitBackdropFilter: "blur(8px)",
            maskImage:
              "linear-gradient(to bottom, rgba(0,0,0,1), rgba(0,0,0,0))",
            WebkitMaskImage:
              "linear-gradient(to bottom, rgba(0,0,0,1), rgba(0,0,0,0))",
          }}
        />
      )}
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
}) {
  const itemRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const nested = windows.filter((child) => child.parentId === item.id);
  const margin = item.parentId ? 8 : WINDOW_MARGIN;
  const px = toPxRect(item, bounds);

  const stop = (event: MouseEvent | PointerEvent) => event.stopPropagation();

  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    stop(event);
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
      className={`editor-window absolute overflow-hidden text-white transition-[background-color,border-radius,box-shadow] duration-200 ${readOnly ? "cursor-default" : "cursor-move"} ${pinned ? "pointer-events-auto" : ""} ${motion === "out" ? "win-exit" : "win-enter"}`}
      style={{
        left:
          typeof item.right === "number" &&
          (!item.fixedLeft || isGluedRight(item))
            ? px.x
            : item.x,
        right:
          typeof item.right === "number" &&
          (!item.fixedLeft || isGluedRight(item))
            ? item.right
            : undefined,
        top: px.y,
        width:
          typeof item.right === "number" &&
          (!item.fixedLeft || isGluedRight(item))
            ? undefined
            : px.w,
        height: item.autoHeight ? "auto" : px.h,
        minWidth: 40,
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
