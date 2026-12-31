import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  HeartHandshake,
  Lightbulb,
  Maximize2,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import React from 'react';
import type {
  SuggestedTemplate,
  TemplateArchetype,
  TemplateLayoutBlock,
} from '../services/apiClient.ts';
import {
  formatVnd,
  getDomainSchemaDef,
  parseNumericValue,
  type DomainEditorData,
  type DomainSchemaType,
} from '../utils/domainSchemas.ts';
import { stripDiacritics } from '../utils/templateCatalog.ts';
import { getDomainVisualTheme, parseUserDocumentBrief } from '../utils/uniqueA4Layout.ts';
import { OfficialStampSvg } from './OfficialStampSvg.tsx';

export interface RenderedTemplateSnapshot {
  id: string;
  archetype: TemplateArchetype | 'custom';
  layoutVariant: number;
  domain: string;
  docType: string;
  style: string;
  title: string;
  subtitle: string;
  englishTitle: string;
  orgName: string;
  superiorOrg: string;
  docNumber: string;
  placeDate: string;
  recipient: string;
  signerTitle: string;
  metaRows: Array<{ key: string; label: string; value: string }>;
  sections: Array<{ id: string; order: number; title: string; content: string }>;
  tableHeaders: string[];
  tableRows: string[][];
  footerLeft: string;
  footerRight: string;
}

export interface DomainDocumentCanvasProps {
  template: SuggestedTemplate;
  domain: string;
  docType: string;
  styleName: string;
  variantIndex: number;
  archetype?: TemplateArchetype;
  layoutVariant?: number;
  data?: DomainEditorData;
  snapshot?: RenderedTemplateSnapshot;
  mode?: 'thumb' | 'full';
  userPrompt?: string;
  onClick?: () => void;
  className?: string;
  editable?: boolean;
  onUpdateLayoutBlock?: (blockId: string, patch: Partial<TemplateLayoutBlock>) => void;
}

type StyleKey = 'admin' | 'academic' | 'corporate' | 'technical' | 'community' | 'bilingual';

type DocTypeKey =
  | 'minutes'
  | 'outline'
  | 'plan'
  | 'report'
  | 'sop'
  | 'submission'
  | 'proposal'
  | 'agreement'
  | 'notice'
  | 'survey';

const CODE_CHAR_RE = /[<>`]/;

/**
 * Chặn chuỗi dài > 80 ký tự hoặc chứa ký tự code (<, >, `) từ ô tìm kiếm / prompt
 * làm tiêu đề in hoa trên tờ A4.
 */
