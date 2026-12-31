import type {
  StandardCheckboxGroupDef,
  StandardFieldDef,
  StandardFormBlock,
  StandardFormTemplate,
  StandardSectionDef,
  StandardSignerDef,
  StandardTableDef,
} from './standardTemplates35.ts';
import {
  STANDARD_DOMAIN_SHORT_LABELS,
  STANDARD_DOMAINS_11,
} from './standardTemplates35.ts';

const EDU_DOMAIN = STANDARD_DOMAINS_11[2]; // III. Giáo dục - Đào tạo
const EDU_TAG = STANDARD_DOMAIN_SHORT_LABELS[EDU_DOMAIN] || 'Giáo dục';
const DEFAULT_LOC_DATE = '............, ngày ...... tháng ...... năm 20......';

export const EDUCATION_LEVEL_TAGS = [
  'Mầm non',
  'Tiểu học',
  'THCS',
  'THPT',
  'Nghề nghiệp',
  'Cao đẳng - Đại học',
  'Dùng chung',
] as const;

export type EducationLevelTag = (typeof EDUCATION_LEVEL_TAGS)[number];

interface CustomEduOptions {
  code: string;
  number: number;
  title: string;
  subtitle?: string;
  educationLevel: EducationLevelTag;
  headerVariant: 'university' | 'multilevel';
  fields: StandardFieldDef[];
  checkboxes?: StandardCheckboxGroupDef[];
  sections?: StandardSectionDef[];
  tables: StandardTableDef[];
  signers: string[];
  description: string;
  keywords?: string[];
  referenceNote?: string;
  compactLayout?: boolean;
}

