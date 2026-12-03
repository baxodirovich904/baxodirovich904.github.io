"use client";

import { useRef, type PointerEvent } from "react";
import type { EditWindow } from "@/lib/editor-layout";

export function EditorWindowsLayer({
  windows,
  selectedId,
  onSelect,
  onMove,
}: {
  windows: EditWindow[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);

  const pointerDown = (event: PointerEvent<HTMLDivElement>, item: EditWindow) => {
    const rect = layerRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }
    dragRef.current = {
      dx: event.clientX - rect.left - item.x,
      dy: event.clientY - rect.top - item.y,
    };
    onSelect(item.id);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const pointerMove = (event: PointerEvent<HTMLDivElement>, item: EditWindow) => {
    if (!dragRef.current || !layerRef.current) {
      return;
    }
    const rect = layerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width - item.w, event.clientX - rect.left - dragRef.current.dx));
    const y = Math.max(0, Math.min(rect.height - item.h, event.clientY - rect.top - dragRef.current.dy));
    onMove(item.id, Math.round(x), Math.round(y));
  };

  const pointerUp = (event: PointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div ref={layerRef} className="absolute inset-0 z-10">
      {windows.map((item) => (
        <div
          key={item.id}
          onPointerDown={(event) => pointerDown(event, item)}
          onPointerMove={(event) => pointerMove(event, item)}
          onPointerUp={pointerUp}
          onPointerCancel={pointerUp}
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
        </div>
      ))}
    </div>
  );
}