function sanitizeA4Title(raw: string | undefined | null, fallback: string): string {
  const clean = (raw || '')
    .normalize('NFC')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!clean || clean.length > 80 || CODE_CHAR_RE.test(clean)) {
    const fb = (fallback || '')
      .normalize('NFC')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/[<>`]/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return fb.length > 80 ? `${fb.slice(0, 77).trim()}...` : fb || 'Tài liệu theo yêu cầu';
  }
  return clean;
}

function resolveStyleKey(styleName: string): StyleKey {
  const s = stripDiacritics(styleName || '').toLowerCase();
  if (s.includes('hoc thuat') || s.includes('academic')) return 'academic';
  if (s.includes('doanh nghiep') || s.includes('corporate') || s.includes('banner')) return 'corporate';
  if (s.includes('chuyen sau') || s.includes('co bang') || s.includes('matrix') || s.includes('technical')) return 'technical';
  if (s.includes('cong dong') || s.includes('community') || s.includes('de hieu')) return 'community';
  if (s.includes('song ngu') || s.includes('bilingual') || s.includes('viet - anh')) return 'bilingual';
  return 'admin';
}

function resolveDocTypeKey(docType: string): DocTypeKey {
  const d = stripDiacritics(docType || '').toLowerCase();
  if (d.includes('bien ban')) return 'minutes';
  if (d.includes('de cuong')) return 'outline';
  if (d.includes('ke hoach')) return 'plan';
  if (d.includes('bao cao')) return 'report';
  if (d.includes('sop') || d.includes('quy trinh')) return 'sop';
  if (d.includes('to trinh')) return 'submission';
  if (d.includes('de xuat')) return 'proposal';
  if (d.includes('thoa thuan') || d.includes('hop dong')) return 'agreement';
  if (d.includes('thong bao') || d.includes('cong van')) return 'notice';
  if (d.includes('phieu') || d.includes('danh gia') || d.includes('khao sat')) return 'survey';
  return 'report';
}

export function resolveEffectiveArchetype(
  domain: string,
  styleName: string,
  explicit?: TemplateArchetype
): TemplateArchetype | 'custom' {
  const d = stripDiacritics(domain || '').toLowerCase();
  if (d.includes('hanh chinh') || d.includes('phap che') || d.includes('mua sam')) return 'admin_vn';
  if (d.includes('y te')) return 'medical_rx';
  if (d.includes('giao duc') || d.includes('nghien cuu khoa hoc')) return 'edu_cover';
  const styleKey = resolveStyleKey(styleName);
  if (styleKey === 'admin') return 'admin_vn';
  if (styleKey === 'academic') return 'edu_cover';
  void explicit;
  return 'custom';
}

function toRoman(num: number): string {
  const map: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, num);
  let out = '';
  for (const [val, sym] of map) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

const DOC_TYPE_EN_MAP: Record<DocTypeKey, string> = {
  minutes: 'MEETING MINUTES',
  outline: 'SYLLABUS / OUTLINE',
  plan: 'IMPLEMENTATION PLAN',
  report: 'SUMMARY REPORT',
  sop: 'STANDARD OPERATING PROCEDURE',
  submission: 'APPROVAL SUBMISSION',
  proposal: 'PROJECT PROPOSAL',
  agreement: 'FRAMEWORK AGREEMENT',
  notice: 'OFFICIAL NOTICE / DISPATCH',
  survey: 'EVALUATION / SURVEY FORM',
};

const DOMAIN_EN_MAP: Record<string, string> = {
  'Hành chính – Pháp lý': 'Administration & Legal',
  'Pháp chế – Tuân thủ': 'Legal & Compliance',
  'Mua sắm – Đấu thầu': 'Procurement & Bidding',
  'Giáo dục – Đại học': 'Education & Higher Learning',
  'Nghiên cứu khoa học': 'Scientific Research',
  'Y tế – Cộng đồng': 'Healthcare & Community',
  'Kinh doanh': 'Business Development',
  'Tài chính – Kế toán': 'Finance & Accounting',
  'Nhân sự': 'Human Resources',
  'Bất động sản': 'Real Estate',
  'Chăm sóc khách hàng': 'Customer Support',
  'Chuyển đổi số – CNTT': 'Digital Transformation & IT',
  'Xây dựng – Kỹ thuật': 'Construction & Engineering',
  'Sản xuất – Vận hành': 'Manufacturing & Operations',
  'Logistics': 'Logistics & Supply Chain',
  'Nông nghiệp – Môi trường': 'Agriculture & Environment',
  'Marketing – Truyền thông': 'Marketing & Communications',
  'Du lịch – Khách sạn': 'Tourism & Hospitality',
  'Sự kiện – Hội thảo': 'Events & Conferences',
  'Cộng đồng – Thiện nguyện': 'Non-Profit & Community',
};

function translateSectionHeading(viHeading: string, idx: number): string {
  const s = stripDiacritics(viHeading || '').toLowerCase();
  if (s.includes('tong quan') || s.includes('boi canh') || s.includes('mo dau') || s.includes('ly do')) {
    return `${idx + 1}. Overview & Background`;
  }
  if (s.includes('muc tieu') || s.includes('pham vi')) {
    return `${idx + 1}. Objectives & Scope`;
  }
  if (s.includes('noi dung') || s.includes('dien bien') || s.includes('trien khai')) {
    return `${idx + 1}. Core Content & Execution`;
  }
  if (s.includes('ke hoach') || s.includes('tien do') || s.includes('lo trinh')) {
    return `${idx + 1}. Timeline & Milestones`;
  }
  if (s.includes('ngan sach') || s.includes('chi phi') || s.includes('tai chinh')) {
    return `${idx + 1}. Budget & Cost Summary`;
  }
  if (s.includes('ket luan') || s.includes('kien nghi') || s.includes('de xuat')) {
    return `${idx + 1}. Conclusion & Recommendations`;
  }
  if (s.includes('danh gia') || s.includes('tieu chi') || s.includes('kpi')) {
    return `${idx + 1}. Evaluation Criteria & KPIs`;
  }
  if (s.includes('trach nhiem') || s.includes('phan cong') || s.includes('dieu khoan')) {
    return `${idx + 1}. Responsibilities & Terms`;
  }
  return `${idx + 1}. Section Details`;
}

function getMedicalRowsByVariant(v: number): string[][] {
  const variant = ((v % 20) + 20) % 20;
  if (variant === 1) {
    return [
      ['1', 'Kem dưỡng phục hồi hàng rào da', 'Thoa mỏng sáng – tối sau rửa mặt', '02 Tuýp', 'Ngoài da'],
      ['2', 'Gel bôi chuyên khoa da liễu', 'Chấm vùng tổn thương mỗi tối', '01 Tuýp', 'Ngoài da'],
      ['3', 'Dung dịch làm sạch dịu nhẹ', 'Rửa nhẹ 2 lần/ngày', '01 Chai', 'Ngoài da'],
      ['4', 'Viên hỗ trợ giảm ngứa (tham khảo)', 'Uống 1 viên buổi tối sau ăn', '10 Viên', 'Đường uống'],
    ];
  }
  if (variant === 2) {
    return [
      ['1', 'Siro hạ sốt (tính theo cân nặng)', 'Uống theo kg khi sốt ≥ 38.5°C', '01 Lọ', 'Uống'],
      ['2', 'Gói bù nước & điện giải (Oresol)', 'Pha đúng hướng dẫn, uống từng ngụm', '10 Gói', 'Uống'],
      ['3', 'Men vi sinh đường ruột nhi khoa', 'Uống 1 gói/lần, 2 lần/ngày', '14 Gói', 'Uống'],
      ['4', 'Nước muối sinh lý nhỏ mũi', 'Nhỏ làm sạch mũi 3 lần/ngày', '02 Ống', 'Nhỏ mũi'],
    ];
  }
  if (variant === 4 || variant === 5) {
    return [
      ['1', 'Công thức máu tổng quát (CBC)', 'Lấy mẫu máu tĩnh mạch buổi sáng', '01 Lần', 'Huyết học'],
      ['2', 'Sinh hóa cơ bản (AST, ALT, Creatinin)', 'Nhịn ăn trước lấy mẫu 8 giờ', '01 Gói', 'Sinh hóa'],
      ['3', 'Siêu âm tổng quát ổ bụng', 'Uống đủ nước trước khi khảo sát', '01 Lượt', 'CĐHA'],
      ['4', 'Chụp X-quang ngực thẳng kỹ thuật số', 'Không đeo vật kim loại khi chụp', '01 Phim', 'CĐHA'],
    ];
  }
  if (variant === 6 || variant === 8) {
    return [
      ['1', 'Huyết áp / Nhịp mạch (lần đo 1)', 'Nghỉ ngơi 5 phút trước khi đo', '120/80 mmHg', 'Ổn định'],
      ['2', 'Nhiệt độ cơ thể & SpO2', 'Theo dõi định kỳ mỗi 4–6 giờ', '36.8°C / 98%', 'Bình thường'],
      ['3', 'Chỉ số đường huyết mao mạch', 'Ghi nhận trước bữa ăn sáng', '5.4 mmol/L', 'Theo dõi'],
      ['4', 'Cân nặng & BMI tham khảo', 'Đối chiếu hồ sơ kỳ trước', 'BMI 21.5', 'Đạt'],
    ];
  }
  if (variant === 19) {
    return [
      ['1', 'Mũi tiêm phòng định kỳ nhóm 1', 'Sàng lọc kỹ trước tiêm, giữ lạnh', '20 Ống', 'Tiêm chủng'],
      ['2', 'Vật tư bơm tiêm tự khóa vô trùng', 'Sử dụng 1 lần duy nhất mỗi người', '40 Cái', 'Vật tư'],
      ['3', 'Bộ theo dõi phản ứng sau tiêm 30 phút', 'Ghi sổ theo dõi tại điểm tiêm', '01 Bộ', 'Theo dõi'],
      ['4', 'Cơ số thuốc xử trí ban đầu', 'Sẵn sàng tại bàn cấp cứu cơ sở', '02 Hộp', 'Dự phòng'],
    ];
  }
  return [
    ['1', 'Hoạt chất điều trị nhóm A (500mg)', 'Sáng 1 viên – Tối 1 viên sau ăn', '20 Viên', 'Đường uống'],
    ['2', 'Viên hỗ trợ & vitamin tổng hợp', 'Uống 2 viên/lần, ngày 2 lần', '40 Viên', 'Đường uống'],
    ['3', 'Ống dung dịch bổ trợ tiêu hóa', 'Uống 1 ống trước bữa ăn chính', '20 Ống', 'Đường uống'],
    ['4', 'Tuýp kem / gel bôi hỗ trợ ngoài', 'Thoa mỏng ngày 2 lần vùng cần chăm sóc', '02 Tuýp', 'Ngoài da'],
  ];
}

function getDefaultTableForTemplate(
  domain: string,
  archetype: TemplateArchetype | 'custom',
  v: number,
  schemaCols: string[],
  schemaRows: string[][]
): { headers: string[]; rows: string[][] } {
  const dNorm = stripDiacritics(domain || '').toLowerCase();

  if (archetype === 'medical_rx') {
    return {
      headers: ['STT', 'Tên mục / Thuốc / Chỉ định', 'Hướng dẫn / Cách dùng', 'Số lượng', 'Nhóm'],
      rows: getMedicalRowsByVariant(v),
    };
  }

  if (archetype === 'edu_cover') {
    if (v % 5 === 3) {
      return {
        headers: ['Mã', 'Chuẩn đầu ra / Tiêu chí', 'Trọng số'],
        rows: [
          ['CLO1', 'Nắm vững cơ sở lý thuyết', '30%'],
          ['CLO2', 'Vận dụng thực hành / đồ án', '40%'],
          ['CLO3', 'Báo cáo & thuyết trình', '30%'],
        ],
      };
    }
    return { headers: ['STT', 'Nội dung học phần / Chương', 'Số tiết / Mốc', 'Ghi chú'], rows: [] };
  }

  if (archetype === 'admin_vn') {
    if (v % 4 === 2) {
      const colsCount = v % 3 === 0 ? 3 : 4;
      const headers =
        colsCount === 3
          ? ['STT', 'Nội dung / Hạng mục', 'Ghi chú']
          : ['STT', 'Nội dung / Hạng mục', 'Phụ trách', 'Thời hạn'];
      const rows =
        colsCount === 3
          ? [
              ['1', 'Kiểm tra & hoàn thiện hồ sơ', 'Theo quy định'],
              ['2', 'Trình ký & lưu trữ', 'Văn thư'],
            ]
          : [
              ['1', 'Hoàn thiện hồ sơ', 'Bộ phận nghiệp vụ', '03 ngày'],
              ['2', 'Trình ký & phát hành', 'Văn phòng', '02 ngày'],
            ];
      return { headers, rows };
    }
    return { headers: ['STT', 'Nội dung ghi nhận', 'Phụ trách', 'Ghi chú'], rows: [] };
  }

  const isFinance =
    dNorm.includes('tai chinh') ||
    dNorm.includes('ke toan') ||
    dNorm.includes('kinh doanh') ||
    dNorm.includes('bat dong san');
  const isTech =
    dNorm.includes('cntt') ||
    dNorm.includes('chuyen doi so') ||
    dNorm.includes('ky thuat') ||
    dNorm.includes('xay dung') ||
    dNorm.includes('san xuat') ||
    dNorm.includes('logistics') ||
    dNorm.includes('nong nghiep');
  const isHr = dNorm.includes('nhan su') || dNorm.includes('cham soc khach hang');

  if (isFinance) {
    return {
      headers: ['STT', 'Hạng mục', 'SL', 'Đơn giá', 'VAT', 'Thành tiền'],
      rows: [
        ['1', 'Hạng mục chính', '1', '12.000.000', '8%', '12.000.000'],
        ['2', 'Triển khai & bàn giao', '2', '3.500.000', '8%', '7.000.000'],
        ['3', 'Vận hành & hỗ trợ', '1', '2.000.000', '8%', '2.000.000'],
      ],
    };
  }
  if (isTech) {
    const headers =
      v % 2 === 0
        ? ['STT', 'Hạng mục kiểm tra', 'Tiêu chuẩn', 'Kết quả']
        : ['STT', 'Bước / Hạng mục', 'Thông số', 'Kết quả', 'Ghi chú'];
    const raw = [
      ['1', 'Cấu hình / Thông số lõi', 'Đúng thiết kế', 'Đạt', 'Ổn định'],
      ['2', 'An toàn & Sao lưu', 'Theo SOP', 'Đạt', 'Đã test'],
      ['3', 'Hiệu năng tải đỉnh', '≥ 99.5%', 'Chưa đạt', 'Tối ưu'],
    ];
    return { headers, rows: raw.map((r) => r.slice(0, headers.length)) };
  }
  if (isHr) {
    return {
      headers: ['STT', 'Tiêu chí đánh giá', 'Trọng số', 'Mức đạt', 'Nhận xét'],
      rows: [
        ['1', 'Năng suất & tiến độ', '40%', '9/10', 'Tốt'],
        ['2', 'Chất lượng chuyên môn', '35%', '8/10', 'Đạt chuẩn'],
        ['3', 'Phối hợp đội nhóm', '25%', '9/10', 'Chủ động'],
      ],
    };
  }
  return {
    headers: schemaCols.length > 0 ? [...schemaCols] : ['STT', 'Nội dung', 'Ghi chú'],
    rows: schemaRows.map((r) => [...r]),
  };
}

/**
 * Nguồn dữ liệu DUY NHẤT (single source of truth) cho cả:
 *  - Thẻ Bước 2 (mode="thumb")
 *  - Phóng to A4 (mode="full")
 *  - Màn hình "Chỉnh sửa mẫu trước khi xuất" (snapshot -> state khởi tạo)
 *  - Xuất .pdf / .docx
 */
export function buildRenderedTemplateSnapshot(
  template: SuggestedTemplate,
  options?: {
    domain?: string;
    docType?: string;
    styleName?: string;
    variantIndex?: number;
    archetype?: TemplateArchetype;
    layoutVariant?: number;
    userPrompt?: string;
  }
): RenderedTemplateSnapshot {
  const safeDomain = (options?.domain || template.domain || 'Hành chính – Pháp lý').normalize('NFC').trim();
  const safeDocType = (options?.docType || template.docType || 'Biên bản').normalize('NFC').trim();
  const safeStyle = (options?.styleName || template.style || 'Hành chính chuẩn').normalize('NFC').trim();

  const rawV =
    typeof options?.layoutVariant === 'number' && Number.isFinite(options.layoutVariant)
      ? options.layoutVariant
      : typeof template.layoutVariant === 'number' && Number.isFinite(template.layoutVariant)
        ? template.layoutVariant
        : options?.variantIndex ?? 0;
  const v = ((Math.floor(rawV) % 20) + 20) % 20;
  const n =
    typeof options?.variantIndex === 'number' && Number.isFinite(options.variantIndex)
      ? ((Math.floor(options.variantIndex) % 400) + 400) % 400
      : v;

  const effectiveArchetype = resolveEffectiveArchetype(safeDomain, safeStyle, options?.archetype || template.archetype);
  const docTypeKey = resolveDocTypeKey(safeDocType);
  const schema = getDomainSchemaDef(safeDomain, template.schemaType as DomainSchemaType | undefined);
  const brief = parseUserDocumentBrief(options?.userPrompt, safeDocType, template.name);

  const safeTemplateName = sanitizeA4Title(template.name, `${safeDocType} – ${safeDomain}`);
  const title = safeTemplateName;
  const subtitle =
    effectiveArchetype === 'admin_vn'
      ? `V/v ${safeDocType.toLowerCase()} – ${safeDomain}`
      : `${safeDocType} · ${safeDomain}`;
  const englishTitle = (
    template.englishTitle ||
    DOC_TYPE_EN_MAP[docTypeKey] ||
    'PROFESSIONAL DOCUMENT'
  ).normalize('NFC');

  const orgName = (
    template.issuingAgency ||
    (effectiveArchetype === 'edu_cover'
      ? 'TRƯỜNG ĐẠI HỌC / KHOA CHUYÊN MÔN'
      : brief.hasUserPrompt && brief.orgName
        ? brief.orgName
        : `ĐƠN VỊ ${safeDomain.toUpperCase()}`)
  )
    .normalize('NFC')
    .trim();

  const superiorOrg = effectiveArchetype === 'edu_cover' ? 'CƠ QUAN CHỦ QUẢN / ĐẠI HỌC' : '';
  const docNumber = `${100 + (n % 899)}/${String(v + 1).padStart(2, '0')}`;
  const placeDate = (
    template.placeDate ||
    (brief.hasUserPrompt && brief.locationDate ? brief.locationDate : 'TP. Hồ Chí Minh, ngày ... tháng ... năm 2026')
  ).normalize('NFC');
  const recipient = 'Các đơn vị, cá nhân có liên quan';
  const signerTitle =
    template.signer ||
    (effectiveArchetype === 'medical_rx'
      ? 'Bác sĩ khám bệnh'
      : effectiveArchetype === 'edu_cover'
        ? 'Bộ môn / Nhóm tác giả'
        : effectiveArchetype === 'admin_vn'
          ? 'THỦ TRƯỞNG ĐƠN VỊ'
          : 'Ban điều hành');

  const stripSuffix = (raw: string) =>
    (raw || '')
      .normalize('NFC')
      .replace(/\s*\(\s*Áp dụng chuyên biệt cho[^)]*\)\s*\.?/gi, '')
      .replace(/\s*\(\s*Chủ đề:[^)]*\)\s*/gi, '')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();

  const sections = (template.sections && template.sections.length > 0
    ? template.sections
    : [
        { id: 'sec-1', order: 1, title: '1. Mục tiêu & bối cảnh', promptGuide: 'Xác định rõ mục đích, căn cứ và phạm vi áp dụng tài liệu.' },
        { id: 'sec-2', order: 2, title: '2. Nội dung thực hiện chính', promptGuide: 'Mô tả chi tiết hạng mục, đầu việc và trách nhiệm phối hợp.' },
        { id: 'sec-3', order: 3, title: '3. Kế hoạch & đánh giá', promptGuide: 'Theo dõi tiến độ, chỉ tiêu hoàn thành và báo cáo tổng hợp.' },
        { id: 'sec-4', order: 4, title: '4. Tổ chức thực hiện', promptGuide: 'Phân công đơn vị chủ trì, lưu trữ hồ sơ và mốc rà soát.' },
      ]
  ).map((s, idx) => ({
    id: s.id || `sec-${idx + 1}`,
    order: idx + 1,
    title: sanitizeA4Title(stripSuffix(s.title || `Mục ${idx + 1}`), `Mục ${idx + 1}`),
    content: stripSuffix(s.content || s.promptGuide || 'Nội dung trình bày theo đúng thể thức mẫu đã chọn.'),
  }));

  const tableDef = getDefaultTableForTemplate(
    safeDomain,
    effectiveArchetype,
    v,
    template.tableColumns && template.tableColumns.length > 0 ? template.tableColumns : schema.tableColumns,
    schema.defaultRows
  );

  const metaRows =
    effectiveArchetype === 'medical_rx'
      ? [
          { key: 'patientName', label: 'Họ và tên', value: '.....................' },
          { key: 'age', label: 'Tuổi', value: '....' },
          { key: 'weight', label: 'Cân nặng', value: '..kg' },
          { key: 'gender', label: 'Giới tính', value: '....' },
          { key: 'address', label: 'Địa chỉ liên hệ', value: '..........................................' },
          { key: 'diagnosis', label: 'Chẩn đoán chính', value: 'Theo dõi & tư vấn chuyên môn nội bộ' },
        ]
      : [
          { key: 'meetingTimePlace', label: 'Thời gian', value: '09h00, ngày .../.../2026' },
          { key: 'participants', label: 'Thành phần', value: 'Đại diện lãnh đạo & các bộ phận liên quan' },
          { key: 'docNumber', label: 'Mã hồ sơ', value: docNumber },
        ];

  const footerLeft =
    effectiveArchetype === 'admin_vn'
      ? `Nơi nhận:\n- Như trên;\n- Ban lãnh đạo đơn vị;\n- Lưu: VT, HS (#${String(n + 1).padStart(3, '0')}).`
      : effectiveArchetype === 'edu_cover'
        ? 'TP. HỒ CHÍ MINH – 2026'
        : `Phụ trách: ${signerTitle}`;

  const footerRight =
    effectiveArchetype === 'medical_rx'
      ? 'Bác sĩ khám bệnh'
      : effectiveArchetype === 'edu_cover'
        ? `Mã #${String(n + 1).padStart(3, '0')}`
        : signerTitle;

  return {
    id: template.id,
    archetype: effectiveArchetype,
    layoutVariant: v,
    domain: safeDomain,
    docType: safeDocType,
    style: safeStyle,
    title,
    subtitle,
    englishTitle,
    orgName,
    superiorOrg,
    docNumber,
    placeDate,
    recipient,
    signerTitle,
    metaRows,
    sections,
    tableHeaders: tableDef.headers,
    tableRows: tableDef.rows,
    footerLeft,
    footerRight,
  };
}

/**
 * Con dấu tròn đỏ minh họa nội bộ (không dùng quốc huy).
 */
const InternalRedSealSvg: React.FC<{ unitName: string; size: number }> = ({ unitName, size }) => {
  const cleanUnit = (unitName || 'ĐƠN VỊ BAN HÀNH').normalize('NFC').trim().toUpperCase();
  const words = cleanUnit.split(/\s+/).filter(Boolean);
  const line1 = words.slice(0, Math.min(2, words.length)).join(' ');
  const line2 = words.length > 2 ? words.slice(2, 5).join(' ') : 'NỘI BỘ';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      width={size}
      height={size}
      aria-hidden="true"
      className="pointer-events-none select-none"
      style={{ opacity: 0.82, transform: 'rotate(-8deg)' }}
    >
      <circle cx="60" cy="60" r="54" fill="none" stroke="#c81e1e" strokeWidth="3.2" />
      <circle cx="60" cy="60" r="46" fill="none" stroke="#c81e1e" strokeWidth="1.2" />
      <line x1="20" y1="45" x2="100" y2="45" stroke="#c81e1e" strokeWidth="0.9" />
      <line x1="20" y1="75" x2="100" y2="75" stroke="#c81e1e" strokeWidth="0.9" />
      <text x="60" y="36" textAnchor="middle" fill="#c81e1e" fontSize="8.5" fontWeight="700" fontFamily="Times New Roman, serif">
        DẤU MINH HỌA
      </text>
      <text x="60" y="57" textAnchor="middle" fill="#c81e1e" fontSize="8.8" fontWeight="700" fontFamily="Times New Roman, serif">
        {line1.slice(0, 14)}
      </text>
      <text x="60" y="69" textAnchor="middle" fill="#c81e1e" fontSize="8.2" fontWeight="700" fontFamily="Times New Roman, serif">
        {line2.slice(0, 16)}
      </text>
      <text x="60" y="90" textAnchor="middle" fill="#c81e1e" fontSize="7.6" fontWeight="700" fontFamily="Times New Roman, serif">
        LƯU HÀNH NỘI BỘ
      </text>
    </svg>
  );
};

const MedicalEmblemSvg: React.FC<{ size: number; color?: string }> = ({ size, color = '#0f766e' }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="pointer-events-none select-none shrink-0">
    <circle cx="32" cy="32" r="29" fill="#f0fdfa" stroke={color} strokeWidth="2.5" />
    <circle cx="32" cy="32" r="23" fill="none" stroke={color} strokeWidth="1" strokeDasharray="3 2" />
    <rect x="27" y="16" width="10" height="32" rx="2" fill={color} />
    <rect x="16" y="27" width="32" height="10" rx="2" fill={color} />
  </svg>
);

const EduCrestSvg: React.FC<{ color?: string; size: number; label: string }> = ({ color = '#1e3a8a', size, label }) => {
  const monogram = (label || 'ĐH')
    .normalize('NFC')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width={size} height={size} aria-hidden="true" className="mx-auto pointer-events-none select-none">
      <circle cx="40" cy="40" r="36" fill="#eff6ff" stroke={color} strokeWidth="2.5" />
      <circle cx="40" cy="40" r="30" fill="none" stroke={color} strokeWidth="1" strokeDasharray="4 2.5" />
      <polygon points="40,14 48,22 40,26 32,22" fill={color} opacity="0.22" />
      <path d="M22 49 Q40 39 58 49 L58 55 Q40 46 22 55 Z" fill={color} opacity="0.18" stroke={color} strokeWidth="1.2" />
      <line x1="40" y1="43" x2="40" y2="53" stroke={color} strokeWidth="1.2" />
      <text x="40" y="39" textAnchor="middle" fill={color} fontSize="14" fontWeight="700" fontFamily="Times New Roman, serif">
        {monogram || 'ĐH'}
      </text>
    </svg>
  );
};

