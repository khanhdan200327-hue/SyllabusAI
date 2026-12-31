import React from 'react';

export interface StampAndSignatureConfig {
  enabled: boolean;
  outerTopText: string;
  outerBottomText: string;
  centerText: string;
  inkColor: '#c81e1e' | '#1d4ed8';
  opacity: number;
  rotationDeg: number;
  offsetX: number;
  signerFullName: string;
  customStampDataUrl?: string;
  customSignatureDataUrl?: string;
}

export const DEFAULT_STAMP_CONFIG: StampAndSignatureConfig = {
  enabled: true,
  outerTopText: 'ỦY BAN NHÂN DÂN TP. HỒ CHÍ MINH',
  outerBottomText: 'CƠ QUAN BAN HÀNH',
  centerText: 'VĂN PHÒNG\nĐIỀU PHỐI',
  inkColor: '#c81e1e',
  opacity: 0.85,
  rotationDeg: -8,
  offsetX: -24,
  signerFullName: '',
};

const STAR_PATH_POINTS = (cx: number, cy: number, outerR: number, innerR: number): string => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (-Math.PI / 2) + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(`${(cx + Math.cos(angle) * r).toFixed(2)},${(cy + Math.sin(angle) * r).toFixed(2)}`);
  }
  return pts.join(' ');
};

interface ArcGlyph {
  char: string;
  x: number;
  y: number;
  rotateDeg: number;
}

function layoutArcText(
  text: string,
  cx: number,
  cy: number,
  radius: number,
  isTop: boolean
): ArcGlyph[] {
  const normalized = (text || '').normalize('NFC').trim().toUpperCase();
  if (!normalized) return [];
  const chars = Array.from(normalized);
  // Dynamic step angle so both short and long Vietnamese org names stay readable without crowding
  const maxSpanDeg = isTop ? 176 : 148;
  const preferredStep = chars.length <= 16 ? 9.4 : chars.length <= 24 ? 7.6 : maxSpanDeg / Math.max(1, chars.length - 1);
  const stepDeg = Math.min(preferredStep, maxSpanDeg / Math.max(1, chars.length - 1));
  const totalSpanDeg = stepDeg * Math.max(0, chars.length - 1);

  return chars.map((char, idx) => {
    const offset = idx * stepDeg - totalSpanDeg / 2;
    if (isTop) {
      // Top arc: -90deg is 12 o'clock; characters flow clockwise left -> right
      const angleDeg = -90 + offset;
      const rad = (angleDeg * Math.PI) / 180;
      return {
        char,
        x: cx + Math.cos(rad) * radius,
        y: cy + Math.sin(rad) * radius,
        rotateDeg: offset,
      };
    }
    // Bottom arc: 90deg is 6 o'clock; characters read upright left -> right
    const angleDeg = 90 - offset;
    const rad = (angleDeg * Math.PI) / 180;
    return {
      char,
      x: cx + Math.cos(rad) * radius,
      y: cy + Math.sin(rad) * radius,
      rotateDeg: -offset,
    };
  });
}

function wrapCenterLines(text: string): string[] {
  const raw = (text || '').normalize('NFC').trim().toUpperCase();
  if (!raw) return [];
  if (raw.includes('\n')) {
    return raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 3);
  }
  const words = raw.split(/\s+/).filter(Boolean);
  if (words.length <= 2 || raw.length <= 14) return [raw];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')].slice(0, 3);
}

interface OfficialStampSvgProps {
  config: StampAndSignatureConfig;
  size?: number;
  className?: string;
}

/**
 * Con dấu tròn 2 vòng chuẩn hành chính Việt Nam.
 * Sử dụng từng ký tự xoay theo cung tròn (thay cho <textPath>) để tương thích
 * hoàn hảo khi hiển thị trình duyệt lẫn khi xuất PDF bằng html2canvas.
 */
