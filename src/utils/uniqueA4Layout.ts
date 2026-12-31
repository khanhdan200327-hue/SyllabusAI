import type { SuggestedTemplate } from '../services/apiClient.ts';
import {
  CATALOG_DOC_TYPES,
  CATALOG_DOMAINS,
  CATALOG_STYLES,
  stripDiacritics,
} from './templateCatalog.ts';

export type DomainFormatGroup =
  | 'admin'
  | 'academic-health'
  | 'corporate'
  | 'technical'
  | 'modern';

export interface DomainVisualTheme {
  group: DomainFormatGroup;
  primary: string;
  primaryDark: string;
  primarySoft: string;
  primaryBorder: string;
  secondary: string;
  secondarySoft: string;
  paperBg: string;
  fontCss: string;
  isSerif: boolean;
  label: string;
}

const SERIF_FONT = '"Times New Roman", "Liberation Serif", Georgia, serif';
const SANS_FONT = '"Be Vietnam Pro", "Inter", system-ui, -apple-system, sans-serif';

export const DOMAIN_VISUAL_THEMES: Record<string, DomainVisualTheme> = {
  // 1. Nhóm Hành chính & Công vụ — giấy trắng trơn, không khung màu, Times New Roman, mực đen #111111
  'Hành chính – Pháp lý': {
    group: 'admin',
    primary: '#111111',
    primaryDark: '#111111',
    primarySoft: '#f8fafc',
    primaryBorder: '#111111',
    secondary: '#333333',
    secondarySoft: '#f8fafc',
    paperBg: '#ffffff',
    fontCss: SERIF_FONT,
    isSerif: true,
    label: 'Hành chính chuẩn',
  },
  'Pháp chế – Tuân thủ': {
    group: 'admin',
    primary: '#111111',
    primaryDark: '#111111',
    primarySoft: '#f8fafc',
    primaryBorder: '#111111',
    secondary: '#333333',
    secondarySoft: '#f8fafc',
    paperBg: '#ffffff',
    fontCss: SERIF_FONT,
    isSerif: true,
    label: 'Pháp chế công vụ',
  },
  'Mua sắm – Đấu thầu': {
    group: 'admin',
    primary: '#111111',
    primaryDark: '#111111',
    primarySoft: '#f8fafc',
    primaryBorder: '#111111',
    secondary: '#333333',
    secondarySoft: '#f8fafc',
    paperBg: '#ffffff',
    fontCss: SERIF_FONT,
    isSerif: true,
    label: 'Hồ sơ hành chính',
  },

  // 2. Giáo dục, Nghiên cứu & Y tế — viền mảnh đơn/đôi trầm (đỏ đô / xanh y tế nhạt)
  'Giáo dục – Đại học': {
    group: 'academic-health',
    primary: '#7a1f2b',
    primaryDark: '#56151e',
    primarySoft: '#fbf5f6',
    primaryBorder: '#c9a6ab',
    secondary: '#4a5568',
    secondarySoft: '#f8f9fa',
    paperBg: '#ffffff',
    fontCss: SERIF_FONT,
    isSerif: true,
    label: 'Học thuật',
  },
  'Nghiên cứu khoa học': {
    group: 'academic-health',
    primary: '#6b2135',
    primaryDark: '#4a1423',
    primarySoft: '#faf5f7',
    primaryBorder: '#c5a8b0',
    secondary: '#4b5563',
    secondarySoft: '#f8fafc',
    paperBg: '#ffffff',
    fontCss: SERIF_FONT,
    isSerif: true,
    label: 'Nghiên cứu khoa học',
  },
  'Y tế – Cộng đồng': {
    group: 'academic-health',
    primary: '#1f6e78',
    primaryDark: '#164d54',
    primarySoft: '#f2f9fa',
    primaryBorder: '#9ec5ca',
    secondary: '#3b6b78',
    secondarySoft: '#f4f8f9',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Y tế chuyên môn',
  },

  // 3. Doanh nghiệp & Tài chính — trắng sạch, dải tiêu đề mảnh xanh navy / xám than
  'Kinh doanh': {
    group: 'corporate',
    primary: '#142c47',
    primaryDark: '#0c1c2e',
    primarySoft: '#f4f6f9',
    primaryBorder: '#b8c4d1',
    secondary: '#475569',
    secondarySoft: '#f8fafc',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Doanh nghiệp',
  },
  'Tài chính – Kế toán': {
    group: 'corporate',
    primary: '#1e3242',
    primaryDark: '#12202b',
    primarySoft: '#f4f7f9',
    primaryBorder: '#b7c5cf',
    secondary: '#334155',
    secondarySoft: '#f8fafc',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Tài chính',
  },
  'Nhân sự': {
    group: 'corporate',
    primary: '#334155',
    primaryDark: '#1e293b',
    primarySoft: '#f6f7f9',
    primaryBorder: '#c2cad4',
    secondary: '#475569',
    secondarySoft: '#f8fafc',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Quản trị nhân sự',
  },
  'Bất động sản': {
    group: 'corporate',
    primary: '#3a322c',
    primaryDark: '#241f1b',
    primarySoft: '#f7f6f4',
    primaryBorder: '#c7beb6',
    secondary: '#5b5148',
    secondarySoft: '#faf9f7',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Bất động sản',
  },
  'Chăm sóc khách hàng': {
    group: 'corporate',
    primary: '#26465d',
    primaryDark: '#182e3d',
    primarySoft: '#f3f7fa',
    primaryBorder: '#b3c6d4',
    secondary: '#475569',
    secondarySoft: '#f8fafc',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Dịch vụ khách hàng',
  },

  // 4. Kỹ thuật, CNTT & Vận hành — hồ sơ kỹ thuật / SOP có ô mã TL, phiên bản, bảng bước, checklist
  'Chuyển đổi số – CNTT': {
    group: 'technical',
    primary: '#1e3a4c',
    primaryDark: '#132632',
    primarySoft: '#f3f7fa',
    primaryBorder: '#b4c6d2',
    secondary: '#3b596a',
    secondarySoft: '#f7fafb',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Hồ sơ kỹ thuật CNTT',
  },
  'Xây dựng – Kỹ thuật': {
    group: 'technical',
    primary: '#374151',
    primaryDark: '#1f2937',
    primarySoft: '#f5f6f7',
    primaryBorder: '#bfc5cd',
    secondary: '#4b5563',
    secondarySoft: '#f9fafb',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Kỹ thuật xây dựng',
  },
  'Sản xuất – Vận hành': {
    group: 'technical',
    primary: '#2c3e50',
    primaryDark: '#1b2733',
    primarySoft: '#f4f6f8',
    primaryBorder: '#b9c3cc',
    secondary: '#455a64',
    secondarySoft: '#f8f9fa',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Quy trình SOP',
  },
  'Logistics': {
    group: 'technical',
    primary: '#1d4354',
    primaryDark: '#122b36',
    primarySoft: '#f2f7f9',
    primaryBorder: '#aec4cf',
    secondary: '#335c6e',
    secondarySoft: '#f6fafb',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Vận hành Logistics',
  },
  'Nông nghiệp – Môi trường': {
    group: 'technical',
    primary: '#2d5243',
    primaryDark: '#1c362b',
    primarySoft: '#f3f8f5',
    primaryBorder: '#adc4b9',
    secondary: '#466959',
    secondarySoft: '#f7faf8',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Kỹ thuật sinh thái',
  },

  // 5. Truyền thông, Sự kiện & Cộng đồng — hiện đại thoáng, dải nhấn dịu xanh ngọc / cam đất
  'Marketing – Truyền thông': {
    group: 'modern',
    primary: '#b35c3e',
    primaryDark: '#874129',
    primarySoft: '#fcf5f2',
    primaryBorder: '#e2bdb0',
    secondary: '#2a7b76',
    secondarySoft: '#f3f9f8',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Truyền thông',
  },
  'Du lịch – Khách sạn': {
    group: 'modern',
    primary: '#2a7b76',
    primaryDark: '#1c5652',
    primarySoft: '#f2f9f8',
    primaryBorder: '#aad0cd',
    secondary: '#b06d4d',
    secondarySoft: '#fbf6f3',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Du lịch – Lưu trú',
  },
  'Sự kiện – Hội thảo': {
    group: 'modern',
    primary: '#316b78',
    primaryDark: '#204952',
    primarySoft: '#f3f8f9',
    primaryBorder: '#aec9cf',
    secondary: '#b36b4a',
    secondarySoft: '#fcf6f2',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Sự kiện – Hội thảo',
  },
  'Cộng đồng – Thiện nguyện': {
    group: 'modern',
    primary: '#2d7a64',
    primaryDark: '#1e5445',
    primarySoft: '#f2f9f6',
    primaryBorder: '#a9d0c4',
    secondary: '#a86b45',
    secondarySoft: '#fbf6f3',
    paperBg: '#ffffff',
    fontCss: SANS_FONT,
    isSerif: false,
    label: 'Cộng đồng',
  },
};

