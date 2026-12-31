import React, { useId } from 'react';
import type { StandardFormStampConfig } from '../data/standardTemplates35.ts';

export const STAMP_SIZE_PX = 126;
const FONT_FAMILY = '"Times New Roman", "Liberation Serif", Georgia, serif';

function escapeXml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapCenterText(text: string, maxCharsPerLine = 11): string[] {
  const cleaned = (text || 'MẪU NỘI BỘ').replace(/\s+/g, ' ').trim().toUpperCase();
  if (!cleaned) return ['MẪU NỘI BỘ'];
  if (cleaned.length <= maxCharsPerLine) return [cleaned];

  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (w.length > maxCharsPerLine + 2) {
        lines.push(w.slice(0, maxCharsPerLine));
        current = w.slice(maxCharsPerLine);
      } else {
        current = w;
      }
    }
    if (lines.length === 3) break;
  }
  if (current && lines.length < 3) lines.push(current);
  return lines.slice(0, 3);
}

function getArcFontSize(text: string, max = 7.8, min = 5.4): number {
  const len = (text || '').trim().length;
  if (len <= 18) return max;
  if (len <= 24) return 7.1;
  if (len <= 30) return 6.4;
  if (len <= 38) return 5.8;
  return min;
}

function getCenterFontSize(lines: string[]): number {
  const maxLen = Math.max(...lines.map((l) => l.length), 1);
  if (lines.length === 1) {
    if (maxLen <= 6) return 11;
    if (maxLen <= 9) return 9.4;
    return 8;
  }
  if (lines.length === 2) {
    if (maxLen <= 8) return 8.6;
    if (maxLen <= 11) return 7.6;
    return 6.8;
  }
  return maxLen <= 10 ? 6.8 : 6.0;
}

function getCenterLinePositions(count: number, fontSize: number): number[] {
  const step = fontSize * 1.24;
  const mid = 63 + fontSize * 0.32;
  if (count === 1) return [mid];
  if (count === 2) return [mid - step * 0.5, mid + step * 0.5];
  return [mid - step, mid, mid + step];
}

function getBottomArcText(outerText: string): string {
  // Purely internal illustrative bottom text (never national emblem or state seal wording)
  const clean = (outerText || '').toUpperCase();
  if (clean.includes('MINH HỌA NỘI BỘ')) return 'MẪU ĐỐI CHIẾU';
  return 'DẤU MINH HỌA NỘI BỘ';
}

