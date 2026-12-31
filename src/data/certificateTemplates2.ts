import type { StandardFormTemplate } from './standardTemplates35.ts';
import {
  STANDARD_DOMAIN_SHORT_LABELS,
  STANDARD_DOMAINS_11,
} from './standardTemplates35.ts';

const EDU_DOMAIN = STANDARD_DOMAINS_11[2]; // III. Giáo dục - Đào tạo
const EDU_TAG = STANDARD_DOMAIN_SHORT_LABELS[EDU_DOMAIN] || 'Giáo dục';

export const CERTIFICATE_CATEGORY_KEY = '__CERTIFICATE__';
export const CERTIFICATE_TEMPLATE_IDS = {
  SCORE_BOXES: 'std-cc-nn-01',
  SCORE_BAR_CHART: 'std-cc-nn-02',
} as const;

export const SYLLABUSAI_LAB_ORG_NAME = 'TRUNG TÂM ĐÁNH GIÁ NỘI BỘ SYLLABUSAI';
export const SYLLABUSAI_LAB_BRAND = 'SyllabusAI Language Lab';

export const CERTIFICATE_DISCLAIMER =
  'Phiếu đánh giá năng lực nội bộ phục vụ học tập và trình diễn — không phải chứng chỉ khảo thí chính thức.';

export function getTodayDdMmYyyy(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = String(now.getFullYear());
  return `${dd}/${mm}/${yyyy}`;
}

export function getDefaultInternalEvalCode(): string {
  const yyyy = String(new Date().getFullYear());
  return `SL-EVAL-${yyyy}-0001`;
}

