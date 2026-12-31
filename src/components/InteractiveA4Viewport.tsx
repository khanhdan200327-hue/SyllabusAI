import React, { useRef, useState } from 'react';
import type { StandardFormTemplate, StandardFormValues } from '../data/standardTemplates135.ts';
import {
  A4_LOGICAL_MIN_HEIGHT,
  A4_LOGICAL_WIDTH,
  StandardFormSheet,
} from './StandardFormSheet.tsx';
import { useCursorZoom, useDragToPan } from '../hooks/useCursorZoom.ts';

export interface InteractiveA4ViewportProps {
  /** Optional ref to the scrollable outer viewport element */
  containerRef?: React.RefObject<HTMLDivElement | null>;
  template: StandardFormTemplate;
  values: StandardFormValues;
  /** Optional ref directly to the unscaled 794px A4 sheet DOM node (for exact PDF cloning) */
  sheetRef?: React.RefObject<HTMLDivElement | null>;
  coverDataUrl?: string;
  /** Single exact scale factor (0.5–2.5, or fit factor) */
  scale: number;
  setScale: (next: number) => void;
  onBeforeZoom?: () => void;
  active?: boolean;
  onNaturalHeightChange?: (height: number) => void;
  /** Optional handler when image files are dropped onto Page 2 evidence frame of DHT-SV-01 */
  onDropEvidenceFiles?: (files: File[]) => void;
  className?: string;
  /** Fires only when clicking the empty backdrop outside the sheet without dragging */
  onBackdropClick?: () => void;
}

/**
 * Shared interactive A4 viewport providing identical zoom-to-cursor (`useCursorZoom`),
 * Shift+wheel vertical scroll, window-tracked 4-direction drag-to-pan, slim scrollbars,
 * and unclipped bottom spacing for both the right-hand preview pane and the "Phóng to" modal.
 */
export const InteractiveA4Viewport: React.FC<InteractiveA4ViewportProps> = ({
  containerRef,
  template,
  values,
  sheetRef,
  coverDataUrl,
  scale,
  setScale,
  onBeforeZoom,
  active = true,
  onNaturalHeightChange,
  onDropEvidenceFiles,
  className = '',
  onBackdropClick,
}) => {
  const internalRef = useRef<HTMLDivElement>(null);
  const resolvedRef = containerRef ?? internalRef;
  const [sheetHeight, setSheetHeight] = useState<number>(A4_LOGICAL_MIN_HEIGHT);

  useCursorZoom({
    active,
    containerRef: resolvedRef,
    scale,
    setScale,
    onBeforeZoom,
  });

  const pan = useDragToPan(resolvedRef);

  const scaledW = Math.round(A4_LOGICAL_WIDTH * scale);
  const scaledH = Math.round(sheetHeight * scale);

  const handleNaturalHeight = (h: number) => {
    setSheetHeight(h);
    onNaturalHeightChange?.(h);
  };

  return (
    <div
      ref={resolvedRef}
      {...pan.dragHandlers}
      onClick={
        onBackdropClick
          ? () => {
              if (pan.hasDraggedRef.current) {
                pan.hasDraggedRef.current = false;
                return;
              }
              onBackdropClick();
            }
          : undefined
      }
      className={`p-6 flex items-start ${pan.containerClassName} ${className}`}
    >
      <div
        className="shrink-0"
        style={{
          width: `${scaledW}px`,
          height: `${scaledH}px`,
          margin: '0 auto 32px auto',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
          backgroundColor: '#ffffff',
        }}
        onClick={(e) => {
          if (onBackdropClick) e.stopPropagation();
        }}
      >
        <StandardFormSheet
          template={template}
          values={values}
          sheetRef={sheetRef}
          coverDataUrl={coverDataUrl}
          scaleOverride={scale}
          onNaturalHeightChange={handleNaturalHeight}
          onDropEvidenceFiles={onDropEvidenceFiles}
        />
      </div>
    </div>
  );
};