interface EditableBlockTextProps {
  value: string;
  editable: boolean;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  onCommit: (nextValue: string) => void;
}

const EditableBlockText: React.FC<EditableBlockTextProps> = ({
  value,
  editable,
  placeholder,
  className = '',
  style,
  onCommit,
}) => {
  if (!editable) {
    return (
      <div className={className} style={style}>
        {value || placeholder || ''}
      </div>
    );
  }
  return (
    <div
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      tabIndex={0}
      title="Nhấn để chỉnh sửa trực tiếp"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onBlur={(e) => {
        const next = (e.currentTarget.innerText || '').normalize('NFC').replace(/\r\n/g, '\n');
        if (next !== value) onCommit(next);
      }}
      className={`${className} outline-none cursor-text rounded-[2px] hover:ring-1 hover:ring-sky-400/70 focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-shadow`}
      style={{ ...style, whiteSpace: 'pre-wrap' }}
    >
      {value || placeholder || ''}
    </div>
  );
};

const PASTEL_PALETTES = [
  { bg: '#eef7f6', border: '#99d1cb', badge: '#0f766e', text: '#134e4a' },
  { bg: '#fef5ee', border: '#f4c7a3', badge: '#c2410c', text: '#7c2d12' },
  { bg: '#f1f5fe', border: '#b7c9f5', badge: '#1d4ed8', text: '#1e3a8a' },
  { bg: '#f5f2fe', border: '#cbbbf4', badge: '#6d28d9', text: '#4c1d95' },
];

const CARD_ICONS = [Sparkles, Users, CheckCircle2, HeartHandshake, Target, Lightbulb, ShieldCheck, ClipboardCheck];

/**
 * Component duy nhất dùng chung cho cả Step 2 (mode="thumb") và
 * màn hình "Chỉnh sửa mẫu trước khi xuất" / xuất PDF (mode="full").
 * Mọi nhánh JSX render CHÍNH XÁC CÙNG 1 cấu trúc, CÙNG số mục, CÙNG bảng —
 * chỉ thay đổi tỷ lệ scale font/padding giữa thumb và full.
 */
