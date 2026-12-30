import type { PreviewLoadedData } from '../components/BatchItemPreviewDrawer.tsx';

export type FieldCategory =
  | 'cycle'
  | 'date'
  | 'person'
  | 'unit'
  | 'budget'
  | 'kpi'
  | 'custom';

export const FIELD_CATEGORY_LABELS: Record<FieldCategory, string> = {
  cycle: 'Năm / Chu kỳ',
  date: 'Mốc thời gian',
  person: 'Chủ trì / Đầu mối',
  unit: 'Đơn vị',
  budget: 'Ngân sách',
  kpi: 'KPI / Số liệu',
  custom: 'Tùy chỉnh',
};

export interface ExtractedFieldRow {
  rowId: string;
  category: FieldCategory;
  fieldLabel: string;
  sectionOrder: number;
  sectionTitle: string;
  oldValue: string;
  docKeys: string[];
  isCustom?: boolean;
}

export interface FieldEditEntry {
  oldValue: string;
  newValue: string;
  applyToAll: boolean;
  originDocKey?: string;
  fieldLabel?: string;
  category?: FieldCategory;
}

export function normalizeFieldKey(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const PERSON_REGEX_SRC =
  '(?:(?:PGS\\.?\\s*TS|GS\\.?\\s*TS|ThS|TS|KS|CN|BS)\\.?\\s+\\p{Lu}\\p{Ll}+(?:\\s+\\p{Lu}\\p{Ll}+){1,3}|(?:Ông|Bà)\\s+\\p{Lu}\\p{Ll}+(?:\\s+\\p{Lu}\\p{Ll}+){1,3})';

const UNIT_REGEX_SRC =
  '(?:(?:Phòng|Ban|Trung\\s+tâm|Khoa|Viện|Bộ\\s+phận|Khối)\\s+(?:An\\s+toàn\\s+Thông\\s+tin|Hạ\\s+tầng\\s+CNTT|Đào\\s+tạo|Nhân\\s+sự|Kế\\s+toán|Tài\\s+chính|Pháp\\s+chế|Kỹ\\s+thuật|Kinh\\s+doanh|CNTT|Mua\\s+sắm|CSKH|Vận\\s+hành|Hành\\s+chính|Kiểm\\s+thử|Chuyển\\s+đổi\\s+số|Nghiên\\s+cứu)|\\b\\d{1,3}\\s+(?:khoa\\s+đào\\s+tạo|chi\\s+nhánh|phòng\\s+ban|đơn\\s+vị|khoa)\\b)';

const BUDGET_REGEX_SRC =
  '\\b\\d{1,3}(?:[.,]\\d+)*\\s*(?:tỷ\\s+đồng|triệu\\s+đồng|nghìn\\s+đồng|VNĐ|USD)\\b';

const DATE_REGEX_SRC =
  '(?:\\b\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?\\b|(?:[Qq]uý|[Tt]háng)\\s+\\d{1,2}(?:\\/\\d{4})?)';

const KPI_REGEX_SRC =
  '\\b\\d{1,3}(?:[.,]\\d+)*\\s*(?:%|TB|GB|MB|ms|phút|giờ|ngày\\s+làm\\s+việc|ngày|tuần|khóa|lượt|đợt|lần\\/ngày|lần)\\b';

function inferContextualLabel(
  category: FieldCategory,
  sectionOrder: number,
  surroundingText: string
): string {
  const ctx = surroundingText.toLowerCase();
  const prefix = sectionOrder > 0 ? `Mục ${sectionOrder}` : 'Toàn tài liệu';

  if (category === 'cycle') return `${prefix} - Năm / chu kỳ áp dụng`;
  if (category === 'budget') return `${prefix} - Ngân sách / chi phí`;
  if (category === 'person') {
    if (ctx.includes('phụ trách')) return `${prefix} - Người phụ trách`;
    if (ctx.includes('chủ trì')) return `${prefix} - Chủ trì`;
    return `${prefix} - Đầu mối / nhân sự`;
  }
  if (category === 'unit') {
    if (ctx.includes('chủ trì')) return `${prefix} - Đơn vị chủ trì`;
    if (ctx.includes('phạm vi') || ctx.includes('triển khai')) return `${prefix} - Phạm vi đơn vị`;
    return `${prefix} - Đơn vị tham gia`;
  }
  if (category === 'date') {
    if (ctx.includes('khởi động') || ctx.includes('bắt đầu') || ctx.includes('từ ')) {
      return `${prefix} - Ngày bắt đầu / khởi động`;
    }
    if (ctx.includes('kết thúc') || ctx.includes('nghiệm thu') || ctx.includes('hạn') || ctx.includes('đến ')) {
      return `${prefix} - Hạn hoàn tất / kết thúc`;
    }
    if (ctx.includes('diễn tập')) return `${prefix} - Mốc diễn tập`;
    if (ctx.includes('giai đoạn')) return `${prefix} - Mốc giai đoạn`;
    return `${prefix} - Mốc thời gian`;
  }
  if (category === 'kpi') {
    if (ctx.includes('hài lòng')) return `${prefix} - Chỉ số hài lòng`;
    if (ctx.includes('sẵn sàng')) return `${prefix} - Độ sẵn sàng`;
    if (ctx.includes('dung lượng') || ctx.includes('lưu trữ')) return `${prefix} - Dung lượng lưu trữ`;
    if (ctx.includes('hoàn thành')) return `${prefix} - Tỷ lệ hoàn thành`;
    if (ctx.includes('số hóa')) return `${prefix} - Tỷ lệ số hóa`;
    if (ctx.includes('cô lập') || ctx.includes('phát hiện')) return `${prefix} - Thời gian xử lý sự cố`;
    if (ctx.includes('sao lưu')) return `${prefix} - Tần suất sao lưu`;
    if (ctx.includes('học viên')) return `${prefix} - Số lượt học viên`;
    if (ctx.includes('chuyên đề') || ctx.includes('khóa')) return `${prefix} - Số khóa đào tạo`;
    return `${prefix} - Chỉ số / KPI`;
  }
  return `${prefix} - Trường tùy chỉnh`;
}

/**
 * Quét toàn bộ nội dung các tài liệu đang tích chọn và gom thành danh sách trường biến động có cấu trúc.
 */
export function extractFieldsFromPreviews(
  previews: PreviewLoadedData[],
  oldCycle: string
): ExtractedFieldRow[] {
  const rowMap = new Map<string, ExtractedFieldRow>();
  const cleanCycle = oldCycle.trim();

  const register = (
    category: FieldCategory,
    rawVal: string,
    sectionOrder: number,
    sectionTitle: string,
    docKey: string,
    surrounding: string
  ) => {
    const cleaned = rawVal.trim().replace(/\s+/g, ' ').replace(/[.,;:]+$/, '');
    if (!cleaned || cleaned.length < 2) return;
    // Bỏ qua các số quá ngắn hoặc chung chung như "1 lần" nếu không hữu ích? Giữ lại nếu có đơn vị rõ
    const key = normalizeFieldKey(cleaned);
    const existing = rowMap.get(key);
    if (existing) {
      if (!existing.docKeys.includes(docKey)) {
        existing.docKeys.push(docKey);
      }
      if (sectionOrder < existing.sectionOrder) {
        existing.sectionOrder = sectionOrder;
        existing.sectionTitle = sectionTitle;
        existing.fieldLabel = inferContextualLabel(category, sectionOrder, surrounding);
      }
      return;
    }

    rowMap.set(key, {
      rowId: `auto:${category}:${key}`,
      category,
      fieldLabel: inferContextualLabel(category, sectionOrder, surrounding),
      sectionOrder,
      sectionTitle,
      oldValue: cleaned,
      docKeys: [docKey],
    });
  };

  const scanPatterns: Array<{ category: FieldCategory; regex: RegExp }> = [
    { category: 'budget', regex: new RegExp(BUDGET_REGEX_SRC, 'giu') },
    { category: 'date', regex: new RegExp(DATE_REGEX_SRC, 'giu') },
    { category: 'person', regex: new RegExp(PERSON_REGEX_SRC, 'gu') },
    { category: 'unit', regex: new RegExp(UNIT_REGEX_SRC, 'giu') },
    { category: 'kpi', regex: new RegExp(KPI_REGEX_SRC, 'giu') },
  ];

  const cycleRegex =
    cleanCycle.length >= 2
      ? new RegExp(escapeRegExp(cleanCycle), 'gi')
      : /\b202[0-9]\b/g;

  for (const preview of previews) {
    const docKey = preview.kind === 'document' ? `doc:${preview.id}` : `tmpl:${preview.id}`;
    // Biểu mẫu trống chỉ chứa promptGuide; vẫn quét nếu có năm/số cụ thể
    const sortedSections = [...preview.sections].sort((a, b) => a.order - b.order);

    for (const sec of sortedSections) {
      const text = sec.content || '';
      if (!text.trim()) continue;

      // 1. Năm / chu kỳ cũ
      cycleRegex.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = cycleRegex.exec(text)) !== null) {
        const start = Math.max(0, m.index - 24);
        const end = Math.min(text.length, m.index + m[0].length + 24);
        register('cycle', m[0], sec.order, sec.title, docKey, text.slice(start, end));
        if (m[0].length === 0) cycleRegex.lastIndex += 1;
      }

      // 2. Các nhóm dữ liệu chi tiết khác
      for (const { category, regex } of scanPatterns) {
        regex.lastIndex = 0;
        while ((m = regex.exec(text)) !== null) {
          const val = m[0];
          const start = Math.max(0, m.index - 32);
          const end = Math.min(text.length, m.index + val.length + 24);
          register(category, val, sec.order, sec.title, docKey, text.slice(start, end));
          if (val.length === 0) regex.lastIndex += 1;
        }
      }
    }
  }

  const categoryPriority: Record<FieldCategory, number> = {
    cycle: 0,
    date: 1,
    person: 2,
    unit: 3,
    budget: 4,
    kpi: 5,
    custom: 6,
  };

  return [...rowMap.values()].sort((a, b) => {
    if (a.category === 'cycle' && b.category !== 'cycle') return -1;
    if (a.category !== 'cycle' && b.category === 'cycle') return 1;
    if (a.docKeys.length !== b.docKeys.length) return b.docKeys.length - a.docKeys.length;
    if (a.sectionOrder !== b.sectionOrder) return a.sectionOrder - b.sectionOrder;
    return categoryPriority[a.category] - categoryPriority[b.category];
  });
}