export function getDomainVisualTheme(domain?: string): DomainVisualTheme {
  if (domain && DOMAIN_VISUAL_THEMES[domain]) {
    return DOMAIN_VISUAL_THEMES[domain];
  }
  return DOMAIN_VISUAL_THEMES['Hành chính – Pháp lý'];
}

export interface UserDocumentBrief {
  docTitle: string;
  docTypeLabel: string;
  orgName: string;
  locationDate: string;
  keyLines: string[];
  hasUserPrompt: boolean;
}

const KNOWN_DOC_TYPE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'BIÊN BẢN', regex: /\bbien\s+ban\b/ },
  { label: 'ĐỀ CƯƠNG', regex: /\bde\s+cuong\b/ },
  { label: 'KẾ HOẠCH', regex: /\bke\s+hoach\b/ },
  { label: 'BÁO CÁO', regex: /\bbao\s+cao\b/ },
  { label: 'QUY TRÌNH SOP', regex: /\b(quy\s+trinh|sop)\b/ },
  { label: 'TỜ TRÌNH', regex: /\bto\s+trinh\b/ },
  { label: 'ĐỀ XUẤT DỰ ÁN', regex: /\bde\s+xuat(\s+du\s+an)?\b/ },
  { label: 'THỎA THUẬN KHUNG', regex: /\b(thoa\s+thuan|hop\s+dong|ghi\s+nho|mou)\b/ },
  { label: 'THÔNG BÁO / CÔNG VĂN', regex: /\b(thong\s+bao|cong\s+van|quyet\s+dinh|chi\s+thi)\b/ },
  { label: 'PHIẾU ĐÁNH GIÁ / KHẢO SÁT', regex: /\b(phieu\s+danh\s+gia|khao\s+sat|bang\s+hoi)\b/ },
];