export const DomainDocumentCanvas: React.FC<DomainDocumentCanvasProps> = ({
  template,
  domain,
  docType,
  styleName,
  variantIndex,
  archetype,
  layoutVariant,
  data,
  snapshot: providedSnapshot,
  mode = 'thumb',
  userPrompt,
  onClick,
  className = '',
  editable = false,
  onUpdateLayoutBlock,
}) => {
  const isFull = mode === 'full';
  const baseSnap =
    providedSnapshot ??
    buildRenderedTemplateSnapshot(template, {
      domain,
      docType,
      styleName,
      variantIndex,
      archetype,
      layoutVariant,
      userPrompt,
    });

  const safeDomain = baseSnap.domain;
  const safeDocType = baseSnap.docType;
  const safeStyleName = baseSnap.style;
  const v = baseSnap.layoutVariant;
  const n =
    typeof variantIndex === 'number' && Number.isFinite(variantIndex)
      ? ((Math.floor(variantIndex) % 400) + 400) % 400
      : v;
  const code = `#${String(n + 1).padStart(3, '0')}`;

  const effectiveArchetype = baseSnap.archetype;
  const styleKey = resolveStyleKey(safeStyleName);
  const docTypeKey = resolveDocTypeKey(safeDocType);
  const theme = getDomainVisualTheme(safeDomain);

  const fv = data?.fieldValues || {};
  const val = (key: string, fallback = '') => {
    if (fv[key] !== undefined && fv[key].trim() !== '') return fv[key].normalize('NFC').trim();
    return fallback.normalize('NFC').trim();
  };

  const title = sanitizeA4Title(data?.title || baseSnap.title, baseSnap.title);
  const subtitle = (data?.subtitle ?? baseSnap.subtitle).normalize('NFC');
  const englishSubtitle = (data?.englishTitle ?? baseSnap.englishTitle).normalize('NFC');
  const orgName = val('organization', val('facility', baseSnap.orgName));
  const superiorOrg = val('superiorOrg', baseSnap.superiorOrg);
  const docNumber = val('docNumber', baseSnap.docNumber);
  const placeDate = val('placeDate', baseSnap.placeDate);
  const recipient = val('recipient', baseSnap.recipient);
  const signerTitle = val('signerTitle', baseSnap.signerTitle);

  const activeSections = (data?.sections && data.sections.length > 0 ? data.sections : baseSnap.sections).map(
    (s, idx) => ({
      id: s.id || `sec-${idx + 1}`,
      order: idx + 1,
      title: sanitizeA4Title(s.title, `Mục ${idx + 1}`),
      content: (s.content || '').normalize('NFC').trim(),
    })
  );

  const tableHeaders = data?.tableHeaders && data.tableHeaders.length > 0 ? data.tableHeaders : baseSnap.tableHeaders;
  const tableRows = data?.tableRows !== undefined ? data.tableRows : baseSnap.tableRows;

  const coverBanner = data?.coverDataUrl ? (
    <div className="mb-2 overflow-hidden rounded border border-slate-200 max-h-24 shrink-0">
      <img src={data.coverDataUrl} alt="Ảnh bìa" className="w-full h-20 object-cover object-center" />
    </div>
  ) : null;

  const fs = (fullPx: number, thumbPx: number) => `${isFull ? fullPx : thumbPx}px`;

  // =========================================================================
  // BỘ PHÂN BIỆT 10 LOẠI VĂN BẢN (cùng 1 JSX ở thumb & full)
  // =========================================================================
  const renderDocTypeBlock = (accent: string, softBg: string, borderColor: string, monochrome = false) => {
    const textMain = monochrome ? '#111111' : accent;
    const bgBox = monochrome ? '#ffffff' : softBg;
    const bColor = monochrome ? '#444444' : borderColor;

    switch (docTypeKey) {
      case 'minutes':
        return (
          <div
            className={isFull ? 'px-2.5 py-1.5 rounded-[2px] space-y-0.5' : 'px-1.5 py-0.5 space-y-0.5'}
            style={{
              backgroundColor: bgBox,
              borderLeft: monochrome ? 'none' : `2.5px solid ${accent}`,
              borderTop: monochrome ? '0.6px dashed #555' : `0.5px solid ${bColor}`,
              borderBottom: monochrome ? '0.6px dashed #555' : `0.5px solid ${bColor}`,
              fontSize: fs(8.5, 3.45),
            }}
          >
            <div><strong>Thời gian – Địa điểm:</strong> {val('meetingTimePlace', '09h00, ngày .../.../2026')}</div>
            <div className="truncate"><strong>Thành phần:</strong> {val('participants', 'Chủ trì, thư ký & các đơn vị liên quan')}</div>
          </div>
        );
      case 'outline':
        return (
          <div className={`grid grid-cols-2 ${isFull ? 'gap-2 p-2 rounded-[2px]' : 'gap-1 p-1'}`} style={{ backgroundColor: bgBox, border: `0.6px solid ${bColor}`, fontSize: fs(8.1, 3.3) }}>
            <div>
              <div className="font-bold uppercase" style={{ color: textMain, fontSize: fs(7.5, 3.05) }}>Mục tiêu cốt lõi</div>
              <div className="line-clamp-2 text-slate-700">{val('objective', 'Chuẩn hóa kiến thức & năng lực vận dụng.')}</div>
            </div>
            <div style={{ borderLeft: `0.6px solid ${bColor}`, paddingLeft: isFull ? '8px' : '4px' }}>
              <div className="font-bold uppercase" style={{ color: textMain, fontSize: fs(7.5, 3.05) }}>Chuẩn đầu ra (CLO)</div>
              <div className="line-clamp-2 text-slate-700">{val('outcomes', 'CLO1: Phân tích · CLO2: Thực hành.')}</div>
            </div>
          </div>
        );
      case 'plan':
        return (
          <div className="grid grid-cols-4 gap-1" style={{ fontSize: fs(7.6, 3.15) }}>
            {['Q1 Khởi động', 'Q2 Triển khai', 'Q3 Rà soát', 'Q4 Nghiệm thu'].map((label, i) => (
              <div
                key={label}
                className={isFull ? 'px-1.5 py-1 rounded-[2px] text-center' : 'px-0.5 py-0.5 text-center'}
                style={{
                  backgroundColor: monochrome ? '#f3f4f6' : i % 2 === 0 ? accent : softBg,
                  color: monochrome ? '#111111' : i % 2 === 0 ? '#ffffff' : accent,
                  border: `0.6px solid ${bColor}`,
                }}
              >
                <div className="font-bold truncate">{label.split(' ')[0]}</div>
                <div className="truncate opacity-90" style={{ fontSize: fs(6.8, 2.7) }}>{label.split(' ').slice(1).join(' ')}</div>
              </div>
            ))}
          </div>
        );
      case 'report':
        return (
          <div className="grid grid-cols-3 gap-1" style={{ fontSize: fs(7.7, 3.2) }}>
            {[
              { l: 'Tiến độ', val: `${86 + (v % 13)}%` },
              { l: 'Chỉ tiêu KPI', val: `${11 + (v % 7)}/15` },
              { l: 'Xếp loại', val: monochrome ? 'Đạt' : 'Tốt' },
            ].map((k) => (
              <div key={k.l} className="px-1 py-0.5 text-center rounded-[2px]" style={{ backgroundColor: bgBox, border: `0.6px solid ${bColor}` }}>
                <div className="font-bold leading-tight" style={{ fontSize: fs(10, 4.1), color: textMain }}>{k.val}</div>
                <div className="uppercase text-slate-500 truncate" style={{ fontSize: fs(6.6, 2.6) }}>{k.l}</div>
              </div>
            ))}
          </div>
        );
      case 'sop':
        return (
          <div className="flex items-center justify-between gap-0.5" style={{ fontSize: fs(7.4, 3.0) }}>
            {['Tiếp nhận', 'Kiểm tra', 'Xử lý', 'Lưu trữ'].map((label, idx) => (
              <React.Fragment key={label}>
                <div className="flex-1 text-center rounded-[2px] py-0.5 px-0.5 font-semibold" style={{ backgroundColor: bgBox, border: `0.6px solid ${bColor}`, color: textMain }}>
                  <div className="font-bold leading-none">B{idx + 1}</div>
                  <div className="truncate">{label}</div>
                </div>
                {idx < 3 && <ArrowRight className="shrink-0" style={{ width: isFull ? 10 : 5, height: isFull ? 10 : 5, color: textMain }} />}
              </React.Fragment>
            ))}
          </div>
        );
      case 'submission':
      case 'notice':
        return (
          <div
            className={`flex items-center justify-between gap-2 ${isFull ? 'px-2.5 py-1.5' : 'px-1.5 py-0.5'}`}
            style={{ backgroundColor: bgBox, borderLeft: monochrome ? 'none' : `2px solid ${accent}`, borderBottom: `0.6px solid ${bColor}`, fontSize: fs(8.5, 3.4) }}
          >
            <div className="truncate">
              <strong className="italic">Kính gửi:</strong> {recipient}
            </div>
            {docTypeKey === 'notice' && <span className="font-mono shrink-0" style={{ fontSize: fs(7.5, 3.0) }}>Số: {docNumber}</span>}
          </div>
        );
      case 'proposal':
        return (
          <div className="grid grid-cols-12 gap-1 p-1 rounded-[2px]" style={{ backgroundColor: bgBox, border: `0.6px solid ${bColor}`, fontSize: fs(8, 3.25) }}>
            <div className="col-span-7 truncate"><strong>Phạm vi:</strong> {val('scope', safeDomain)}</div>
            <div className="col-span-5 text-right font-mono font-bold truncate" style={{ color: textMain }}>
              {val('budget', `${(v % 8 + 1) * 45}.000.000 đ`)}
            </div>
          </div>
        );
      case 'agreement':
        return (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-[2px]" style={{ backgroundColor: bgBox, border: `0.6px solid ${bColor}`, fontSize: fs(7.9, 3.2) }}>
            <div className="truncate"><strong>Bên A:</strong> {orgName}</div>
            <div className="truncate" style={{ borderLeft: `0.6px solid ${bColor}`, paddingLeft: '6px' }}>
              <strong>Bên B:</strong> {val('partner', 'Đơn vị phối hợp')}
            </div>
          </div>
        );
      case 'survey':
        return (
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 p-1 rounded-[2px]" style={{ backgroundColor: bgBox, border: `0.6px solid ${bColor}`, fontSize: fs(7.9, 3.2) }}>
            {['☐ Đạt yêu cầu', '☐ Cần cải thiện', '☐ Rất hài lòng', '☐ Đề xuất khác'].map((opt) => (
              <div key={opt} className="truncate">{opt}</div>
            ))}
          </div>
        );
    }
  };

  // =========================================================================
  // KHUÔN 1: admin_vn (100% parity thumb & full)
  // =========================================================================
  const renderAdminVnArchetype = () => {
    const adminStamp = data?.stampConfig;
    const showRedSeal = adminStamp ? Boolean(adminStamp.enabled) : true;
    const hasMetaGridVariant = v % 4 === 1;

    return (
      <div
        className={`w-full flex flex-col justify-between bg-white ${
          isFull ? 'min-h-[540px] px-7 py-8 sm:px-8 sm:py-9' : 'h-full px-3 py-3'
        }`}
        style={{
          fontFamily: '"Times New Roman", "Liberation Serif", Georgia, serif',
          color: '#111111',
          backgroundColor: '#ffffff',
          lineHeight: 1.44,
          overflow: 'visible',
        }}
      >
        <div>
          <div className={`grid grid-cols-12 items-start ${isFull ? 'gap-2 mb-2' : 'gap-1 mb-1'}`} style={{ lineHeight: 1.5, overflow: 'visible' }}>
            <div className="col-span-5 text-center" style={{ overflow: 'visible' }}>
              {superiorOrg && (
                <div
                  data-pdf-header-line="true"
                  className={isFull ? 'uppercase' : 'uppercase truncate'}
                  style={{
                    fontSize: fs(8, 3.2),
                    lineHeight: 1.5,
                    paddingTop: isFull ? '4px' : '1px',
                    paddingBottom: isFull ? '4px' : '1px',
                    textDecoration: 'none',
                    overflow: 'visible',
                  }}
                >
                  {superiorOrg}
                </div>
              )}
              <div
                data-pdf-header-line="true"
                className={isFull ? 'uppercase font-bold' : 'uppercase font-bold line-clamp-2'}
                style={{
                  fontSize: fs(8.6, 3.55),
                  lineHeight: 1.5,
                  paddingTop: isFull ? '4px' : '1px',
                  paddingBottom: isFull ? '4px' : '1px',
                  textDecoration: 'none',
                  overflow: 'visible',
                }}
              >
                {orgName}
              </div>
              <div
                style={{
                  width: '33.333%',
                  height: '1px',
                  backgroundColor: '#111111',
                  marginTop: isFull ? '4px' : '2px',
                  marginBottom: isFull ? '4px' : '2px',
                  marginLeft: 'auto',
                  marginRight: 'auto',
                }}
              />
              <div
                data-pdf-header-line="true"
                style={{
                  fontSize: fs(8.2, 3.35),
                  lineHeight: 1.5,
                  paddingTop: isFull ? '2px' : '1px',
                  paddingBottom: isFull ? '2px' : '1px',
                  overflow: 'visible',
                }}
              >
                Số: {docNumber}
              </div>
            </div>

            <div className="col-span-7 text-center" style={{ overflow: 'visible' }}>
              <div
                data-pdf-header-line="true"
                className="uppercase font-bold"
                style={{
                  fontSize: fs(8.5, 3.55),
                  lineHeight: 1.5,
                  paddingTop: isFull ? '4px' : '1px',
                  paddingBottom: isFull ? '4px' : '1px',
                  textDecoration: 'none',
                  overflow: 'visible',
                }}
              >
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
              </div>
              <div className="mt-0.5" style={{ overflow: 'visible' }}>
                <span className="inline-block max-w-full" style={{ overflow: 'visible' }}>
                  <span
                    data-pdf-header-line="true"
                    className="font-bold"
                    style={{
                      display: 'block',
                      fontSize: fs(8.6, 3.55),
                      lineHeight: 1.5,
                      paddingTop: isFull ? '4px' : '1px',
                      paddingBottom: isFull ? '4px' : '1px',
                      textDecoration: 'none',
                      overflow: 'visible',
                    }}
                  >
                    Độc lập - Tự do - Hạnh phúc
                  </span>
                  <div
                    style={{
                      height: '1px',
                      width: '100%',
                      backgroundColor: '#111111',
                      marginTop: isFull ? '4px' : '2px',
                      marginLeft: 'auto',
                      marginRight: 'auto',
                    }}
                  />
                </span>
              </div>
              <div
                data-pdf-header-line="true"
                data-pdf-italic-right="true"
                className={isFull ? 'italic text-right' : 'italic text-right truncate'}
                style={{
                  fontSize: fs(8, 3.2),
                  lineHeight: 1.5,
                  marginTop: isFull ? '6px' : '2px',
                  paddingTop: isFull ? '4px' : '1px',
                  paddingBottom: isFull ? '4px' : '1px',
                  paddingRight: isFull ? '6px' : '2px',
                  overflow: 'visible',
                }}
              >
                {placeDate}
              </div>
            </div>
          </div>

          {coverBanner}

          <div className="text-center" style={{ marginTop: isFull ? '12px' : '5px', marginBottom: isFull ? '8px' : '3px', overflow: 'visible' }}>
            <div
              data-pdf-header-line="true"
              className="uppercase font-bold"
              style={{
                fontSize: fs(12.8, 5.2),
                lineHeight: 1.5,
                paddingTop: isFull ? '4px' : '1px',
                paddingBottom: isFull ? '4px' : '1px',
                textDecoration: 'none',
                overflow: 'visible',
              }}
            >
              {title}
            </div>
            <div className="mt-0.5 inline-block max-w-full" style={{ overflow: 'visible' }}>
              <div
                data-pdf-header-line="true"
                className={isFull ? 'font-bold' : 'font-bold line-clamp-1'}
                style={{
                  fontSize: fs(9.5, 3.85),
                  lineHeight: 1.5,
                  paddingTop: isFull ? '4px' : '1px',
                  paddingBottom: isFull ? '4px' : '1px',
                  textDecoration: 'none',
                  overflow: 'visible',
                }}
              >
                {subtitle}
              </div>
              <div
                style={{
                  height: '1px',
                  width: '48%',
                  backgroundColor: '#111111',
                  marginTop: isFull ? '4px' : '2px',
                  marginLeft: 'auto',
                  marginRight: 'auto',
                }}
              />
            </div>
          </div>

          <div className="text-center" style={{ fontSize: fs(9.2, 3.7), marginBottom: isFull ? '8px' : '3px', lineHeight: 1.5 }}>
            <strong className="italic">Kính gửi:</strong> <span>{recipient}</span>
          </div>

          {hasMetaGridVariant && (
            <div
              className={`grid grid-cols-2 ${isFull ? 'gap-x-3 gap-y-1 p-2 mb-2' : 'gap-x-1.5 gap-y-0.5 p-1 mb-1'}`}
              style={{ border: '0.6px solid #111111', fontSize: fs(8.2, 3.3) }}
            >
              <div className="truncate"><strong>Thời gian:</strong> {val('meetingTimePlace', '09h00, ngày .../.../2026')}</div>
              <div className="truncate"><strong>Mã hồ sơ:</strong> {code}</div>
              <div className="col-span-2 truncate"><strong>Thành phần:</strong> {val('participants', 'Đại diện lãnh đạo & các bộ phận liên quan')}</div>
            </div>
          )}

          {/* CÙNG 1 danh sách mục ở cả thumb và full */}
          <div style={{ fontSize: fs(9.3, 3.75), lineHeight: 1.44, textAlign: 'justify' }}>
            <p style={{ textIndent: isFull ? '28px' : '10px', marginBottom: isFull ? '5px' : '2px' }}>
              <em>Căn cứ chức năng, nhiệm vụ và quy chế làm việc nội bộ của {orgName};</em>
            </p>
            {activeSections.map((sec) => (
              <div key={sec.id} style={{ marginBottom: isFull ? '5px' : '2px' }}>
                <div className="font-bold" style={{ textAlign: 'left' }}>{sec.title}</div>
                <p style={{ textIndent: isFull ? '28px' : '10px', textAlign: 'justify', whiteSpace: 'pre-wrap' }} className={isFull ? '' : 'line-clamp-2'}>
                  {sec.content}
                </p>
              </div>
            ))}
          </div>

          {/* CÙNG 1 điều kiện hiển thị bảng phụ lục (tableRows.length > 0) ở cả thumb & full */}
          {tableRows.length > 0 && tableHeaders.length > 0 && (
            <table
              className="w-full my-1.5"
              style={{
                fontSize: fs(7.9, 3.1),
                borderCollapse: 'separate',
                borderSpacing: 0,
                width: '100%',
              }}
            >
              <thead>
                <tr>
                  {tableHeaders.map((h, i) => (
                    <th
                      key={i}
                      className="text-left font-bold"
                      style={{
                        borderTop: '1px solid #222222',
                        borderRight: '1px solid #222222',
                        borderBottom: '1px solid #222222',
                        borderLeft: i === 0 ? '1px solid #222222' : 'none',
                        verticalAlign: 'middle',
                        lineHeight: 1.45,
                        padding: isFull ? '8px 10px' : '2px 3px',
                        height: 'auto',
                        overflow: 'visible',
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row, ri) => (
                  <tr key={ri}>
                    {tableHeaders.map((_, ci) => (
                      <td
                        key={ci}
                        className={isFull ? '' : 'truncate max-w-[46px]'}
                        style={{
                          borderRight: '1px solid #222222',
                          borderBottom: '1px solid #222222',
                          borderLeft: ci === 0 ? '1px solid #222222' : 'none',
                          verticalAlign: 'middle',
                          lineHeight: 1.45,
                          padding: isFull ? '8px 10px' : '2px 3px',
                          height: 'auto',
                          overflow: isFull ? 'visible' : 'hidden',
                        }}
                      >
                        {row[ci] ?? ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div
          data-pdf-footer="true"
          className="grid grid-cols-12 items-start"
          style={{
            marginTop: isFull ? '16px' : '5px',
            paddingBottom: isFull ? '24px' : '6px',
            overflow: 'visible',
            breakInside: 'avoid',
            pageBreakInside: 'avoid',
          }}
        >
          <div className="col-span-5 text-left whitespace-pre-line" style={{ fontSize: fs(8, 3.25), lineHeight: 1.38 }}>
            <div className="font-bold italic">Nơi nhận:</div>
            <div>- Như trên;</div>
            <div>- Ban lãnh đạo đơn vị;</div>
            <div>- Lưu: VT, HS ({code}).</div>
          </div>

          <div className="col-span-7 text-center relative" style={{ overflow: 'visible', minHeight: isFull ? '96px' : '32px' }}>
            <div className="uppercase font-bold relative z-10" style={{ fontSize: fs(9, 3.6) }}>{signerTitle}</div>
            <div className="italic relative z-10" style={{ fontSize: fs(7.5, 2.95), color: '#333333' }}>(Ký, ghi rõ họ tên và đóng dấu)</div>
            <div className="relative flex items-center justify-center z-10" style={{ height: isFull ? '44px' : '13px' }}>
              {adminStamp?.customSignatureDataUrl && (
                <img src={adminStamp.customSignatureDataUrl} alt="Chữ ký" className="max-h-full max-w-[115px] object-contain pointer-events-none select-none" />
              )}
            </div>
            {showRedSeal && (
              <div
                className="pointer-events-none absolute z-20"
                style={{
                  top: isFull ? '6px' : '1px',
                  left: isFull ? '50%' : '16%',
                  marginLeft: isFull ? `${-74 + (adminStamp?.offsetX || -24)}px` : '0px',
                }}
              >
                {adminStamp ? <OfficialStampSvg config={adminStamp} size={isFull ? 88 : 27} /> : <InternalRedSealSvg unitName={orgName} size={isFull ? 88 : 27} />}
              </div>
            )}
            <div className="font-bold relative z-10" style={{ fontSize: fs(9, 3.55), minHeight: isFull ? '12px' : '4px' }}>
              {adminStamp?.signerFullName || ''}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // KHUÔN 2: medical_rx (100% parity thumb & full — dùng thẳng tableRows của snapshot)
  // =========================================================================
  const renderMedicalRxArchetype = () => {
    const medPrimary = v % 3 === 1 ? '#155e75' : v % 3 === 2 ? '#0f766e' : '#0b6b70';
    const medSoft = '#f0fdfa';
    const medBorder = '#99d1cb';
    const treatmentCode = val('treatmentCode', `DT-2026${String(v + 1).padStart(2, '0')}${String(n % 99).padStart(2, '0')}`);

    return (
      <div
        className={`w-full h-full flex flex-col justify-between bg-white ${
          isFull ? 'min-h-[540px] px-7 py-6 gap-2.5' : 'px-2.5 py-2.5 gap-1'
        }`}
        style={{
          fontFamily: '"Be Vietnam Pro", "Inter", system-ui, sans-serif',
          color: '#0f172a',
          lineHeight: 1.36,
          borderTop: `3px solid ${medPrimary}`,
        }}
      >
        <div className={isFull ? 'space-y-2.5' : 'space-y-1'}>
          <div className="flex items-start justify-between gap-2 pb-1.5" style={{ borderBottom: `1px solid ${medBorder}` }}>
            <div className="min-w-0">
              <div className="font-bold uppercase leading-tight truncate" style={{ fontSize: fs(9.5, 3.8), color: medPrimary }}>
                {val('facility', orgName)}
              </div>
              <div className="text-slate-600 truncate" style={{ fontSize: fs(7.9, 3.1) }}>
                Khoa / Phòng khám chuyên khoa · ĐT: {val('phone', '028.38xx.xxxx')}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <MedicalEmblemSvg size={isFull ? 32 : 15} color={medPrimary} />
              <div className="font-mono text-right leading-tight" style={{ fontSize: fs(7.4, 2.8), color: '#134e4a' }}>
                <div><strong>Mã BN:</strong> {val('patientCode', `BN-${code.slice(1)}`)}</div>
                <div><strong>Mã y lệnh:</strong> {val('orderCode', `YL-${String(v + 11).padStart(2, '0')}`)}</div>
              </div>
            </div>
          </div>

          <div className="font-mono text-slate-600" style={{ fontSize: fs(7.6, 2.85) }}>
            Mã điều trị: <strong className="text-slate-900">{treatmentCode}</strong>
          </div>

          <div className="text-center py-0.5">
            <h3 className="uppercase font-extrabold tracking-wide line-clamp-2" style={{ fontSize: fs(13.5, 5.2), color: medPrimary }}>
              {title}
            </h3>
          </div>

          {coverBanner}

          <div
            className={`grid grid-cols-12 rounded-[3px] ${isFull ? 'gap-x-3 gap-y-1 p-2.5' : 'gap-x-1 gap-y-0.5 p-1.5'}`}
            style={{ backgroundColor: medSoft, border: `0.7px solid ${medBorder}`, fontSize: fs(8.3, 3.15) }}
          >
            <div className="col-span-6 truncate"><strong>Họ và tên:</strong> {val('patientName', '.....................')}</div>
            <div className="col-span-2 truncate"><strong>Tuổi:</strong> {val('age', '....')}</div>
            <div className="col-span-2 truncate"><strong>CN:</strong> {val('weight', '..kg')}</div>
            <div className="col-span-2 truncate"><strong>GT:</strong> {val('gender', '....')}</div>
            <div className="col-span-12 truncate"><strong>Địa chỉ liên hệ:</strong> {val('address', '..................................................')}</div>
            <div className="col-span-12 line-clamp-1"><strong>Chẩn đoán chính:</strong> {val('diagnosis', 'Theo dõi & tư vấn chuyên môn nội bộ')}</div>
          </div>

          {/* CÙNG 1 danh sách đánh số 1. 2. 3. 4. lấy trực tiếp từ tableRows của snapshot */}
          <div className={isFull ? 'space-y-2 pt-1' : 'space-y-1 pt-0.5'}>
            {tableRows.map((row, idx) => {
              const qtyRaw = (row[3] || '').trim();
              const qtyLabel = qtyRaw && !/^x\s/i.test(qtyRaw) && !/mmhg|°c|mmol|bmi/i.test(qtyRaw) ? `X ${qtyRaw}` : qtyRaw;
              return (
                <div
                  key={idx}
                  className="flex items-start justify-between gap-2 pb-1"
                  style={{ borderBottom: `0.5px dashed ${medBorder}`, fontSize: fs(8.6, 3.2) }}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 line-clamp-1">
                      {idx + 1}. {row[1] || row[0] || `Mục ${idx + 1}`}
                    </div>
                    <div className="italic text-slate-600 pl-3 line-clamp-1" style={{ fontSize: fs(7.8, 2.9) }}>
                      {row[2] || 'Theo hướng dẫn chuyên môn'}
                    </div>
                  </div>
                  <div className="shrink-0 font-bold text-right font-mono whitespace-nowrap" style={{ color: medPrimary, fontSize: fs(8.5, 3.15) }}>
                    {qtyLabel}
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className={isFull ? 'px-2.5 py-2 rounded-[3px]' : 'px-1.5 py-1 rounded-[2px]'}
            style={{ backgroundColor: '#f8fcfd', borderLeft: `2.5px solid ${medPrimary}`, fontSize: fs(8.3, 3.05) }}
          >
            <strong style={{ color: medPrimary }}>Lời dặn bác sĩ:</strong>{' '}
            <span className={isFull ? '' : 'line-clamp-2'}>
              {val('advice', 'Uống thuốc đúng giờ, đủ liều; tái khám đúng hẹn hoặc khi có dấu hiệu bất thường.')}
            </span>
          </div>
        </div>

        <div
          data-pdf-footer="true"
          className="space-y-1.5 mt-auto pt-1"
          style={{
            paddingBottom: isFull ? '24px' : '6px',
            breakInside: 'avoid',
            pageBreakInside: 'avoid',
          }}
        >
          <div className="flex justify-end">
            <div className="text-center" style={{ minWidth: isFull ? '180px' : '78px', fontSize: fs(8.3, 3.05) }}>
              <div
                data-pdf-italic-right="true"
                className={isFull ? 'italic text-slate-600' : 'italic text-slate-600 truncate'}
                style={{ lineHeight: 1.5, paddingTop: isFull ? '4px' : '1px', paddingBottom: isFull ? '4px' : '1px', paddingRight: isFull ? '6px' : '2px' }}
              >
                {placeDate}
              </div>
              <div className="font-bold uppercase mt-0.5" style={{ color: '#0f172a' }}>{signerTitle}</div>
              <div style={{ height: isFull ? '36px' : '11px' }} />
              <div className="font-semibold text-slate-700">{val('doctorName', '(Ký, ghi rõ họ tên)')}</div>
            </div>
          </div>
          <div className="text-center italic text-slate-400 border-t pt-1 line-clamp-1" style={{ borderColor: '#e2e8f0', fontSize: fs(7.1, 2.55) }}>
            Lưu ý: Phiếu mẫu tham khảo trình bày nội bộ — không thay thế hồ sơ bệnh án hoặc chỉ định y khoa chính thức.
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // KHUÔN 3: edu_cover (100% parity thumb & full — không chèn thêm khối khi isFull)
  // =========================================================================
  const renderEduCoverArchetype = () => {
    const navy = '#1e3a8a';
    const navySoft = '#eff6ff';
    const navyBorder = '#93c5fd';
    const isLeftBandVariant = v === 1 || v === 11;
    const hasTocVariant = v % 5 === 2;
    const hasMatrixVariant = v % 5 === 3;
    const hasScheduleVariant = v % 5 === 4;

    return (
      <div className={`w-full h-full flex bg-white ${isFull ? 'min-h-[540px] p-4' : 'p-1.5'}`} style={{ fontFamily: '"Times New Roman", "Liberation Serif", Georgia, serif', color: '#0f172a' }}>
        <div
          className={`w-full h-full flex relative overflow-hidden flex-col justify-between ${isFull ? 'px-6 py-5' : 'px-2 py-2'}`}
          style={{
            border: `${isFull ? '4px' : '2.5px'} double ${navy}`,
            backgroundColor: '#ffffff',
            paddingLeft: isLeftBandVariant ? (isFull ? '26px' : '11px') : undefined,
          }}
        >
          {isLeftBandVariant && (
            <div className="absolute left-0 top-0 bottom-0" style={{ width: isFull ? '14px' : '6px', backgroundColor: navy }} />
          )}

          <div className="w-full h-full flex flex-col justify-between text-center">
            <div>
              <div className="uppercase tracking-wider text-slate-700 truncate" style={{ fontSize: fs(8.2, 3.05) }}>
                {superiorOrg || 'CƠ QUAN CHỦ QUẢN / ĐẠI HỌC'}
              </div>
              <div className="uppercase font-bold mt-0.5 truncate" style={{ fontSize: fs(9.4, 3.55), color: navy }}>
                {orgName}
              </div>
              <div
                style={{
                  width: '32%',
                  height: '1.2px',
                  backgroundColor: navy,
                  marginTop: isFull ? '5px' : '2px',
                  marginLeft: 'auto',
                  marginRight: 'auto',
                }}
              />
            </div>

            {coverBanner}

            <div className={isFull ? 'my-3 space-y-2.5' : 'my-1 space-y-1'}>
              <EduCrestSvg color={navy} size={isFull ? 58 : 24} label={safeDomain} />

              <div>
                <div className="uppercase italic text-slate-500" style={{ fontSize: fs(7.9, 2.9) }}>
                  {subtitle}
                </div>
                <h3 className="uppercase font-bold line-clamp-2 mt-1 leading-snug" style={{ fontSize: fs(14, 5.2), color: navy, letterSpacing: '0.02em' }}>
                  {title}
                </h3>
                <div className="italic font-semibold mt-1 line-clamp-1" style={{ fontSize: fs(9.6, 3.5), color: '#334155' }}>
                  {englishSubtitle}
                </div>
              </div>

              {hasTocVariant && (
                <div className={`text-left rounded-[2px] ${isFull ? 'px-3 py-2 space-y-1' : 'px-1.5 py-1 space-y-0.5'}`} style={{ backgroundColor: navySoft, border: `0.7px solid ${navyBorder}`, fontSize: fs(8.2, 3.0) }}>
                  {activeSections.map((s, idx) => (
                    <div key={s.id} className="flex items-baseline gap-1">
                      <span className="font-bold shrink-0" style={{ color: navy }}>{toRoman(idx + 1)}.</span>
                      <span className="truncate flex-1">{s.title.replace(/^\d+\.\s*/, '')}</span>
                      <span className="font-mono text-slate-500 shrink-0">{String((idx + 1) * 4).padStart(2, '0')}</span>
                    </div>
                  ))}
                </div>
              )}

              {hasMatrixVariant && tableRows.length > 0 && (
                <table
                  className="w-full text-left"
                  style={{
                    fontSize: fs(7.8, 2.85),
                    borderCollapse: 'separate',
                    borderSpacing: 0,
                    width: '100%',
                  }}
                >
                  <thead>
                    <tr style={{ backgroundColor: navy, color: '#ffffff' }}>
                      {tableHeaders.map((h, i) => (
                        <th
                          key={i}
                          style={{
                            borderTop: `1px solid ${navy}`,
                            borderRight: `1px solid ${navy}`,
                            borderBottom: `1px solid ${navy}`,
                            borderLeft: i === 0 ? `1px solid ${navy}` : 'none',
                            verticalAlign: 'middle',
                            lineHeight: 1.45,
                            padding: isFull ? '8px 10px' : '2px 3px',
                            height: 'auto',
                            overflow: 'visible',
                          }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tableRows.map((row, ri) => (
                      <tr key={ri} style={{ backgroundColor: ri % 2 ? navySoft : '#ffffff' }}>
                        {tableHeaders.map((_, ci) => (
                          <td
                            key={ci}
                            className={isFull ? '' : 'truncate max-w-[110px]'}
                            style={{
                              borderRight: `1px solid ${navyBorder}`,
                              borderBottom: `1px solid ${navyBorder}`,
                              borderLeft: ci === 0 ? `1px solid ${navyBorder}` : 'none',
                              verticalAlign: 'middle',
                              lineHeight: 1.45,
                              padding: isFull ? '8px 10px' : '2px 3px',
                              height: 'auto',
                              overflow: isFull ? 'visible' : 'hidden',
                            }}
                          >
                            {row[ci] ?? ''}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {hasScheduleVariant && (
                <div className="grid grid-cols-3 gap-1" style={{ fontSize: fs(7.6, 2.8) }}>
                  {['Tuần 1–5\nCơ sở', 'Tuần 6–10\nChuyên sâu', 'Tuần 11–15\nTổng kết'].map((label) => (
                    <div key={label} className="rounded-[2px] px-1 py-1 font-semibold whitespace-pre-line" style={{ backgroundColor: navySoft, border: `0.6px solid ${navyBorder}`, color: navy }}>
                      {label}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-1.5" style={{ borderTop: `0.8px solid ${navy}`, fontSize: fs(8.6, 3.15) }}>
              <div className="uppercase font-bold" style={{ color: navy }}>
                {val('placeYear', 'TP. HỒ CHÍ MINH – 2026')}
              </div>
              <div className="italic text-slate-500" style={{ fontSize: fs(7.4, 2.65) }}>
                Tài liệu lưu hành nội bộ · Mã {code}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // 4 STYLE CÒN LẠI (100% parity thumb & full)
  // =========================================================================
  const renderCorporateBannerSheet = () => {
    const primary = theme.group === 'admin' ? '#142c47' : theme.primary;
    const soft = theme.group === 'admin' ? '#f1f5f9' : theme.primarySoft;
    const border = theme.group === 'admin' ? '#cbd5e1' : theme.primaryBorder;
    const leftSections = activeSections.filter((_, i) => i % 2 === 0);
    const rightSections = activeSections.filter((_, i) => i % 2 === 1);

    return (
      <div className={`w-full h-full flex flex-col justify-between bg-white overflow-hidden ${isFull ? 'min-h-[540px]' : ''}`} style={{ fontFamily: '"Be Vietnam Pro", "Inter", system-ui, sans-serif', color: '#0f172a', lineHeight: 1.36 }}>
        <div className="flex flex-col flex-1 min-h-0">
          <div className={`w-full flex flex-col justify-center text-white shrink-0 ${isFull ? 'px-7 py-4' : 'px-3 py-2'}`} style={{ backgroundColor: primary, height: '20%', minHeight: isFull ? '106px' : '52px' }}>
            <div className="flex items-center justify-between gap-2 opacity-85">
              <span className="uppercase font-semibold truncate" style={{ fontSize: fs(7.6, 2.95) }}>{orgName}</span>
              <span className="font-mono shrink-0" style={{ fontSize: fs(7.4, 2.85) }}>{code}</span>
            </div>
            <h3 className="font-bold uppercase line-clamp-2 mt-0.5 leading-tight" style={{ fontSize: fs(13, 4.9) }}>{title}</h3>
            <div className="opacity-85 truncate" style={{ fontSize: fs(7.9, 2.95) }}>{safeDocType} · {placeDate}</div>
          </div>

          <div className={`grid grid-cols-3 shrink-0 ${isFull ? 'gap-2.5 px-7 py-2.5' : 'gap-1 px-2.5 py-1.5'}`}>
            {[
              { label: 'Mục tiêu', value: `${88 + (v % 12)}%` },
              { label: 'Hạng mục', value: `${activeSections.length}` },
              { label: 'Mã hồ sơ', value: docNumber.slice(0, 8) },
            ].map((item) => (
              <div key={item.label} className="rounded-[3px] px-1.5 py-1 text-center" style={{ backgroundColor: soft, border: `0.6px solid ${border}` }}>
                <div className="font-bold leading-tight truncate" style={{ fontSize: fs(11.5, 4.3), color: primary }}>{item.value}</div>
                <div className="uppercase text-slate-500 truncate" style={{ fontSize: fs(6.8, 2.65) }}>{item.label}</div>
              </div>
            ))}
          </div>

          <div className={isFull ? 'px-7 mb-2 shrink-0' : 'px-2.5 mb-1 shrink-0'}>{renderDocTypeBlock(primary, soft, border)}</div>
          {coverBanner && <div className={isFull ? 'px-7' : 'px-2.5'}>{coverBanner}</div>}

          <div className={`grid grid-cols-2 flex-1 min-h-0 ${isFull ? 'gap-4 px-7 py-1' : 'gap-2 px-2.5 py-0.5'}`} style={{ fontSize: fs(8.5, 3.25) }}>
            <div className="space-y-1.5 pr-2" style={{ borderRight: `0.7px solid ${border}` }}>
              {leftSections.map((sec) => (
                <div key={sec.id}>
                  <div className="font-bold truncate" style={{ color: primary }}>{sec.title}</div>
                  <p className={isFull ? 'text-slate-700' : 'text-slate-600 line-clamp-2'}>{sec.content}</p>
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              {rightSections.map((sec) => (
                <div key={sec.id}>
                  <div className="font-bold truncate" style={{ color: primary }}>{sec.title}</div>
                  <p className={isFull ? 'text-slate-700' : 'text-slate-600 line-clamp-2'}>{sec.content}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className={`flex items-center justify-between shrink-0 ${isFull ? 'px-7 py-2 mt-2' : 'px-2.5 py-1'}`} style={{ borderTop: `1px solid ${primary}`, backgroundColor: soft, fontSize: fs(7.8, 3.0) }}>
          <span className="font-semibold truncate" style={{ color: primary }}>Phụ trách: {signerTitle}</span>
          <span className="text-slate-500 shrink-0">{safeDocType}</span>
        </div>
      </div>
    );
  };

  const renderTechnicalMatrixSheet = () => {
    const primary = theme.group === 'admin' ? '#1e3242' : theme.primary;
    const soft = theme.group === 'admin' ? '#f4f7f9' : theme.primarySoft;
    const border = theme.group === 'admin' ? '#b7c5cf' : theme.primaryBorder;
    const showVat = tableHeaders.some((h) => /vat|thành tiền/i.test(h));
    const subtotal = showVat ? tableRows.reduce((s, r) => s + parseNumericValue(r[5]), 0) : 0;

    return (
      <div className={`w-full h-full flex flex-col justify-between bg-white ${isFull ? 'min-h-[540px] px-6 py-6 gap-2' : 'px-2.5 py-2.5 gap-1'}`} style={{ fontFamily: '"Be Vietnam Pro", "Inter", system-ui, sans-serif', color: '#1e293b', border: `0.9px solid ${border}` }}>
        <div className={isFull ? 'space-y-2' : 'space-y-1'}>
          <div className="grid grid-cols-4 border font-mono" style={{ borderColor: border, backgroundColor: soft, fontSize: fs(7.3, 2.75) }}>
            {[
              ['MÃ TL', docNumber],
              ['PHIÊN BẢN', `v${1 + (v % 3)}.${v % 4}`],
              ['LĨNH VỰC', safeDomain.split('–')[0].trim()],
              ['NGÀY', '2026'],
            ].map(([k, valText], i) => (
              <div key={k} className="px-1 py-0.5" style={{ borderRight: i < 3 ? `0.7px solid ${border}` : 'none' }}>
                <div className="text-slate-500 uppercase leading-none" style={{ fontSize: fs(6.3, 2.4) }}>{k}</div>
                <div className="font-bold truncate" style={{ color: primary }}>{valText}</div>
              </div>
            ))}
          </div>

          <h3 className="font-bold uppercase line-clamp-2 pb-1" style={{ fontSize: fs(12, 4.7), color: '#0f172a', borderBottom: `1.5px solid ${primary}` }}>{title}</h3>
          {coverBanner}
          {renderDocTypeBlock(primary, soft, border)}

          {tableHeaders.length > 0 && tableRows.length > 0 && (
            <table
              className="w-full text-left"
              style={{
                fontSize: fs(7.7, 2.85),
                borderCollapse: 'separate',
                borderSpacing: 0,
                width: '100%',
              }}
            >
              <thead>
                <tr style={{ backgroundColor: primary, color: '#fff' }}>
                  {tableHeaders.map((c, ci) => (
                    <th
                      key={ci}
                      className={isFull ? '' : 'truncate max-w-[42px]'}
                      style={{
                        borderTop: `1px solid ${primary}`,
                        borderRight: `1px solid ${primary}`,
                        borderBottom: `1px solid ${primary}`,
                        borderLeft: ci === 0 ? `1px solid ${primary}` : 'none',
                        verticalAlign: 'middle',
                        lineHeight: 1.45,
                        padding: isFull ? '8px 10px' : '2px 3px',
                        height: 'auto',
                        overflow: isFull ? 'visible' : 'hidden',
                      }}
                    >
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.map((r, ri) => (
                  <tr key={ri} style={{ backgroundColor: ri % 2 ? soft : '#fff' }}>
                    {tableHeaders.map((_, ci) => {
                      const cell = r[ci] ?? '';
                      const isPass = /^đạt$/i.test(cell.trim());
                      const isFail = /chưa đạt|không đạt/i.test(cell.trim());
                      return (
                        <td
                          key={ci}
                          className={`${isFull ? '' : 'truncate max-w-[42px]'} ${isPass || isFail ? 'font-bold text-center' : ''}`}
                          style={{
                            borderRight: `1px solid ${border}`,
                            borderBottom: `1px solid ${border}`,
                            borderLeft: ci === 0 ? `1px solid ${border}` : 'none',
                            verticalAlign: 'middle',
                            lineHeight: 1.45,
                            padding: isFull ? '8px 10px' : '2px 3px',
                            height: 'auto',
                            overflow: isFull ? 'visible' : 'hidden',
                            color: isPass ? '#15803d' : isFail ? '#b91c1c' : '#1e293b',
                          }}
                        >
                          {cell}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {showVat && (
            <div className="flex justify-end">
              <div className="px-2 py-1 rounded-[2px] font-mono" style={{ backgroundColor: soft, border: `0.6px solid ${border}`, fontSize: fs(7.6, 2.85) }}>
                Tạm tính: {formatVnd(subtotal)} đ · Tổng (+8%): <strong>{formatVnd(subtotal * 1.08)} đ</strong>
              </div>
            </div>
          )}
        </div>

        <div className={`grid ${v % 2 === 0 ? 'grid-cols-3' : 'grid-cols-2'} gap-2 text-center pt-1`} style={{ borderTop: `0.8px solid ${border}`, fontSize: fs(7.8, 2.9) }}>
          {(v % 2 === 0 ? ['Người lập', 'Kiểm soát', 'Phê duyệt'] : ['Người thực hiện', 'Quản lý xác nhận']).map((role) => (
            <div key={role}><div className="font-bold uppercase truncate" style={{ color: primary }}>{role}</div><div style={{ height: isFull ? '24px' : '8px' }} /></div>
          ))}
        </div>
      </div>
    );
  };

  const renderCommunityCardsSheet = () => {
    const cards = [...activeSections];
    const accent = theme.group === 'admin' ? '#0f766e' : theme.primary;
    return (
      <div className={`w-full h-full flex flex-col justify-between bg-white ${isFull ? 'min-h-[540px] px-6 py-6 gap-2.5' : 'px-2.5 py-2.5 gap-1'}`} style={{ fontFamily: '"Be Vietnam Pro", "Inter", system-ui, sans-serif' }}>
        <div className={isFull ? 'space-y-2.5' : 'space-y-1'}>
          <div className="flex items-center gap-1.5">
            <div className="rounded-full flex items-center justify-center text-white shrink-0" style={{ width: isFull ? 32 : 15, height: isFull ? 32 : 15, backgroundColor: accent }}>
              <HeartHandshake style={{ width: isFull ? 16 : 8, height: isFull ? 16 : 8 }} />
            </div>
            <div className="min-w-0">
              <div className="uppercase font-semibold truncate" style={{ fontSize: fs(7.4, 2.8), color: accent }}>{subtitle}</div>
              <h3 className="font-bold line-clamp-2 leading-tight" style={{ fontSize: fs(12.5, 4.7), color: '#0f172a' }}>{title}</h3>
            </div>
          </div>
          {coverBanner}
          {renderDocTypeBlock(accent, theme.primarySoft, theme.primaryBorder)}
          <div className={`grid grid-cols-2 ${isFull ? 'gap-2.5' : 'gap-1'}`}>
            {cards.map((card, idx) => {
              const p = PASTEL_PALETTES[(idx + v) % PASTEL_PALETTES.length];
              const Icon = CARD_ICONS[(idx + v) % CARD_ICONS.length];
              return (
                <div key={card.id} className={isFull ? 'rounded-xl p-2.5' : 'rounded-md p-1'} style={{ backgroundColor: p.bg, border: `0.7px solid ${p.border}` }}>
                  <div className="flex items-center gap-1">
                    <span className="rounded-full flex items-center justify-center text-white shrink-0" style={{ width: isFull ? 20 : 9, height: isFull ? 20 : 9, backgroundColor: p.badge }}>
                      <Icon style={{ width: isFull ? 11 : 5, height: isFull ? 11 : 5 }} />
                    </span>
                    <span className="font-bold truncate" style={{ fontSize: fs(8.8, 3.2), color: p.text }}>{card.title}</span>
                  </div>
                  <p className={isFull ? 'text-slate-700 mt-0.5' : 'text-slate-700 line-clamp-2 mt-0.5'} style={{ fontSize: fs(7.9, 2.85) }}>{card.content}</p>
                </div>
              );
            })}
          </div>
        </div>
        <div className="rounded-lg px-2 py-1 flex items-center gap-1.5" style={{ backgroundColor: '#fffbeb', border: '0.8px solid #fcd34d', color: '#92400e', fontSize: fs(8, 2.95) }}>
          <Lightbulb className="shrink-0" style={{ width: isFull ? 14 : 7, height: isFull ? 14 : 7 }} />
          <span className="truncate"><strong>Lưu ý:</strong> Liên hệ {orgName} khi cần hỗ trợ thêm.</span>
        </div>
      </div>
    );
  };

  const renderBilingualSplitSheet = () => {
    const primary = theme.group === 'admin' ? '#1e3a5f' : theme.primary;
    const soft = theme.group === 'admin' ? '#f3f6fa' : theme.primarySoft;
    const border = theme.group === 'admin' ? '#b8c6d8' : theme.primaryBorder;
    return (
      <div className={`w-full h-full flex flex-col bg-white overflow-hidden ${isFull ? 'min-h-[540px] px-5 py-5' : 'px-2 py-2'}`} style={{ fontFamily: '"Be Vietnam Pro", "Inter", system-ui, sans-serif' }}>
        <div className="flex items-center justify-between pb-1.5 mb-1.5 shrink-0" style={{ borderBottom: `1.5px solid ${primary}` }}>
          <div className="min-w-0">
            <div className="uppercase font-bold truncate" style={{ fontSize: fs(7.8, 2.9), color: primary }}>{orgName} · VI / EN</div>
            <h3 className="font-bold line-clamp-1" style={{ fontSize: fs(11.8, 4.4) }}>{title}</h3>
          </div>
          <span className="font-mono font-bold text-white rounded-[2px] px-1.5 py-0.5 shrink-0" style={{ backgroundColor: primary, fontSize: fs(7.4, 2.7) }}>VI | EN</span>
        </div>
        {coverBanner}
        <div className="grid grid-cols-2 flex-1 min-h-0" style={{ borderTop: `0.6px solid ${border}` }}>
          <div className="pr-2 pt-1.5 space-y-1.5" style={{ borderRight: `1.2px solid ${primary}`, fontSize: fs(8.2, 3.05) }}>
            <div className="uppercase font-bold px-1 py-0.5 rounded-[2px]" style={{ backgroundColor: soft, color: primary, fontSize: fs(7.2, 2.7) }}>Tiếng Việt</div>
            {renderDocTypeBlock(primary, soft, border)}
            {activeSections.map((s, i) => (
              <div key={s.id}>
                <div className="font-bold truncate" style={{ color: primary }}>{i + 1}. {s.title.replace(/^\d+\.\s*/, '')}</div>
                <p className={isFull ? 'text-slate-700' : 'text-slate-600 line-clamp-2'}>{s.content}</p>
              </div>
            ))}
          </div>
          <div className="pl-2 pt-1.5 space-y-1.5" style={{ fontSize: fs(8.2, 3.05) }}>
            <div className="uppercase font-bold px-1 py-0.5 rounded-[2px]" style={{ backgroundColor: soft, color: primary, fontSize: fs(7.2, 2.7) }}>English</div>
            <div className="p-1 rounded-[2px]" style={{ backgroundColor: soft, border: `0.5px solid ${border}` }}>
              <div className="font-bold truncate">{englishSubtitle}</div>
              <div className="text-slate-500 truncate">{DOMAIN_EN_MAP[safeDomain] || 'General'}</div>
            </div>
            {activeSections.map((s, i) => (
              <div key={`en-${s.id}`}>
                <div className="font-bold truncate" style={{ color: primary }}>{translateSectionHeading(s.title, i)}</div>
                <p className="italic text-slate-500 line-clamp-2">English reference section for bilingual review.</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const hasCustomLayoutBlocks = Array.isArray(template.layoutBlocks) && template.layoutBlocks.length > 0;

  const renderCustomLayoutBlocks = () => {
    const blocks = template.layoutBlocks || [];
    const primary = template.accentColor || theme.primary;
    const secondary = template.secondaryColor || theme.primarySoft;
    const isSerif = template.fontFamily === 'serif';
    const fontCss = isSerif
      ? '"Times New Roman", "Liberation Serif", Georgia, serif'
      : '"Be Vietnam Pro", "Inter", system-ui, -apple-system, sans-serif';
    const canEdit = Boolean(editable && onUpdateLayoutBlock);
    const updateBlock = (blockId: string, patch: Partial<TemplateLayoutBlock>) => {
      if (onUpdateLayoutBlock) onUpdateLayoutBlock(blockId, patch);
    };

    return (
      <div className={`w-full flex flex-col justify-start bg-white text-slate-900 ${isFull ? 'min-h-[540px] px-6 py-6 gap-3' : 'h-full p-3 gap-1.5 overflow-hidden'}`} style={{ fontFamily: fontCss, color: '#0f172a', backgroundColor: '#ffffff', lineHeight: 1.4 }}>
        {coverBanner}
        {blocks.map((blk) => {
          const key = `${blk.id}-${blk.type}-${blk.label.length}-${blk.content.length}`;
          if (blk.type === 'banner') {
            return (
              <div key={key} className={`rounded-sm text-white ${isFull ? 'px-4 py-3' : 'px-2 py-1.5'}`} style={{ backgroundColor: primary }}>
                <EditableBlockText value={blk.label} editable={canEdit} onCommit={(valStr) => updateBlock(blk.id, { label: valStr })} className="uppercase opacity-90" style={{ fontSize: fs(8.5, 4) }} />
                <EditableBlockText value={blk.content} editable={canEdit} onCommit={(valStr) => updateBlock(blk.id, { content: valStr })} className="font-bold uppercase mt-0.5" style={{ fontSize: fs(13, 6) }} />
              </div>
            );
          }
          if (blk.type === 'table') {
            const cols = blk.columns && blk.columns.length > 0 ? blk.columns : ['STT', 'Nội dung', 'Ghi chú'];
            const rows = (blk.content || '').split('\n').filter(Boolean).map((l) => l.split('|').map((c) => c.trim()));
            return (
              <table
                key={key}
                className="w-full text-left"
                style={{
                  fontSize: fs(8.5, 3.8),
                  borderCollapse: 'separate',
                  borderSpacing: 0,
                  width: '100%',
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: primary, color: '#fff' }}>
                    {cols.map((c, i) => (
                      <th
                        key={i}
                        style={{
                          borderTop: `1px solid ${primary}`,
                          borderRight: `1px solid ${primary}`,
                          borderBottom: `1px solid ${primary}`,
                          borderLeft: i === 0 ? `1px solid ${primary}` : 'none',
                          verticalAlign: 'middle',
                          lineHeight: 1.45,
                          padding: isFull ? '8px 10px' : '2px 3px',
                          height: 'auto',
                          overflow: 'visible',
                        }}
                      >
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(rows.length > 0 ? rows : [cols.map(() => '...')]).map((r, ri) => (
                    <tr key={ri} style={{ backgroundColor: ri % 2 ? secondary : '#fff' }}>
                      {cols.map((_, ci) => (
                        <td
                          key={ci}
                          style={{
                            borderRight: '1px solid #cbd5e1',
                            borderBottom: '1px solid #cbd5e1',
                            borderLeft: ci === 0 ? '1px solid #cbd5e1' : 'none',
                            verticalAlign: 'middle',
                            lineHeight: 1.45,
                            padding: isFull ? '8px 10px' : '2px 3px',
                            height: 'auto',
                            overflow: 'visible',
                          }}
                        >
                          {r[ci] ?? ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          }
          return (
            <div key={key}>
              <EditableBlockText value={blk.label} editable={canEdit} onCommit={(valStr) => updateBlock(blk.id, { label: valStr })} className="font-bold" style={{ fontSize: fs(10, 4.5), color: primary }} />
              <EditableBlockText value={blk.content} editable={canEdit} onCommit={(valStr) => updateBlock(blk.id, { content: valStr })} style={{ fontSize: fs(9.2, 4.1), color: '#1e293b' }} />
            </div>
          );
        })}
      </div>
    );
  };

  const renderContent = () => {
    if (hasCustomLayoutBlocks) return renderCustomLayoutBlocks();
    if (effectiveArchetype === 'admin_vn') return renderAdminVnArchetype();
    if (effectiveArchetype === 'medical_rx') return renderMedicalRxArchetype();
    if (effectiveArchetype === 'edu_cover') return renderEduCoverArchetype();

    switch (styleKey) {
      case 'admin':
        return renderAdminVnArchetype();
      case 'academic':
        return renderEduCoverArchetype();
      case 'corporate':
        return renderCorporateBannerSheet();
      case 'technical':
        return renderTechnicalMatrixSheet();
      case 'community':
        return renderCommunityCardsSheet();
      case 'bilingual':
        return renderBilingualSplitSheet();
    }
  };

  const allowNaturalFlow = isFull && (effectiveArchetype === 'admin_vn' || hasCustomLayoutBlocks);

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`relative w-full shadow-md transition-all bg-white ${editable ? 'select-text' : 'select-none'} ${
        allowNaturalFlow ? 'h-auto overflow-visible' : 'aspect-[210/297] overflow-hidden'
      } ${
        isFull
          ? 'max-w-[560px] mx-auto rounded-lg shadow-2xl'
          : 'max-w-[280px] mx-auto rounded-sm group hover:shadow-xl hover:scale-[1.015] cursor-pointer'
      } ${className}`}
      data-template-id={baseSnap.id}
      data-archetype={effectiveArchetype}
      data-layout-variant={v}
      data-style-name={safeStyleName}
      data-doc-type={safeDocType}
      data-domain={safeDomain}
      data-layout-code={code}
    >
      <div className="relative z-0 w-full h-full">{renderContent()}</div>
      {template.backgroundDataUrl && (
        <img
          src={template.backgroundDataUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-[0.14] z-10 mix-blend-multiply"
        />
      )}
      {!isFull && onClick && (
        <div className="absolute inset-0 z-20 bg-slate-900/0 group-hover:bg-slate-950/20 backdrop-blur-[0.5px] transition-all flex items-center justify-center opacity-0 group-hover:opacity-100 pointer-events-none">
          <div className="rounded-full bg-slate-900/85 text-white px-3 py-1.5 shadow-lg flex items-center gap-1.5 text-[11px] font-semibold transform translate-y-1 group-hover:translate-y-0 transition-transform">
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Xem &amp; Chỉnh sửa trang A4</span>
          </div>
        </div>
      )}
    </div>
  );
};