/**
 * Tạo RegExp dùng chung cho khung Xem trước để bấm trực tiếp vào bất kỳ cụm từ được tô sáng nào.
 */
export function buildPreviewHighlightRegex(
  oldCycle: string,
  extraOldValues: string[] = []
): RegExp {
  const parts: string[] = [];

  // Các giá trị tùy chỉnh/đã chỉnh sửa (ưu tiên dài trước)
  const cleanExtras = extraOldValues
    .map((v) => v.trim())
    .filter((v) => v.length >= 2)
    .sort((a, b) => b.length - a.length)
    .slice(0, 30);

  if (cleanExtras.length > 0) {
    parts.push(`(?<custom>${cleanExtras.map(escapeRegExp).join('|')})`);
  }

  parts.push(`(?<budget>${BUDGET_REGEX_SRC})`);
  parts.push(`(?<date>${DATE_REGEX_SRC})`);
  parts.push(`(?<person>${PERSON_REGEX_SRC})`);
  parts.push(`(?<unit>${UNIT_REGEX_SRC})`);

  const cleanCycle = oldCycle.trim();
  if (cleanCycle.length >= 2) {
    parts.push(`(?<cycle>${escapeRegExp(cleanCycle)})`);
  }

  parts.push(`(?<metric>${KPI_REGEX_SRC})`);

  return new RegExp(parts.join('|'), 'giu');
}