const COMMAND_PREFIX_REGEX =
  /^(?:(?:hãy|vui\s+lòng|xin|giúp\s+tôi|tôi\s+muốn|mình\s+muốn|em\s+muốn|anh\s+muốn|chị\s+muốn|bạn\s+hãy|cần)\s+)*(?:tạo|soạn\s+thảo|soạn|viết|lập|xây\s+dựng|làm|thiết\s+kế|chuẩn\s+bị)(?:\s+(?:giúp|cho|hộ))?(?:\s+(?:tôi|mình|em|anh|chị|chúng\s+tôi))?(?:\s+(?:\d+|một|hai|ba))?(?:\s+(?:cái|bản|mẫu|tờ|tài\s+liệu|văn\s+bản|file))?(?:\s+(?:về\s+việc|về|cho))?\s+/i;

function sanitizePromptText(raw?: string): string {
  if (!raw) return '';
  return raw
    .normalize('NFC')
    .replace(/===[\s\S]*?===/g, '\n')
    .replace(/[#*_`>~]/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

function stripCommandPrefix(line: string): string {
  let out = line.trim();
  let prev = '';
  let guard = 0;
  while (out !== prev && guard < 3) {
    prev = out;
    out = out.replace(COMMAND_PREFIX_REGEX, '').trim();
    out = out.replace(/^(?:về\s+việc|về)\s+/i, '').trim();
    guard++;
  }
  return out.replace(/^[-–—•:+*.\d)\]]+\s*/, '').trim();
}

function capitalizeFirst(str: string): string {
  const s = str.trim();
  if (!s) return '';
  return s.charAt(0).toLocaleUpperCase('vi-VN') + s.slice(1);
}

function extractOrgName(text: string): string {
  if (!text) return 'ĐƠN VỊ BAN HÀNH';

  const explicitLabel = text.match(
    /(?:cơ\s+quan|đơn\s+vị|tổ\s+chức|bộ\s+phận|ban\s+tổ\s+chức|nơi\s+lập|chủ\s+trì)\s*[:：]\s*([^\n.;,]{3,70})/i
  );
  if (explicitLabel?.[1]) {
    const val = explicitLabel[1].trim().replace(/\s+(?:ngày|tháng|năm|lúc|vào|về)\b.*$/i, '').trim();
    if (val.length >= 3 && val.length <= 65) return val.toLocaleUpperCase('vi-VN');
  }

  const orgPrefixes =
    /(?:^|[\s,.;:(])((?:bệnh\s+viện|trường\s+(?:đại\s+học|cao\s+đẳng|thpt|thcs|tiểu\s+học)?|đại\s+học|học\s+viện|viện|công\s+ty(?:\s+(?:tnhh|cổ\s+phần|cp))?|tập\s+đoàn|chi\s+nhánh|sở|phòng|ban|trung\s+tâm|ủy\s+ban(?:\s+nhân\s+dân)?|ubnd|hội(?:\s+đồng)?|đoàn|tổ\s+chức|câu\s+lạc\s+bộ|clb|khoa|bộ\s+môn|văn\s+phòng)\s+[A-ZÀ-Ỹa-zà-ỹ0-9][^\n,.;:()]{2,50}?)(?=\s+(?:ngày|tháng|năm|lúc|vào|về\s+việc|để|nhằm|tổ\s+chức|thực\s+hiện|tại|ở|gồm|với)\b|[,.;:()\n]|$)/iu;
  const match = text.match(orgPrefixes);
  if (match?.[1]) {
    const candidate = match[1].trim().replace(/\s{2,}/g, ' ');
    const lowerCand = stripDiacritics(candidate);
    const badSuffix =
      /^(ban hanh|ban thao|ban mo ta|bo cau hoi|bo tieu chi|phong cach|to chuc thuc hien|hoi thao|hoi nghi|doan van|khoa hoc)$/;
    if (!badSuffix.test(lowerCand) && candidate.split(/\s+/).length >= 2 && candidate.length <= 62) {
      return candidate.toLocaleUpperCase('vi-VN');
    }
  }

  return 'ĐƠN VỊ BAN HÀNH';
}

function extractLocationDate(text: string): string {
  if (!text) return '';

  const cityRegex =
    /(?:tại\s+)?(TP\.?\s*Hồ\s*Chí\s*Minh|TP\.?\s*HCM|Hà\s*Nội|Đà\s*Nẵng|Cần\s*Thơ|Hải\s*Phòng|Huế|Bình\s*Dương|Đồng\s*Nai|Khánh\s*Hòa|Nha\s*Trang|Nghệ\s*An|Quảng\s*Ninh|Bắc\s*Ninh|Lâm\s*Đồng|Đà\s*Lạt|An\s*Giang|Kiên\s*Giang|Long\s*An|Thanh\s*Hóa)/i;
  const cityMatch = text.match(cityRegex);
  const placeFromAt = !cityMatch
    ? text.match(/\btại\s+([^\n,.;:]{3,42}?)(?=\s+(?:ngày|tháng|năm|lúc|vào|để|nhằm|về)\b|[,.;:\n]|$)/i)
    : null;
  const location = cityMatch?.[1]?.trim() || placeFromAt?.[1]?.trim() || '';

  const fullDateMatch = text.match(/\bngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})\b/i);
  const slashDateMatch = text.match(/\b(?:ngày\s+)?(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/i);
  const shortDateMatch = text.match(/\bngày\s+(\d{1,2})[/-](\d{1,2})\b/i);
  const monthYearMatch = text.match(/\btháng\s+(\d{1,2})(?:\s*[/năm-]\s*|\s+năm\s+)(\d{4})\b/i);

  let datePart = '';
  if (fullDateMatch) {
    datePart = `ngày ${fullDateMatch[1]} tháng ${fullDateMatch[2]} năm ${fullDateMatch[3]}`;
  } else if (slashDateMatch) {
    datePart = `ngày ${slashDateMatch[1]} tháng ${slashDateMatch[2]} năm ${slashDateMatch[3]}`;
  } else if (shortDateMatch) {
    datePart = `ngày ${shortDateMatch[1]} tháng ${shortDateMatch[2]}`;
  } else if (monthYearMatch) {
    datePart = `tháng ${monthYearMatch[1]} năm ${monthYearMatch[2]}`;
  }

  if (location && datePart) return `${location}, ${datePart}`;
  if (location) return location;
  if (datePart) return capitalizeFirst(datePart);
  return '';
}

/**
 * Tách thông tin tài liệu trực tiếp từ mô tả người dùng nhập ở bước trước (`userPrompt`).
 */
export function parseUserDocumentBrief(
  userPrompt?: string,
  fallbackDocType = 'TÀI LIỆU',
  fallbackTitle = ''
): UserDocumentBrief {
  const cleaned = sanitizePromptText(userPrompt);
  if (!cleaned) {
    const cleanFallback = fallbackTitle.replace(/\([^)]*\)\s*$/, '').trim();
    return {
      docTitle: cleanFallback || 'Tài liệu theo mẫu đã chọn',
      docTypeLabel: fallbackDocType.toLocaleUpperCase('vi-VN'),
      orgName: 'ĐƠN VỊ BAN HÀNH',
      locationDate: '',
      keyLines: [],
      hasUserPrompt: false,
    };
  }

  const rawLines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const firstCleanLine = stripCommandPrefix(rawLines[0] || cleaned);

  let docTypeLabel = fallbackDocType.toLocaleUpperCase('vi-VN');
  const cleanedAscii = stripDiacritics(cleaned);
  for (const item of KNOWN_DOC_TYPE_PATTERNS) {
    if (item.regex.test(cleanedAscii)) {
      docTypeLabel = item.label;
      break;
    }
  }

  let titleCandidate = firstCleanLine;
  const titleClause = titleCandidate
    .split(
      /\s*[;\n]\s*|\s+(?:gồm\s+có|gồm\s+các|bao\s+gồm|với\s+các\s+mục|nội\s+dung\s+gồm|yêu\s+cầu\s+gồm|có\s+các\s+phần)\b/i
    )[0]
    .trim();
  if (titleClause.length >= 6) {
    titleCandidate = titleClause;
  }
  if (titleCandidate.length > 78) {
    const trimmedAtDate = titleCandidate
      .replace(/\s+(?:tại|vào\s+ngày|ngày\s+\d|tháng\s+\d).*$/i, '')
      .trim();
    if (trimmedAtDate.length >= 12) {
      titleCandidate = trimmedAtDate;
    }
  }
  if (titleCandidate.length > 88) {
    titleCandidate = `${titleCandidate.slice(0, 85).replace(/\s+\S*$/, '').trim()}...`;
  }

  const docTitle =
    capitalizeFirst(titleCandidate.replace(/[,.;:]+$/, '').trim()) ||
    fallbackTitle ||
    'Tài liệu theo yêu cầu';
  const orgName = extractOrgName(cleaned);
  const locationDate = extractLocationDate(cleaned);

  const candidateSegments: string[] = [];
  const pushUnique = (seg: string) => {
    const normalized = stripCommandPrefix(seg)
      .replace(/^[-–—•*+]+\s*/, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/[,;.]+$/, '')
      .trim();
    if (normalized.length < 4) return;
    const key = stripDiacritics(normalized);
    if (candidateSegments.some((existing) => stripDiacritics(existing) === key)) return;
    candidateSegments.push(
      capitalizeFirst(
        normalized.length > 96 ? `${normalized.slice(0, 93).replace(/\s+\S*$/, '')}...` : normalized
      )
    );
  };

  if (rawLines.length > 1) {
    for (const ln of rawLines) {
      pushUnique(ln);
    }
  }

  const inlineParts = cleaned
    .split(
      /[\n;•]+|(?<=[.!?])\s+|\s*,\s+(?=(?:nội\s+dung|mục|phần|thành\s+phần|địa\s+điểm|thời\s+gian|kết\s+luận|ý\s+kiến|kế\s+hoạch|người|đơn\s+vị|mục\s+tiêu|cam\s+kết|phân\s+công|kinh\s+phí|tiến\s+độ|\d+[.)]))/i
    )
    .map((p) => p.trim())
    .filter((p) => p.length >= 6);

  for (const part of inlineParts) {
    if (candidateSegments.length >= 6) break;
    const afterInclude = part.match(
      /(?:gồm(?:\s+có|\s+các\s+mục|\s+các\s+phần)?|bao\s+gồm)\s*[:：]?\s*(.+)$/i
    );
    if (afterInclude?.[1]) {
      const subItems = afterInclude[1]
        .split(/\s*(?:,|\/|\bvà\b)\s*/i)
        .map((s) => s.trim())
        .filter((s) => s.length >= 3);
      for (const si of subItems) {
        if (candidateSegments.length >= 6) break;
        pushUnique(si);
      }
    } else {
      pushUnique(part);
    }
  }

  if (candidateSegments.length < 4 && cleaned.length > 24) {
    const clauseParts = firstCleanLine
      .split(
        /\s+(?:về\s+việc|với|nhằm|để|gồm|tại|theo|trong|và\s+(?:đề\s+xuất|kế\s+hoạch|cam\s+kết|phân\s+công|báo\s+cáo|thống\s+nhất))\s+/i
      )
      .map((c) => c.trim())
      .filter((c) => c.length >= 5);
    for (const cp of clauseParts) {
      if (candidateSegments.length >= 6) break;
      pushUnique(cp);
    }
  }

  return {
    docTitle,
    docTypeLabel,
    orgName,
    locationDate,
    keyLines: candidateSegments.slice(0, 6),
    hasUserPrompt: true,
  };
}

