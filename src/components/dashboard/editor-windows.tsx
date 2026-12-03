"use client";

import { useRef, type MouseEvent, type PointerEvent } from "react";
import { WINDOW_MARGIN, type EditWindow } from "@/lib/editor-layout";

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

  const stop = (event: MouseEvent | PointerEvent) => event.stopPropagation();

  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    stop(event);
    const rect = layerRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }
    dragRef.current = {
      dx: event.clientX - rect.left - item.x,
      dy: event.clientY - rect.top - item.y,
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
      Math.min(bounds.w - item.w - margin, event.clientX - rect.left - dragRef.current.dx),
    );
    const y = Math.max(
      margin,
      Math.min(bounds.h - item.h - margin, event.clientY - rect.top - dragRef.current.dy),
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
      className="absolute cursor-move overflow-hidden text-white backdrop-blur-xl transition-[background-color,border-radius,box-shadow] duration-200"
      style={{
        left: item.x,
        top: item.y,
        width: item.w,
        height: item.h,
        borderRadius: item.radius,
        backgroundColor: `rgba(255, 255, 255, ${item.opacity})`,
        boxShadow:
          selectedId === item.id
            ? "inset 0 0 0 1px rgba(255,255,255,0.35), 0 20px 50px -30px rgba(0,0,0,0.9)"
            : "0 20px 50px -30px rgba(0,0,0,0.9)",
      }}
    >
      <span className="block px-3 py-2 text-[11px] font-semibold opacity-80">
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
          bounds={{ w: item.w, h: item.h }}
        />
      )}
    </div>
  );
}
