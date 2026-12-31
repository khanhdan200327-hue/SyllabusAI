import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Minus, Plus, RotateCcw, X } from 'lucide-react';
import type { StandardFormTemplate, StandardFormValues } from '../data/standardTemplates135.ts';
import { getStandardTemplateBadgeCode } from '../data/standardTemplates135.ts';
import { InteractiveA4Viewport } from './InteractiveA4Viewport.tsx';
import {
  clampZoomScale,
  CURSOR_ZOOM_BTN_STEP,
  CURSOR_ZOOM_MAX,
  CURSOR_ZOOM_MIN,
} from '../hooks/useCursorZoom.ts';

export interface A4FullscreenZoomModalProps {
  open: boolean;
  template: StandardFormTemplate | null;
  values: StandardFormValues | null;
  coverDataUrl?: string;
  onClose: () => void;
}

export const A4FullscreenZoomModal: React.FC<A4FullscreenZoomModalProps> = ({
  open,
  template,
  values,
  coverDataUrl,
  onClose,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [modalScale, setModalScale] = useState<number>(1);

  useEffect(() => {
    if (!open) return;
    setModalScale(1);
    requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = 0;
        scrollRef.current.scrollLeft = 0;
      }
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !template || !values) return null;

  const badgeCode = getStandardTemplateBadgeCode(template);
  const displayPercent = Math.round(modalScale * 100);

  const handleReset = () => {
    setModalScale(1);
    requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = 0;
        scrollRef.current.scrollLeft = 0;
      }
    });
  };

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Phóng to tờ A4 ${template.title}`}
      className="fixed inset-0 z-[70] flex flex-col bg-slate-950/88 backdrop-blur-md text-white"
      onClick={onClose}
    >
      {/* Top Toolbar */}
      <div
        className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/15 bg-slate-900/95 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex items-center gap-2.5">
          <span className="shrink-0 rounded-full bg-white/15 border border-white/20 px-2.5 py-0.5 text-[11px] font-bold">
            {badgeCode}
          </span>
          <div className="min-w-0">
            <div className="text-sm font-bold truncate">{values.titleOverride || template.title}</div>
            <div className="text-[11px] text-slate-300 truncate">
              {template.domainTag} · Lăn chuột thu phóng tại con trỏ · Kéo chuột trái 4 hướng · Shift + lăn cuộn dọc
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setModalScale((s) => clampZoomScale(s - CURSOR_ZOOM_BTN_STEP))}
            disabled={modalScale <= CURSOR_ZOOM_MIN}
            title="Thu nhỏ 15%"
            className="inline-flex items-center justify-center rounded-lg border border-white/20 bg-white/10 p-1.5 hover:bg-white/20 disabled:opacity-40 transition-colors"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="min-w-[56px] text-center text-xs font-bold tabular-nums">
            {displayPercent}%
          </span>
          <button
            type="button"
            onClick={() => setModalScale((s) => clampZoomScale(s + CURSOR_ZOOM_BTN_STEP))}
            disabled={modalScale >= CURSOR_ZOOM_MAX}
            title="Phóng to 15%"
            className="inline-flex items-center justify-center rounded-lg border border-white/20 bg-white/10 p-1.5 hover:bg-white/20 disabled:opacity-40 transition-colors"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/20 transition-colors ml-1"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Đặt lại</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg bg-white text-slate-900 px-3 py-1.5 text-xs font-bold hover:bg-slate-200 transition-colors ml-1.5"
          >
            <X className="h-3.5 w-3.5" />
            <span>Đóng</span>
          </button>
        </div>
      </div>

      {/* Shared interactive viewport identical to right-hand preview pane */}
      <InteractiveA4Viewport
        containerRef={scrollRef}
        template={template}
        values={values}
        coverDataUrl={coverDataUrl}
        scale={modalScale}
        setScale={setModalScale}
        active={Boolean(open && template && values)}
        onBackdropClick={onClose}
        className="flex-1 min-h-0"
      />
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
