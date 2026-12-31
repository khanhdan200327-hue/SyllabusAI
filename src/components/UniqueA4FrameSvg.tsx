import React from 'react';
import type { UniqueLayoutSpec } from '../utils/uniqueA4Layout.ts';

interface UniqueA4FrameSvgProps {
  spec: UniqueLayoutSpec;
}

/**
 * Khung viền SVG tối giản, lịch sự theo đúng nhóm đơn vị (`domain`):
 * - Nhóm `admin` (Hành chính – Pháp lý, Pháp chế – Tuân thủ, Mua sắm – Đấu thầu):
 *   KHÔNG vẽ khung viền màu hay dải màu bên hông (giấy trắng trơn hoàn toàn).
 * - Nhóm `academic-health`: viền mảnh đơn/đôi trầm (đỏ đô hoặc xanh y tế nhạt).
 * - Nhóm `corporate`: không khung bao rườm rà, chỉ nhấn dải đỉnh mảnh navy/xám than.
 * - Nhóm `technical`: khung kỹ thuật mảnh có góc đánh dấu nhỏ.
 * - Nhóm `modern`: dải nhấn dịu xanh ngọc / cam đất thanh lịch.
 */
export const UniqueA4FrameSvg: React.FC<UniqueA4FrameSvgProps> = ({ spec }) => {
  const { group, edgeStyle, bandAccent, primary, primaryBorder, secondary, strokeWidth, n } = spec;

  if (group === 'admin') {
    return null;
  }

  const W = 210;
  const H = 297;
  const m = 6;

  if (group === 'academic-health') {
    return (
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 w-full h-full z-10"
        data-domain-group={group}
        data-layout-index={n}
      >
        {/* Viền ngoài mảnh */}
        <rect
          x={m}
          y={m}
          width={W - m * 2}
          height={H - m * 2}
          fill="none"
          stroke={primary}
          strokeWidth={edgeStyle === 1 ? 0.9 : 0.65}
          opacity={0.78}
        />
        {/* Viền đôi mảnh bên trong cho biến thể double border */}
        {edgeStyle === 1 && (
          <rect
            x={m + 2.4}
            y={m + 2.4}
            width={W - (m + 2.4) * 2}
            height={H - (m + 2.4) * 2}
            fill="none"
            stroke={primaryBorder}
            strokeWidth={0.5}
          />
        )}
        {/* Góc chữ L nhỏ thanh lịch */}
        <g stroke={primary} strokeWidth={0.9} fill="none" opacity={0.65}>
          <path d={`M ${m} ${m + 7} L ${m} ${m} L ${m + 7} ${m}`} />
          <path d={`M ${W - m - 7} ${m} L ${W - m} ${m} L ${W - m} ${m + 7}`} />
          <path d={`M ${m} ${H - m - 7} L ${m} ${H - m} L ${m + 7} ${H - m}`} />
          <path d={`M ${W - m - 7} ${H - m} L ${W - m} ${H - m} L ${W - m} ${H - m - 7}`} />
        </g>
      </svg>
    );
  }

  if (group === 'corporate') {
    return (
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 w-full h-full z-10"
        data-domain-group={group}
        data-layout-index={n}
      >
        <rect x={0} y={0} width={W} height={bandAccent === 1 ? 4.5 : 3.2} fill={primary} />
        <line x1={0} y1={H - 1.5} x2={W} y2={H - 1.5} stroke={primaryBorder} strokeWidth={1.2} />
      </svg>
    );
  }

  if (group === 'technical') {
    const tick = 5;
    return (
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 w-full h-full z-10"
        data-domain-group={group}
        data-layout-index={n}
      >
        <rect
          x={m}
          y={m}
          width={W - m * 2}
          height={H - m * 2}
          fill="none"
          stroke={primaryBorder}
          strokeWidth={0.65}
        />
        <g stroke={primary} strokeWidth={strokeWidth} fill="none" opacity={0.85}>
          <path d={`M ${m} ${m + tick} L ${m} ${m} L ${m + tick} ${m}`} />
          <path d={`M ${W - m - tick} ${m} L ${W - m} ${m} L ${W - m} ${m + tick}`} />
          <path d={`M ${m} ${H - m - tick} L ${m} ${H - m} L ${m + tick} ${H - m}`} />
          <path d={`M ${W - m - tick} ${H - m} L ${W - m} ${H - m} L ${W - m} ${H - m - tick}`} />
        </g>
      </svg>
    );
  }

  // Modern group (Marketing, Du lịch, Sự kiện, Cộng đồng): dải nhấn dịu, thoáng
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 w-full h-full z-10"
      data-domain-group={group}
      data-layout-index={n}
    >
      {bandAccent === 0 ? (
        <>
          <rect x={0} y={0} width={W} height={4} fill={primary} opacity={0.9} />
          <rect x={0} y={4} width={W * 0.32} height={1.4} fill={secondary} opacity={0.75} />
        </>
      ) : (
        <>
          <rect x={0} y={0} width={3.6} height={H} fill={primary} opacity={0.85} />
          <rect x={0} y={0} width={W} height={1.2} fill={primaryBorder} />
        </>
      )}
    </svg>
  );
};
