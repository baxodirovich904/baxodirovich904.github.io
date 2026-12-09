"use client";

import {
  useRef,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { WINDOW_MARGIN, toPxRect, type EditWindow } from "@/lib/editor-layout";

export function EditorWindowsLayer({
  windows,
  parentId = null,
  selectedId,
  onSelect,
  onActivate,
  onMove,
  onClearParent,
  bounds,
}: {
  windows: EditWindow[];
  parentId?: string | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onActivate: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onClearParent: () => void;
  bounds: { w: number; h: number };
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const items = windows.filter((item) => item.parentId === parentId);

  return (
    <div
      ref={layerRef}
      className="absolute inset-0 z-10"
      onClick={onClearParent}
    >
      {items.map((item) => (
        <WindowItem
          key={item.id}
          item={item}
          windows={windows}
          selectedId={selectedId}
          onSelect={onSelect}
          onActivate={onActivate}
          onMove={onMove}
          bounds={parentId ? bounds : { w: bounds.w, h: bounds.h }}
          layerRef={layerRef}
        />
      ))}
    </div>
  );
}

function WindowItem({
  item,
  windows,
  selectedId,
  onSelect,
  onActivate,
  onMove,
  bounds,
  layerRef,
}: {
  item: EditWindow;
  windows: EditWindow[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onActivate: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  bounds: { w: number; h: number };
  layerRef: React.RefObject<HTMLDivElement | null>;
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
      Math.min(bounds.h - px.h - margin, event.clientY - rect.top - dragRef.current.dy),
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
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={pointerUp}
      onPointerCancel={pointerUp}
      onClick={stop}
      onDoubleClick={(event) => {
        stop(event);
        onActivate(item.id);
      }}
      className="editor-window absolute cursor-move overflow-hidden text-white backdrop-blur-2xl transition-[background-color,border-radius,box-shadow] duration-200"
      style={{
        left: px.x,
        top: px.y,
        width: px.w,
        height: px.h,
        borderRadius: item.radius,
        "--editor-opacity": item.opacity,
        "--editor-opacity-night": Math.min(1, item.opacity * (16 / 9)),
        boxShadow:
          selectedId === item.id
            ? "inset 0 0 0 1px rgba(255,255,255,0.35), inset 0 1px 0 rgba(255,255,255,0.07), 0 40px 120px -40px rgba(0,0,0,0.95)"
            : "inset 0 1px 0 rgba(255,255,255,0.07), 0 40px 120px -40px rgba(0,0,0,0.95)",
      } as CSSProperties}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.07] via-transparent to-black/25" />
      <span className="relative block px-3 py-2 text-[11px] font-semibold opacity-80">
        {item.title}
      </span>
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
        />
      )}
    </div>
  );
}