export const OfficialStampSvg: React.FC<OfficialStampSvgProps> = ({
  config,
  size = 112,
  className = '',
}) => {
  if (!config.enabled) return null;

  const opacity = Number.isFinite(config.opacity) ? Math.min(1, Math.max(0.15, config.opacity)) : 0.85;
  const rotation = Number.isFinite(config.rotationDeg) ? config.rotationDeg : -8;
  const ink = config.inkColor === '#1d4ed8' ? '#1d4ed8' : '#c81e1e';

  if (config.customStampDataUrl) {
    return (
      <img
        src={config.customStampDataUrl}
        alt="Con dấu"
        className={`pointer-events-none select-none object-contain ${className}`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          opacity,
          transform: `rotate(${rotation}deg)`,
        }}
      />
    );
  }

  const cx = 100;
  const cy = 100;
  const topGlyphs = layoutArcText(config.outerTopText, cx, cy, 73, true);
  const bottomGlyphs = layoutArcText(config.outerBottomText, cx, cy, 73, false);
  const centerLines = wrapCenterLines(config.centerText);
  const topFontSize = topGlyphs.length > 26 ? 9.2 : topGlyphs.length > 20 ? 10.2 : 11.2;
  const bottomFontSize = bottomGlyphs.length > 24 ? 9 : bottomGlyphs.length > 18 ? 9.8 : 10.6;
  const centerFontSize = centerLines.some((l) => l.length > 15) ? 9.2 : centerLines.length >= 3 ? 9.5 : 10.6;
  const starPoints = STAR_PATH_POINTS(cx, 74, 8.5, 3.4);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={`pointer-events-none select-none ${className}`}
      style={{
        opacity,
        transform: `rotate(${rotation}deg)`,
        overflow: 'visible',
      }}
      aria-label="Con dấu hành chính"
    >
      {/* Vòng tròn ngoài dày + viền mảnh */}
      <circle cx={cx} cy={cy} r={93} fill="none" stroke={ink} strokeWidth={4.2} />
      <circle cx={cx} cy={cy} r={87.5} fill="none" stroke={ink} strokeWidth={1.1} />

      {/* Vòng tròn trong */}
      <circle cx={cx} cy={cy} r={58.5} fill="none" stroke={ink} strokeWidth={2.0} />
      <circle cx={cx} cy={cy} r={54.5} fill="none" stroke={ink} strokeWidth={0.9} />

      {/* Hai dấu chấm/sao nhỏ ngăn cách cung trên & cung dưới ở vị trí 9h và 3h */}
      <circle cx={27} cy={100} r={2.4} fill={ink} />
      <circle cx={173} cy={100} r={2.4} fill={ink} />

      {/* Chữ cung trên */}
      {topGlyphs.map((g, i) => (
        <text
          key={`t-${i}`}
          x={g.x}
          y={g.y}
          fill={ink}
          fontSize={topFontSize}
          fontWeight={700}
          fontFamily="Times New Roman, Liberation Serif, Georgia, serif"
          textAnchor="middle"
          dominantBaseline="central"
          transform={`rotate(${g.rotateDeg.toFixed(2)}, ${g.x.toFixed(2)}, ${g.y.toFixed(2)})`}
        >
          {g.char}
        </text>
      ))}

      {/* Chữ cung dưới */}
      {bottomGlyphs.map((g, i) => (
        <text
          key={`b-${i}`}
          x={g.x}
          y={g.y}
          fill={ink}
          fontSize={bottomFontSize}
          fontWeight={700}
          fontFamily="Times New Roman, Liberation Serif, Georgia, serif"
          textAnchor="middle"
          dominantBaseline="central"
          transform={`rotate(${g.rotateDeg.toFixed(2)}, ${g.x.toFixed(2)}, ${g.y.toFixed(2)})`}
        >
          {g.char}
        </text>
      ))}

      {/* Ngôi sao 5 cánh phía trên bên trong vòng lõi */}
      <polygon points={starPoints} fill={ink} />

      {/* Đường kẻ ngang nhỏ trang trí */}
      <line x1={68} y1={88} x2={132} y2={88} stroke={ink} strokeWidth={0.85} />

      {/* Tên đơn vị ban hành ở trung tâm */}
      {centerLines.map((line, idx) => {
        const lineHeight = centerFontSize * 1.28;
        const startY = centerLines.length === 1 ? 112 : centerLines.length === 2 ? 105 : 100;
        return (
          <text
            key={`c-${idx}`}
            x={cx}
            y={startY + idx * lineHeight}
            fill={ink}
            fontSize={centerFontSize}
            fontWeight={700}
            fontFamily="Times New Roman, Liberation Serif, Georgia, serif"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {line}
          </text>
        );
      })}
    </svg>
  );
};