/**
 * Tính chỉ số song ánh 1–1: n = domainIdx * 60 + docTypeIdx * 6 + styleIdx (0 <= n < 1200)
 */
export function getTemplateLayoutIndex(
  template: Pick<SuggestedTemplate, 'id' | 'domain' | 'docType' | 'style' | 'layoutVariant'>
): number {
  const newMatch = (template.id || '').match(/^tpl-(\d+)-v(\d+)$/);
  if (newMatch) {
    const dIdx = Number.parseInt(newMatch[1], 10);
    const vIdx = Number.parseInt(newMatch[2], 10);
    if (Number.isFinite(dIdx) && Number.isFinite(vIdx) && dIdx >= 0 && dIdx < 20 && vIdx >= 0 && vIdx < 20) {
      return dIdx * 20 + vIdx;
    }
  }

  if (typeof template.layoutVariant === 'number' && Number.isFinite(template.layoutVariant)) {
    const dIdx = Math.max(
      0,
      CATALOG_DOMAINS.findIndex((d) => d === template.domain)
    );
    const vIdx = ((Math.floor(template.layoutVariant) % 20) + 20) % 20;
    return dIdx * 20 + vIdx;
  }

  const match = (template.id || '').match(/^tpl-(\d+)-(\d+)-(\d+)$/);
  if (match) {
    const dIdx = Number.parseInt(match[1], 10);
    const tIdx = Number.parseInt(match[2], 10);
    const sIdx = Number.parseInt(match[3], 10);
    if (
      Number.isFinite(dIdx) &&
      Number.isFinite(tIdx) &&
      Number.isFinite(sIdx) &&
      dIdx >= 0 &&
      dIdx < 20 &&
      tIdx >= 0 &&
      tIdx < 10 &&
      sIdx >= 0 &&
      sIdx < 6
    ) {
      return (dIdx * 20 + ((tIdx * 2 + sIdx) % 20)) % 400;
    }
  }

  const dIdx = Math.max(
    0,
    CATALOG_DOMAINS.findIndex((d) => d === template.domain)
  );
  const tIdx = Math.max(
    0,
    CATALOG_DOC_TYPES.findIndex((t) => t === template.docType)
  );
  const sIdx = Math.max(
    0,
    CATALOG_STYLES.findIndex((s) => s === template.style)
  );
  const base = dIdx * 20 + ((tIdx * 2 + sIdx) % 20);
  if (template.id && !template.id.startsWith('tpl-')) {
    let hash = 0;
    for (let i = 0; i < template.id.length; i++) {
      hash = (hash * 31 + template.id.charCodeAt(i)) | 0;
    }
    return ((base + Math.abs(hash)) % 400 + 400) % 400;
  }
  return ((base % 400) + 400) % 400;
}