export function buildStampSvgMarkup(
  stamp: StandardFormStampConfig,
  idPrefix = 'istamp'
): string {
  const color = stamp.color === '#1d4ed8' ? '#1d4ed8' : '#c81e1e';
  const outerText = (stamp.outerText || 'ĐƠN VỊ MINH HỌA NỘI BỘ').trim().toUpperCase();
  const bottomText = getBottomArcText(outerText);
  const centerLines = wrapCenterText(stamp.innerText || 'MẪU NỘI BỘ');
  const outerFontSize = getArcFontSize(outerText);
  const bottomFontSize = getArcFontSize(bottomText, 6.8, 5.4);
  const centerFontSize = getCenterFontSize(centerLines);
  const yPositions = getCenterLinePositions(centerLines.length, centerFontSize);

  const filterId = `${idPrefix}_ink`;
  const topPathId = `${idPrefix}_top`;
  const bottomPathId = `${idPrefix}_bot`;

  const centerTextNodes = centerLines
    .map(
      (line, i) =>
        `<text x="63" y="${yPositions[i].toFixed(2)}" text-anchor="middle" fill="${color}" font-family="${FONT_FAMILY.replace(/"/g, '&quot;')}" font-size="${centerFontSize}" font-weight="700" letter-spacing="0.3">${escapeXml(line)}</text>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${STAMP_SIZE_PX}" height="${STAMP_SIZE_PX}" viewBox="0 0 ${STAMP_SIZE_PX} ${STAMP_SIZE_PX}" role="img" aria-label="Con dấu tròn minh họa nội bộ">
  <defs>
    <filter id="${filterId}" x="-8%" y="-8%" width="116%" height="116%">
      <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="2" seed="7" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="0.9" xChannelSelector="R" yChannelSelector="G" />
    </filter>
    <path id="${topPathId}" d="M 22.5,63 A 40.5,40.5 0 1,1 103.5,63" fill="none" />
    <path id="${bottomPathId}" d="M 15.5,63 A 47.5,47.5 0 0,0 110.5,63" fill="none" />
  </defs>
  <g filter="url(#${filterId})">
    <circle cx="63" cy="63" r="58" fill="none" stroke="${color}" stroke-width="2.4" />
    <circle cx="63" cy="63" r="53" fill="none" stroke="${color}" stroke-width="0.9" />
    <circle cx="63" cy="63" r="34" fill="none" stroke="${color}" stroke-width="1" />
    <text fill="${color}" font-family="${FONT_FAMILY.replace(/"/g, '&quot;')}" font-size="${outerFontSize}" font-weight="700" letter-spacing="0.55">
      <textPath href="#${topPathId}" startOffset="50%" text-anchor="middle">${escapeXml(outerText)}</textPath>
    </text>
    <text fill="${color}" font-family="${FONT_FAMILY.replace(/"/g, '&quot;')}" font-size="${bottomFontSize}" font-weight="700" letter-spacing="0.6">
      <textPath href="#${bottomPathId}" startOffset="50%" text-anchor="middle">${escapeXml(bottomText)}</textPath>
    </text>
    <circle cx="19.5" cy="63" r="2.1" fill="${color}" />
    <circle cx="106.5" cy="63" r="2.1" fill="${color}" />
    <polygon points="63,38.5 64.8,41.5 63,44.5 61.2,41.5" fill="${color}" opacity="0.88" />
    <polygon points="63,81.5 64.8,84.5 63,87.5 61.2,84.5" fill="${color}" opacity="0.88" />
    ${centerTextNodes}
  </g>
</svg>`;
}

export interface InternalCircularStampProps {
  stamp: StandardFormStampConfig;
  className?: string;
  style?: React.CSSProperties;
}

export const InternalCircularStamp: React.FC<InternalCircularStampProps> = ({
  stamp,
  className = '',
  style,
}) => {
  const reactId = useId();
  const safeId = `istamp_${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const filterId = `${safeId}_ink`;
  const topPathId = `${safeId}_top`;
  const bottomPathId = `${safeId}_bot`;

  if (!stamp.enabled) return null;

  const color = stamp.color === '#1d4ed8' ? '#1d4ed8' : '#c81e1e';
  const outerText = (stamp.outerText || 'ĐƠN VỊ MINH HỌA NỘI BỘ').trim().toUpperCase();
  const bottomText = getBottomArcText(outerText);
  const centerLines = wrapCenterText(stamp.innerText || 'MẪU NỘI BỘ');
  const outerFontSize = getArcFontSize(outerText);
  const bottomFontSize = getArcFontSize(bottomText, 6.8, 5.4);
  const centerFontSize = getCenterFontSize(centerLines);
  const yPositions = getCenterLinePositions(centerLines.length, centerFontSize);

  const wrapperStyle: React.CSSProperties = {
    position: 'absolute',
    width: `${STAMP_SIZE_PX}px`,
    height: `${STAMP_SIZE_PX}px`,
    pointerEvents: 'none',
    mixBlendMode: 'multiply',
    opacity: 0.84,
    transform: `rotate(${stamp.rotation ?? 0}deg)`,
    transformOrigin: 'center center',
    userSelect: 'none',
    ...style,
  };

  if (stamp.customPng) {
    return (
      <div
        data-internal-stamp-wrap="true"
        className={className}
        style={wrapperStyle}
      >
        <img
          src={stamp.customPng}
          alt="Con dấu nội bộ"
          style={{
            width: `${STAMP_SIZE_PX}px`,
            height: `${STAMP_SIZE_PX}px`,
            objectFit: 'contain',
            display: 'block',
          }}
        />
      </div>
    );
  }

  return (
    <div
      data-internal-stamp-wrap="true"
      className={className}
      style={wrapperStyle}
    >
      <svg
        data-internal-stamp-svg="true"
        xmlns="http://www.w3.org/2000/svg"
        width={STAMP_SIZE_PX}
        height={STAMP_SIZE_PX}
        viewBox={`0 0 ${STAMP_SIZE_PX} ${STAMP_SIZE_PX}`}
        role="img"
        aria-label="Con dấu tròn minh họa nội bộ"
        style={{ display: 'block', width: `${STAMP_SIZE_PX}px`, height: `${STAMP_SIZE_PX}px`, overflow: 'visible' }}
      >
        <defs>
          <filter id={filterId} x="-8%" y="-8%" width="116%" height="116%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.65"
              numOctaves={2}
              seed={7}
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale={0.9}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
          <path id={topPathId} d="M 22.5,63 A 40.5,40.5 0 1,1 103.5,63" fill="none" />
          <path id={bottomPathId} d="M 15.5,63 A 47.5,47.5 0 0,0 110.5,63" fill="none" />
        </defs>
        <g filter={`url(#${filterId})`}>
          <circle cx={63} cy={63} r={58} fill="none" stroke={color} strokeWidth={2.4} />
          <circle cx={63} cy={63} r={53} fill="none" stroke={color} strokeWidth={0.9} />
          <circle cx={63} cy={63} r={34} fill="none" stroke={color} strokeWidth={1} />
          <text
            fill={color}
            fontFamily={FONT_FAMILY}
            fontSize={outerFontSize}
            fontWeight={700}
            letterSpacing="0.55"
          >
            <textPath href={`#${topPathId}`} startOffset="50%" textAnchor="middle">
              {outerText}
            </textPath>
          </text>
          <text
            fill={color}
            fontFamily={FONT_FAMILY}
            fontSize={bottomFontSize}
            fontWeight={700}
            letterSpacing="0.6"
          >
            <textPath href={`#${bottomPathId}`} startOffset="50%" textAnchor="middle">
              {bottomText}
            </textPath>
          </text>
          {/* Geometric dots & diamonds only — no national emblem or state symbols */}
          <circle cx={19.5} cy={63} r={2.1} fill={color} />
          <circle cx={106.5} cy={63} r={2.1} fill={color} />
          <polygon points="63,38.5 64.8,41.5 63,44.5 61.2,41.5" fill={color} opacity={0.88} />
          <polygon points="63,81.5 64.8,84.5 63,87.5 61.2,84.5" fill={color} opacity={0.88} />
          {centerLines.map((line, i) => (
            <text
              key={`${line}-${i}`}
              x={63}
              y={yPositions[i]}
              textAnchor="middle"
              fill={color}
              fontFamily={FONT_FAMILY}
              fontSize={centerFontSize}
              fontWeight={700}
              letterSpacing="0.3"
            >
              {line}
            </text>
          ))}
        </g>
      </svg>
    </div>
  );
};

/**
 * Rasterizes the circular stamp (SVG or custom PNG) into a crisp high-DPI PNG data URL
 * so both PDF (html2canvas clone) and DOCX (ImageRun) preserve exact ink grain, textPath arcs,
 * tilt angle, and transparency across all viewers.
 */
export async function renderStampToPngDataUrl(
  stamp: StandardFormStampConfig,
  opts: { scale?: number; bakeTransform?: boolean } = {}
): Promise<string> {
  const scale = opts.scale ?? 2;
  const bakeTransform = opts.bakeTransform ?? false;
  const dim = Math.round(STAMP_SIZE_PX * scale);

  const canvas = document.createElement('canvas');
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = new Image();
  img.crossOrigin = 'anonymous';

  let src = '';
  let revokeUrl: string | null = null;
  if (stamp.customPng) {
    src = stamp.customPng;
  } else {
    const svgMarkup = buildStampSvgMarkup(stamp, `exp_${Math.random().toString(36).slice(2, 8)}`);
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    src = URL.createObjectURL(blob);
    revokeUrl = src;
  }

  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = (err) => reject(err);
      img.src = src;
    });

    ctx.clearRect(0, 0, dim, dim);
    ctx.save();
    if (bakeTransform) {
      ctx.globalAlpha = 0.84;
      ctx.translate(dim / 2, dim / 2);
      ctx.rotate(((stamp.rotation ?? 0) * Math.PI) / 180);
      ctx.translate(-dim / 2, -dim / 2);
    }
    if (stamp.customPng) {
      const ratio = Math.min(dim / (img.naturalWidth || dim), dim / (img.naturalHeight || dim));
      const dw = (img.naturalWidth || dim) * ratio;
      const dh = (img.naturalHeight || dim) * ratio;
      ctx.drawImage(img, (dim - dw) / 2, (dim - dh) / 2, dw, dh);
    } else {
      ctx.drawImage(img, 0, 0, dim, dim);
    }
    ctx.restore();

    return canvas.toDataURL('image/png');
  } finally {
    if (revokeUrl) {
      URL.revokeObjectURL(revokeUrl);
    }
  }
}

export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}