export const CERTIFICATE_TEMPLATES_2: StandardFormTemplate[] = [
  {
    id: CERTIFICATE_TEMPLATE_IDS.SCORE_BOXES,
    number: 601,
    code: 'CC-NN-01',
    domain: EDU_DOMAIN,
    domainTag: EDU_TAG,
    educationLevel: 'Dùng chung',
    certificateCategory: true,
    specialLayout: 'score-boxes',
    title: 'PHIẾU BÁO ĐIỂM NỘI BỘ — DẠNG THẺ NGANG',
    subtitle: SYLLABUSAI_LAB_BRAND,
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: SYLLABUSAI_LAB_ORG_NAME,
      leftMain: 'PHIẾU BÁO ĐIỂM NỘI BỘ',
      leftSub: SYLLABUSAI_LAB_BRAND,
    },
    docNumberLabel: '',
    showLocationDate: true,
    locationDateDefault: getTodayDdMmYyyy(),
    fields: [
      {
        key: 'examType',
        label: 'Kỳ đánh giá',
        defaultValue: '[ĐẦU VÀO / GIỮA KHÓA / CUỐI KHÓA]',
        placeholder: '[ĐẦU VÀO / GIỮA KHÓA / CUỐI KHÓA]',
      },
      {
        key: 'studentName',
        label: 'Họ và tên',
        placeholder: '[Họ và tên học viên]',
        halfWidth: true,
      },
      {
        key: 'studentCode',
        label: 'Mã học viên',
        placeholder: '[Mã học viên nội bộ]',
        halfWidth: true,
      },
      {
        key: 'classCohort',
        label: 'Lớp / Khóa',
        placeholder: '[Tên lớp / Khóa học]',
        halfWidth: true,
      },
      {
        key: 'testDate',
        label: 'Ngày đánh giá',
        defaultValue: getTodayDdMmYyyy(),
        placeholder: '[DD/MM/YYYY]',
        halfWidth: true,
      },
      {
        key: 'venue',
        label: 'Địa điểm',
        placeholder: '[Phòng học / Trực tuyến]',
        halfWidth: true,
      },
      {
        key: 'firstLanguage',
        label: 'Ngôn ngữ chính',
        placeholder: '[Tiếng Việt / Khác]',
        halfWidth: true,
      },
      { key: 'listening', label: 'Nghe', placeholder: '[0 - 10]', halfWidth: true },
      { key: 'reading', label: 'Đọc', placeholder: '[0 - 10]', halfWidth: true },
      { key: 'writing', label: 'Viết', placeholder: '[0 - 10]', halfWidth: true },
      { key: 'speaking', label: 'Nói', placeholder: '[0 - 10]', halfWidth: true },
      { key: 'overall', label: 'Điểm TB', placeholder: '[0 - 10]', halfWidth: true },
      {
        key: 'refLevel',
        label: 'Mức tham chiếu',
        placeholder: '[Cơ bản / Trung cấp / Nâng cao]',
        halfWidth: true,
      },
      {
        key: 'issueDate',
        label: 'Ngày lập phiếu',
        defaultValue: getTodayDdMmYyyy(),
        placeholder: '[DD/MM/YYYY]',
        halfWidth: true,
      },
      {
        key: 'reportRef',
        label: 'Mã phiếu nội bộ',
        defaultValue: getDefaultInternalEvalCode(),
        placeholder: 'SL-EVAL-YYYY-XXXX',
        halfWidth: true,
      },
    ],
    checkboxes: [],
    tables: [],
    sections: [
      {
        key: 'comments',
        heading: 'Nhận xét của giảng viên:',
        placeholder: '[Nhập nhận xét về điểm mạnh và hướng luyện tập — chỉ dùng dữ liệu giả lập]',
        lines: 3,
      },
    ],
    referenceNote: CERTIFICATE_DISCLAIMER,
    signers: [{ title: 'Xác nhận nội bộ', note: '' }],
    signersLayout: 'columns',
    description:
      'Phiếu báo điểm nội bộ độc lập của SyllabusAI Language Lab dạng 6 thẻ điểm ngang bo góc (Nghe, Đọc, Viết, Nói, Điểm TB, Mức tham chiếu).',
    keywords: [
      'cc-nn-01',
      'syllabusai',
      'language lab',
      'chung chi',
      'phieu bao diem',
      'phieu danh gia noi bo',
      'the ngang',
      'diem tb',
      'sl-eval',
    ],
    aliases: [
      'PHIẾU BÁO ĐIỂM NỘI BỘ',
      'PHIẾU ĐÁNH GIÁ NĂNG LỰC DẠNG THẺ NGANG',
    ],
    blocks: [
      {
        type: 'fields-row',
        id: 'cc-nn-01-f0',
        fields: [
          {
            key: 'examType',
            label: 'Kỳ đánh giá',
            defaultValue: '[ĐẦU VÀO / GIỮA KHÓA / CUỐI KHÓA]',
          },
          {
            key: 'reportRef',
            label: 'Mã phiếu nội bộ',
            defaultValue: getDefaultInternalEvalCode(),
            placeholder: 'SL-EVAL-YYYY-XXXX',
          },
        ],
      },
      {
        type: 'fields-row',
        id: 'cc-nn-01-f1',
        fields: [
          { key: 'studentName', label: 'Họ và tên', placeholder: '[Họ và tên học viên]' },
          { key: 'studentCode', label: 'Mã học viên', placeholder: '[Mã học viên nội bộ]' },
        ],
      },
      {
        type: 'fields-row',
        id: 'cc-nn-01-f2',
        fields: [
          { key: 'classCohort', label: 'Lớp / Khóa', placeholder: '[Tên lớp / Khóa học]' },
          {
            key: 'testDate',
            label: 'Ngày đánh giá',
            defaultValue: getTodayDdMmYyyy(),
            placeholder: '[DD/MM/YYYY]',
          },
        ],
      },
      {
        type: 'fields-row',
        id: 'cc-nn-01-f3',
        fields: [
          { key: 'venue', label: 'Địa điểm', placeholder: '[Phòng học / Trực tuyến]' },
          { key: 'firstLanguage', label: 'Ngôn ngữ chính', placeholder: '[Tiếng Việt / Khác]' },
        ],
      },
      {
        type: 'section-heading',
        id: 'cc-nn-01-sh-scores',
        heading: 'Kết quả đánh giá 6 thẻ ngang',
        bold: true,
      },
      {
        type: 'fields-row',
        id: 'cc-nn-01-s1',
        fields: [
          { key: 'listening', label: 'Nghe', placeholder: '[0 - 10]' },
          { key: 'reading', label: 'Đọc', placeholder: '[0 - 10]' },
        ],
      },
      {
        type: 'fields-row',
        id: 'cc-nn-01-s2',
        fields: [
          { key: 'writing', label: 'Viết', placeholder: '[0 - 10]' },
          { key: 'speaking', label: 'Nói', placeholder: '[0 - 10]' },
        ],
      },
      {
        type: 'fields-row',
        id: 'cc-nn-01-s3',
        fields: [
          { key: 'overall', label: 'Điểm TB', placeholder: '[0 - 10]' },
          {
            key: 'refLevel',
            label: 'Mức tham chiếu',
            placeholder: '[Cơ bản / Trung cấp / Nâng cao]',
          },
        ],
      },
      {
        type: 'section-heading',
        id: 'cc-nn-01-sh-comments',
        heading: 'Nhận xét của giảng viên:',
        bold: true,
      },
      {
        type: 'dots-lines',
        id: 'cc-nn-01-dl-comments',
        key: 'comments',
        lines: 3,
        placeholder: '[Nhập nhận xét về điểm mạnh và hướng luyện tập — chỉ dùng dữ liệu giả lập]',
      },
      {
        type: 'fields-row',
        id: 'cc-nn-01-f-bottom',
        fields: [
          {
            key: 'issueDate',
            label: 'Ngày lập phiếu',
            defaultValue: getTodayDdMmYyyy(),
            placeholder: '[DD/MM/YYYY]',
          },
        ],
      },
      {
        type: 'signatures',
        id: 'cc-nn-01-sig',
        layout: 'columns',
        signers: [{ title: 'Xác nhận nội bộ', note: '' }],
      },
    ],
  },
  {
    id: CERTIFICATE_TEMPLATE_IDS.SCORE_BAR_CHART,
    number: 602,
    code: 'CC-NN-02',
    domain: EDU_DOMAIN,
    domainTag: EDU_TAG,
    educationLevel: 'Dùng chung',
    certificateCategory: true,
    specialLayout: 'score-bar-chart',
    title: 'PHIẾU BÁO ĐIỂM NỘI BỘ — DẠNG BẢNG & BIỂU ĐỒ',
    subtitle: 'Báo cáo đánh giá kỹ năng nội bộ — SyllabusAI Language Lab',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: SYLLABUSAI_LAB_ORG_NAME,
      leftMain: 'PHIẾU BÁO ĐIỂM NỘI BỘ',
      leftSub: SYLLABUSAI_LAB_BRAND,
    },
    docNumberLabel: '',
    showLocationDate: true,
    locationDateDefault: getTodayDdMmYyyy(),
    fields: [
      { key: 'studentName', label: 'Học viên', placeholder: '[Họ và tên học viên]', halfWidth: true },
      {
        key: 'testDate',
        label: 'Ngày kiểm tra',
        defaultValue: getTodayDdMmYyyy(),
        placeholder: '[DD/MM/YYYY]',
        halfWidth: true,
      },
      { key: 'attemptCode', label: 'Mã lượt thi', placeholder: '[Mã lượt kiểm tra]', halfWidth: true },
      { key: 'roomClass', label: 'Phòng / Lớp', placeholder: '[Phòng học / Lớp]', halfWidth: true },
      { key: 'refPaper', label: 'Đề tham chiếu', placeholder: '[Mã đề nội bộ]', halfWidth: true },
      {
        key: 'reportRef',
        label: 'Mã phiếu nội bộ',
        defaultValue: getDefaultInternalEvalCode(),
        placeholder: 'SL-EVAL-YYYY-XXXX',
        halfWidth: true,
      },
      {
        key: 'examinerName',
        label: 'Giảng viên chấm',
        placeholder: '[Họ tên giảng viên]',
        halfWidth: true,
      },
      {
        key: 'issuedDate',
        label: 'Ngày lập phiếu',
        defaultValue: getTodayDdMmYyyy(),
        placeholder: '[DD/MM/YYYY]',
        halfWidth: true,
      },
      {
        key: 'courseCode',
        label: 'Mã học phần',
        placeholder: '[Mã học phần nội bộ]',
        halfWidth: true,
      },
      {
        key: 'levelSubtitle',
        label: 'Phụ đề báo cáo',
        defaultValue: 'Tổng hợp kết quả rèn luyện kỹ năng — SyllabusAI Language Lab',
      },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'skillScores',
        title: 'Bảng điểm kỹ năng',
        columns: ['Kỹ năng', 'Điểm', 'Mức đạt'],
        colWidths: ['50%', '24%', '26%'],
        defaultRowCount: 5,
        defaultRows: [
          ['Nghe', '', ''],
          ['Đọc', '', ''],
          ['Viết', '', ''],
          ['Nói', '', ''],
          ['Từ vựng & Ngữ pháp', '', ''],
        ],
      },
    ],
    sections: [],
    referenceNote: CERTIFICATE_DISCLAIMER,
    signers: [{ title: 'Giảng viên chấm', note: '' }],
    signersLayout: 'columns',
    description:
      'Phiếu báo điểm nội bộ độc lập của SyllabusAI Language Lab dạng lưới 2×3, bảng điểm kỹ năng tự tính Tổng điểm & Trung bình song song biểu đồ cột SVG màu xanh ngọc tự co giãn theo điểm.',
    keywords: [
      'cc-nn-02',
      'syllabusai',
      'language lab',
      'chung chi',
      'bieu do cot',
      'bang diem',
      'phieu bao diem',
      'phieu danh gia noi bo',
      'sl-eval',
    ],
    aliases: [
      'PHIẾU BÁO ĐIỂM DẠNG BẢNG VÀ BIỂU ĐỒ',
      'BÁO CÁO ĐÁNH GIÁ KỸ NĂNG NỘI BỘ',
    ],
    blocks: [
      {
        type: 'fields-row',
        id: 'cc-nn-02-f0',
        fields: [
          {
            key: 'levelSubtitle',
            label: 'Phụ đề báo cáo',
            defaultValue: 'Tổng hợp kết quả rèn luyện kỹ năng — SyllabusAI Language Lab',
          },
        ],
      },
      {
        type: 'fields-row',
        id: 'cc-nn-02-f1',
        fields: [
          { key: 'studentName', label: 'Học viên', placeholder: '[Họ và tên học viên]' },
          {
            key: 'testDate',
            label: 'Ngày kiểm tra',
            defaultValue: getTodayDdMmYyyy(),
            placeholder: '[DD/MM/YYYY]',
          },
        ],
      },
      {
        type: 'fields-row',
        id: 'cc-nn-02-f2',
        fields: [
          { key: 'attemptCode', label: 'Mã lượt thi', placeholder: '[Mã lượt kiểm tra]' },
          { key: 'roomClass', label: 'Phòng / Lớp', placeholder: '[Phòng học / Lớp]' },
        ],
      },
      {
        type: 'fields-row',
        id: 'cc-nn-02-f3',
        fields: [
          { key: 'refPaper', label: 'Đề tham chiếu', placeholder: '[Mã đề nội bộ]' },
          {
            key: 'reportRef',
            label: 'Mã phiếu nội bộ',
            defaultValue: getDefaultInternalEvalCode(),
            placeholder: 'SL-EVAL-YYYY-XXXX',
          },
        ],
      },
      {
        type: 'table',
        id: 'cc-nn-02-tbl',
        table: {
          key: 'skillScores',
          title: 'Bảng điểm kỹ năng',
          columns: ['Kỹ năng', 'Điểm', 'Mức đạt'],
          colWidths: ['50%', '24%', '26%'],
          defaultRowCount: 5,
          defaultRows: [
            ['Nghe', '', ''],
            ['Đọc', '', ''],
            ['Viết', '', ''],
            ['Nói', '', ''],
            ['Từ vựng & Ngữ pháp', '', ''],
          ],
        },
      },
      {
        type: 'fields-row',
        id: 'cc-nn-02-f-bottom',
        fields: [
          { key: 'examinerName', label: 'Giảng viên chấm', placeholder: '[Họ tên giảng viên]' },
          {
            key: 'issuedDate',
            label: 'Ngày lập phiếu',
            defaultValue: getTodayDdMmYyyy(),
            placeholder: '[DD/MM/YYYY]',
          },
        ],
      },
      {
        type: 'fields-row',
        id: 'cc-nn-02-f-course',
        fields: [{ key: 'courseCode', label: 'Mã học phần', placeholder: '[Mã học phần nội bộ]' }],
      },
      {
        type: 'signatures',
        id: 'cc-nn-02-sig',
        layout: 'columns',
        signers: [{ title: 'Giảng viên chấm', note: '' }],
      },
    ],
  },
];

export function isCertificateTemplate(tpl: StandardFormTemplate): boolean {
  if (tpl.certificateCategory) return true;
  if (tpl.code === 'CC-NN-01' || tpl.code === 'CC-NN-02') return true;
  return tpl.specialLayout === 'score-boxes' || tpl.specialLayout === 'score-bar-chart';
}