export interface UniqueLayoutSpec {
  n: number;
  code: string; // "#0001" .. "#1200"
  group: DomainFormatGroup;
  themeLabel: string;
  variant: number; // structural variant inside the domain group (0..5)
  edgeStyle: number; // restrained frame edge variant
  cornerMotif: number; // restrained corner accent
  bandAccent: number; // subtle band variant
  innerLayer: number; // subtle inner rule variant
  primary: string;
  primaryDark: string;
  primarySoft: string;
  primaryBorder: string;
  secondary: string;
  secondarySoft: string;
  paperBg: string;
  fontCss: string;
  isSerif: boolean;
  strokeWidth: number;
  docVersion: string;
}

/**
 * Sinh đặc tả thể thức A4 chuẩn theo từng đơn vị (`domain`) trong 20 lĩnh vực.
 * KHÔNG dùng vòng màu ngẫu nhiên `hue = (n * 137.508) % 360`; toàn bộ màu sắc và kiểu chữ
 * tuân thủ bảng màu điềm đạm, lịch sự theo chuẩn từng nhóm ngành.
 */
export function getUniqueLayoutSpec(rawN: number, domain?: string): UniqueLayoutSpec {
  const n = ((Math.floor(rawN) % 1200) + 1200) % 1200;
  const code = `#${String(n + 1).padStart(4, '0')}`;

  const resolvedDomain =
    domain || CATALOG_DOMAINS[Math.min(CATALOG_DOMAINS.length - 1, Math.floor(n / 60))] || 'Hành chính – Pháp lý';
  const theme = getDomainVisualTheme(resolvedDomain);

  const variant = n % 6;
  const edgeStyle = theme.group === 'admin' ? 0 : n % 2; // admin = none; others = clean single/double thin border
  const cornerMotif = Math.floor(n / 6) % 3;
  const bandAccent = Math.floor(n / 18) % 3;
  const innerLayer = Math.floor(n / 54) % 2;
  const strokeWidth = 0.65 + (n % 2) * 0.25;
  const docVersion = `v${1 + (n % 3)}.${(n % 6)}`;

  return {
    n,
    code,
    group: theme.group,
    themeLabel: theme.label,
    variant,
    edgeStyle,
    cornerMotif,
    bandAccent,
    innerLayer,
    primary: theme.primary,
    primaryDark: theme.primaryDark,
    primarySoft: theme.primarySoft,
    primaryBorder: theme.primaryBorder,
    secondary: theme.secondary,
    secondarySoft: theme.secondarySoft,
    paperBg: theme.paperBg,
    fontCss: theme.fontCss,
    isSerif: theme.isSerif,
    strokeWidth,
    docVersion,
  };
}