/**
 * Tạo nội dung nguồn kết hợp theo đúng thứ tự ưu tiên cho TỪNG bộ tài liệu:
 * (1) Bảng trường cập nhật trực tiếp / Xem trước
 * (2) Tệp đính kèm (.docx, .pdf, .txt)
 * (3) Văn bản dán tay
 */
export function buildPrioritizedSourceForItem(params: {
  itemKey: string;
  fieldEdits: Record<string, FieldEditEntry>;
  attachedFiles: Array<{ fileName: string; text: string }>;
  rawText: string;
}): {
  combinedText: string;
  priorityOneLinesCount: number;
} {
  const blocks: string[] = [];

  // ƯU TIÊN 1: Các cặp thay đổi người dùng nhập trực tiếp
  const applicableEdits = Object.values(params.fieldEdits).filter((entry) => {
    const oldV = entry.oldValue.trim();
    const newV = entry.newValue.trim();
    if (!oldV || !newV) return false;
    if (entry.applyToAll) return true;
    return entry.originDocKey === params.itemKey;
  });

  if (applicableEdits.length > 0) {
    const lines = applicableEdits.map((e, i) => {
      const label = e.fieldLabel ? `[${e.fieldLabel}] ` : '';
      return `${i + 1}. ${label}"${e.oldValue.trim()}" -> "${e.newValue.trim()}"`;
    });
    blocks.push(
      `=== NGUỒN: Bảng trường cập nhật trực tiếp (ƯU TIÊN SỐ 1 — BẮT BUỘC DÙNG GIÁ TRỊ NÀY NẾU XUNG ĐỘT VỚI NGUỒN KHÁC) ===\n${lines.join('\n')}`
    );
  }

  // ƯU TIÊN 2: Tệp đính kèm (.docx, .pdf, .txt)
  for (const f of params.attachedFiles) {
    if (f.text.trim()) {
      blocks.push(`=== NGUỒN: ${f.fileName} (ƯU TIÊN SỐ 2) ===\n${f.text.trim()}`);
    }
  }

  // ƯU TIÊN 3: Văn bản dán tay
  if (params.rawText.trim()) {
    blocks.push(`=== NGUỒN: Văn bản dán tay (ƯU TIÊN SỐ 3) ===\n${params.rawText.trim()}`);
  }

  return {
    combinedText: blocks.join('\n\n'),
    priorityOneLinesCount: applicableEdits.length,
  };
}

