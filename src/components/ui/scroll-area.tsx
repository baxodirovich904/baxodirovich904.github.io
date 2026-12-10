"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";

/**
 * Scroll area (область прокрутки) with a custom scrollbar (полоса прокрутки).
 * - Wheel (колесо) and touch drag (касание) use the native scroll of the viewport.
 * - The thumb (ползунок) can be dragged with the left OR right mouse button, or by touch.
 * - The bar is shown only when the content does not fit.
 */
export function ScrollArea({
  children,
  className,
  viewportClassName,
  barClassName,
  showBar = true,
}: {
  children: ReactNode;
  className?: string;
  viewportClassName?: string;
  barClassName?: string;
  showBar?: boolean;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startY: number; startTop: number } | null>(null);
  const [thumb, setThumb] = useState({ visible: false, size: 0, offset: 0 });
  const [dragging, setDragging] = useState(false);

  const update = useCallback(() => {
    const el = viewport.current;
    const track = trackRef.current;
    if (!el) {
      return;
    }
    const overflow = el.scrollHeight - el.clientHeight;
    if (overflow <= 1) {
      setThumb((prev) => (prev.visible ? { visible: false, size: 0, offset: 0 } : prev));
      return;
    }
    const trackH = track?.clientHeight || el.clientHeight - 8;
    const size = Math.max(36, (el.clientHeight / el.scrollHeight) * trackH);
    const offset = (el.scrollTop / overflow) * (trackH - size);
    setThumb({ visible: true, size, offset });
  }, [viewport]);

  useEffect(() => {
    const el = viewport.current;
    if (!el) {
      return;
    }
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (contentRef.current) {
      observer.observe(contentRef.current);
    }
    el.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, [update, viewport, showBar]);

  const scrollFromPointer = (clientY: number) => {
    const el = viewport.current;
    const track = trackRef.current;
    const drag = dragRef.current;
    if (!el || !track || !drag) {
      return;
    }
    const overflow = el.scrollHeight - el.clientHeight;
    const room = Math.max(1, track.clientHeight - thumb.size);
    el.scrollTop = drag.startTop + ((clientY - drag.startY) * overflow) / room;
  };

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    // Any button (left, right, middle) or touch starts the drag.
    event.preventDefault();
    event.stopPropagation();
    const el = viewport.current;
    const track = trackRef.current;
    if (!el || !track) {
      return;
    }
    const trackRect = track.getBoundingClientRect();
    const onThumb = (event.target as HTMLElement).dataset.thumb === "1";
    if (!onThumb) {
      // Jump so that the thumb is centered under the pointer, then keep dragging.
      const overflow = el.scrollHeight - el.clientHeight;
      const room = Math.max(1, trackRect.height - thumb.size);
      const target = event.clientY - trackRect.top - thumb.size / 2;
      el.scrollTop = (Math.min(room, Math.max(0, target)) / room) * overflow;
    }
    dragRef.current = { startY: event.clientY, startTop: el.scrollTop };
    setDragging(true);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can be unavailable for synthetic events.
    }
  };

  const moveDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      event.preventDefault();
      scrollFromPointer(event.clientY);
    }
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div className={cn("flex min-h-0 flex-col overflow-hidden", className)}>
      <div
        ref={viewport}
        className={cn(
          "no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain",
          viewportClassName,
        )}
      >
        <div ref={contentRef}>{children}</div>
      </div>
      {showBar && thumb.visible && (
        <div
          ref={trackRef}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onContextMenu={(event) => event.preventDefault()}
          className={cn(
            "custom-scrollbar absolute bottom-2 right-[3px] top-2 z-30 w-3 select-none",
            dragging && "custom-scrollbar--active",
            barClassName,
          )}
          style={{ touchAction: "none" }}
        >
          <div
            data-thumb="1"
            className="custom-scrollbar__thumb absolute right-[3px] w-1.5 rounded-full"
            style={{ height: thumb.size, transform: `translateY(${thumb.offset}px)` }}
          />
        </div>
      )}
    </div>
  );
}
