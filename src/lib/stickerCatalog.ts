/**
 * Kho nhãn dán & họa tiết (Sticker) vector sắc nét chia theo 4 nhóm:
 * 1. Học thuật & tài liệu
 * 2. Huy hiệu & tem năm
 * 3. Hình khối & đường kẻ
 * 4. Biểu tượng công nghệ & dữ liệu
 */

export type BuiltinStickerCategory =
  | 'academic'
  | 'badges'
  | 'shapes'
  | 'tech';

export interface BuiltinStickerDef {
  key: string;
  name: string;
  category: BuiltinStickerCategory;
  keywords: string;
  aspectRatio: number; // height / width
  isMonochrome: boolean;
  defaultColor: string;
  svgTemplate: string; // dùng token {{COLOR}} cho SVG đơn sắc
}

export const STICKER_CATEGORIES: Array<{
  id: BuiltinStickerCategory;
  label: string;
}> = [
  { id: 'academic', label: 'Học thuật & tài liệu' },
  { id: 'badges', label: 'Huy hiệu & tem năm' },
  { id: 'shapes', label: 'Hình khối & đường kẻ' },
  { id: 'tech', label: 'Công nghệ & dữ liệu' },
];

export const BUILTIN_STICKERS: BuiltinStickerDef[] = [
  // === 1. HỌC THUẬT & TÀI LIỆU ===
  {
    key: 'acad-grad-cap',
    name: 'Mũ tốt nghiệp',
    category: 'academic',
    keywords: 'mũ tốt nghiệp đại học học thuật bằng cấp',
    aspectRatio: 0.78,
    isMonochrome: true,
    defaultColor: '#5eead4',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 94" fill="none">
      <path d="M60 10L6 34l54 24 54-24L60 10z" fill="{{COLOR}}"/>
      <path d="M26 46v20c0 8 15 16 34 16s34-8 34-16V46L60 61 26 46z" fill="{{COLOR}}" fill-opacity="0.82"/>
      <path d="M104 38v28" stroke="{{COLOR}}" stroke-width="5" stroke-linecap="round"/>
      <circle cx="104" cy="70" r="6" fill="{{COLOR}}"/>
    </svg>`,
  },
  {
    key: 'acad-open-book',
    name: 'Quyển sách mở',
    category: 'academic',
    keywords: 'sách mở giáo trình tài liệu học tập',
    aspectRatio: 0.72,
    isMonochrome: true,
    defaultColor: '#ffffff',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 86" fill="none">
      <path d="M8 18c18-6 36-3 52 8v50C44 65 26 62 8 68V18z" stroke="{{COLOR}}" stroke-width="5" stroke-linejoin="round" fill="{{COLOR}}" fill-opacity="0.16"/>
      <path d="M112 18c-18-6-36-3-52 8v50c16-11 34-14 52-8V18z" stroke="{{COLOR}}" stroke-width="5" stroke-linejoin="round" fill="{{COLOR}}" fill-opacity="0.16"/>
      <path d="M22 32h24M22 44h22M74 32h24M74 44h22" stroke="{{COLOR}}" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
  },
  {
    key: 'acad-fountain-pen',
    name: 'Bút ký',
    category: 'academic',
    keywords: 'bút ký viết hợp đồng phê duyệt',
    aspectRatio: 1,
    isMonochrome: true,
    defaultColor: '#fcd34d',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">
      <path d="M74 10l16 16-14 14-16-16L74 10z" fill="{{COLOR}}"/>
      <path d="M58 26l16 16-30 34-28 12 12-28 30-34z" stroke="{{COLOR}}" stroke-width="4.5" stroke-linejoin="round" fill="{{COLOR}}" fill-opacity="0.22"/>
      <circle cx="44" cy="56" r="5" fill="{{COLOR}}"/>
      <path d="M16 88l24-28" stroke="{{COLOR}}" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
  },
  {
    key: 'acad-magnifier',
    name: 'Kính lúp',
    category: 'academic',
    keywords: 'kính lúp tìm kiếm rà soát kiểm tra',
    aspectRatio: 1,
    isMonochrome: true,
    defaultColor: '#38bdf8',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">
      <circle cx="43" cy="43" r="28" stroke="{{COLOR}}" stroke-width="7" fill="{{COLOR}}" fill-opacity="0.14"/>
      <path d="M32 34c3-5 9-7 14-6" stroke="{{COLOR}}" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M64 64l24 24" stroke="{{COLOR}}" stroke-width="10" stroke-linecap="round"/>
    </svg>`,
  },
  {
    key: 'acad-clipboard',
    name: 'Bảng kế hoạch',
    category: 'academic',
    keywords: 'bảng kế hoạch đề cương nhiệm vụ',
    aspectRatio: 1.15,
    isMonochrome: true,
    defaultColor: '#ffffff',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 115" fill="none">
      <rect x="14" y="20" width="72" height="86" rx="10" stroke="{{COLOR}}" stroke-width="5" fill="{{COLOR}}" fill-opacity="0.14"/>
      <rect x="33" y="8" width="34" height="18" rx="6" fill="{{COLOR}}"/>
      <path d="M30 48h40M30 66h40M30 84h26" stroke="{{COLOR}}" stroke-width="5" stroke-linecap="round"/>
    </svg>`,
  },
  {
    key: 'acad-paperclip',
    name: 'Kẹp giấy',
    category: 'academic',
    keywords: 'kẹp giấy đính kèm hồ sơ tệp',
    aspectRatio: 1.2,
    isMonochrome: true,
    defaultColor: '#99f6e4',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" fill="none">
      <path d="M68 30v54c0 14-10 24-24 24s-24-10-24-24V28c0-10 8-18 18-18s18 8 18 18v50c0 6-5 10-10 10s-10-4-10-10V36" stroke="{{COLOR}}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
  },

  // === 2. HUY HIỆU & TEM NĂM ===
  {
    key: 'badge-new-2027',
    name: 'Tem MỚI 2027',
    category: 'badges',
    keywords: 'tem mới 2027 năm chu kỳ huy hiệu',
    aspectRatio: 0.42,
    isMonochrome: false,
    defaultColor: '#0F9D81',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 100" fill="none">
      <rect x="4" y="4" width="232" height="92" rx="22" fill="#0F9D81" stroke="#99f6e4" stroke-width="6"/>
      <rect x="14" y="14" width="212" height="72" rx="14" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="6 5"/>
      <text x="120" y="61" text-anchor="middle" font-family="Be Vietnam Pro, Arial, sans-serif" font-weight="800" font-size="34" fill="#ffffff" letter-spacing="1.5">MỚI 2027</text>
    </svg>`,
  },
  {
    key: 'badge-approved',
    name: 'Con dấu ĐÃ DUYỆT',
    category: 'badges',
    keywords: 'con dấu đã duyệt phê duyệt xác nhận',
    aspectRatio: 0.42,
    isMonochrome: false,
    defaultColor: '#e11d48',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 108" fill="none">
      <rect x="8" y="8" width="244" height="92" rx="14" fill="rgba(225,29,72,0.14)" stroke="#f43f5e" stroke-width="7"/>
      <rect x="18" y="18" width="224" height="72" rx="8" stroke="#fda4af" stroke-width="2.5"/>
      <text x="130" y="66" text-anchor="middle" font-family="Be Vietnam Pro, Arial, sans-serif" font-weight="800" font-size="32" fill="#fb7185" letter-spacing="2">ĐÃ DUYỆT</text>
    </svg>`,
  },
  {
    key: 'badge-corner-ribbon',
    name: 'Ruy-băng góc',
    category: 'badges',
    keywords: 'ruy băng góc nổi bật trang trí',
    aspectRatio: 1,
    isMonochrome: true,
    defaultColor: '#f59e0b',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <path d="M0 0h52l68 68v52L0 0z" fill="{{COLOR}}"/>
      <path d="M0 16h34l70 70v18L0 16z" fill="#ffffff" fill-opacity="0.24"/>
      <text x="64" y="49" transform="rotate(45 64 49)" text-anchor="middle" font-family="Be Vietnam Pro, Arial, sans-serif" font-weight="800" font-size="18" fill="#0f172a">CHUẨN</text>
    </svg>`,
  },
  {
    key: 'badge-star-rating',
    name: 'Ngôi sao đánh giá',
    category: 'badges',
    keywords: 'ngôi sao đánh giá chất lượng nổi bật',
    aspectRatio: 0.96,
    isMonochrome: true,
    defaultColor: '#fbbf24',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 105" fill="none">
      <path d="M55 6l14 29 32 4.5-23 22.5 5.5 32L55 79l-28.5 15 5.5-32L9 39.5 41 35 55 6z" fill="{{COLOR}}" stroke="#fffbeb" stroke-width="3" stroke-linejoin="round"/>
    </svg>`,
  },
  {
    key: 'badge-verified-shield',
    name: 'Khiên xác thực',
    category: 'badges',
    keywords: 'khiên xác thực bảo mật uy tín chứng nhận',
    aspectRatio: 1.12,
    isMonochrome: true,
    defaultColor: '#10b981',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 112" fill="none">
      <path d="M50 8L12 24v30c0 24 16 42 38 50 22-8 38-26 38-50V24L50 8z" fill="{{COLOR}}" stroke="#ecfdf5" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M33 56l12 12 23-24" stroke="#ffffff" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
  },

  // === 3. HÌNH KHỐI & ĐƯỜNG KẺ ===
  {
    key: 'shape-arrow',
    name: 'Mũi tên',
    category: 'shapes',
    keywords: 'mũi tên hướng dẫn chỉ dẫn chuyển động',
    aspectRatio: 0.45,
    isMonochrome: true,
    defaultColor: '#5eead4',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 80" fill="none">
      <path d="M12 40h136M116 14l36 26-36 26" stroke="{{COLOR}}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
  },
  {
    key: 'shape-art-dash',
    name: 'Gạch nối nghệ thuật',
    category: 'shapes',
    keywords: 'dấu gạch nối đường kẻ phân cách',
    aspectRatio: 0.16,
    isMonochrome: true,
    defaultColor: '#99f6e4',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 34" fill="none">
      <rect x="4" y="12" width="120" height="10" rx="5" fill="{{COLOR}}"/>
      <circle cx="144" cy="17" r="7" fill="{{COLOR}}" fill-opacity="0.8"/>
      <rect x="164" y="12" width="50" height="10" rx="5" fill="{{COLOR}}" fill-opacity="0.55"/>
    </svg>`,
  },
  {
    key: 'shape-dot-grid',
    name: 'Cụm chấm bi',
    category: 'shapes',
    keywords: 'chấm bi dot grid nền họa tiết',
    aspectRatio: 0.72,
    isMonochrome: true,
    defaultColor: '#ffffff',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100" fill="{{COLOR}}">
      <circle cx="14" cy="14" r="5"/><circle cx="42" cy="14" r="5"/><circle cx="70" cy="14" r="5"/><circle cx="98" cy="14" r="5"/><circle cx="126" cy="14" r="5"/>
      <circle cx="14" cy="40" r="5"/><circle cx="42" cy="40" r="5"/><circle cx="70" cy="40" r="5"/><circle cx="98" cy="40" r="5"/><circle cx="126" cy="40" r="5"/>
      <circle cx="14" cy="66" r="5"/><circle cx="42" cy="66" r="5"/><circle cx="70" cy="66" r="5"/><circle cx="98" cy="66" r="5"/><circle cx="126" cy="66" r="5"/>
      <circle cx="14" cy="92" r="5"/><circle cx="42" cy="92" r="5"/><circle cx="70" cy="92" r="5"/><circle cx="98" cy="92" r="5"/><circle cx="126" cy="92" r="5"/>
    </svg>`,
  },
  {
    key: 'shape-thin-ring',
    name: 'Vòng tròn mảnh',
    category: 'shapes',
    keywords: 'vòng tròn mảnh hình tròn khung',
    aspectRatio: 1,
    isMonochrome: true,
    defaultColor: '#38bdf8',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <circle cx="60" cy="60" r="50" stroke="{{COLOR}}" stroke-width="3.5"/>
      <circle cx="60" cy="60" r="38" stroke="{{COLOR}}" stroke-width="1.8" stroke-dasharray="6 6" opacity="0.75"/>
    </svg>`,
  },
  {
    key: 'shape-wave',
    name: 'Đường sóng lượn',
    category: 'shapes',
    keywords: 'đường sóng lượn uốn cong trang trí',
    aspectRatio: 0.28,
    isMonochrome: true,
    defaultColor: '#7dd3fc',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 60" fill="none">
      <path d="M8 30c22-24 44-24 66 0s44 24 66 0 44-24 72 0" stroke="{{COLOR}}" stroke-width="7" stroke-linecap="round"/>
      <path d="M8 46c22-18 44-18 66 0s44 18 66 0 44-18 72 0" stroke="{{COLOR}}" stroke-width="3.5" stroke-linecap="round" opacity="0.5"/>
    </svg>`,
  },
  {
    key: 'shape-quote-frame',
    name: 'Khung trích dẫn',
    category: 'shapes',
    keywords: 'khung trích dẫn ngoặc kép quote',
    aspectRatio: 0.65,
    isMonochrome: true,
    defaultColor: '#fde68a',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 104" fill="none">
      <path d="M10 34V14h32M150 70v20h-32" stroke="{{COLOR}}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M36 62c0-15 9-25 22-28l4 8c-7 2-11 7-12 13h10v20H36V62zm44 0c0-15 9-25 22-28l4 8c-7 2-11 7-12 13h10v20H80V62z" fill="{{COLOR}}"/>
    </svg>`,
  },

  // === 4. CÔNG NGHỆ & DỮ LIỆU ===
  {
    key: 'tech-bar-chart',
    name: 'Biểu đồ cột',
    category: 'tech',
    keywords: 'biểu đồ cột tăng trưởng dữ liệu kpi',
    aspectRatio: 0.85,
    isMonochrome: true,
    defaultColor: '#34d399',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 102" fill="none">
      <rect x="14" y="54" width="18" height="36" rx="4" fill="{{COLOR}}" fill-opacity="0.55"/>
      <rect x="44" y="34" width="18" height="56" rx="4" fill="{{COLOR}}" fill-opacity="0.78"/>
      <rect x="74" y="14" width="18" height="76" rx="4" fill="{{COLOR}}"/>
      <path d="M6 92h108" stroke="{{COLOR}}" stroke-width="5" stroke-linecap="round"/>
    </svg>`,
  },
  {
    key: 'tech-lightbulb',
    name: 'Bóng đèn ý tưởng',
    category: 'tech',
    keywords: 'bóng đèn ý tưởng sáng tạo giải pháp',
    aspectRatio: 1.15,
    isMonochrome: true,
    defaultColor: '#fde047',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 115" fill="none">
      <path d="M50 12c-18 0-32 14-32 32 0 13 7 24 18 30v12h28V74c11-6 18-17 18-30 0-18-14-32-32-32z" fill="{{COLOR}}" fill-opacity="0.22" stroke="{{COLOR}}" stroke-width="5.5" stroke-linejoin="round"/>
      <path d="M38 96h24M42 106h16" stroke="{{COLOR}}" stroke-width="6" stroke-linecap="round"/>
      <path d="M50 42v26M40 50l10-8 10 8" stroke="{{COLOR}}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
  },
  {
    key: 'tech-network',
    name: 'Mạng lưới nút',
    category: 'tech',
    keywords: 'mạng lưới nút kết nối chuyển đổi số dữ liệu',
    aspectRatio: 0.9,
    isMonochrome: true,
    defaultColor: '#38bdf8',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 108" fill="none">
      <path d="M22 30l40-12 36 28-14 44-48-4-14-56zm40-12l-26 68m26-68l22 72m-62-60l76 16" stroke="{{COLOR}}" stroke-width="3.5" stroke-opacity="0.7"/>
      <circle cx="22" cy="30" r="9" fill="{{COLOR}}"/>
      <circle cx="62" cy="18" r="11" fill="{{COLOR}}"/>
      <circle cx="98" cy="46" r="9" fill="{{COLOR}}"/>
      <circle cx="84" cy="90" r="10" fill="{{COLOR}}"/>
      <circle cx="36" cy="86" r="9" fill="{{COLOR}}"/>
    </svg>`,
  },
  {
    key: 'tech-gear',
    name: 'Bánh răng',
    category: 'tech',
    keywords: 'bánh răng hệ thống tự động vận hành',
    aspectRatio: 1,
    isMonochrome: true,
    defaultColor: '#cbd5e1',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">
      <path d="M43 8h14l3 13c4 1 8 3 11 5l12-6 10 10-6 12c2 3 4 7 5 11l13 3v14l-13 3c-1 4-3 8-5 11l6 12-10 10-12-6c-3 2-7 4-11 5l-3 13H43l-3-13c-4-1-8-3-11-5l-12 6-10-10 6-12c-2-3-4-7-5-11L-5 70V56l13-3c1-4 3-8 5-11L7 30l10-10 12 6c3-2 7-4 11-5l3-13z" transform="translate(8 0) scale(0.84)" fill="{{COLOR}}" fill-opacity="0.88"/>
      <circle cx="50" cy="50" r="16" fill="#0f172a" stroke="{{COLOR}}" stroke-width="5"/>
    </svg>`,
  },
  {
    key: 'tech-sparkles',
    name: 'Tia sáng lấp lánh',
    category: 'tech',
    keywords: 'tia sáng lấp lánh ai mới thông minh',
    aspectRatio: 1,
    isMonochrome: true,
    defaultColor: '#facc15',
    svgTemplate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">
      <path d="M44 10l8 28 28 8-28 8-8 28-8-28-28-8 28-8 8-28z" fill="{{COLOR}}"/>
      <path d="M78 10l3.5 11 11 3.5-11 3.5L78 39l-3.5-11-11-3.5 11-3.5L78 10z" fill="{{COLOR}}" fill-opacity="0.85"/>
      <circle cx="76" cy="76" r="6" fill="{{COLOR}}" fill-opacity="0.7"/>
    </svg>`,
  },
];

export function buildSvgDataUrl(svgTemplate: string, color?: string): string {
  const safeColor = color || '#ffffff';
  const rendered = svgTemplate.replaceAll('{{COLOR}}', safeColor);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(rendered)}`;
}