function buildEducationTemplate(opts: CustomEduOptions): StandardFormTemplate {
  const id = `std-edu-${opts.code.toLowerCase()}`;
  const checkboxes = opts.checkboxes || [];
  const sections = opts.sections || [];
  const signerDefs: StandardSignerDef[] = opts.signers.map((title) => ({
    title,
    note: '(Ký, ghi rõ họ tên)',
  }));

  const isUni = opts.headerVariant === 'university';
  const blocks: StandardFormBlock[] = [
    {
      type: 'national-header',
      id: `${id}-nh`,
      mode: 'split',
      showLeftOrg: true,
      showDocNumber: true,
      showLocationDate: true,
    },
    {
      type: 'title',
      id: `${id}-title`,
      subtitle: opts.subtitle,
      showLocationDateBelow: true,
    },
    {
      type: 'fields-row',
      id: `${id}-fields`,
      fields: opts.fields,
    },
  ];

  checkboxes.forEach((cb, idx) => {
    blocks.push({
      type: 'checkbox-row',
      id: `${id}-cb-${idx}`,
      checkbox: cb,
    });
  });

  // Order sections before tables for course specs / lesson plans; tables before trailing notes for scoring forms
  sections.forEach((sec, idx) => {
    blocks.push({
      type: 'section-heading',
      id: `${id}-sh-${idx}`,
      heading: sec.heading,
      bold: true,
    });
    blocks.push({
      type: 'dots-lines',
      id: `${id}-dl-${idx}`,
      key: sec.key,
      heading: sec.heading,
      lines: sec.lines ?? 2,
      placeholder: sec.placeholder,
    });
  });

  opts.tables.forEach((tbl, idx) => {
    blocks.push({
      type: 'table',
      id: `${id}-tbl-${idx}`,
      table: tbl,
    });
  });

  if (opts.referenceNote) {
    blocks.push({
      type: 'note',
      id: `${id}-note`,
      text: opts.referenceNote,
    });
  }

  blocks.push({
    type: 'signatures',
    id: `${id}-sig`,
    layout: 'columns',
    signers: signerDefs,
  });

  return {
    id,
    number: opts.number,
    code: opts.code,
    domain: EDU_DOMAIN,
    domainTag: EDU_TAG,
    educationLevel: opts.educationLevel,
    title: opts.title.toUpperCase(),
    subtitle: opts.subtitle,
    hasNationalHeader: true,
    nationalHeaderMode: 'split',
    customHeader: {
      leftTop: isUni ? 'BỘ GIÁO DỤC VÀ ĐÀO TẠO' : 'TRƯỜNG / CƠ SỞ GIÁO DỤC',
      leftMain: isUni ? 'TRƯỜNG ĐẠI HỌC ........................' : 'TỔ / KHOA / BỘ MÔN ................',
      leftSub: isUni ? 'KHOA / BỘ MÔN ........................' : `MÃ BIỂU MẪU: ${opts.code}`,
      showFormBoxRight: false,
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: opts.fields,
    checkboxes,
    tables: opts.tables,
    sections,
    referenceNote: opts.referenceNote,
    signers: signerDefs,
    signersLayout: 'columns',
    description: opts.description,
    keywords: [
      opts.code.toLowerCase(),
      opts.educationLevel.toLowerCase(),
      'giao duc',
      'dao tao',
      ...(opts.keywords || []),
    ],
    compactLayout: opts.compactLayout ?? true,
    blocks,
  };
}

function makeEvenWidths(count: number): string[] {
  const first = count >= 6 ? 6 : 8;
  const rem = 100 - first;
  const each = Math.floor(rem / (count - 1));
  const widths = [first, ...Array.from({ length: count - 1 }, () => each)];
  const sum = widths.reduce((a, b) => a + b, 0);
  widths[widths.length - 1] += 100 - sum;
  return widths.map((w) => `${w}%`);
}

/**
 * 10 University Teaching Templates (BM-GV-01 to BM-GV-10).
 * Note: BM-GV-11 (notes page) is intentionally excluded per specification.
 */
export const BM_GV_TEMPLATES_10: StandardFormTemplate[] = [
  buildEducationTemplate({
    code: 'BM-GV-01',
    number: 336,
    title: 'Đề cương chi tiết học phần',
    subtitle: 'DETAILED COURSE SYLLABUS',
    educationLevel: 'Cao đẳng - Đại học',
    headerVariant: 'university',
    fields: [
      { key: 'courseName', label: 'Tên học phần (Tiếng Việt / Tiếng Anh)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'courseCode', label: 'Mã học phần / Số tín chỉ', halfWidth: true, dottedWhenEmpty: true },
      { key: 'program', label: 'Chương trình đào tạo / Trình độ', halfWidth: true, dottedWhenEmpty: true },
      { key: 'prereq', label: 'Học phần tiên quyết / Song hành', halfWidth: true, dottedWhenEmpty: true },
      { key: 'lecturer', label: 'Giảng viên phụ trách / Email', halfWidth: true, dottedWhenEmpty: true },
      { key: 'semester', label: 'Học kỳ / Năm học áp dụng', halfWidth: true, dottedWhenEmpty: true },
    ],
    sections: [
      { key: 's1', heading: 'I. MÔ TẢ TÓM TẮT HỌC PHẦN', lines: 2, placeholder: 'Mục tiêu tổng quát, vị trí học phần trong CTĐT...' },
      { key: 's2', heading: 'II. MỤC TIÊU VÀ CHUẨN ĐẦU RA (CLO)', lines: 3, placeholder: 'CLO1, CLO2, CLO3...' },
      { key: 's3', heading: 'III. NỘI DUNG CHI TIẾT HỌC PHẦN', lines: 3, placeholder: 'Chương/bài, số tiết lý thuyết, thực hành, tự học...' },
      { key: 's4', heading: 'IV. PHƯƠNG PHÁP GIẢNG DẠY VÀ HỌC TẬP', lines: 2, placeholder: 'Thuyết giảng, thảo luận nhóm, bài tập dự án...' },
      { key: 's5', heading: 'V. TÀI LIỆU HỌC TẬP VÀ THAM KHẢO', lines: 2, placeholder: 'Giáo trình chính, tài liệu tham khảo...' },
      { key: 's6', heading: 'VI. QUY ĐỊNH HỌC PHẦN VÀ ĐÁNH GIÁ', lines: 2, placeholder: 'Chuyên cần, quá trình, thi kết thúc học phần...' },
    ],
    tables: [
      {
        key: 'cloAssess',
        title: 'BẢNG TRỌNG SỐ ĐÁNH GIÁ THEO CLO',
        columns: ['STT', 'Thành phần đánh giá', 'Hình thức', 'CLO đáp ứng', 'Thời điểm', 'Trọng số (%)'],
        colWidths: ['6%', '22%', '20%', '18%', '18%', '16%'],
        defaultRowCount: 4,
        compact: true,
      },
    ],
    signers: ['GIẢNG VIÊN BIÊN SOẠN', 'TRƯỞNG BỘ MÔN', 'TRƯỞNG KHOA / PHÊ DUYỆT'],
    description: 'Đề cương chi tiết học phần (Detailed Course Syllabus) gồm 6 mục chuẩn, bảng trọng số CLO và 3 cột ký.',
    keywords: ['de cuong chi tiet', 'syllabus', 'detailed course syllabus', 'clo', 'hoc phan', 'tin chi'],
  }),
  buildEducationTemplate({
    code: 'BM-GV-02',
    number: 337,
    title: 'Kế hoạch giảng dạy theo tuần',
    subtitle: 'Tuần 1 – Tuần 15 & các mốc đánh giá',
    educationLevel: 'Cao đẳng - Đại học',
    headerVariant: 'university',
    fields: [
      { key: 'course', label: 'Tên học phần / Mã học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'credits', label: 'Số tín chỉ / Phân bổ tiết (LT/TH/TH)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'classCode', label: 'Lớp học phần / Sĩ số', halfWidth: true, dottedWhenEmpty: true },
      { key: 'lecturer', label: 'Giảng viên giảng dạy', halfWidth: true, dottedWhenEmpty: true },
      { key: 'term', label: 'Học kỳ / Năm học', halfWidth: true, dottedWhenEmpty: true },
      { key: 'room', label: 'Phòng học / LMS', halfWidth: true, dottedWhenEmpty: true },
    ],
    tables: [
      {
        key: 'weeklyPlan',
        title: 'LỊCH TRÌNH GIẢNG DẠY CHI TIẾT (TUẦN 1 – 15)',
        columns: ['Tuần', 'Nội dung bài học / Chương', 'Số tiết (LT/TH)', 'Hoạt động dạy – học', 'CLO liên quan', 'Mốc đánh giá / Nộp bài'],
        colWidths: ['8%', '28%', '13%', '21%', '12%', '18%'],
        defaultRowCount: 15,
        compact: true,
        defaultRows: Array.from({ length: 15 }, (_, i) => [
          `Tuần ${i + 1}`,
          '',
          '',
          '',
          '',
          i === 7 ? 'Kiểm tra giữa kỳ' : i === 14 ? 'Tổng kết / Thi cuối kỳ' : '',
        ]),
      },
    ],
    signers: ['GIẢNG VIÊN LẬP KẾ HOẠCH', 'TRƯỞNG BỘ MÔN'],
    description: 'Kế hoạch giảng dạy 15 tuần theo học kỳ kèm phân bổ tiết, CLO và các mốc đánh giá.',
    keywords: ['ke hoach giang day', 'lich trinh tuan', 'tuan 1 15', 'moc danh gia'],
  }),
  buildEducationTemplate({
    code: 'BM-GV-03',
    number: 338,
    title: 'Giáo án / Kế hoạch bài dạy',
    subtitle: 'Thiết kế tiến trình giảng dạy 7 mục chuẩn',
    educationLevel: 'Cao đẳng - Đại học',
    headerVariant: 'university',
    fields: [
      { key: 'lessonTitle', label: 'Tên bài giảng / Chủ đề', halfWidth: true, dottedWhenEmpty: true },
      { key: 'course', label: 'Học phần / Lớp học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'duration', label: 'Thời lượng (số tiết / phút)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'date', label: 'Ngày giảng / Phòng học', halfWidth: true, dottedWhenEmpty: true },
      { key: 'lecturer', label: 'Giảng viên thực hiện', halfWidth: true, dottedWhenEmpty: true },
      { key: 'cloLink', label: 'CLO / Chuẩn đầu ra bài học', halfWidth: true, dottedWhenEmpty: true },
    ],
    sections: [
      { key: 'sec1', heading: 'I. MỤC TIÊU BÀI HỌC (KIẾN THỨC, KỸ NĂNG, THÁI ĐỘ)', lines: 2 },
      { key: 'sec2', heading: 'II. KIẾN THỨC TRỌNG TÂM & YÊU CẦU CẦN ĐẠT', lines: 2 },
      { key: 'sec3', heading: 'III. PHƯƠNG PHÁP & KỸ THUẬT DẠY HỌC', lines: 2 },
      { key: 'sec4', heading: 'IV. HỌC LIỆU, THIẾT BỊ & PHƯƠNG TIỆN GIẢNG DẠY', lines: 2 },
      { key: 'sec5', heading: 'V. HOẠT ĐỘNG KHỞI ĐỘNG & DẪN NHẬP', lines: 2 },
      { key: 'sec6', heading: 'VI. HƯỚNG DẪN TỰ HỌC & BÀI TẬP VỀ NHÀ', lines: 2 },
      { key: 'sec7', heading: 'VII. RÚT KINH NGHIỆM SAU BUỔI GIẢNG', lines: 2 },
    ],
    tables: [
      {
        key: 'lessonSteps',
        title: 'TIẾN TRÌNH TỔ CHỨC HOẠT ĐỘNG DẠY – HỌC',
        columns: ['STT', 'Hoạt động / Nội dung', 'Thời lượng', 'Hoạt động giảng viên', 'Hoạt động sinh viên', 'Sản phẩm / Đánh giá'],
        colWidths: ['6%', '20%', '10%', '22%', '22%', '20%'],
        defaultRowCount: 4,
        compact: true,
      },
    ],
    signers: ['GIẢNG VIÊN SOẠN GIÁO ÁN', 'TRƯỞNG BỘ MÔN'],
    description: 'Giáo án / Kế hoạch bài dạy gồm 7 mục chuẩn đại học và bảng tiến trình tổ chức hoạt động dạy – học.',
    keywords: ['giao an', 'ke hoach bai day', 'tien trinh giang day', 'bai giang'],
  }),
  buildEducationTemplate({
    code: 'BM-GV-04',
    number: 339,
    title: 'Ma trận liên kết PLO – CLO',
    subtitle: 'Đối chiếu mức độ đóng góp (I / R / M) và minh chứng',
    educationLevel: 'Cao đẳng - Đại học',
    headerVariant: 'university',
    fields: [
      { key: 'program', label: 'Chương trình đào tạo / Khóa tuyển', halfWidth: true, dottedWhenEmpty: true },
      { key: 'course', label: 'Tên học phần / Mã học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'credits', label: 'Số tín chỉ / Loại học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'faculty', label: 'Khoa / Bộ môn quản lý', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [
      {
        key: 'irmLevel',
        label: 'Mức độ đóng góp áp dụng',
        options: ['I (Introduce – Giới thiệu)', 'R (Reinforce – Củng cố)', 'M (Master – Thành thạo)'],
        inline: true,
      },
    ],
    tables: [
      {
        key: 'ploCloMatrix',
        title: 'BẢNG MA TRẬN LIÊN KẾT PLO – CLO (I / R / M)',
        columns: ['CLO', 'Mô tả chuẩn đầu ra học phần', 'PLO1', 'PLO2', 'PLO3', 'PLO4', 'PLO5', 'PLO6'],
        colWidths: ['10%', '36%', '9%', '9%', '9%', '9%', '9%', '9%'],
        defaultRowCount: 5,
        compact: true,
      },
      {
        key: 'evidenceMap',
        title: 'BẢNG ĐỐI CHIẾU MINH CHỨNG ĐÁNH GIÁ',
        columns: ['STT', 'CLO', 'Phương pháp đánh giá', 'Công cụ (Rubric / Đề)', 'Minh chứng lưu trữ', 'Ghi chú'],
        colWidths: ['6%', '10%', '22%', '22%', '24%', '16%'],
        defaultRowCount: 4,
        compact: true,
      },
    ],
    signers: ['NGƯỜI LẬP MA TRẬN', 'TRƯỞNG BỘ MÔN', 'HỘI ĐỒNG CTĐT'],
    description: 'Ma trận liên kết PLO – CLO với ô chọn mức độ □ I □ R □ M và bảng đối chiếu minh chứng đánh giá.',
    keywords: ['ma tran plo clo', 'plo', 'clo', 'i r m', 'kiem dinh', 'chuan dau ra'],
  }),
  buildEducationTemplate({
    code: 'BM-GV-05',
    number: 340,
    title: 'Phiếu dự giờ giảng viên',
    subtitle: 'Đánh giá theo thang điểm 1–5 (8 tiêu chí)',
    educationLevel: 'Cao đẳng - Đại học',
    headerVariant: 'university',
    fields: [
      { key: 'lecturer', label: 'Giảng viên được dự giờ', halfWidth: true, dottedWhenEmpty: true },
      { key: 'observer', label: 'Người dự giờ / Chức danh', halfWidth: true, dottedWhenEmpty: true },
      { key: 'course', label: 'Học phần / Tên bài giảng', halfWidth: true, dottedWhenEmpty: true },
      { key: 'classInfo', label: 'Lớp / Sĩ số có mặt', halfWidth: true, dottedWhenEmpty: true },
      { key: 'date', label: 'Ngày dự giờ / Tiết học', halfWidth: true, dottedWhenEmpty: true },
      { key: 'room', label: 'Phòng học / Hình thức', halfWidth: true, dottedWhenEmpty: true },
    ],
    tables: [
      {
        key: 'observe8',
        title: 'ĐÁNH GIÁ 8 TIÊU CHÍ DỰ GIỜ (THANG 1–5)',
        columns: ['STT', 'Tiêu chí đánh giá', 'Mức 1', 'Mức 2', 'Mức 3', 'Mức 4', 'Mức 5', 'Nhận xét'],
        colWidths: ['6%', '34%', '7%', '7%', '7%', '7%', '7%', '25%'],
        defaultRowCount: 8,
        compact: true,
        defaultRows: [
          ['1', 'Chuẩn bị bài giảng, đề cương & học liệu đầy đủ', '', '', '', '', '', ''],
          ['2', 'Mục tiêu bài học rõ ràng, gắn chuẩn đầu ra CLO', '', '', '', '', '', ''],
          ['3', 'Nội dung chính xác, khoa học, cập nhật thực tiễn', '', '', '', '', '', ''],
          ['4', 'Phương pháp giảng dạy tích cực, phù hợp đối tượng', '', '', '', '', '', ''],
          ['5', 'Tương tác, đặt câu hỏi & khuyến khích sinh viên', '', '', '', '', '', ''],
          ['6', 'Sử dụng hiệu quả thiết bị, slide và LMS', '', '', '', '', '', ''],
          ['7', 'Quản lý thời gian, phong thái sư phạm & ngôn ngữ', '', '', '', '', '', ''],
          ['8', 'Kiểm tra mức độ hiểu bài & giao nhiệm vụ tự học', '', '', '', '', '', ''],
        ],
      },
    ],
    sections: [
      { key: 'strengths', heading: 'I. ƯU ĐIỂM NỔI BẬT & GÓP Ý CẢI TIẾN', lines: 3 },
    ],
    signers: ['GIẢNG VIÊN ĐƯỢC DỰ GIỜ', 'NGƯỜI DỰ GIỜ', 'TRƯỞNG BỘ MÔN'],
    description: 'Phiếu dự giờ giảng viên đại học theo thang điểm 1–5 gồm sẵn 8 tiêu chí đánh giá chuẩn.',
    keywords: ['phieu du gio', 'du gio giang vien', 'thang 1 5', '8 tieu chi'],
  }),
  buildEducationTemplate({
    code: 'BM-GV-06',
    number: 341,
    title: 'Phiếu đánh giá giờ giảng / thao giảng',
    subtitle: 'Chấm điểm thang 100 và xếp loại giờ giảng',
    educationLevel: 'Cao đẳng - Đại học',
    headerVariant: 'university',
    fields: [
      { key: 'lecturer', label: 'Họ tên giảng viên', halfWidth: true, dottedWhenEmpty: true },
      { key: 'dept', label: 'Khoa / Bộ môn', halfWidth: true, dottedWhenEmpty: true },
      { key: 'lesson', label: 'Tên học phần / Bài thao giảng', halfWidth: true, dottedWhenEmpty: true },
      { key: 'date', label: 'Ngày đánh giá / Phòng học', halfWidth: true, dottedWhenEmpty: true },
      { key: 'totalScore', label: 'Tổng điểm đạt được (/100)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'council', label: 'Hội đồng / Người đánh giá', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [
      {
        key: 'gradeRank',
        label: 'Xếp loại giờ giảng',
        options: ['Xuất sắc (90–100)', 'Tốt (80–89)', 'Khá (70–79)', 'Đạt (50–69)', 'Chưa đạt (<50)'],
        inline: true,
      },
    ],
    tables: [
      {
        key: 'score100',
        title: 'BẢNG CHẤM ĐIỂM GIỜ GIẢNG (THANG 100 ĐIỂM)',
        columns: ['STT', 'Nhóm tiêu chí đánh giá', 'Điểm tối đa', 'Điểm chấm', 'Ghi chú / Minh chứng'],
        colWidths: ['7%', '40%', '13%', '13%', '27%'],
        defaultRowCount: 6,
        compact: true,
        defaultRows: [
          ['1', 'Kế hoạch bài giảng & hồ sơ chuẩn bị', '15', '', ''],
          ['2', 'Nội dung khoa học, chính xác, trọng tâm', '25', '', ''],
          ['3', 'Phương pháp giảng dạy & đổi mới sáng tạo', '20', '', ''],
          ['4', 'Ứng dụng công nghệ, học liệu & trực quan', '15', '', ''],
          ['5', 'Kỹ năng sư phạm, quản lý lớp & thời gian', '15', '', ''],
          ['6', 'Đánh giá người học & đạt mục tiêu CLO', '10', '', ''],
        ],
      },
    ],
    signers: ['THƯ KÝ HỘI ĐỒNG', 'CHỦ TỊCH HỘI ĐỒNG', 'GIẢNG VIÊN THAO GIẢNG'],
    description: 'Phiếu đánh giá giờ giảng / thao giảng thang 100 điểm kèm ô tích xếp loại và bảng tiêu chí.',
    keywords: ['danh gia gio giang', 'thao giang', 'thang 100 diem', 'xep loai'],
  }),
  buildEducationTemplate({
    code: 'BM-GV-07',
    number: 342,
    title: 'Rubric đánh giá bài tập lớn / thuyết trình',
    subtitle: '7 tiêu chí phân mức 1–4 & bảng quy đổi điểm',
    educationLevel: 'Cao đẳng - Đại học',
    headerVariant: 'university',
    fields: [
      { key: 'course', label: 'Học phần / Mã học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'assignment', label: 'Tên bài tập lớn / Chủ đề thuyết trình', halfWidth: true, dottedWhenEmpty: true },
      { key: 'group', label: 'Nhóm / Sinh viên được đánh giá', halfWidth: true, dottedWhenEmpty: true },
      { key: 'date', label: 'Ngày đánh giá / Giảng viên', halfWidth: true, dottedWhenEmpty: true },
    ],
    tables: [
      {
        key: 'rubric7',
        title: 'BẢNG RUBRIC 7 TIÊU CHÍ (MỨC 1 – 4)',
        columns: ['Tiêu chí', 'Trọng số', 'Mức 1 (Chưa đạt)', 'Mức 2 (Đạt)', 'Mức 3 (Khá)', 'Mức 4 (Xuất sắc)', 'Điểm'],
        colWidths: ['16%', '9%', '16%', '16%', '16%', '17%', '10%'],
        defaultRowCount: 7,
        compact: true,
        defaultRows: [
          ['1. Nội dung & kiến thức', '25%', '', '', '', '', ''],
          ['2. Cấu trúc & tính logic', '15%', '', '', '', '', ''],
          ['3. Phân tích & minh chứng', '15%', '', '', '', '', ''],
          ['4. Thiết kế slide / báo cáo', '10%', '', '', '', '', ''],
          ['5. Kỹ năng thuyết trình', '15%', '', '', '', '', ''],
          ['6. Trả lời phản biện', '10%', '', '', '', '', ''],
          ['7. Làm việc nhóm & tiến độ', '10%', '', '', '', '', ''],
        ],
      },
      {
        key: 'conversion',
        title: 'BẢNG QUY ĐỔI ĐIỂM RUBRIC SANG THANG 10',
        columns: ['Mức đánh giá', 'Khoảng điểm quy đổi', 'Xếp loại', 'Ghi chú áp dụng'],
        colWidths: ['20%', '24%', '20%', '36%'],
        defaultRowCount: 4,
        compact: true,
        defaultRows: [
          ['Mức 4 (Xuất sắc)', '8,5 – 10,0', 'Giỏi / Xuất sắc', 'Đạt vượt trội tất cả CLO'],
          ['Mức 3 (Khá)', '7,0 – 8,4', 'Khá', 'Đáp ứng tốt yêu cầu'],
          ['Mức 2 (Đạt)', '5,0 – 6,9', 'Trung bình / Đạt', 'Đáp ứng yêu cầu tối thiểu'],
          ['Mức 1 (Chưa đạt)', 'Dưới 5,0', 'Không đạt', 'Cần hoàn thiện / đánh giá lại'],
        ],
      },
    ],
    signers: ['GIẢNG VIÊN CHẤM', 'TRƯỞNG BỘ MÔN'],
    description: 'Rubric đánh giá bài tập lớn / thuyết trình gồm 7 tiêu chí mức 1–4 và bảng quy đổi điểm sang thang 10.',
    keywords: ['rubric', 'bai tap lon', 'thuyet trinh', 'quy doi diem', 'muc 1 4'],
  }),
  buildEducationTemplate({
    code: 'BM-GV-08',
    number: 343,
    title: 'Ma trận đề kiểm tra & mẫu trình bày đề thi',
    subtitle: 'Liên kết mức độ nhận thức Bloom – CLO & cấu trúc đề',
    educationLevel: 'Cao đẳng - Đại học',
    headerVariant: 'university',
    fields: [
      { key: 'course', label: 'Học phần / Mã học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'examType', label: 'Kỳ thi (Giữa kỳ / Cuối kỳ / Đợt)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'duration', label: 'Thời gian làm bài (phút)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'allowedDocs', label: 'Hình thức / Sử dụng tài liệu', halfWidth: true, dottedWhenEmpty: true },
    ],
    tables: [
      {
        key: 'examMatrix',
        title: 'MA TRẬN ĐỀ KIỂM TRA',
        columns: ['Chủ đề / Chương', 'CLO', 'Nhận biết', 'Thông hiểu', 'Vận dụng', 'Phân tích / Sáng tạo', 'Tổng điểm'],
        colWidths: ['24%', '10%', '13%', '13%', '13%', '15%', '12%'],
        defaultRowCount: 5,
        compact: true,
      },
    ],
    sections: [
      { key: 'examBody', heading: 'MẪU TRÌNH BÀY NỘI DUNG ĐỀ THI (CÂU HỎI & THANG ĐIỂM)', lines: 5, placeholder: 'Câu 1 (2,0 điểm): ...\nCâu 2 (3,0 điểm): ...' },
    ],
    signers: ['GIẢNG VIÊN RA ĐỀ', 'TRƯỞNG BỘ MÔN DUYỆT ĐỀ'],
    description: 'Ma trận đề kiểm tra phân bổ theo CLO/mức độ tư duy kèm khung trình bày mẫu đề thi.',
    keywords: ['ma tran de thi', 'de kiem tra', 'de thi', 'bloom', 'clo'],
  }),
  buildEducationTemplate({
    code: 'BM-GV-09',
    number: 344,
    title: 'Đáp án & hướng dẫn chấm',
    subtitle: 'Thang điểm chuẩn 10,0',
    educationLevel: 'Cao đẳng - Đại học',
    headerVariant: 'university',
    fields: [
      { key: 'course', label: 'Học phần / Mã học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'examCode', label: 'Mã đề thi / Học kỳ – Năm học', halfWidth: true, dottedWhenEmpty: true },
      { key: 'duration', label: 'Thời gian làm bài (phút)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'totalScale', label: 'Tổng thang điểm', halfWidth: true, dottedWhenEmpty: true, defaultValue: '10,0 điểm' },
    ],
    tables: [
      {
        key: 'answerKey',
        title: 'BẢNG ĐÁP ÁN & HƯỚNG DẪN CHẤM CHI TIẾT (THANG 10,0)',
        columns: ['Câu / Ý', 'Nội dung đáp án / Yêu cầu cần đạt', 'Tiêu chí cho điểm từng ý', 'Điểm thành phần', 'Điểm tối đa'],
        colWidths: ['10%', '38%', '28%', '12%', '12%'],
        defaultRowCount: 6,
        compact: true,
      },
    ],
    sections: [
      { key: 'gradingRule', heading: 'QUY ĐỊNH LÀM TRÒN & CHẤM ĐIỂM', lines: 2, placeholder: 'Điểm toàn bài làm tròn đến 0,25 hoặc 0,1 theo quy chế đào tạo...' },
    ],
    signers: ['NGƯỜI BIÊN SOẠN ĐÁP ÁN', 'TRƯỞNG BỘ MÔN'],
    description: 'Đáp án và hướng dẫn chấm thi chi tiết theo thang 10,0 kèm quy định làm tròn điểm.',
    keywords: ['dap an', 'huong dan cham', 'thang diem 10', 'cham thi'],
  }),
  buildEducationTemplate({
    code: 'BM-GV-10',
    number: 345,
    title: 'Bảng điểm thành phần & tổng kết học phần',
    subtitle: 'Quản lý điểm chuyên cần, quá trình, giữa kỳ và cuối kỳ',
    educationLevel: 'Cao đẳng - Đại học',
    headerVariant: 'university',
    fields: [
      { key: 'course', label: 'Tên học phần / Mã học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'classCode', label: 'Lớp học phần / Sĩ số', halfWidth: true, dottedWhenEmpty: true },
      { key: 'term', label: 'Học kỳ / Năm học', halfWidth: true, dottedWhenEmpty: true },
      { key: 'weights', label: 'Tỷ trọng (CC / QT / GK / CK)', halfWidth: true, dottedWhenEmpty: true, defaultValue: '10% / 20% / 20% / 50%' },
    ],
    tables: [
      {
        key: 'gradeSheet',
        title: 'BẢNG ĐIỂM CHI TIẾT SINH VIÊN',
        columns: ['STT', 'MSSV', 'Họ và tên sinh viên', 'Chuyên cần', 'Quá trình', 'Giữa kỳ', 'Cuối kỳ', 'Tổng kết (10)', 'Điểm chữ'],
        colWidths: ['6%', '12%', '24%', '10%', '10%', '9%', '9%', '11%', '9%'],
        defaultRowCount: 10,
        compact: true,
      },
    ],
    signers: ['GIẢNG VIÊN CHẤM ĐIỂM', 'TRƯỞNG BỘ MÔN', 'PHÒNG KHẢO THÍ / ĐÀO TẠO'],
    description: 'Bảng điểm thành phần và tổng kết học phần gồm cột chuyên cần, quá trình, giữa kỳ, cuối kỳ và điểm chữ.',
    keywords: ['bang diem', 'diem thanh phan', 'tong ket hoc phan', 'mssv', 'diem chu'],
  }),
];

/**
 * Compact factory for the 100 multi-level education templates (GV-001..GV-100).
 */
type GvCompactRow = [
  code: string,
  level: EducationLevelTag,
  title: string,
  meta: [string, string, string, string],
  tableTitle: string,
  cols: string[],
  signers: string[],
  note?: string,
];

function buildGvRow(row: GvCompactRow, idx: number): StandardFormTemplate {
  const [code, level, title, meta, tableTitle, cols, signers, note] = row;
  return buildEducationTemplate({
    code,
    number: 346 + idx,
    title,
    subtitle: `Cấp học: ${level}`,
    educationLevel: level,
    headerVariant: 'multilevel',
    fields: meta.map((label, i) => ({
      key: `f${i + 1}`,
      label,
      halfWidth: true,
      dottedWhenEmpty: true,
    })),
    tables: [
      {
        key: `t_${code.toLowerCase().replace(/-/g, '_')}`,
        title: tableTitle.toUpperCase(),
        columns: cols,
        colWidths: makeEvenWidths(cols.length),
        defaultRowCount: 6,
        compact: true,
      },
    ],
    signers,
    referenceNote:
      note ||
      'Biểu mẫu tham khảo dùng dữ liệu giả lập — không thay thế mẫu pháp định của Bộ GD&ĐT hoặc cơ sở giáo dục.',
    description: `Biểu mẫu ${level}: ${title} (${cols.length} cột bảng).`,
    keywords: [title.toLowerCase(), level.toLowerCase()],
  });
}

const GV_ROWS_100: GvCompactRow[] = [
  // === MẦM NON: GV-001 .. GV-015 (15 mẫu) ===
  ['GV-001', 'Mầm non', 'Kế hoạch chăm sóc và giáo dục trẻ theo chủ đề', ['Lớp / Độ tuổi', 'Chủ đề thực hiện', 'Thời gian (từ ngày – đến ngày)', 'Giáo viên phụ trách'], 'Lịch hoạt động theo chủ đề', ['STT', 'Lĩnh vực phát triển', 'Mục tiêu cần đạt', 'Hoạt động học / chơi', 'Chuẩn bị đồ dùng', 'Đánh giá trẻ'], ['GIÁO VIÊN LẬP KẾ HOẠCH', 'TỔ TRƯỞNG CHUYÊN MÔN']],
  ['GV-002', 'Mầm non', 'Kế hoạch giáo dục ngày cho trẻ mầm non', ['Lớp / Nhóm trẻ', 'Ngày thực hiện', 'Chủ đề nhánh', 'Giáo viên trực'], 'Tiến trình sinh hoạt trong ngày', ['STT', 'Thời điểm', 'Hoạt động (đón trẻ, học, ăn, ngủ, trả)', 'Mục tiêu trọng tâm', 'Nội dung tổ chức', 'Lưu ý an toàn'], ['GIÁO VIÊN PHỤ TRÁCH', 'BAN GIÁM HIỆU']],
  ['GV-003', 'Mầm non', 'Bảng theo dõi sĩ số và đón trả trẻ hằng ngày', ['Lớp', 'Ngày / Tuần', 'Sĩ số lớp', 'Giáo viên trực đón – trả'], 'Nhật ký đón và trả trẻ', ['STT', 'Họ tên trẻ', 'Giờ đón / Người đưa', 'Tình trạng sức khỏe sáng', 'Giờ trả / Người đón', 'Chữ ký phụ huynh'], ['GIÁO VIÊN ĐÓN – TRẢ TRẺ', 'HIỆU TRƯỞNG']],
  ['GV-004', 'Mầm non', 'Bảng theo dõi sức khỏe và tăng trưởng của trẻ', ['Lớp', 'Đợt cân đo (tháng/quý)', 'Tổng số trẻ', 'Nhân viên y tế phối hợp'], 'Chỉ số cân nặng – chiều cao', ['STT', 'Họ tên trẻ', 'Ngày sinh', 'Cân nặng (kg)', 'Chiều cao (cm)', 'Kênh tăng trưởng / Đánh giá'], ['Y TẾ TRƯỜNG HỌC', 'GIÁO VIÊN CHỦ NHIỆM']],
  ['GV-005', 'Mầm non', 'Thực đơn tuần và kiểm thực ba bước', ['Tuần áp dụng', 'Nhà bếp / Cơ sở', 'Mức ăn / ngày', 'Người lập thực đơn'], 'Thực đơn bán trú từ Thứ 2 – Thứ 6', ['Thứ', 'Bữa sáng', 'Bữa trưa chính', 'Món canh / Xào', 'Bữa phụ chiều', 'Kiểm thực 3 bước / Lưu mẫu'], ['NHÂN VIÊN CẤP DƯỠNG', 'HIỆU TRƯỞNG']],
  ['GV-006', 'Mầm non', 'Phiếu quan sát sự phát triển của trẻ', ['Họ tên trẻ', 'Lớp / Độ tuổi', 'Giai đoạn quan sát', 'Giáo viên quan sát'], 'Ghi nhận hành vi và kỹ năng', ['STT', 'Lĩnh vực (thể chất, nhận thức, ngôn ngữ, TC-XH)', 'Biểu hiện quan sát', 'Mức độ đạt', 'Hỗ trợ đề xuất', 'Ngày ghi'], ['GIÁO VIÊN QUAN SÁT', 'TỔ TRƯỞNG']],
  ['GV-007', 'Mầm non', 'Sổ nhật ký ăn ngủ và vệ sinh của trẻ', ['Lớp', 'Ngày theo dõi', 'Sĩ số có mặt', 'Giáo viên phụ trách'], 'Theo dõi sinh hoạt cá nhân', ['STT', 'Họ tên trẻ', 'Mức độ ăn (hết suất / ít)', 'Giấc ngủ trưa', 'Đi vệ sinh / Thay tã', 'Trao đổi với gia đình'], ['GIÁO VIÊN LỚP', 'PHỤ HUYNH XÁC NHẬN']],
  ['GV-008', 'Mầm non', 'Phiếu đánh giá trẻ cuối chủ đề', ['Lớp', 'Tên chủ đề', 'Thời gian đánh giá', 'Giáo viên đánh giá'], 'Kết quả đạt mục tiêu chủ đề', ['STT', 'Họ tên trẻ', 'Nhận thức & Ngôn ngữ', 'Thể chất & Vận động', 'Tình cảm & Nghệ thuật', 'Nhận xét chung'], ['GIÁO VIÊN LỚP', 'BAN GIÁM HIỆU']],
  ['GV-009', 'Mầm non', 'Bảng kiểm đồ dùng đồ chơi và an toàn lớp học', ['Lớp / Phòng chức năng', 'Tháng kiểm tra', 'Người kiểm tra', 'Tình trạng chung'], 'Danh mục rà soát an toàn', ['STT', 'Hạng mục / Thiết bị đồ chơi', 'Số lượng', 'Độ an toàn / Vệ sinh', 'Hư hỏng cần xử lý', 'Thời hạn khắc phục'], ['GIÁO VIÊN PHỤ TRÁCH', 'HIỆU TRƯỞNG']],
  ['GV-010', 'Mầm non', 'Sổ trao đổi giữa nhà trẻ và phụ huynh', ['Họ tên trẻ', 'Lớp', 'Số điện thoại phụ huynh', 'Học kỳ / Năm học'], 'Nội dung thông tin hai chiều', ['Ngày', 'Thông tin từ giáo viên', 'Phản hồi phụ huynh', 'Dặn dò sức khỏe / dị ứng', 'Chữ ký GV', 'Chữ ký PH'], ['GIÁO VIÊN', 'PHỤ HUYNH']],
  ['GV-011', 'Mầm non', 'Phiếu bàn giao trẻ cuối ngày cho người đón', ['Lớp', 'Ngày bàn giao', 'Giáo viên ca chiều', 'Số trẻ đón muộn'], 'Xác nhận người đón thay / đón muộn', ['STT', 'Họ tên trẻ', 'Người đón (quan hệ)', 'CCCD / Xác minh', 'Giờ bàn giao', 'Chữ ký nhận trẻ'], ['GIÁO VIÊN BÀN GIAO', 'NGƯỜI ĐÓN TRẺ']],
  ['GV-012', 'Mầm non', 'Biên bản xử lý tình huống sơ cấp cứu ở trẻ', ['Họ tên trẻ / Lớp', 'Thời điểm xảy ra', 'Địa điểm', 'Người xử trí ban đầu'], 'Diễn biến và xử trí an toàn', ['STT', 'Mốc giờ', 'Diễn biến sự cố', 'Biện pháp sơ cấp cứu', 'Thông báo phụ huynh / y tế', 'Kết quả hiện tại'], ['NGƯỜI LẬP BIÊN BẢN', 'Y TẾ TRƯỜNG', 'HIỆU TRƯỞNG']],
  ['GV-013', 'Mầm non', 'Phiếu tổ chức hoạt động ngoại khóa mầm non', ['Tên hoạt động', 'Địa điểm / Ngày tổ chức', 'Lớp tham gia / Sĩ số', 'Trưởng đoàn'], 'Phân công nhân sự và an toàn', ['STT', 'Mốc thời gian', 'Nội dung hoạt động', 'Giáo viên phụ trách', 'Số trẻ quản lý', 'Vật tư / Túi y tế'], ['TRƯỞNG ĐOÀN', 'HIỆU TRƯỞNG']],
  ['GV-014', 'Mầm non', 'Bảng tổng hợp chế độ dị ứng thực phẩm của trẻ', ['Lớp', 'Học kỳ / Năm học', 'Giáo viên chủ nhiệm', 'Bếp trưởng tiếp nhận'], 'Danh sách trẻ cần thực đơn riêng', ['STT', 'Họ tên trẻ', 'Tác nhân dị ứng', 'Biểu hiện cảnh báo', 'Món ăn thay thế', 'Biện pháp xử trí'], ['GIÁO VIÊN CHỦ NHIỆM', 'BỘ PHẬN CẤP DƯỠNG', 'HIỆU TRƯỞNG']],
  ['GV-015', 'Mầm non', 'Hồ sơ bàn giao trẻ mẫu giáo 5 tuổi lên lớp 1', ['Lớp mẫu giáo 5 tuổi', 'Năm học', 'Trường tiểu học dự kiến', 'Giáo viên bàn giao'], 'Mức độ sẵn sàng vào lớp 1', ['STT', 'Họ tên trẻ', 'Ngày sinh', 'Thể lực & Tự phục vụ', 'Ngôn ngữ & Giao tiếp', 'Ghi chú hỗ trợ'], ['GIÁO VIÊN MẦM NON', 'HIỆU TRƯỞNG']],

  // === TIỂU HỌC: GV-016 .. GV-029 (14 mẫu) ===
  ['GV-016', 'Tiểu học', 'Kế hoạch dạy học các môn học và hoạt động lớp', ['Khối lớp', 'Năm học', 'Giáo viên xây dựng', 'Bộ sách giáo khoa'], 'Phân phối chương trình theo tuần', ['Tuần', 'Môn học / Hoạt động', 'Tên bài học / Chủ đề', 'Số tiết', 'Đồ dùng dạy học', 'Điều chỉnh / Tích hợp'], ['GIÁO VIÊN', 'TỔ TRƯỞNG CHUYÊN MÔN']],
  ['GV-017', 'Tiểu học', 'Kế hoạch bài dạy tiểu học theo định hướng năng lực', ['Môn học / Lớp', 'Tên bài học', 'Thời lượng (phút)', 'Ngày dạy'], 'Chuỗi hoạt động học tập', ['STT', 'Hoạt động (Khởi động/Khám phá/Luyện tập/Vận dụng)', 'Mục tiêu năng lực', 'Cách thức tổ chức', 'Sản phẩm học sinh', 'Đánh giá thường xuyên'], ['GIÁO VIÊN SOẠN', 'TỔ TRƯỞNG']],
  ['GV-018', 'Tiểu học', 'Bảng theo dõi đánh giá thường xuyên học sinh tiểu học', ['Lớp', 'Môn học', 'Tháng / Học kỳ', 'Giáo viên bộ môn'], 'Theo dõi mức đạt và nhận xét', ['STT', 'Họ tên học sinh', 'Hoàn thành tốt (T)', 'Hoàn thành (H)', 'Chưa hoàn thành (C)', 'Nhận xét tiến bộ'], ['GIÁO VIÊN BỘ MÔN', 'GIÁO VIÊN CHỦ NHIỆM']],
  ['GV-019', 'Tiểu học', 'Phiếu rèn chữ viết và vở sạch chữ đẹp', ['Lớp', 'Tháng chấm vở', 'Số học sinh kiểm tra', 'Giáo viên chủ nhiệm'], 'Kết quả chấm vở và chữ viết', ['STT', 'Họ tên học sinh', 'Trình bày sạch đẹp', 'Độ đúng chính tả', 'Nét chữ / Tốc độ viết', 'Xếp loại / Góp ý'], ['GIÁO VIÊN CHỦ NHIỆM', 'TỔ TRƯỞNG']],
  ['GV-020', 'Tiểu học', 'Bảng theo dõi phẩm chất và năng lực tiểu học', ['Lớp', 'Học kỳ / Năm học', 'Giáo viên chủ nhiệm', 'Tổng sĩ số'], 'Tổng hợp 5 phẩm chất – 3 nhóm năng lực', ['STT', 'Họ tên học sinh', 'Yêu nước / Nhân ái / Chăm chỉ', 'Trung thực / Trách nhiệm', 'Tự chủ / Giao tiếp / GQVĐ', 'Nhận xét tổng hợp'], ['GIÁO VIÊN CHỦ NHIỆM', 'HIỆU TRƯỞNG']],
  ['GV-021', 'Tiểu học', 'Kế hoạch phụ đạo học sinh chưa hoàn thành bài học', ['Lớp / Môn học', 'Tháng / Học kỳ', 'Giáo viên phụ đạo', 'Thời gian hỗ trợ'], 'Danh sách và tiến bộ học sinh', ['STT', 'Họ tên học sinh', 'Nội dung còn hổng', 'Biện pháp hỗ trợ', 'Kết quả sau phụ đạo', 'Ngày đánh giá lại'], ['GIÁO VIÊN PHỤ ĐẠO', 'TỔ TRƯỞNG']],
  ['GV-022', 'Tiểu học', 'Bảng điểm kiểm tra định kỳ môn học tiểu học', ['Lớp', 'Môn học', 'Kỳ kiểm tra (GK1/CK1/GK2/CK2)', 'Ngày thi'], 'Bảng điểm và thống kê', ['STT', 'Họ tên học sinh', 'Điểm kiểm tra (10)', 'Mức đạt', 'Nhận xét bài làm', 'Xếp loại môn'], ['GIÁO VIÊN CHẤM', 'HIỆU TRƯỞNG']],
  ['GV-023', 'Tiểu học', 'Sổ chủ nhiệm lớp tiểu học', ['Lớp / Năm học', 'Giáo viên chủ nhiệm', 'Sĩ số (Nam / Nữ)', 'Ban đại diện CMHS'], 'Ghi chép nền nếp hàng tuần', ['Tuần', 'Chuyên cần / Đi học muộn', 'Nề nếp học tập & vệ sinh', 'Học sinh cần lưu ý', 'Hoạt động Sao / Đội', 'Liên hệ phụ huynh'], ['GIÁO VIÊN CHỦ NHIỆM', 'BAN GIÁM HIỆU']],
  ['GV-024', 'Tiểu học', 'Phiếu liên lạc phụ huynh học sinh tiểu học', ['Họ tên học sinh', 'Lớp', 'Tháng / Tuần thông báo', 'Giáo viên chủ nhiệm'], 'Thông tin học tập và rèn luyện', ['Môn / Lĩnh vực', 'Kết quả nổi bật', 'Nội dung cần rèn thêm', 'Kế hoạch phối hợp', 'Ý kiến phụ huynh', 'Xác nhận'], ['GIÁO VIÊN CHỦ NHIỆM', 'PHỤ HUYNH']],
  ['GV-025', 'Tiểu học', 'Bảng theo dõi hoạt động đọc sách thư viện lớp', ['Lớp', 'Tháng', 'Thủ thư / Giáo viên', 'Tổng đầu sách góc đọc'], 'Nhật ký mượn và chia sẻ sách', ['STT', 'Họ tên học sinh', 'Tên sách đã đọc', 'Ngày mượn / Trả', 'Tóm tắt / Cảm nhận', 'Mức tích cực'], ['GIÁO VIÊN LỚP', 'CÁN BỘ THƯ VIỆN']],
  ['GV-026', 'Tiểu học', 'Phiếu đánh giá bài tập trải nghiệm STEM tiểu học', ['Lớp / Khối', 'Chủ đề STEM', 'Nhóm học sinh', 'Ngày thực hiện'], 'Tiêu chí đánh giá sản phẩm STEM', ['STT', 'Tiêu chí (Ý tưởng, Vận dụng, Sản phẩm, Hợp tác)', 'Trọng số', 'Mức đạt', 'Điểm / Nhận xét', 'Gợi ý cải tiến'], ['GIÁO VIÊN HƯỚNG DẪN', 'TỔ TRƯỞNG']],
  ['GV-027', 'Tiểu học', 'Sổ theo dõi học sinh bán trú tiểu học', ['Lớp bán trú', 'Tuần / Tháng', 'Giáo viên quản nhiệm', 'Sĩ số ăn ngủ'], 'Theo dõi ăn trưa và ngủ trưa', ['Ngày', 'Số HS ăn bán trú', 'Chất lượng suất ăn', 'Tình hình ngủ trưa', 'Học sinh đau ốm / báo PH', 'Ghi chú'], ['GIÁO VIÊN QUẢN NHIỆM', 'HIỆU TRƯỞNG']],
  ['GV-028', 'Tiểu học', 'Biên bản họp phụ huynh lớp đầu năm / cuối kỳ', ['Lớp', 'Kỳ họp / Ngày họp', 'Số phụ huynh tham dự', 'Chủ tọa cuộc họp'], 'Nội dung triển khai và ý kiến', ['STT', 'Nội dung thông báo / thảo luận', 'Ý kiến phụ huynh', 'Giải pháp thống nhất', 'Người phụ trách', 'Thời hạn'], ['THƯ KÝ CUỘC HỌP', 'GIÁO VIÊN CHỦ NHIỆM', 'TRƯỞNG BAN CMHS']],
  ['GV-029', 'Tiểu học', 'Bảng tổng hợp khen thưởng học sinh cuối năm học', ['Lớp', 'Năm học', 'Tổng sĩ số', 'Giáo viên đề xuất'], 'Danh sách đề nghị khen thưởng', ['STT', 'Họ tên học sinh', 'Danh hiệu đề xuất', 'Thành tích tiêu biểu', 'Kết quả học tập / rèn luyện', 'Ghi chú'], ['GIÁO VIÊN CHỦ NHIỆM', 'HỘI ĐỒNG THI ĐUA', 'HIỆU TRƯỞNG']],

  // === THCS: GV-030 .. GV-043 (14 mẫu) ===
  ['GV-030', 'THCS', 'Kế hoạch giáo dục của giáo viên THCS (theo môn)', ['Môn học / Khối', 'Tổ chuyên môn', 'Năm học', 'Giáo viên xây dựng'], 'Kế hoạch dạy học cả năm', ['STT', 'Bài học / Chủ đề', 'Số tiết', 'Thời điểm (Tuần)', 'Thiết bị / Học liệu', 'Địa điểm / Hình thức'], ['GIÁO VIÊN', 'TỔ TRƯỞNG CHUYÊN MÔN']],
  ['GV-031', 'THCS', 'Kế hoạch bài dạy THCS (theo định hướng phát triển năng lực)', ['Môn học / Lớp', 'Tên bài dạy', 'Số tiết / Ngày dạy', 'Giáo viên soạn'], 'Thiết kế 4 hoạt động học', ['STT', 'Tên hoạt động', 'Mục tiêu / Yêu cầu', 'Nội dung & Cách thức', 'Sản phẩm dự kiến', 'Phương án đánh giá'], ['GIÁO VIÊN BỘ MÔN', 'TỔ TRƯỞNG']],
  ['GV-032', 'THCS', 'Bảng điểm kiểm tra thường xuyên và giữa kỳ THCS', ['Lớp', 'Môn học', 'Học kỳ / Năm học', 'Giáo viên bộ môn'], 'Sổ theo dõi điểm môn học', ['STT', 'Họ tên học sinh', 'ĐĐGtx 1', 'ĐĐGtx 2', 'ĐĐGtx 3', 'ĐĐGgk', 'ĐĐGck', 'TBmhk'], ['GIÁO VIÊN BỘ MÔN', 'BAN GIÁM HIỆU']],
  ['GV-033', 'THCS', 'Phiếu đánh giá thực hành thí nghiệm THCS', ['Lớp / Nhóm', 'Tên bài thí nghiệm', 'Môn (KHTN / Vật lý / Hóa / Sinh)', 'Ngày thực hành'], 'Chấm điểm kỹ năng thí nghiệm', ['STT', 'Tiêu chí thao tác & an toàn', 'Điểm tối đa', 'Điểm đạt', 'Lỗi cần lưu ý', 'Kết luận'], ['GIÁO VIÊN BỘ MÔN', 'CÁN BỘ PHÒNG THÍ NGHIỆM']],
  ['GV-034', 'THCS', 'Kế hoạch bồi dưỡng học sinh giỏi THCS', ['Môn bồi dưỡng', 'Khối lớp', 'Năm học', 'Giáo viên phụ trách'], 'Lộ trình ôn luyện chuyên đề', ['STT', 'Chuyên đề nâng cao', 'Số buổi', 'Tài liệu / Bộ đề', 'Mốc kiểm tra thử', 'Đánh giá tiến bộ'], ['GIÁO VIÊN BỒI DƯỠNG', 'HIỆU TRƯỞNG']],
  ['GV-035', 'THCS', 'Biên bản sinh hoạt tổ chuyên môn theo nghiên cứu bài học', ['Tổ chuyên môn', 'Thời gian / Địa điểm', 'Bài học minh họa', 'Chủ trì cuộc họp'], 'Phân tích giờ dạy và điều chỉnh', ['STT', 'Nội dung quan sát học sinh', 'Khó khăn học sinh gặp phải', 'Nguyên nhân dự kiến', 'Biện pháp cải tiến bài dạy', 'Người thực hiện'], ['THƯ KÝ TỔ', 'TỔ TRƯỞNG CHUYÊN MÔN']],
  ['GV-036', 'THCS', 'Phiếu theo dõi chuyên cần và thi đua tuần THCS', ['Lớp', 'Tuần học', 'Cờ đỏ / Lớp trưởng', 'Giáo viên chủ nhiệm'], 'Thống kê điểm thi đua tuần', ['Thứ', 'Sĩ số / Nghỉ có phép / Không phép', 'Đi trễ / Vi phạm đồng phục', 'Điểm giờ học tốt', 'Vệ sinh / Trực nhật', 'Tổng điểm ngày'], ['LỚP TRƯỞNG', 'GIÁO VIÊN CHỦ NHIỆM']],
  ['GV-037', 'THCS', 'Phiếu tư vấn tâm lý và hỗ trợ học đường THCS', ['Mã hồ sơ / Khối lớp', 'Ngày tư vấn', 'Chuyên viên / GV tư vấn', 'Hình thức tiếp nhận'], 'Ghi nhận hỗ trợ tâm lý bảo mật', ['STT', 'Vấn đề cần hỗ trợ (ẩn danh)', 'Mức độ ưu tiên', 'Hướng can thiệp / đồng hành', 'Lịch theo dõi tiếp theo', 'Ghi chú'], ['CHUYÊN VIÊN TƯ VẤN', 'HIỆU TRƯỞNG']],
  ['GV-038', 'THCS', 'Báo cáo đánh giá dự án học tập tích hợp THCS', ['Tên dự án', 'Lớp / Nhóm thực hiện', 'Các môn tích hợp', 'Ngày báo cáo'], 'Kết quả đánh giá dự án', ['STT', 'Hạng mục (Kế hoạch, Sản phẩm, Báo cáo, Phối hợp)', 'Trọng số', 'Điểm nhóm', 'Điểm cá nhân', 'Nhận xét GV'], ['GIÁO VIÊN HƯỚNG DẪN', 'TỔ TRƯỞNG']],
  ['GV-039', 'THCS', 'Bảng tổng hợp kết quả rèn luyện học sinh THCS', ['Lớp', 'Học kỳ / Năm học', 'Giáo viên chủ nhiệm', 'Tổng sĩ số'], 'Xếp loại rèn luyện và học tập', ['STT', 'Họ tên học sinh', 'Mức Học tập', 'Mức Rèn luyện', 'Số buổi nghỉ', 'Nhận xét GVCN'], ['GIÁO VIÊN CHỦ NHIỆM', 'HIỆU TRƯỞNG']],
  ['GV-040', 'THCS', 'Kế hoạch hướng nghiệp lớp 9 và phân luồng sau THCS', ['Lớp 9', 'Năm học', 'Giáo viên chủ nhiệm', 'Sĩ số khảo sát'], 'Nguyện vọng học tiếp của học sinh', ['STT', 'Họ tên học sinh', 'Nguyện vọng 1 (THPT công lập)', 'Nguyện vọng 2 (Tư thục / GDTX)', 'Học nghề / Khác', 'Tư vấn GVCN'], ['GIÁO VIÊN CHỦ NHIỆM', 'BAN TƯ VẤN HƯỚNG NGHIỆP']],
  ['GV-041', 'THCS', 'Biên bản xử lý vi phạm nội quy học sinh THCS', ['Họ tên học sinh / Lớp', 'Ngày lập biên bản', 'Người chứng kiến', 'Giáo viên chủ nhiệm'], 'Xác minh sự việc và giáo dục', ['STT', 'Nội dung sự việc', 'Thời gian / Địa điểm', 'Cam kết sửa đổi của HS', 'Ý kiến phối hợp PH', 'Thời hạn theo dõi'], ['HỌC SINH / PHỤ HUYNH', 'GIÁO VIÊN CHỦ NHIỆM', 'HIỆU TRƯỞNG']],
  ['GV-042', 'THCS', 'Phiếu kiểm tra hồ sơ giáo viên định kỳ THCS', ['Họ tên giáo viên', 'Tổ chuyên môn', 'Đợt kiểm tra', 'Người kiểm tra'], 'Danh mục hồ sơ kiểm tra', ['STT', 'Loại hồ sơ (Kế hoạch, Giáo án, Sổ điểm, Sổ CN)', 'Đủ / Thiếu', 'Chất lượng chuyên môn', 'Góp ý hoàn thiện', 'Hạn khắc phục'], ['NGƯỜI KIỂM TRA', 'HIỆU TRƯỞNG']],
  ['GV-043', 'THCS', 'Bảng tổng hợp chất lượng bộ môn THCS theo học kỳ', ['Tổ chuyên môn / Môn', 'Học kỳ / Năm học', 'Số lớp phụ trách', 'Giáo viên báo cáo'], 'Thống kê phổ điểm lớp', ['Lớp', 'Sĩ số', 'Tốt (%)', 'Khá (%)', 'Đạt (%)', 'Chưa đạt (%)', 'Nguyên nhân / Giải pháp'], ['GIÁO VIÊN BÁO CÁO', 'TỔ TRƯỞNG', 'HIỆU TRƯỞNG']],

  // === THPT: GV-044 .. GV-057 (14 mẫu) ===
  ['GV-044', 'THPT', 'Kế hoạch dạy học môn học và chuyên đề học tập THPT', ['Môn học / Khối lớp', 'Năm học', 'Tổ chuyên môn', 'Giáo viên xây dựng'], 'Phân phối bài học và chuyên đề', ['STT', 'Nội dung / Chuyên đề', 'Số tiết bắt buộc', 'Số tiết chuyên đề', 'Thiết bị / Học liệu', 'Kiểm tra / Đánh giá'], ['GIÁO VIÊN', 'TỔ TRƯỞNG CHUYÊN MÔN']],
  ['GV-045', 'THPT', 'Bản đặc tả đề kiểm tra định kỳ THPT', ['Môn học / Khối', 'Kỳ kiểm tra', 'Thời gian làm bài', 'Tổ chuyên môn'], 'Đặc tả mức độ đánh giá theo đơn vị kiến thức', ['STT', 'Nội dung / Đơn vị kiến thức', 'Yêu cầu cần đạt', 'Số câu Nhận biết', 'Số câu Thông hiểu', 'Số câu Vận dụng / VDC'], ['GIÁO VIÊN RA ĐỀ', 'TỔ TRƯỞNG DUYỆT']],
  ['GV-046', 'THPT', 'Bảng đăng ký tổ hợp môn lựa chọn của học sinh THPT', ['Lớp / Khối 10', 'Năm học', 'Giáo viên chủ nhiệm', 'Hạn nộp'], 'Danh sách lựa chọn tổ hợp môn', ['STT', 'Họ tên học sinh', 'Nhóm môn bắt buộc', '4 môn lựa chọn', 'Chuyên đề học tập', 'Chữ ký PH xác nhận'], ['GIÁO VIÊN CHỦ NHIỆM', 'PHÒNG ĐÀO TẠO / BGH']],
  ['GV-047', 'THPT', 'Kế hoạch ôn tập thi tốt nghiệp THPT', ['Môn thi', 'Khối 12 / Lớp', 'Năm học', 'Giáo viên phụ trách'], 'Lộ trình ôn tập theo giai đoạn', ['Giai đoạn / Tuần', 'Nội dung trọng tâm', 'Số tiết ôn', 'Đề thi thử áp dụng', 'Mục tiêu điểm số', 'Ghi chú học sinh yếu'], ['GIÁO VIÊN ÔN TẬP', 'HIỆU TRƯỞNG']],
  ['GV-048', 'THPT', 'Bảng phân tích kết quả thi thử tốt nghiệp THPT', ['Kỳ thi thử đợt', 'Môn / Tổ hợp', 'Tổng số thí sinh', 'Ngày công bố'], 'Thống kê phổ điểm và câu sai nhiều', ['Lớp / Nhóm', 'Sĩ số', 'Điểm TB', 'Tỷ lệ >= 5,0 (%)', 'Tỷ lệ >= 8,0 (%)', 'Chuyên đề cần củng cố'], ['TỔ TRƯỞNG CHUYÊN MÔN', 'HIỆU TRƯỞNG']],
  ['GV-049', 'THPT', 'Phiếu hướng dẫn nghiên cứu khoa học kỹ thuật học sinh THPT', ['Tên đề tài', 'Lĩnh vực KHKT', 'Nhóm học sinh thực hiện', 'Giáo viên hướng dẫn'], 'Tiến độ nghiên cứu đề tài', ['STT', 'Mốc thời gian', 'Công việc / Thí nghiệm thực hiện', 'Kết quả đạt được', 'Nhận xét GV hướng dẫn', 'Xác nhận'], ['HỌC SINH NGHIÊN CỨU', 'GIÁO VIÊN HƯỚNG DẪN']],
  ['GV-050', 'THPT', 'Phiếu chấm báo cáo đề tài khoa học kỹ thuật THPT', ['Mã đề tài', 'Lĩnh vực', 'Giám khảo chấm', 'Ngày chấm'], 'Tiêu chí đánh giá KHKT', ['STT', 'Tiêu chí (Câu hỏi NC, Phương pháp, Thực nghiệm, Poster)', 'Điểm tối đa', 'Điểm chấm', 'Câu hỏi phản biện', 'Nhận xét'], ['GIÁM KHẢO', 'TRƯỞNG BAN GIÁM KHẢO']],
  ['GV-051', 'THPT', 'Bảng tổng hợp nguyện vọng xét tuyển đại học học sinh lớp 12', ['Lớp 12', 'Năm tuyển sinh', 'Giáo viên chủ nhiệm', 'Ngày cập nhật'], 'Theo dõi định hướng xét tuyển', ['STT', 'Họ tên học sinh', 'Khối / Tổ hợp xét tuyển', 'Ngành dự kiến', 'Phương thức xét tuyển', 'Tư vấn hỗ trợ'], ['GIÁO VIÊN CHỦ NHIỆM', 'BAN HƯỚNG NGHIỆP']],
  ['GV-052', 'THPT', 'Phiếu đánh giá hoạt động trải nghiệm hướng nghiệp THPT', ['Lớp', 'Chủ đề trải nghiệm', 'Tháng / Học kỳ', 'Giáo viên phụ trách'], 'Đánh giá mức đạt yêu cầu', ['STT', 'Họ tên học sinh', 'Tham gia nhiệm vụ', 'Sản phẩm / Báo cáo', 'Tự đánh giá', 'Xếp loại (Đạt / Chưa đạt)'], ['GIÁO VIÊN PHỤ TRÁCH', 'TỔ TRƯỞNG']],
  ['GV-053', 'THPT', 'Sổ theo dõi thi đua câu lạc bộ học sinh THPT', ['Tên câu lạc bộ', 'Học kỳ / Năm học', 'Giáo viên cố vấn', 'Chủ nhiệm CLB'], 'Nhật ký sinh hoạt và thành tích', ['Ngày', 'Nội dung sinh hoạt / sự kiện', 'Số thành viên tham gia', 'Kết quả / Sản phẩm', 'Đề xuất hỗ trợ', 'Chữ ký cố vấn'], ['CHỦ NHIỆM CLB', 'GIÁO VIÊN CỐ VẤN', 'ĐOÀN TRƯỜNG']],
  ['GV-054', 'THPT', 'Biên bản coi thi kiểm tra tập trung THPT', ['Phòng thi số', 'Môn thi / Thời gian', 'Giám thị 1 / Giám thị 2', 'Ngày thi'], 'Nhật ký phòng thi', ['STT', 'Nội dung (Nhận đề, Mở bì, Thu bài)', 'Thời điểm', 'Số lượng bài thi / giấy nháp', 'Thí sinh vắng / vi phạm', 'Xác nhận'], ['GIÁM THỊ 1', 'GIÁM THỊ 2', 'CHỦ TỊCH HỘI ĐỒNG THI']],
  ['GV-055', 'THPT', 'Phiếu kiểm tra máy tính và học liệu phòng thi THPT', ['Phòng thi / Ngày thi', 'Môn thi', 'Cán bộ kiểm tra', 'Số lượng thí sinh'], 'Rà soát danh mục vật dụng cho phép', ['STT', 'Hạng mục kiểm tra', 'Quy định', 'Thực tế ghi nhận', 'Biện pháp xử lý', 'Ghi chú'], ['CÁN BỘ COI THI', 'TRƯỞNG ĐIỂM THI']],
  ['GV-056', 'THPT', 'Báo cáo kết quả phúc khảo bài kiểm tra THPT', ['Môn phúc khảo', 'Kỳ thi', 'Số lượng đơn phúc khảo', 'Ngày hoàn tất'], 'So sánh điểm trước và sau phúc khảo', ['STT', 'SBD / Mã phách', 'Điểm cũ', 'Điểm phúc khảo', 'Chênh lệch', 'Lý do điều chỉnh'], ['CÁN BỘ CHẤM PHÚC KHẢO', 'HIỆU TRƯỞNG']],
  ['GV-057', 'THPT', 'Kế hoạch phụ đạo và nâng cao cuối năm lớp 10–11–12', ['Môn học / Khối', 'Thời gian thực hiện', 'Số lớp / Số học sinh', 'Giáo viên phụ trách'], 'Phân công lịch dạy phụ đạo', ['STT', 'Nhóm học sinh', 'Nội dung kiến thức', 'Buổi / Giờ học', 'Giáo viên dạy', 'Mục tiêu đầu ra'], ['TỔ TRƯỞNG CHUYÊN MÔN', 'HIỆU TRƯỞNG']],

  // === GIÁO DỤC NGHỀ NGHIỆP: GV-058 .. GV-068 (11 mẫu) ===
  ['GV-058', 'Nghề nghiệp', 'Chương trình mô-đun đào tạo nghề', ['Tên nghề / Trình độ', 'Mã mô-đun / Thời lượng', 'Khoa / Xưởng quản lý', 'Giáo viên biên soạn'], 'Phân bổ bài học lý thuyết – thực hành', ['STT', 'Tên bài trong mô-đun', 'Lý thuyết (giờ)', 'Thực hành (giờ)', 'Kiểm tra (giờ)', 'Thiết bị / Vật tư'], ['GIÁO VIÊN BIÊN SOẠN', 'TRƯỞNG KHOA']],
  ['GV-059', 'Nghề nghiệp', 'Giáo án tích hợp lý thuyết và thực hành nghề', ['Tên mô-đun / Bài dạy', 'Lớp / Xưởng thực hành', 'Thời lượng (giờ)', 'Giáo viên hướng dẫn'], 'Trình tự thực hiện kỹ năng nghề', ['STT', 'Bước công việc', 'Trình tự thao tác chuẩn', 'Sai hỏng thường gặp', 'Biện pháp phòng ngừa', 'An toàn lao động'], ['GIÁO VIÊN GIẢNG DẠY', 'TỔ TRƯỞNG']],
  ['GV-060', 'Nghề nghiệp', 'Bảng kiểm an toàn lao động xưởng thực hành nghề', ['Tên xưởng / Phòng lab', 'Ngày / Ca thực hành', 'Lớp học', 'Giáo viên trực xưởng'], 'Rà soát trang thiết bị và bảo hộ', ['STT', 'Hạng mục / Máy móc / PPE', 'Số lượng', 'Tình trạng hoạt động', 'Yêu cầu an toàn', 'Xử lý sự cố'], ['GIÁO VIÊN TRỰC XƯỞNG', 'TRƯỞNG KHOA']],
  ['GV-061', 'Nghề nghiệp', 'Phiếu hướng dẫn quy trình thao tác chuẩn (SOP) thực hành', ['Tên kỹ năng / Công việc', 'Mã SOP', 'Dụng cụ / Nguyên vật liệu', 'Thời gian định mức'], 'Các bước thực hiện chuẩn', ['Bước', 'Mô tả thao tác', 'Thông số kỹ thuật chuẩn', 'Điểm kiểm tra chất lượng', 'Lưu ý an toàn', 'Minh họa / Ghi chú'], ['GIÁO VIÊN HƯỚNG DẪN', 'TRƯỞNG BỘ MÔN']],
  ['GV-062', 'Nghề nghiệp', 'Phiếu đề xuất và cấp phát vật tư tiêu hao thực hành', ['Khoa / Xưởng', 'Tên mô-đun / Lớp', 'Ngày đề xuất / Ngày sử dụng', 'Số học viên'], 'Danh mục vật tư thực hành', ['STT', 'Tên vật tư / Phôi / Linh kiện', 'Quy cách', 'Đơn vị', 'SL đề xuất', 'SL thực lĩnh / Hoàn trả'], ['GIÁO VIÊN ĐỀ XUẤT', 'THỦ KHO VẬT TƯ', 'TRƯỞNG KHOA']],
  ['GV-063', 'Nghề nghiệp', 'Phiếu chấm thi tay nghề / thực hành mô-đun', ['Họ tên học viên / Mã HV', 'Nghề / Mô-đun thi', 'Đề thi số', 'Ngày thi'], 'Tiêu chí đánh giá sản phẩm và thao tác', ['STT', 'Tiêu chí (Chuẩn bị, Kỹ thuật, Chất lượng SP, An toàn, Thời gian)', 'Điểm tối đa', 'Điểm đạt', 'Lỗi trừ điểm', 'Ghi chú'], ['GIÁM KHẢO 1', 'GIÁM KHẢO 2', 'HỌC VIÊN']],
  ['GV-064', 'Nghề nghiệp', 'Sổ nhật ký thực tập doanh nghiệp học viên nghề', ['Họ tên học viên / Lớp', 'Doanh nghiệp tiếp nhận', 'Người hướng dẫn tại DN', 'Thời gian thực tập'], 'Nhật ký công việc theo tuần', ['Tuần', 'Công việc / Máy móc thực tế', 'Kỹ năng đạt được', 'Khó khăn gặp phải', 'Nhận xét của DN', 'Xác nhận'], ['HỌC VIÊN', 'CÁN BỘ HƯỚNG DẪN DN', 'GIÁO VIÊN']],
  ['GV-065', 'Nghề nghiệp', 'Phiếu đánh giá thực tập tốt nghiệp tại doanh nghiệp', ['Họ tên học viên', 'Vị trí thực tập', 'Doanh nghiệp / Xưởng', 'Kỳ đánh giá'], 'Đánh giá năng lực làm việc thực tế', ['STT', 'Tiêu chí (Kỷ luật, Tay nghề, Hợp tác, An toàn, Sáng kiến)', 'Thang điểm', 'Điểm đánh giá', 'Nhận xét cụ thể', 'Đề xuất tuyển dụng'], ['NGƯỜI ĐÁNH GIÁ DN', 'TRƯỜNG / KHOA']],
  ['GV-066', 'Nghề nghiệp', 'Sổ theo dõi bảo trì và sửa chữa máy móc dạy nghề', ['Tên thiết bị / Mã máy', 'Xưởng quản lý', 'Năm đưa vào sử dụng', 'Cán bộ phụ trách'], 'Lịch sử bảo dưỡng định kỳ', ['Ngày', 'Nội dung kiểm tra / bảo dưỡng', 'Linh kiện thay thế', 'Chi phí / Chứng từ', 'Tình trạng sau sửa', 'Người thực hiện'], ['KỸ THUẬT VIÊN', 'TRƯỞNG XƯỞNG']],
  ['GV-067', 'Nghề nghiệp', 'Biên bản hội đồng công nhận tốt nghiệp khóa nghề', ['Khóa / Lớp nghề', 'Hệ đào tạo (Sơ cấp/Trung cấp/CĐ)', 'Ngày họp hội đồng', 'Tổng số học viên'], 'Kết quả xét tốt nghiệp', ['STT', 'Họ tên học viên', 'Ngày sinh', 'Điểm TB tích lũy', 'Điểm thi tốt nghiệp', 'Kết quả / Xếp loại'], ['THƯ KÝ HỘI ĐỒNG', 'CHỦ TỊCH HỘI ĐỒNG', 'HIỆU TRƯỞNG']],
  ['GV-068', 'Nghề nghiệp', 'Phiếu khảo sát tỷ lệ có việc làm sau tốt nghiệp nghề', ['Ngành / Nghề đào tạo', 'Khóa tốt nghiệp', 'Thời điểm khảo sát (6/12 tháng)', 'Người tổng hợp'], 'Tổng hợp tình trạng việc làm', ['STT', 'Nhóm khảo sát', 'Số lượng phản hồi', 'Đúng ngành (%)', 'Trái ngành / Tự KD (%)', 'Thu nhập TB / Góp ý DN'], ['CÁN BỘ KHẢO SÁT', 'PHÒNG ĐÀO TẠO']],

  // === CAO ĐẲNG - ĐẠI HỌC: GV-069 .. GV-088 (20 mẫu) ===
  ['GV-069', 'Cao đẳng - Đại học', 'Đề xuất mở mới hoặc cập nhật học phần', ['Tên học phần đề xuất', 'Mã dự kiến / Số tín chỉ', 'Khoa / Bộ môn đề xuất', 'Năm học áp dụng'], 'Cấu trúc và lý do cập nhật', ['STT', 'Hạng mục cập nhật', 'Nội dung hiện hành', 'Nội dung đề xuất mới', 'Căn cứ thực tiễn / CLO', 'Ghi chú'], ['GIẢNG VIÊN ĐỀ XUẤT', 'TRƯỞNG BỘ MÔN', 'PHÒNG ĐÀO TẠO']],
  ['GV-070', 'Cao đẳng - Đại học', 'Phiếu đăng ký đề tài khóa luận / đồ án tốt nghiệp', ['Họ tên sinh viên / MSSV', 'Ngành / Lớp', 'Tên đề tài đăng ký', 'Giảng viên hướng dẫn dự kiến'], 'Kế hoạch thực hiện khóa luận', ['STT', 'Nội dung / Chương mục dự kiến', 'Mục tiêu đầu ra', 'Thời hạn hoàn thành', 'Ghi chú GVHD'], ['SINH VIÊN ĐĂNG KÝ', 'GIẢNG VIÊN HƯỚNG DẪN', 'TRƯỞNG BỘ MÔN']],
  ['GV-071', 'Cao đẳng - Đại học', 'Nhật ký gặp gỡ và hướng dẫn đồ án / khóa luận', ['Họ tên SV / MSSV', 'Tên đề tài', 'Giảng viên hướng dẫn', 'Học kỳ thực hiện'], 'Tiến độ hướng dẫn từng tuần', ['Buổi / Ngày', 'Nội dung sinh viên đã làm', 'Góp ý chỉnh sửa của GVHD', 'Nhiệm vụ buổi kế tiếp', 'Ký SV', 'Ký GVHD'], ['SINH VIÊN', 'GIẢNG VIÊN HƯỚNG DẪN']],
  ['GV-072', 'Cao đẳng - Đại học', 'Phiếu nhận xét phản biện khóa luận / đồ án tốt nghiệp', ['Tên đề tài', 'Họ tên SV / MSSV', 'Giảng viên phản biện', 'Ngày phản biện'], 'Đánh giá chất lượng khóa luận', ['STT', 'Tiêu chí (Tính mới, Cơ sở lý thuyết, Phương pháp, Kết quả, Hình thức)', 'Trọng số', 'Điểm chấm', 'Nhận xét chi tiết'], ['GIẢNG VIÊN PHẢN BIỆN', 'TRƯỞNG KHOA']],
  ['GV-073', 'Cao đẳng - Đại học', 'Biên bản bảo vệ khóa luận / đồ án trước hội đồng', ['Tên đề tài', 'Họ tên SV / MSSV', 'Hội đồng số / Ngày bảo vệ', 'Chủ tịch hội đồng'], 'Tổng hợp điểm hội đồng', ['STT', 'Thành viên hội đồng', 'Vai trò', 'Điểm đánh giá (10)', 'Câu hỏi / Kết luận', 'Chữ ký'], ['THƯ KÝ HỘI ĐỒNG', 'CHỦ TỊCH HỘI ĐỒNG', 'PHÒNG ĐÀO TẠO']],
  ['GV-074', 'Cao đẳng - Đại học', 'Kế hoạch hướng dẫn thực tập chuyên ngành / tốt nghiệp', ['Đợt thực tập', 'Học phần / Số tín chỉ', 'Khoa quản lý', 'Tổng số sinh viên'], 'Phân công đơn vị và giảng viên', ['STT', 'Đơn vị thực tập', 'SL sinh viên', 'Giảng viên phụ trách', 'Mốc báo cáo giữa kỳ', 'Ngày nộp báo cáo cuối'], ['TRƯỞNG BỘ MÔN', 'TRƯỞNG KHOA']],
  ['GV-075', 'Cao đẳng - Đại học', 'Phiếu chấm báo cáo thực tập tốt nghiệp đại học', ['Họ tên SV / MSSV', 'Đơn vị thực tập', 'Giảng viên chấm', 'Ngày đánh giá'], 'Cấu trúc chấm điểm thực tập', ['STT', 'Thành phần (Nhật ký, Đánh giá DN, Báo cáo, Vấn đáp)', 'Trọng số (%)', 'Điểm chấm', 'Nhận xét'], ['GIẢNG VIÊN CHẤM', 'TRƯỞNG BỘ MÔN']],
  ['GV-076', 'Cao đẳng - Đại học', 'Bảng phân công giảng dạy học kỳ của bộ môn', ['Bộ môn / Khoa', 'Học kỳ / Năm học', 'Ngày lập bảng', 'Tổng giờ chuẩn'], 'Chi tiết phân công giảng viên', ['STT', 'Họ tên giảng viên', 'Học phần / Mã HP', 'Số lớp / Sĩ số', 'Số tiết quy đổi', 'Ghi chú / LMS'], ['TRƯỞNG BỘ MÔN', 'TRƯỞNG KHOA', 'PHÒNG ĐÀO TẠO']],
  ['GV-077', 'Cao đẳng - Đại học', 'Bảng kê khai khối lượng giờ giảng và NCKH cuối năm', ['Họ tên giảng viên', 'Khoa / Bộ môn', 'Năm học', 'Định mức chuẩn'], 'Tổng hợp giờ chuẩn thực hiện', ['STT', 'Hạng mục (Giảng dạy, Hướng dẫn KLTN, NCKH, Phục vụ CĐ)', 'Định mức', 'Thực hiện', 'Vượt / Thiếu giờ', 'Minh chứng'], ['GIẢNG VIÊN KÊ KHAI', 'TRƯỞNG BỘ MÔN', 'PHÒNG TỔ CHỨC – ĐÀO TẠO']],
  ['GV-078', 'Cao đẳng - Đại học', 'Đơn đề nghị báo nghỉ và dạy bù học phần', ['Họ tên giảng viên', 'Học phần / Lớp học phần', 'Ngày nghỉ / Tiết nghỉ', 'Lý do xin nghỉ'], 'Kế hoạch dạy bù tương ứng', ['STT', 'Buổi nghỉ (Ngày/Tiết/Phòng)', 'Buổi dạy bù dự kiến', 'Phòng học bù', 'Xác nhận SV / Lớp', 'Ghi chú'], ['GIẢNG VIÊN ĐỀ NGHỊ', 'TRƯỞNG BỘ MÔN', 'PHÒNG ĐÀO TẠO']],
  ['GV-079', 'Cao đẳng - Đại học', 'Bảng điểm danh sinh viên lớp học phần', ['Học phần / Mã lớp', 'Học kỳ / Năm học', 'Giảng viên giảng dạy', 'Quy định vắng tối đa'], 'Theo dõi chuyên cần 10 buổi/giai đoạn', ['STT', 'MSSV', 'Họ tên sinh viên', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'Tổng vắng'], ['GIẢNG VIÊN GIẢNG DẠY']],
  ['GV-080', 'Cao đẳng - Đại học', 'Danh sách cấm thi / đủ điều kiện dự thi cuối kỳ', ['Học phần / Mã lớp', 'Học kỳ / Năm học', 'Giảng viên đề xuất', 'Ngày lập danh sách'], 'Xét điều kiện dự thi kết thúc học phần', ['STT', 'MSSV', 'Họ tên sinh viên', 'Tỷ lệ chuyên cần (%)', 'Điểm quá trình', 'Điều kiện (Đủ / Cấm thi)', 'Lý do'], ['GIẢNG VIÊN', 'TRƯỞNG KHOA', 'PHÒNG KHẢO THÍ']],
  ['GV-081', 'Cao đẳng - Đại học', 'Biên bản bàn giao đề thi và túi bài thi kết thúc học phần', ['Học phần / Mã HP', 'Ngày thi / Ca thi', 'Số phòng thi', 'Bên giao / Bên nhận'], 'Chi tiết bàn giao niêm phong', ['STT', 'Mã túi / Phòng thi', 'Số đề phát', 'Số bài thu được', 'Tình trạng niêm phong', 'Ghi chú'], ['BÊN GIAO', 'BÊN NHẬN', 'PHÒNG KHẢO THÍ']],
  ['GV-082', 'Cao đẳng - Đại học', 'Báo cáo tự đánh giá cải tiến chất lượng học phần (CQI)', ['Tên học phần / Mã HP', 'Học kỳ / Năm học', 'Giảng viên phụ trách', 'Chương trình đào tạo'], 'Phân tích mức đạt CLO và cải tiến', ['CLO', 'Chỉ tiêu đạt (%)', 'Thực tế đạt (%)', 'Điểm mạnh / Hạn chế', 'Hành động cải tiến kỳ sau', 'Người phụ trách'], ['GIẢNG VIÊN PHỤ TRÁCH', 'TRƯỞNG BỘ MÔN', 'BAN ĐBCL']],
  ['GV-083', 'Cao đẳng - Đại học', 'Phiếu khảo sát ý kiến sinh viên về môn học', ['Học phần', 'Học kỳ / Năm học', 'Hình thức khảo sát', 'Số lượng phản hồi'], 'Tổng hợp điểm đánh giá giảng dạy', ['STT', 'Tiêu chí khảo sát', 'Mức TB (/5)', 'Số ý kiến hài lòng (%)', 'Góp ý nổi bật', 'Kế hoạch phản hồi'], ['PHÒNG ĐBCL', 'TRƯỞNG KHOA']],
  ['GV-084', 'Cao đẳng - Đại học', 'Thuyết minh đề tài nghiên cứu khoa học cấp trường', ['Tên đề tài', 'Mã số / Thời gian thực hiện', 'Chủ nhiệm đề tài', 'Kinh phí dự kiến'], 'Kế hoạch triển khai nghiên cứu', ['STT', 'Nội dung công việc chính', 'Sản phẩm dự kiến (Bài báo, Báo cáo)', 'Thời gian thực hiện', 'Thành viên tham gia', 'Kinh phí (VNĐ)'], ['CHỦ NHIỆM ĐỀ TÀI', 'PHÒNG QLKH']],
  ['GV-085', 'Cao đẳng - Đại học', 'Biên bản nghiệm thu đề tài NCKH cấp cơ sở', ['Tên đề tài / Mã số', 'Chủ nhiệm đề tài', 'Ngày họp nghiệm thu', 'Quyết định hội đồng'], 'Đánh giá sản phẩm nghiệm thu', ['STT', 'Tiêu chí nghiệm thu', 'Yêu cầu hợp đồng', 'Kết quả đạt được', 'Điểm đánh giá', 'Xếp loại'], ['THƯ KÝ HỘI ĐỒNG', 'CHỦ TỊCH HỘI ĐỒNG', 'PHÒNG QLKH']],
  ['GV-086', 'Cao đẳng - Đại học', 'Phiếu đăng ký sử dụng phòng lab / thiết bị nghiên cứu', ['Phòng lab / Thiết bị', 'Người đăng ký / Khoa', 'Thời gian sử dụng', 'Mục đích (Giảng dạy / NCKH)'], 'Danh sách thiết bị và hóa chất', ['STT', 'Tên thiết bị / Hóa chất', 'Số lượng', 'Thông số / An toàn', 'Tình trạng nhận', 'Tình trạng trả'], ['NGƯỜI ĐĂNG KÝ', 'CÁN BỘ QUẢN LÝ LAB']],
  ['GV-087', 'Cao đẳng - Đại học', 'Phiếu đánh giá cố vấn học tập học kỳ', ['Họ tên cố vấn học tập', 'Lớp cố vấn / Khóa', 'Học kỳ / Năm học', 'Khoa quản lý'], 'Kết quả hỗ trợ sinh viên', ['STT', 'Nội dung (Tư vấn ĐKHP, Cảnh báo HV, Học bổng, Sinh hoạt lớp)', 'SL buổi', 'Minh chứng', 'Điểm đánh giá', 'Nhận xét'], ['CỐ VẤN HỌC TẬP', 'TRƯỞNG KHOA']],
  ['GV-088', 'Cao đẳng - Đại học', 'Hồ sơ đề nghị xét học bổng khuyến khích học tập', ['Lớp / Ngành', 'Học kỳ / Năm học', 'Cố vấn học tập', 'Chỉ tiêu dự kiến'], 'Danh sách xét duyệt học bổng', ['STT', 'MSSV', 'Họ tên sinh viên', 'ĐTB học tập (4,0)', 'Điểm rèn luyện', 'Mức học bổng đề xuất'], ['CỐ VẤN HỌC TẬP', 'HỘI ĐỒNG HỌC BỔNG', 'BAN GIÁM HIỆU']],

  // === DÙNG CHUNG CÁC CẤP HỌC: GV-089 .. GV-100 (12 mẫu) ===
  ['GV-089', 'Dùng chung', 'Kế hoạch năm học cá nhân của nhà giáo', ['Họ tên giáo viên / giảng viên', 'Tổ / Bộ môn', 'Năm học', 'Nhiệm vụ được giao'], 'Mục tiêu công tác cả năm', ['STT', 'Mảng công tác (Giảng dạy, Bồi dưỡng, Đổi mới PP, Đoàn thể)', 'Mục tiêu cụ thể', 'Thời gian thực hiện', 'Sản phẩm / Minh chứng', 'Tự đánh giá'], ['CÁ NHÂN LẬP KẾ HOẠCH', 'TỔ TRƯỞNG']],
  ['GV-090', 'Dùng chung', 'Sổ kế hoạch bồi dưỡng thường xuyên giáo viên', ['Họ tên nhà giáo', 'Đơn vị / Cấp học', 'Năm học', 'Tổng số tiết BDTX'], 'Các mô-đun bồi dưỡng đăng ký', ['STT', 'Tên mô-đun / Chuyên đề', 'Số tiết', 'Hình thức học', 'Thời gian hoàn thành', 'Kết quả / Chứng nhận'], ['GIÁO VIÊN', 'BAN GIÁM HIỆU']],
  ['GV-091', 'Dùng chung', 'Đơn đăng ký sáng kiến kinh nghiệm / đổi mới dạy học', ['Họ tên tác giả', 'Đơn vị / Tổ chuyên môn', 'Tên sáng kiến', 'Năm học áp dụng'], 'Tóm tắt hiệu quả sáng kiến', ['STT', 'Nội dung đánh giá (Thực trạng, Giải pháp, Hiệu quả, Khả năng nhân rộng)', 'Minh chứng đính kèm', 'Tự đánh giá', 'Ý kiến hội đồng'], ['TÁC GIẢ', 'HỘI ĐỒNG SÁNG KIẾN']],
  ['GV-092', 'Dùng chung', 'Biên bản họp tổ chuyên môn định kỳ', ['Tên tổ / Bộ môn', 'Thời gian / Địa điểm', 'Chủ tọa / Thư ký', 'Sĩ số có mặt / vắng'], 'Nội dung thảo luận và phân công', ['STT', 'Nội dung cuộc họp', 'Ý kiến trao đổi chính', 'Kết luận thống nhất', 'Người phụ trách', 'Hạn hoàn thành'], ['THƯ KÝ', 'TỔ TRƯỞNG CHUYÊN MÔN']],
  ['GV-093', 'Dùng chung', 'Bảng phân công dạy thay và đổi tiết', ['Đơn vị / Tổ', 'Tháng / Tuần', 'Người phê duyệt', 'Ngày lập bảng'], 'Chi tiết các tiết dạy thay', ['STT', 'Ngày / Tiết / Lớp', 'GV nghỉ (Lý do)', 'GV dạy thay', 'Môn / Nội dung bài', 'Ký xác nhận'], ['GIÁO VIÊN DẠY THAY', 'TỔ TRƯỞNG', 'BAN GIÁM HIỆU']],
  ['GV-094', 'Dùng chung', 'Phiếu đề xuất mua sắm học liệu và thiết bị dạy học', ['Tổ / Khoa đề xuất', 'Năm học / Học kỳ', 'Nguồn kinh phí dự kiến', 'Ngày đề xuất'], 'Danh mục thiết bị đề xuất', ['STT', 'Tên thiết bị / Học liệu', 'Thông số kỹ thuật', 'Số lượng', 'Dự toán (VNĐ)', 'Mục đích sử dụng'], ['NGƯỜI ĐỀ XUẤT', 'KẾ TOÁN / THIẾT BỊ', 'HIỆU TRƯỞNG']],
  ['GV-095', 'Dùng chung', 'Sổ theo dõi sử dụng thư viện số và học liệu điện tử', ['Khoa / Tổ chuyên môn', 'Tháng / Học kỳ', 'Người phụ trách', 'Nền tảng LMS / Kho số'], 'Danh sách học liệu cập nhật', ['STT', 'Tên bài giảng số / Video / SCORM', 'Môn / Cấp lớp', 'Tác giả', 'Lượt sử dụng', 'Đánh giá chất lượng'], ['CÁN BỘ HỌC LIỆU', 'BAN GIÁM HIỆU']],
  ['GV-096', 'Dùng chung', 'Phiếu đánh giá phân loại viên chức / giáo viên cuối năm', ['Họ tên nhà giáo', 'Chức danh / Tổ chuyên môn', 'Năm học đánh giá', 'Mức tự xếp loại'], 'Tiêu chí đánh giá cuối năm', ['STT', 'Nhóm tiêu chí (Phẩm chất, Năng lực chuyên môn, Kết quả nhiệm vụ, Đổi mới)', 'Điểm tối đa', 'Tự chấm', 'Tổ / Lãnh đạo chấm', 'Nhận xét'], ['CÁ NHÂN TỰ ĐÁNH GIÁ', 'THỦ TRƯỞNG ĐƠN VỊ']],
  ['GV-097', 'Dùng chung', 'Báo cáo tổng kết hoạt động dạy học học kỳ / năm học', ['Đơn vị / Lớp / Tổ', 'Kỳ báo cáo', 'Người lập báo cáo', 'Ngày gửi báo cáo'], 'Các chỉ tiêu hoàn thành', ['STT', 'Chỉ tiêu kế hoạch', 'Mục tiêu đề ra', 'Kết quả thực hiện', 'Tỷ lệ đạt (%)', 'Kiến nghị'], ['NGƯỜI BÁO CÁO', 'BAN GIÁM HIỆU']],
  ['GV-098', 'Dùng chung', 'Phiếu đăng ký tổ chức hội thảo / chuyên đề giáo dục', ['Tên chuyên đề / Hội thảo', 'Đơn vị chủ trì', 'Thời gian / Địa điểm', 'Đối tượng tham dự'], 'Chương trình chi tiết', ['STT', 'Khung giờ', 'Nội dung / Báo cáo viên', 'Thời lượng', 'Chuẩn bị kỹ thuật', 'Ghi chú'], ['NGƯỜI ĐỀ XUẤT', 'BAN GIÁM HIỆU']],
  ['GV-099', 'Dùng chung', 'Bảng theo dõi bảo đảm an toàn trường học định kỳ', ['Cơ sở giáo dục', 'Tháng / Quý rà soát', 'Trưởng ban an toàn', 'Ngày kiểm tra'], 'Hạng mục rà soát an toàn chung', ['STT', 'Khu vực (Phòng học, Sân chơi, PCCC, Điện nước, Cổng trường)', 'Tình trạng hiện tại', 'Nguy cơ tiềm ẩn', 'Biện pháp khắc phục', 'Người chịu trách nhiệm'], ['CÁN BỘ KIỂM TRA', 'HIỆU TRƯỞNG']],
  ['GV-100', 'Dùng chung', 'Phiếu phản hồi và khảo sát mức độ hài lòng phụ huynh / người học', ['Đợt khảo sát', 'Đối tượng tham gia', 'Tổng số phiếu phát / thu', 'Ngày tổng hợp'], 'Tổng hợp kết quả khảo sát', ['STT', 'Nội dung khảo sát (Giảng dạy, Môi trường, CSHT, Giao tiếp, An toàn)', 'Hài lòng (%)', 'Bình thường (%)', 'Cần cải thiện (%)', 'Giải pháp ưu tiên'], ['BỘ PHẬN TỔNG HỢP', 'HIỆU TRƯỞNG']],
];

export const GV_MULTILEVEL_TEMPLATES_100: StandardFormTemplate[] = GV_ROWS_100.map((row, idx) =>
  buildGvRow(row, idx)
);

export const EDUCATION_TEMPLATES_110: StandardFormTemplate[] = [
  ...BM_GV_TEMPLATES_10,
  ...GV_MULTILEVEL_TEMPLATES_100,
];
