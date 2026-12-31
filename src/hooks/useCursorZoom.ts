import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';

export const CURSOR_ZOOM_MIN = 0.5;
export const CURSOR_ZOOM_MAX = 2.5;
export const CURSOR_ZOOM_STEP = 0.1;
export const CURSOR_ZOOM_BTN_STEP = 0.15;

export const SLIM_SCROLLBAR_CLASS =
  'overflow-auto [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.6)_transparent] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-400/55 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400/80';

export function clampZoomScale(scale: number): number {
  const rounded = Math.round(scale * 100) / 100;
  return Math.min(CURSOR_ZOOM_MAX, Math.max(CURSOR_ZOOM_MIN, rounded));
}

/**
 * Shared zoom-to-cursor wheel handler for both the right-hand preview pane
 * and the fullscreen "Phóng to" modal portal.
 */
export function handleWheelZoom(
  e: WheelEvent,
  containerRef: React.RefObject<HTMLDivElement | null>,
  scale: number,
  setScale: (next: number) => void
): number | null {
  const container = containerRef.current;
  if (!container) return null;
  if (!e.ctrlKey && !e.metaKey) return null;

  e.preventDefault();
  e.stopPropagation();

  const safeScale = scale > 0 ? scale : 1;
  const delta = e.deltaY < 0 ? CURSOR_ZOOM_STEP : -CURSOR_ZOOM_STEP;
  const nextScale = clampZoomScale(safeScale + delta);
  if (nextScale === safeScale) return null;

  const rect = container.getBoundingClientRect();
  const pointerX = e.clientX - rect.left;
  const pointerY = e.clientY - rect.top;
  const contentX = (container.scrollLeft + pointerX) / safeScale;
  const contentY = (container.scrollTop + pointerY) / safeScale;

  setScale(nextScale);

  requestAnimationFrame(() => {
    container.scrollLeft = contentX * nextScale - pointerX;
    container.scrollTop = contentY * nextScale - pointerY;
  });

  return nextScale;
}

export interface UseCursorZoomOptions {
  active: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
  scale: number;
  setScale: (next: number) => void;
  onBeforeZoom?: () => void;
}

/**
 * Attaches a native `{ passive: false }` wheel listener via `useEffect`
 * so zoom-to-cursor works reliably inside overflow containers and modal portals.
 */
export function useCursorZoom({
  active,
  containerRef,
  scale,
  setScale,
  onBeforeZoom,
}: UseCursorZoomOptions): void {
  const scaleRef = useRef(scale);
  const setScaleRef = useRef(setScale);
  const onBeforeZoomRef = useRef(onBeforeZoom);

  scaleRef.current = scale;
  setScaleRef.current = setScale;
  onBeforeZoomRef.current = onBeforeZoom;

  useEffect(() => {
    if (!active) return;
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      const currentScale = scaleRef.current;
      const next = handleWheelZoom(e, containerRef, currentScale, (updated) => {
        onBeforeZoomRef.current?.();
        scaleRef.current = updated;
        setScaleRef.current(updated);
      });
      if (next !== null) {
        scaleRef.current = next;
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  }, [active, containerRef]);
}

export interface DragToPanResult {
  isDragging: boolean;
  hasDraggedRef: React.MutableRefObject<boolean>;
  dragHandlers: {
    onMouseDown: (e: React.MouseEvent<HTMLDivElement>) => void;
    onMouseMove: (e: React.MouseEvent<HTMLDivElement>) => void;
    onMouseUp: () => void;
    onMouseLeave: () => void;
  };
  containerClassName: string;
}

/**
 * Left-click drag-to-pan in all 4 directions for overflow scroll viewports.
 * Also binds window-level `mousemove` and `mouseup` while dragging so panning
 * stays smooth even when the cursor slips past the edge of a modal portal.
 */
export function useDragToPan(
  containerRef: React.RefObject<HTMLDivElement | null>
): DragToPanResult {
  const [isDragging, setIsDragging] = useState(false);
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    startScrollLeft: number;
    startScrollTop: number;
  } | null>(null);
  const hasDraggedRef = useRef(false);

  const applyPan = useCallback(
    (clientX: number, clientY: number) => {
      const state = dragStateRef.current;
      const container = containerRef.current;
      if (!state || !container) return;
      const dx = clientX - state.startX;
      const dy = clientY - state.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        hasDraggedRef.current = true;
      }
      container.scrollLeft = state.startScrollLeft - dx;
      container.scrollTop = state.startScrollTop - dy;
    },
    [containerRef]
  );

  const endDrag = useCallback(() => {
    if (!dragStateRef.current) return;
    dragStateRef.current = null;
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (!isDragging) return;
    const onWindowMouseMove = (e: MouseEvent) => {
      applyPan(e.clientX, e.clientY);
    };
    const onWindowMouseUp = () => {
      endDrag();
    };
    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
    };
  }, [isDragging, applyPan, endDrag]);

  const onMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('button, input, textarea, select, a, [contenteditable="true"]')
      ) {
        return;
      }
      const container = containerRef.current;
      if (!container) return;

      // Let native scrollbar dragging work uninterrupted
      const rect = container.getBoundingClientRect();
      const clickedVerticalScrollbar =
        container.scrollHeight > container.clientHeight &&
        e.clientX >= rect.left + container.clientWidth;
      const clickedHorizontalScrollbar =
        container.scrollWidth > container.clientWidth &&
        e.clientY >= rect.top + container.clientHeight;
      if (clickedVerticalScrollbar || clickedHorizontalScrollbar) return;

      dragStateRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        startScrollLeft: container.scrollLeft,
        startScrollTop: container.scrollTop,
      };
      hasDraggedRef.current = false;
      setIsDragging(true);
    },
    [containerRef]
  );

  const onMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      applyPan(e.clientX, e.clientY);
    },
    [applyPan]
  );

  const containerClassName = `${SLIM_SCROLLBAR_CLASS} select-none ${
    isDragging ? 'cursor-grabbing' : 'cursor-grab'
  }`;

  return {
    isDragging,
    hasDraggedRef,
    dragHandlers: {
      onMouseDown,
      onMouseMove,
      onMouseUp: endDrag,
      onMouseLeave: endDrag,
    },
    containerClassName,
  };
}