export function findBestExtractedFieldMatch(
  rows: ExtractedFieldRow[],
  oldValue: string
): ExtractedFieldRow | undefined {
  const targetKey = normalizeFieldKey(oldValue);
  if (!targetKey) return undefined;

  const exact = rows.find((r) => normalizeFieldKey(r.oldValue) === targetKey);
  if (exact) return exact;

  const contains = rows.find((r) => normalizeFieldKey(r.oldValue).includes(targetKey));
  if (contains) return contains;

  return rows.find((r) => {
    const rk = normalizeFieldKey(r.oldValue);
    return rk.length >= 4 && targetKey.includes(rk);
  });
}

export function replacePhraseFlexible(
  text: string,
  oldValue: string,
  newValue: string
): { nextText: string; count: number } {
  const cleanOld = oldValue.trim();
  const cleanNew = newValue.trim();
  if (!text || !cleanOld) return { nextText: text, count: 0 };

  const tokens = cleanOld.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { nextText: text, count: 0 };
  const pattern = tokens.map(escapeRegExp).join('\\s+');
  const regex = new RegExp(pattern, 'giu');

  let count = 0;
  const nextText = text.replace(regex, () => {
    count += 1;
    return cleanNew;
  });
  return { nextText, count };
}

export function splitHighlightedSegments(
  text: string,
  terms: string[]
): Array<{ text: string; highlighted: boolean }> {
  if (!text) return [];
  const cleanTerms = [...new Set(terms.map((t) => t.trim()).filter((t) => t.length >= 2))].sort(
    (a, b) => b.length - a.length
  );
  if (cleanTerms.length === 0) {
    return [{ text, highlighted: false }];
  }
  const pattern = cleanTerms
    .map((t) => t.split(/\s+/).filter(Boolean).map(escapeRegExp).join('\\s+'))
    .filter(Boolean)
    .join('|');
  if (!pattern) return [{ text, highlighted: false }];

  const regex = new RegExp(pattern, 'giu');
  const segments: Array<{ text: string; highlighted: boolean }> = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null = null;

  while ((match = regex.exec(text)) !== null) {
    if (match[0].length === 0) {
      regex.lastIndex += 1;
      continue;
    }
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), highlighted: false });
    }
    segments.push({ text: match[0], highlighted: true });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), highlighted: false });
  }
  return segments.length > 0 ? segments : [{ text, highlighted: false }];
}