/**
 * Kết xuất con dấu sang PNG nền trong suốt (base64 dataURL) để nhúng trực tiếp
 * vào file .docx và .pdf phía server giống hệt bản xem trước.
 */
export async function renderStampToPngDataUrl(
  config: StampAndSignatureConfig
): Promise<string | undefined> {
  if (!config.enabled) return undefined;

  const opacity = Number.isFinite(config.opacity) ? Math.min(1, Math.max(0.15, config.opacity)) : 0.85;
  const rotationDeg = Number.isFinite(config.rotationDeg) ? config.rotationDeg : -8;
  const size = 360;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return config.customStampDataUrl || undefined;

  const customSrc = config.customStampDataUrl;
  if (customSrc) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.translate(size / 2, size / 2);
        ctx.rotate((rotationDeg * Math.PI) / 180);
        const scale = Math.min((size * 0.9) / img.width, (size * 0.9) / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => resolve(customSrc);
      img.src = customSrc;
    });
  }

  const ink = config.inkColor === '#1d4ed8' ? '#1d4ed8' : '#c81e1e';
  const scale = size / 200;
  const cx = 100;
  const cy = 100;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(size / 2, size / 2);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);

  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;

  // Vòng ngoài
  ctx.beginPath();
  ctx.arc(cx, cy, 93, 0, Math.PI * 2);
  ctx.lineWidth = 4.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 87.5, 0, Math.PI * 2);
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Vòng trong
  ctx.beginPath();
  ctx.arc(cx, cy, 58.5, 0, Math.PI * 2);
  ctx.lineWidth = 2.0;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 54.5, 0, Math.PI * 2);
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // 2 chấm ngăn cách tại 9h & 3h
  ctx.beginPath();
  ctx.arc(27, 100, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(173, 100, 2.4, 0, Math.PI * 2);
  ctx.fill();

  const drawArcGlyphs = (glyphs: ArcGlyph[], fontSize: number) => {
    ctx.font = `700 ${fontSize}px "Times New Roman", "Liberation Serif", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const g of glyphs) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate((g.rotateDeg * Math.PI) / 180);
      ctx.fillText(g.char, 0, 0);
      ctx.restore();
    }
  };

  const topGlyphs = layoutArcText(config.outerTopText, cx, cy, 73, true);
  const bottomGlyphs = layoutArcText(config.outerBottomText, cx, cy, 73, false);
  const topFontSize = topGlyphs.length > 26 ? 9.2 : topGlyphs.length > 20 ? 10.2 : 11.2;
  const bottomFontSize = bottomGlyphs.length > 24 ? 9 : bottomGlyphs.length > 18 ? 9.8 : 10.6;
  drawArcGlyphs(topGlyphs, topFontSize);
  drawArcGlyphs(bottomGlyphs, bottomFontSize);

  // Ngôi sao 5 cánh
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 8.5 : 3.4;
    const px = cx + Math.cos(angle) * r;
    const py = 74 + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Đường kẻ ngang nhỏ
  ctx.beginPath();
  ctx.moveTo(68, 88);
  ctx.lineTo(132, 88);
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Chữ trung tâm
  const centerLines = wrapCenterLines(config.centerText);
  const centerFontSize = centerLines.some((l) => l.length > 15) ? 9.2 : centerLines.length >= 3 ? 9.5 : 10.6;
  ctx.font = `700 ${centerFontSize}px "Times New Roman", "Liberation Serif", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lineHeight = centerFontSize * 1.28;
  const startY = centerLines.length === 1 ? 112 : centerLines.length === 2 ? 105 : 100;
  centerLines.forEach((line, idx) => {
    ctx.fillText(line, cx, startY + idx * lineHeight);
  });

  ctx.restore();
  return canvas.toDataURL('image/png');
}
