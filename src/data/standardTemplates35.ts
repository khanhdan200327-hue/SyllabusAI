export interface StandardFieldDef {
  key: string;
  label: string;
  placeholder?: string;
  defaultValue?: string;
  halfWidth?: boolean;
  multiline?: boolean;
  lines?: number;
  dottedWhenEmpty?: boolean;
  section?: string;
  boldLabel?: boolean;
  italicLabel?: boolean;
  inlineWithNext?: boolean;
  unitSuffix?: string;
}

export interface StandardCheckboxGroupDef {
  key: string;
  label?: string;
  options: string[];
  defaultSelected?: string[];
  inline?: boolean;
  section?: string;
  position?: 'before-tables' | 'after-tables' | 'after-fields';
}

export interface StandardTableDef {
  key: string;
  title?: string;
  columns: string[];
  colWidths?: string[];
  defaultRowCount: number;
  defaultRows?: string[][];
  footerSummaryLabels?: string[];
  section?: string;
  compact?: boolean;
  ultraCompact?: boolean;
  noteBelow?: string;
}

export interface StandardSectionDef {
  key: string;
  heading: string;
  placeholder?: string;
  defaultValue?: string;
  lines?: number;
  isBoldHeading?: boolean;
  centered?: boolean;
  hideBorder?: boolean;
  hasTextArea?: boolean;
}

export interface StandardSignerDef {
  title: string;
  note?: string;
  isRecipientBox?: boolean;
}

export type StandardNationalHeaderMode = 'split' | 'center' | 'none';

export type StandardFormBlock =
  | {
      type: 'national-header';
      id: string;
      mode: 'split' | 'center';
      showLeftOrg: boolean;
      showDocNumber: boolean;
      showLocationDate: boolean;
    }
  | {
      type: 'org-header';
      id: string;
      leftTop?: string;
      leftMain?: string;
      leftSub?: string;
      rightTop?: string;
      rightLines?: string[];
      centeredTop?: string;
      centeredMain?: string;
      centeredSub?: string;
      showFormBoxRight?: boolean;
    }
  | {
      type: 'title';
      id: string;
      subtitle?: string;
      showLocationDateBelow: boolean;
      recipientLabel?: string;
      recipientCentered?: boolean;
      recipientItalic?: boolean;
    }
  | {
      type: 'fields-row';
      id: string;
      fields: StandardFieldDef[];
    }
  | {
      type: 'checkbox-row';
      id: string;
      checkbox: StandardCheckboxGroupDef;
    }
  | {
      type: 'section-heading';
      id: string;
      heading: string;
      bold?: boolean;
      centered?: boolean;
      italic?: boolean;
    }
  | {
      type: 'dots-lines';
      id: string;
      key: string;
      lines: number;
      placeholder?: string;
      heading?: string;
    }
  | {
      type: 'table';
      id: string;
      table: StandardTableDef;
    }
  | {
      type: 'note';
      id: string;
      text: string;
    }
  | {
      type: 'signatures';
      id: string;
      layout: 'recipients-and-signer' | 'columns';
      signers: StandardSignerDef[];
      defaultRecipients?: string[];
    };

export interface StandardFormTemplate {
  id: string;
  code?: string;
  number: number;
  domain: string;
  domainTag: string;
  title: string;
  subtitle?: string;
  hasNationalHeader: boolean;
  nationalHeaderMode: StandardNationalHeaderMode;
  customHeader?: {
    leftTop?: string;
    leftMain?: string;
    leftSub?: string;
    rightTop?: string;
    rightMain?: string;
    rightLines?: string[];
    centeredTop?: string;
    centeredMain?: string;
    centeredSub?: string;
    showFormBoxRight?: boolean;
  };
  docNumberLabel?: string;
  showLocationDate: boolean;
  locationDateDefault?: string;
  recipientLabel?: string;
  recipientDefault?: string;
  fields: StandardFieldDef[];
  checkboxes: StandardCheckboxGroupDef[];
  tables: StandardTableDef[];
  sections?: StandardSectionDef[];
  referenceNote?: string;
  signers: StandardSignerDef[];
  signersLayout: 'recipients-and-signer' | 'columns';
  description: string;
  keywords: string[];
  aliases?: string[];
  educationLevel?: string;
  studentCategory?: boolean;
  certificateCategory?: boolean;
  specialLayout?: 'student-confirm' | 'defer-exam' | 'score-boxes' | 'score-bar-chart';
  englishMode?: boolean;
  compactLayout?: boolean;
  defaultRecipients?: string[];
  blocks: StandardFormBlock[];
}

export interface StandardFormStampConfig {
  enabled: boolean;
  outerText: string;
  innerText: string;
  color: '#c81e1e' | '#1d4ed8';
  rotation: number;
  offsetX: number;
  offsetY: number;
  customPng?: string;
}

export type AllergyStatus = 'unknown' | 'has_allergy';
export type PregnancyStatus = 'na' | 'no' | 'pregnant' | 'breastfeeding';

export interface ClinicalSafetyData {
  allergyStatus: AllergyStatus;
  allergyDetail: string;
  comorbidities: string;
  pregnancyStatus: PregnancyStatus;
  icd10: string;
  heightCm: string;
}

export interface StandardFormAuditEntry {
  time: string;
  editorName: string;
  action: 'create' | 'edit' | 'lock' | 'new_version' | 'export';
  summary: string;
}

export interface EvidenceImageItem {
  id: string;
  name: string;
  dataUrl: string;
}

export interface StandardFormValues {
  titleOverride?: string;
  superiorOrg: string;
  orgName: string;
  orgSubLine: string;
  docNumber: string;
  locationDate: string;
  recipient: string;
  fields: Record<string, string>;
  checkboxes: Record<string, string[]>;
  tables: Record<string, string[][]>;
  sections: Record<string, string>;
  signerNames: Record<number, string>;
  footerSummary: Record<string, string>;
  recipientsText: string;
  stamp: StandardFormStampConfig;
  clinicalSafety?: ClinicalSafetyData;
  evidenceImages?: EvidenceImageItem[];
  isLocked?: boolean;
  versionNumber?: number;
  auditLog?: StandardFormAuditEntry[];
}

export const STANDARD_DOMAINS_11 = [
  'I. Hành chính - Pháp lý',
  'II. Y tế - Chăm sóc sức khỏe',
  'III. Giáo dục - Đào tạo',
  'IV. Tài chính - Kế toán',
  'V. Nhân sự - Lao động',
  'VI. Logistics - Vận tải - Xuất nhập khẩu',
  'VII. Xây dựng - Kiến trúc - Kỹ thuật',
  'VIII. Bảo hiểm - Bồi thường',
  'IX. Nông nghiệp - Môi trường',
  'X. Thương mại - Bán hàng - Bán lẻ',
  'XI. Sản xuất - Công nghiệp - Kiểm soát chất lượng',
] as const;

export const STANDARD_DOMAIN_SHORT_LABELS: Record<string, string> = {
  'I. Hành chính - Pháp lý': 'Hành chính - Pháp lý',
  'II. Y tế - Chăm sóc sức khỏe': 'Y tế - Chăm sóc sức khỏe',
  'III. Giáo dục - Đào tạo': 'Giáo dục - Đào tạo',
  'IV. Tài chính - Kế toán': 'Tài chính - Kế toán',
  'V. Nhân sự - Lao động': 'Nhân sự - Lao động',
  'VI. Logistics - Vận tải - Xuất nhập khẩu': 'Logistics - Xuất nhập khẩu',
  'VII. Xây dựng - Kiến trúc - Kỹ thuật': 'Xây dựng - Kỹ thuật',
  'VIII. Bảo hiểm - Bồi thường': 'Bảo hiểm - Bồi thường',
  'IX. Nông nghiệp - Môi trường': 'Nông nghiệp - Môi trường',
  'X. Thương mại - Bán hàng - Bán lẻ': 'Thương mại - Bán lẻ',
  'XI. Sản xuất - Công nghiệp - Kiểm soát chất lượng': 'Sản xuất - QC',
};

const DOTS_SHORT = '....................';
const DOTS_MED = '........................................';
const DOTS_LONG = '..........................................................................';
const DEFAULT_LOC_DATE = '............, ngày ...... tháng ...... năm 20......';

type RawStandardFormTemplate = Omit<StandardFormTemplate, 'blocks'>;

const RAW_STANDARD_TEMPLATES_35: RawStandardFormTemplate[] = [
  // =========================================================================
  // I. HÀNH CHÍNH - PHÁP LÝ (4 mẫu, có quốc hiệu - tiêu ngữ)
  // =========================================================================
  {
    id: 'std-01',
    number: 1,
    domain: 'I. Hành chính - Pháp lý',
    domainTag: 'Hành chính - Pháp lý',
    title: 'CÔNG VĂN',
    hasNationalHeader: true,
    nationalHeaderMode: 'split',
    customHeader: {
      leftTop: 'CƠ QUAN CHỦ QUẢN',
      leftMain: 'TÊN CƠ QUAN / ĐƠN VỊ BAN HÀNH',
    },
    docNumberLabel: 'Số: .../…-…',
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    recipientLabel: 'Kính gửi:',
    recipientDefault: DOTS_LONG,
    fields: [
      { key: 'vv', label: 'V/v', placeholder: 'Trích yếu nội dung công văn', dottedWhenEmpty: true, boldLabel: false, italicLabel: false },
    ],
    checkboxes: [],
    tables: [],
    sections: [
      { key: 'basis', heading: 'Căn cứ:', placeholder: 'Căn cứ chức năng, nhiệm vụ và quy định liên quan...', lines: 2, isBoldHeading: true },
      { key: 'body', heading: 'Nội dung trao đổi / đề nghị:', placeholder: 'Trình bày rõ nội dung trao đổi, đề nghị phối hợp hoặc giải trình...', lines: 5, isBoldHeading: true },
      { key: 'closing', heading: 'Đề nghị thực hiện:', placeholder: 'Kính mong Quý cơ quan / đơn vị quan tâm phối hợp thực hiện...', lines: 2, isBoldHeading: false },
    ],
    defaultRecipients: ['Như trên;', 'Lưu: VT, ...'],
    signers: [
      { title: 'Nơi nhận:', isRecipientBox: true },
      { title: 'THỦ TRƯỞNG CƠ QUAN', note: '(Ký, ghi rõ họ tên và đóng dấu)' },
    ],
    signersLayout: 'recipients-and-signer',
    description: 'Công văn hành chính 2 cột quốc hiệu - tiêu ngữ, số ký hiệu, V/v, Kính gửi, căn cứ và nội dung trao đổi.',
    keywords: ['cong van', 'hanh chinh', 'van ban', 'phap ly', 'tra doi', 'de nghi', 'kinh gui', 'cv'],
  },
  {
    id: 'std-02',
    number: 2,
    domain: 'I. Hành chính - Pháp lý',
    domainTag: 'Hành chính - Pháp lý',
    title: 'QUYẾT ĐỊNH',
    subtitle: 'Về việc ................................................................',
    hasNationalHeader: true,
    nationalHeaderMode: 'split',
    customHeader: {
      leftTop: 'CƠ QUAN CHỦ QUẢN',
      leftMain: 'TÊN CƠ QUAN / ĐƠN VỊ BAN HÀNH',
    },
    docNumberLabel: 'Số: .../QĐ-…',
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'about', label: 'Về việc', placeholder: 'Nội dung ban hành quyết định', dottedWhenEmpty: true, boldLabel: true },
      { key: 'authority', label: 'Thẩm quyền ban hành', placeholder: 'THỦ TRƯỞNG CƠ QUAN / GIÁM ĐỐC ...', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [],
    sections: [
      { key: 'basis', heading: 'Căn cứ', placeholder: 'Căn cứ chức năng, nhiệm vụ, quyền hạn của ...;\nCăn cứ quy định hiện hành có liên quan;', lines: 3, isBoldHeading: false },
      { key: 'proposal', heading: 'Xét đề nghị của', placeholder: 'Trưởng bộ phận ... về việc ...', lines: 2, isBoldHeading: false },
      { key: 'decideTitle', heading: 'QUYẾT ĐỊNH:', isBoldHeading: true, centered: true, hasTextArea: false },
      { key: 'article1', heading: 'Điều 1.', placeholder: 'Nội dung quyết định chính...', lines: 2, isBoldHeading: true },
      { key: 'article2', heading: 'Điều 2.', placeholder: 'Trách nhiệm thi hành và tổ chức thực hiện...', lines: 2, isBoldHeading: true },
      { key: 'article3', heading: 'Điều 3.', placeholder: 'Hiệu lực thi hành và các đơn vị chịu trách nhiệm thi hành Quyết định này.', lines: 2, isBoldHeading: true },
    ],
    defaultRecipients: ['Như Điều 3;', 'Lưu: VT, HS.'],
    signers: [
      { title: 'Nơi nhận:', isRecipientBox: true },
      { title: 'THỦ TRƯỞNG CƠ QUAN', note: '(Ký, ghi rõ họ tên và đóng dấu)' },
    ],
    signersLayout: 'recipients-and-signer',
    description: 'Quyết định chuẩn 2 cột, Số .../QĐ-…, Về việc, Căn cứ, Xét đề nghị, Điều 1–3 và Nơi nhận.',
    keywords: ['quyet dinh', 'qd', 'ban hanh', 'dieu 1', 'dieu 2', 'dieu 3', 'hanh chinh', 'phap ly'],
  },
  {
    id: 'std-03',
    number: 3,
    domain: 'I. Hành chính - Pháp lý',
    domainTag: 'Hành chính - Pháp lý',
    title: 'ĐƠN ĐỀ NGHỊ',
    hasNationalHeader: true,
    nationalHeaderMode: 'center',
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    recipientLabel: 'Kính gửi:',
    recipientDefault: DOTS_LONG,
    fields: [
      { key: 'fullName', label: 'Họ và tên người làm đơn', halfWidth: true, dottedWhenEmpty: true },
      { key: 'dob', label: 'Ngày sinh', halfWidth: true, dottedWhenEmpty: true },
      { key: 'positionUnit', label: 'Chức vụ / Đơn vị công tác', halfWidth: true, dottedWhenEmpty: true },
      { key: 'phone', label: 'Điện thoại liên hệ', halfWidth: true, dottedWhenEmpty: true },
      { key: 'address', label: 'Địa chỉ liên hệ', dottedWhenEmpty: true },
      { key: 'email', label: 'Email (nếu có)', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [],
    sections: [
      { key: 'requestContent', heading: 'NỘI DUNG ĐỀ NGHỊ', placeholder: 'Trình bày lý do và nội dung đề nghị cụ thể...', lines: 5, isBoldHeading: true },
      { key: 'attachments', heading: 'Tài liệu gửi kèm (nếu có):', placeholder: '- Bản sao ...\n- Văn bản liên quan ...', lines: 2, isBoldHeading: true },
      { key: 'commitment', heading: 'Cam đoan:', defaultValue: 'Tôi xin cam đoan những thông tin kê khai trên đây là đúng sự thật và hoàn toàn chịu trách nhiệm trước cơ quan, đơn vị và pháp luật về nội dung đã trình bày.', lines: 2, isBoldHeading: true },
    ],
    signers: [
      { title: 'NGƯỜI LÀM ĐƠN', note: '(Ký và ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Đơn đề nghị quốc hiệu - tiêu ngữ căn giữa, thông tin cá nhân, nội dung đề nghị, tài liệu kèm theo và cam đoan.',
    keywords: ['don de nghi', 'don tu', 'xin xac nhan', 'kien nghi', 'de xuat', 'hanh chinh'],
  },
  {
    id: 'std-04',
    number: 4,
    domain: 'I. Hành chính - Pháp lý',
    domainTag: 'Hành chính - Pháp lý',
    title: 'BIÊN BẢN HỌP',
    hasNationalHeader: true,
    nationalHeaderMode: 'center',
    showLocationDate: false,
    fields: [
      { key: 'meetingTitle', label: 'Tên cuộc họp / V/v', dottedWhenEmpty: true, boldLabel: true },
      { key: 'time', label: 'Thời gian (giờ/ngày)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'location', label: 'Địa điểm', halfWidth: true, dottedWhenEmpty: true },
      { key: 'chairperson', label: 'Chủ trì', halfWidth: true, dottedWhenEmpty: true },
      { key: 'secretary', label: 'Thư ký', halfWidth: true, dottedWhenEmpty: true },
      { key: 'participants', label: 'Thành phần tham dự', multiline: true, lines: 2, dottedWhenEmpty: true },
      { key: 'absent', label: 'Vắng mặt (lý do)', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [],
    sections: [
      { key: 'content', heading: 'I. NỘI DUNG CUỘC HỌP', placeholder: 'Tóm tắt chương trình, báo cáo và các vấn đề được trình bày tại cuộc họp...', lines: 4, isBoldHeading: true },
      { key: 'opinions', heading: 'II. Ý KIẾN CỦA CÁC THÀNH VIÊN', placeholder: '1. Ông/Bà ...:\n2. Ông/Bà ...:', lines: 4, isBoldHeading: true },
      { key: 'conclusion', heading: 'III. KẾT LUẬN VÀ PHÂN CÔNG THỰC HIỆN', placeholder: 'Nội dung thống nhất, người phụ trách và thời hạn hoàn thành...', lines: 3, isBoldHeading: true },
      { key: 'endTime', heading: 'Cuộc họp kết thúc vào lúc:', placeholder: '...... giờ ...... phút cùng ngày.', lines: 1, isBoldHeading: false },
    ],
    signers: [
      { title: 'CHỦ TRÌ', note: '(Ký và ghi rõ họ tên)' },
      { title: 'THƯ KÝ', note: '(Ký và ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Biên bản họp chuẩn quốc hiệu - tiêu ngữ căn giữa, 3 mục nội dung / ý kiến / kết luận và 2 cột ký Chủ trì | Thư ký.',
    keywords: ['bien ban hop', 'bien ban', 'cuoc hop', 'chu tri', 'thu ky', 'hien tang', 'ket luan'],
  },

  // =========================================================================
  // II. Y TẾ - CHĂM SÓC SỨC KHỎE (3 mẫu, KHÔNG quốc hiệu - tiêu ngữ)
  // =========================================================================
  {
    id: 'std-05',
    number: 5,
    domain: 'II. Y tế - Chăm sóc sức khỏe',
    domainTag: 'Y tế - Chăm sóc sức khỏe',
    title: 'ĐƠN THUỐC',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'CƠ SỞ KHÁM BỆNH, CHỮA BỆNH',
      leftMain: 'PHÒNG KHÁM / BỆNH VIỆN ........................',
      leftSub: 'Địa chỉ: ........................ | ĐT: ................',
      rightTop: 'Mã đơn thuốc:',
      rightLines: ['Số: ........................'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'patientName', label: 'Họ và tên người bệnh', halfWidth: true, dottedWhenEmpty: true },
      { key: 'ageOrDob', label: 'Tuổi / Ngày sinh', halfWidth: true, dottedWhenEmpty: true },
      { key: 'weight', label: 'Cân nặng (kg)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'insuranceNo', label: 'Số thẻ BHYT (nếu có)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'address', label: 'Địa chỉ liên hệ', dottedWhenEmpty: true },
      { key: 'diagnosis', label: 'Chẩn đoán', multiline: true, lines: 2, dottedWhenEmpty: true, boldLabel: true },
    ],
    checkboxes: [
      { key: 'gender', label: 'Giới tính', options: ['Nam', 'Nữ'], inline: true, position: 'after-fields' },
    ],
    tables: [
      {
        key: 'meds',
        title: 'THUỐC ĐIỀU TRỊ',
        columns: [
          'STT',
          'Tên hoạt chất',
          'Tên thương mại (nếu có)',
          'Hàm lượng',
          'Đơn vị',
          'Liều dùng & Cách dùng',
          'Số lượng (số & chữ)',
          'Số ngày',
        ],
        colWidths: ['5%', '18%', '15%', '10%', '8%', '20%', '15%', '9%'],
        defaultRowCount: 5,
        compact: true,
      },
    ],
    sections: [
      { key: 'advice', heading: 'Lời dặn:', placeholder: 'Uống thuốc đúng giờ, đủ liều. Tái khám đúng hẹn hoặc khi có dấu hiệu bất thường...', lines: 2, isBoldHeading: true },
    ],
    referenceNote: 'Mẫu tham khảo trình bày nội bộ cơ sở khám chữa bệnh — không thay thế chỉ định y khoa chính thức.',
    signers: [
      { title: 'BÁC SĨ / Y SĨ KHÁM BỆNH', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Đơn thuốc không quốc hiệu, ô tích Nam/Nữ, BHYT, chẩn đoán, bảng 6 cột kê thuốc và lời dặn.',
    keywords: ['don thuoc', 'y te', 'kham benh', 'thuoc', 'bhyt', 'bac si', 'lieu dung'],
  },
  {
    id: 'std-06',
    number: 6,
    domain: 'II. Y tế - Chăm sóc sức khỏe',
    domainTag: 'Y tế - Chăm sóc sức khỏe',
    title: 'PHIẾU KHÁM BỆNH',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'CƠ SỞ KHÁM BỆNH, CHỮA BỆNH',
      leftMain: 'PHÒNG KHÁM / BỆNH VIỆN ........................',
      leftSub: 'Khoa / Phòng khám: ........................',
      rightTop: 'Mã người bệnh:',
      rightLines: ['Số phiếu: ....................'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'patientName', label: 'Họ và tên người bệnh', halfWidth: true, dottedWhenEmpty: true },
      { key: 'ageOrDob', label: 'Tuổi / Ngày sinh', halfWidth: true, dottedWhenEmpty: true },
      { key: 'phone', label: 'Điện thoại', halfWidth: true, dottedWhenEmpty: true },
      { key: 'insuranceNo', label: 'Số thẻ BHYT', halfWidth: true, dottedWhenEmpty: true },
      { key: 'address', label: 'Địa chỉ', dottedWhenEmpty: true },
    ],
    checkboxes: [
      { key: 'gender', label: 'Giới tính', options: ['Nam', 'Nữ'], inline: true, position: 'after-fields' },
    ],
    tables: [
      {
        key: 'vitals',
        title: 'II. DẤU HIỆU SINH',
        columns: [
          'Mạch (l/phút)',
          'Nhiệt độ (°C)',
          'Huyết áp (mmHg)',
          'Nhịp thở (l/phút)',
          'SpO₂ (%)',
          'Cân nặng (kg)',
          'Chiều cao (cm)',
          'BMI (kg/m²)',
        ],
        colWidths: ['12%', '12%', '14%', '12%', '10%', '13%', '14%', '13%'],
        defaultRowCount: 1,
        compact: true,
      },
    ],
    sections: [
      { key: 'reasonHistory', heading: 'I. LÝ DO KHÁM VÀ TIỀN SỬ', placeholder: 'Lý do vào khám, bệnh sử, tiền sử bản thân/gia đình, dị ứng thuốc...', lines: 3, isBoldHeading: true },
      { key: 'clinicalDiag', heading: 'III. KHÁM LÂM SÀNG VÀ CHẨN ĐOÁN', placeholder: 'Toàn thân, khám các cơ quan, chẩn đoán sơ bộ / xác định, hướng xử trí...', lines: 4, isBoldHeading: true },
      { key: 'followUp', heading: 'Hẹn tái khám:', placeholder: 'Ngày ...... tháng ...... năm 20...... (hoặc khi có triệu chứng bất thường).', lines: 1, isBoldHeading: true },
    ],
    referenceNote: 'Mẫu tham khảo chuyên môn nội bộ — lưu trữ theo quy chế hồ sơ bệnh án của cơ sở y tế.',
    signers: [
      { title: 'BÁC SĨ KHÁM BỆNH', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Phiếu khám bệnh 3 mục I/II/III với bảng 6 chỉ số sinh tồn (Mạch, Nhiệt độ, Huyết áp, Nhịp thở, SpO₂, Cân nặng).',
    keywords: ['phieu kham benh', 'sinh ton', 'huyet ap', 'spo2', 'y te', 'lam sang', 'chan doan'],
  },
  {
    id: 'std-07',
    number: 7,
    domain: 'II. Y tế - Chăm sóc sức khỏe',
    domainTag: 'Y tế - Chăm sóc sức khỏe',
    title: 'PHIẾU KẾT QUẢ XÉT NGHIỆM',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'CƠ SỞ KHÁM BỆNH, CHỮA BỆNH',
      leftMain: 'KHOA XÉT NGHIỆM / TRUNG TÂM CHẨN ĐOÁN',
      leftSub: 'Địa chỉ: ........................ | ĐT: ................',
      rightTop: 'Mã phiếu:',
      rightLines: ['Mã BN: ........................'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'patientName', label: 'Họ và tên người bệnh', halfWidth: true, dottedWhenEmpty: true },
      { key: 'ageGender', label: 'Tuổi / Giới tính', halfWidth: true, dottedWhenEmpty: true, placeholder: 'Ví dụ: 35 / Nam (hoặc để trống)' },
      { key: 'referringDoctor', label: 'Bác sĩ chỉ định', halfWidth: true, dottedWhenEmpty: true },
      { key: 'specimen', label: 'Loại bệnh phẩm', halfWidth: true, dottedWhenEmpty: true },
      { key: 'collectedAt', label: 'Thời gian lấy mẫu', halfWidth: true, dottedWhenEmpty: true },
      { key: 'receivedAt', label: 'Thời gian nhận mẫu', halfWidth: true, dottedWhenEmpty: true },
      { key: 'diagnosis', label: 'Chẩn đoán lâm sàng', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'labResults',
        title: 'KẾT QUẢ XÉT NGHIỆM',
        columns: ['STT', 'Tên xét nghiệm', 'Kết quả', 'Đơn vị', 'Khoảng tham chiếu', 'Cờ cảnh báo'],
        colWidths: ['7%', '31%', '15%', '12%', '21%', '14%'],
        defaultRowCount: 6,
      },
    ],
    sections: [
      { key: 'remarks', heading: 'Nhận xét / Kết luận:', placeholder: 'Nhận xét chuyên môn của bác sĩ xét nghiệm...', lines: 2, isBoldHeading: true },
    ],
    referenceNote: 'Ghi chú: Cờ cảnh báo (H: Cao, L: Thấp, *: Bất thường). Kết quả chỉ có giá trị trên mẫu bệnh phẩm đã tiếp nhận.',
    signers: [
      { title: 'NGƯỜI THỰC HIỆN', note: '(Ký, ghi rõ họ tên)' },
      { title: 'NGƯỜI DUYỆT KẾT QUẢ', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Phiếu xét nghiệm gồm mã phiếu, bệnh phẩm, bảng 6 cột kết quả & cờ cảnh báo, 2 cột ký thực hiện / duyệt.',
    keywords: ['xet nghiem', 'ket qua xet nghiem', 'benh pham', 'y te', 'lab', 'tham chieu'],
  },

  // =========================================================================
  // III. GIÁO DỤC - ĐÀO TẠO (3 mẫu, KHÔNG quốc hiệu - tiêu ngữ)
  // =========================================================================
  {
    id: 'std-08',
    number: 8,
    domain: 'III. Giáo dục - Đào tạo',
    domainTag: 'Giáo dục - Đào tạo',
    title: 'ĐỀ CƯƠNG CHI TIẾT HỌC PHẦN',
    subtitle: 'DETAILED COURSE SYLLABUS',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'TRƯỜNG / ĐƠN VỊ ĐÀO TẠO',
      leftMain: 'KHOA / BỘ MÔN ........................',
      rightTop: 'Mã học phần:',
      rightLines: ['Năm học: 20.... - 20....'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'courseName', label: '1.1 Tên học phần (VI / EN)', dottedWhenEmpty: true, boldLabel: true },
      { key: 'courseCode', label: '1.2 Mã học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'credits', label: '1.3 Số tín chỉ (LT / TH)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'prerequisite', label: '1.4 Học phần tiên quyết', halfWidth: true, dottedWhenEmpty: true },
      { key: 'lecturer', label: '1.5 Giảng viên phụ trách', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'clo',
        title: '3. CHUẨN ĐẦU RA HỌC PHẦN (CLO)',
        columns: ['Mã CLO', 'Mô tả chuẩn đầu ra học phần', 'Mức độ / PLO liên kết'],
        colWidths: ['16%', '60%', '24%'],
        defaultRowCount: 3,
      },
      {
        key: 'teachingPlan',
        title: '4. KẾ HOẠCH GIẢNG DẠY',
        columns: ['Tuần', 'Nội dung / Chủ đề', 'Hoạt động dạy & học', 'CLO'],
        colWidths: ['10%', '40%', '36%', '14%'],
        defaultRowCount: 4,
      },
      {
        key: 'assessment',
        title: '5. ĐÁNH GIÁ VÀ HỌC LIỆU',
        columns: ['Thành phần đánh giá', 'Hình thức', 'Tỷ trọng (%)', 'CLO'],
        colWidths: ['32%', '34%', '18%', '16%'],
        defaultRowCount: 3,
      },
    ],
    sections: [
      { key: 'description', heading: '2. MÔ TẢ VÀ MỤC TIÊU HỌC PHẦN', placeholder: 'Mô tả tóm tắt nội dung, vai trò học phần và mục tiêu kiến thức/kỹ năng/mức tự chủ...', lines: 2, isBoldHeading: true },
      { key: 'materials', heading: 'Học liệu bắt buộc & tham khảo:', placeholder: '[1] Giáo trình chính...\n[2] Tài liệu tham khảo...', lines: 2, isBoldHeading: true },
    ],
    signers: [
      { title: 'TRƯỞNG BỘ MÔN', note: '(Ký, ghi rõ họ tên)' },
      { title: 'TRƯỞNG KHOA', note: '(Ký, ghi rõ họ tên)' },
      { title: 'GIẢNG VIÊN PHỤ TRÁCH', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    compactLayout: true,
    description: 'Đề cương song ngữ DETAILED COURSE SYLLABUS đủ 5 mục: thông tin, mô tả, bảng CLO, kế hoạch dạy, đánh giá & 3 cột ký.',
    keywords: ['de cuong chi tiet', 'hoc phan', 'syllabus', 'clo', 'giao duc', 'dao tao', 'mon hoc'],
  },
  {
    id: 'std-09',
    number: 9,
    domain: 'III. Giáo dục - Đào tạo',
    domainTag: 'Giáo dục - Đào tạo',
    title: 'KẾ HOẠCH GIẢNG DẠY HỌC PHẦN',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'TRƯỜNG / ĐƠN VỊ ĐÀO TẠO',
      leftMain: 'KHOA / BỘ MÔN ........................',
      rightTop: 'Học kỳ / Năm học:',
      rightLines: ['HK .... / 20.... - 20....'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'courseName', label: 'Tên học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'courseCode', label: 'Mã học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'lecturer', label: 'Giảng viên giảng dạy', halfWidth: true, dottedWhenEmpty: true },
      { key: 'className', label: 'Lớp / Sĩ số', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'schedule',
        title: 'LỊCH TRÌNH GIẢNG DẠY CHI TIẾT',
        columns: ['Tuần', 'Ngày / Tiết', 'Chương - Chủ đề', 'Nội dung trọng tâm', 'Phương pháp / Hoạt động', 'CLO', 'Ghi chú'],
        colWidths: ['7%', '12%', '16%', '24%', '21%', '9%', '11%'],
        defaultRowCount: 6,
        compact: true,
      },
    ],
    signers: [
      { title: 'TRƯỞNG BỘ MÔN', note: '(Ký, ghi rõ họ tên)' },
      { title: 'GIẢNG VIÊN LẬP KẾ HOẠCH', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Kế hoạch giảng dạy học phần bảng 7 cột theo tuần, ngày/tiết, chủ đề, phương pháp, CLO và 2 cột ký.',
    keywords: ['ke hoach giang day', 'lich giang day', 'giao an', 'giao duc', 'clo', 'tuan'],
  },
  {
    id: 'std-10',
    number: 10,
    domain: 'III. Giáo dục - Đào tạo',
    domainTag: 'Giáo dục - Đào tạo',
    title: 'BẢNG ĐIỂM HỌC PHẦN',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'TRƯỜNG / ĐƠN VỊ ĐÀO TẠO',
      leftMain: 'KHOA / BỘ MÔN ........................',
      rightTop: 'Học kỳ / Năm học:',
      rightLines: ['HK .... / 20.... - 20....'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'courseName', label: 'Tên học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'courseCode', label: 'Mã học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'className', label: 'Lớp học phần', halfWidth: true, dottedWhenEmpty: true },
      { key: 'credits', label: 'Số tín chỉ', halfWidth: true, dottedWhenEmpty: true },
      { key: 'weights', label: 'Tỷ trọng điểm', placeholder: 'VD: CC 10% - QT 20% - GK 20% - CK 50%', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'grades',
        title: 'DANH SÁCH ĐIỂM SINH VIÊN',
        columns: ['STT', 'Mã SV', 'Họ và tên', 'Chuyên cần', 'Quá trình', 'Giữa kỳ', 'Cuối kỳ', 'Tổng kết', 'Điểm chữ'],
        colWidths: ['6%', '12%', '24%', '10%', '10%', '9%', '9%', '10%', '10%'],
        defaultRowCount: 8,
        compact: true,
      },
    ],
    signers: [
      { title: 'CÁN BỘ CHẤM THI / GIẢNG VIÊN', note: '(Ký, ghi rõ họ tên)' },
      { title: 'TRƯỞNG KHOA / BỘ MÔN', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Bảng điểm học phần 9 cột (STT, Mã SV, Họ và tên, Chuyên cần, Quá trình, Giữa kỳ, Cuối kỳ, Tổng kết, Điểm chữ).',
    keywords: ['bang diem', 'diem hoc phan', 'sinh vien', 'giao duc', 'tong ket', 'giua ky', 'cuoi ky'],
  },

  // =========================================================================
  // IV. TÀI CHÍNH - KẾ TOÁN (3 mẫu, KHÔNG quốc hiệu - tiêu ngữ)
  // =========================================================================
  {
    id: 'std-11',
    number: 11,
    domain: 'IV. Tài chính - Kế toán',
    domainTag: 'Tài chính - Kế toán',
    title: 'PHIẾU THU',
    subtitle: 'Mẫu số 01 - TT',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'Đơn vị: ................................',
      leftMain: 'Địa chỉ: ..............................',
      showFormBoxRight: true,
      rightTop: 'Mẫu số 01 - TT',
      rightLines: ['Quyển số: ................', 'Số: .........................', 'Nợ: ..........................', 'Có: ..........................'],
    },
    showLocationDate: true,
    locationDateDefault: 'Ngày ...... tháng ...... năm 20......',
    fields: [
      { key: 'payerName', label: 'Họ và tên người nộp tiền', dottedWhenEmpty: true },
      { key: 'address', label: 'Địa chỉ', dottedWhenEmpty: true },
      { key: 'reason', label: 'Lý do nộp', multiline: true, lines: 2, dottedWhenEmpty: true },
      { key: 'amount', label: 'Số tiền', halfWidth: true, dottedWhenEmpty: true, unitSuffix: 'đồng' },
      { key: 'amountWords', label: 'Viết bằng chữ', halfWidth: true, dottedWhenEmpty: true },
      { key: 'attachedDocs', label: 'Kèm theo', placeholder: '...... chứng từ gốc', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [],
    sections: [
      { key: 'receivedConfirm', heading: 'Đã nhận đủ số tiền (viết bằng chữ):', placeholder: DOTS_LONG, lines: 1, isBoldHeading: false },
    ],
    referenceNote: 'Mẫu số 01 - TT (tham khảo biểu mẫu kế toán doanh nghiệp).',
    signers: [
      { title: 'GIÁM ĐỐC', note: '(Ký, họ tên, đóng dấu)' },
      { title: 'KẾ TOÁN TRƯỞNG', note: '(Ký, họ tên)' },
      { title: 'NGƯỜI NỘP TIỀN', note: '(Ký, họ tên)' },
      { title: 'NGƯỜI LẬP PHIẾU', note: '(Ký, họ tên)' },
      { title: 'THỦ QUỸ', note: '(Ký, họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Phiếu thu Mẫu số 01 - TT gồm Quyển số / Số / Nợ / Có, số tiền & bằng chữ và đủ 5 cột ký chuẩn.',
    keywords: ['phieu thu', 'ke toan', 'tai chinh', '01-tt', 'tien mat', 'thu quy'],
  },
  {
    id: 'std-12',
    number: 12,
    domain: 'IV. Tài chính - Kế toán',
    domainTag: 'Tài chính - Kế toán',
    title: 'PHIẾU CHI',
    subtitle: 'Mẫu số 02 - TT',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'Đơn vị: ................................',
      leftMain: 'Địa chỉ: ..............................',
      showFormBoxRight: true,
      rightTop: 'Mẫu số 02 - TT',
      rightLines: ['Quyển số: ................', 'Số: .........................', 'Nợ: ..........................', 'Có: ..........................'],
    },
    showLocationDate: true,
    locationDateDefault: 'Ngày ...... tháng ...... năm 20......',
    fields: [
      { key: 'payeeName', label: 'Họ và tên người nhận tiền', dottedWhenEmpty: true },
      { key: 'address', label: 'Địa chỉ', dottedWhenEmpty: true },
      { key: 'reason', label: 'Lý do chi', multiline: true, lines: 2, dottedWhenEmpty: true },
      { key: 'amount', label: 'Số tiền', halfWidth: true, dottedWhenEmpty: true, unitSuffix: 'đồng' },
      { key: 'amountWords', label: 'Viết bằng chữ', halfWidth: true, dottedWhenEmpty: true },
      { key: 'attachedDocs', label: 'Kèm theo', placeholder: '...... chứng từ gốc', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [],
    sections: [
      { key: 'paidConfirm', heading: 'Đã nhận đủ số tiền (viết bằng chữ):', placeholder: DOTS_LONG, lines: 1, isBoldHeading: false },
    ],
    referenceNote: 'Mẫu số 02 - TT (tham khảo biểu mẫu kế toán doanh nghiệp).',
    signers: [
      { title: 'GIÁM ĐỐC', note: '(Ký, họ tên, đóng dấu)' },
      { title: 'KẾ TOÁN TRƯỞNG', note: '(Ký, họ tên)' },
      { title: 'THỦ QUỸ', note: '(Ký, họ tên)' },
      { title: 'NGƯỜI LẬP PHIẾU', note: '(Ký, họ tên)' },
      { title: 'NGƯỜI NHẬN TIỀN', note: '(Ký, họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Phiếu chi Mẫu số 02 - TT gồm Quyển số / Số / Nợ / Có, số tiền & bằng chữ và đủ 5 cột ký chuẩn.',
    keywords: ['phieu chi', 'ke toan', 'tai chinh', '02-tt', 'chi tien', 'thu quy'],
  },
  {
    id: 'std-13',
    number: 13,
    domain: 'IV. Tài chính - Kế toán',
    domainTag: 'Tài chính - Kế toán',
    title: 'GIẤY ĐỀ NGHỊ THANH TOÁN',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'ĐƠN VỊ: ................................',
      leftMain: 'BỘ PHẬN: ..............................',
      rightTop: 'Số phiếu:',
      rightLines: ['Số: ....../ĐNTT-......'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    recipientLabel: 'Kính gửi:',
    recipientDefault: 'Ban Giám đốc / Phòng Tài chính - Kế toán',
    fields: [
      { key: 'requester', label: 'Họ và tên người đề nghị', halfWidth: true, dottedWhenEmpty: true },
      { key: 'department', label: 'Bộ phận / Phòng ban', halfWidth: true, dottedWhenEmpty: true },
      { key: 'reason', label: 'Nội dung / Lý do thanh toán', dottedWhenEmpty: true },
      { key: 'bankInfo', label: 'Thông tin TK nhận (nếu chuyển khoản)', dottedWhenEmpty: true },
      { key: 'totalAmount', label: 'Tổng số tiền đề nghị', halfWidth: true, dottedWhenEmpty: true },
      { key: 'amountWords', label: 'Bằng chữ', halfWidth: true, dottedWhenEmpty: true },
      { key: 'attachedDocs', label: 'Chứng từ kèm theo', dottedWhenEmpty: true },
    ],
    checkboxes: [
      { key: 'paymentMethod', label: 'Hình thức thanh toán', options: ['Tiền mặt', 'Chuyển khoản'], inline: true, position: 'after-fields' },
    ],
    tables: [
      {
        key: 'items',
        title: 'CHI TIẾT CHỨNG TỪ ĐỀ NGHỊ THANH TOÁN',
        columns: ['STT', 'Nội dung chi', 'Số chứng từ', 'Ngày chứng từ', 'Số tiền'],
        colWidths: ['8%', '38%', '18%', '18%', '18%'],
        defaultRowCount: 5,
        footerSummaryLabels: ['Tổng cộng'],
      },
    ],
    signers: [
      { title: 'NGƯỜI ĐỀ NGHỊ', note: '(Ký, họ tên)' },
      { title: 'PHỤ TRÁCH BỘ PHẬN', note: '(Ký, họ tên)' },
      { title: 'KẾ TOÁN TRƯỞNG', note: '(Ký, họ tên)' },
      { title: 'GIÁM ĐỐC', note: '(Ký, họ tên, đóng dấu)' },
    ],
    signersLayout: 'columns',
    description: 'Giấy đề nghị thanh toán có ô tích Tiền mặt / Chuyển khoản, bảng 5 cột chứng từ và 4 cột ký duyệt.',
    keywords: ['de nghi thanh toan', 'thanh toan', 'ke toan', 'tai chinh', 'chung tu', 'chuyen khoan'],
  },

  // =========================================================================
  // V. NHÂN SỰ - LAO ĐỘNG (4 mẫu)
  // =========================================================================
  {
    id: 'std-14',
    number: 14,
    domain: 'V. Nhân sự - Lao động',
    domainTag: 'Nhân sự - Lao động',
    title: 'HỢP ĐỒNG LAO ĐỘNG',
    hasNationalHeader: true,
    nationalHeaderMode: 'center',
    docNumberLabel: 'Số: .../HĐLĐ-...',
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'partyA', label: 'BÊN A (Người sử dụng lao động)', dottedWhenEmpty: true, boldLabel: true },
      { key: 'partyARep', label: 'Người đại diện / Chức vụ', halfWidth: true, dottedWhenEmpty: true },
      { key: 'partyAAddress', label: 'Địa chỉ / ĐT', halfWidth: true, dottedWhenEmpty: true },
      { key: 'partyB', label: 'BÊN B (Người lao động)', dottedWhenEmpty: true, boldLabel: true },
      { key: 'partyBDob', label: 'Ngày sinh / Giới tính', halfWidth: true, dottedWhenEmpty: true },
      { key: 'partyBAddress', label: 'Địa chỉ thường trú / ĐT', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [],
    sections: [
      { key: 'd1', heading: 'ĐIỀU 1: LOẠI HỢP ĐỒNG, THỜI HẠN VÀ CÔNG VIỆC', placeholder: 'Loại HĐLĐ, ngày bắt đầu/kết thúc, chức danh chuyên môn, địa điểm làm việc...', lines: 2, isBoldHeading: true },
      { key: 'd2', heading: 'ĐIỀU 2: THỜI GIỜ LÀM VIỆC VÀ NGHỈ NGƠI', placeholder: 'Giờ làm việc hành chính/ca kíp, chế độ nghỉ hằng tuần, nghỉ lễ, nghỉ phép năm...', lines: 2, isBoldHeading: true },
      { key: 'd3', heading: 'ĐIỀU 3: TIỀN LƯƠNG, PHỤ CẤP VÀ CHẾ ĐỘ BẢO HIỂM', placeholder: 'Mức lương chính, phụ cấp, hình thức và kỳ trả lương, BHXH/BHYT/BHTN...', lines: 2, isBoldHeading: true },
      { key: 'd4', heading: 'ĐIỀU 4: QUYỀN VÀ NGHĨA VỤ CỦA CÁC BÊN', placeholder: 'Quyền và nghĩa vụ của Người sử dụng lao động và Người lao động...', lines: 2, isBoldHeading: true },
      { key: 'd5', heading: 'ĐIỀU 5: ĐIỀU KHOẢN THI HÀNH', placeholder: 'Hợp đồng được lập thành 02 bản có giá trị pháp lý như nhau, mỗi bên giữ 01 bản...', lines: 2, isBoldHeading: true },
    ],
    signers: [
      { title: 'NGƯỜI LAO ĐỘNG (BÊN B)', note: '(Ký, ghi rõ họ tên)' },
      { title: 'NGƯỜI SỬ DỤNG LAO ĐỘNG (BÊN A)', note: '(Ký, ghi rõ họ tên và đóng dấu)' },
    ],
    signersLayout: 'columns',
    description: 'Hợp đồng lao động có quốc hiệu - tiêu ngữ, Bên A/Bên B, ĐIỀU 1–5 và 2 cột ký xác nhận.',
    keywords: ['hop dong lao dong', 'hdld', 'nhan su', 'lao dong', 'tuyen dung', 'luong'],
  },
  {
    id: 'std-15',
    number: 15,
    domain: 'V. Nhân sự - Lao động',
    domainTag: 'Nhân sự - Lao động',
    title: 'ĐƠN XIN NGHỈ PHÉP',
    hasNationalHeader: true,
    nationalHeaderMode: 'center',
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    recipientLabel: 'Kính gửi:',
    recipientDefault: 'Ban Giám đốc / Phòng Nhân sự / Trưởng bộ phận ...',
    fields: [
      { key: 'fullName', label: 'Họ và tên nhân viên', halfWidth: true, dottedWhenEmpty: true },
      { key: 'employeeCode', label: 'Mã nhân viên', halfWidth: true, dottedWhenEmpty: true },
      { key: 'position', label: 'Chức danh / Vị trí', halfWidth: true, dottedWhenEmpty: true },
      { key: 'department', label: 'Phòng ban / Bộ phận', halfWidth: true, dottedWhenEmpty: true },
      { key: 'fromDate', label: 'Thời gian nghỉ từ ngày', halfWidth: true, dottedWhenEmpty: true },
      { key: 'toDate', label: 'Đến hết ngày (Tổng số ngày)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'reason', label: 'Lý do xin nghỉ', multiline: true, lines: 2, dottedWhenEmpty: true },
      { key: 'handoverPerson', label: 'Người nhận bàn giao công việc', halfWidth: true, dottedWhenEmpty: true },
      { key: 'emergencyPhone', label: 'SĐT liên hệ khẩn cấp', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [
      {
        key: 'leaveType',
        label: 'Loại nghỉ phép',
        options: ['Nghỉ phép năm', 'Nghỉ việc riêng', 'Nghỉ không lương', 'Khác'],
        inline: true,
        position: 'after-fields',
      },
    ],
    tables: [],
    sections: [
      { key: 'handoverContent', heading: 'Nội dung công việc bàn giao:', placeholder: 'Liệt kê các đầu việc bàn giao trong thời gian nghỉ...', lines: 2, isBoldHeading: true },
    ],
    signers: [
      { title: 'NGƯỜI LÀM ĐƠN', note: '(Ký, ghi rõ họ tên)' },
      { title: 'NGƯỜI NHẬN BÀN GIAO', note: '(Ký, ghi rõ họ tên)' },
      { title: 'TRƯỞNG BỘ PHẬN', note: '(Ký, duyệt)' },
      { title: 'NHÂN SỰ / GIÁM ĐỐC', note: '(Ký, duyệt)' },
    ],
    signersLayout: 'columns',
    description: 'Đơn xin nghỉ phép có quốc hiệu - tiêu ngữ, 4 ô tích loại nghỉ, bàn giao công việc và 4 cột ký duyệt.',
    keywords: ['don xin nghi phep', 'nghi phep', 'nhan su', 'lao dong', 'ban giao'],
  },
  {
    id: 'std-16',
    number: 16,
    domain: 'V. Nhân sự - Lao động',
    domainTag: 'Nhân sự - Lao động',
    title: 'BẢNG CHẤM CÔNG',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'CÔNG TY / ĐƠN VỊ ........................',
      leftMain: 'PHÒNG BAN / BỘ PHẬN ..................',
      rightTop: 'Tháng / Năm:',
      rightLines: ['Tháng ...... năm 20......'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'period', label: 'Kỳ chấm công', halfWidth: true, dottedWhenEmpty: true },
      { key: 'standardDays', label: 'Số ngày công chuẩn trong tháng', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'days1to15',
        title: 'PHẦN 1: NGÀY 01 ĐẾN NGÀY 15',
        columns: ['STT', 'Họ và tên', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', 'Công'],
        colWidths: ['4%', '16%', '4.8%', '4.8%', '4.8%', '4.8%', '4.8%', '4.8%', '4.8%', '4.8%', '4.8%', '4.8%', '4.8%', '4.8%', '4.8%', '4.8%', '4.8%', '8%'],
        defaultRowCount: 5,
        ultraCompact: true,
      },
      {
        key: 'days16to31',
        title: 'PHẦN 2: NGÀY 16 ĐẾN NGÀY 31 & TỔNG HỢP',
        columns: ['STT', 'Họ và tên', '16', '17', '18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31', 'Công'],
        colWidths: ['4%', '16%', '4.5%', '4.5%', '4.5%', '4.5%', '4.5%', '4.5%', '4.5%', '4.5%', '4.5%', '4.5%', '4.5%', '4.5%', '4.5%', '4.5%', '4.5%', '4.5%', '8%'],
        defaultRowCount: 5,
        ultraCompact: true,
      },
    ],
    referenceNote: 'Ký hiệu chấm công: X = Đi làm đủ công | P = Nghỉ phép năm | Ô = Nghỉ ốm | L = Nghỉ lễ | K = Nghỉ không lương | CT = Công tác.',
    signers: [
      { title: 'NGƯỜI CHẤM CÔNG', note: '(Ký, họ tên)' },
      { title: 'PHỤ TRÁCH BỘ PHẬN', note: '(Ký, họ tên)' },
      { title: 'PHÒNG NHÂN SỰ', note: '(Ký, họ tên)' },
      { title: 'GIÁM ĐỐC', note: '(Ký, đóng dấu)' },
    ],
    signersLayout: 'columns',
    compactLayout: true,
    description: 'Bảng chấm công tách 2 bảng ngày 1..15 và 16..31 kèm cột Công, ghi chú ký hiệu X, P, Ô, L, K, CT và 4 cột ký.',
    keywords: ['bang cham cong', 'cham cong', 'nhan su', 'lao dong', 'ngay cong', 'luong'],
  },
  {
    id: 'std-17',
    number: 17,
    domain: 'V. Nhân sự - Lao động',
    domainTag: 'Nhân sự - Lao động',
    title: 'PHIẾU ĐÁNH GIÁ NHÂN VIÊN',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'CÔNG TY / ĐƠN VỊ ........................',
      leftMain: 'PHÒNG NHÂN SỰ ..........................',
      rightTop: 'Kỳ đánh giá:',
      rightLines: ['Quý / Năm: ...................'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'employeeName', label: 'Họ và tên nhân viên', halfWidth: true, dottedWhenEmpty: true },
      { key: 'employeeCode', label: 'Mã nhân viên', halfWidth: true, dottedWhenEmpty: true },
      { key: 'position', label: 'Vị trí / Chức danh', halfWidth: true, dottedWhenEmpty: true },
      { key: 'department', label: 'Phòng ban', halfWidth: true, dottedWhenEmpty: true },
      { key: 'reviewer', label: 'Người đánh giá / Chức vụ', dottedWhenEmpty: true },
    ],
    checkboxes: [
      { key: 'rating', label: 'Xếp loại đánh giá', options: ['Xuất sắc', 'Tốt', 'Đạt yêu cầu', 'Cần cải thiện'], inline: true, position: 'after-tables' },
    ],
    tables: [
      {
        key: 'criteria',
        title: 'BẢNG TIÊU CHÍ ĐÁNH GIÁ (THANG ĐIỂM 1 - 5)',
        columns: ['STT', 'Tiêu chí đánh giá', 'Trọng số', 'Điểm (1-5)', 'Nhận xét / Minh chứng'],
        colWidths: ['7%', '31%', '13%', '13%', '36%'],
        defaultRowCount: 5,
        defaultRows: [
          ['1', 'Kết quả hoàn thành công việc / KPI', '30%', '', ''],
          ['2', 'Chất lượng & tiến độ thực hiện', '25%', '', ''],
          ['3', 'Chủ động, tinh thần trách nhiệm', '15%', '', ''],
          ['4', 'Phối hợp nhóm & giao tiếp', '15%', '', ''],
          ['5', 'Tuân thủ nội quy & văn hóa đơn vị', '15%', '', ''],
        ],
      },
    ],
    sections: [
      { key: 'improvementPlan', heading: 'Định hướng phát triển / Đề xuất:', placeholder: 'Đề xuất đào tạo, khen thưởng, điều chỉnh công việc...', lines: 2, isBoldHeading: true },
    ],
    signers: [
      { title: 'NHÂN VIÊN ĐƯỢC ĐÁNH GIÁ', note: '(Ký, họ tên)' },
      { title: 'QUẢN LÝ TRỰC TIẾP', note: '(Ký, họ tên)' },
      { title: 'PHÒNG NHÂN SỰ / DUYỆT', note: '(Ký, họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Phiếu đánh giá nhân viên bảng 5 cột tiêu chí trọng số, thang điểm 1–5, ô tích xếp loại và 3 cột ký.',
    keywords: ['danh gia nhan vien', 'kpi', 'nhan su', 'lao dong', 'xep loai', 'tieu chi'],
  },

  // =========================================================================
  // VI. LOGISTICS - VẬN TẢI - XUẤT NHẬP KHẨU (4 mẫu, KHÔNG quốc hiệu - tiêu ngữ)
  // =========================================================================
  {
    id: 'std-18',
    number: 18,
    domain: 'VI. Logistics - Vận tải - Xuất nhập khẩu',
    domainTag: 'Logistics - XNK',
    title: 'COMMERCIAL INVOICE',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    englishMode: true,
    customHeader: {
      leftTop: 'EXPORTER / SELLER',
      leftMain: '................................................',
      leftSub: 'Address / Tel / Email: ........................',
      rightTop: 'Invoice No.: ........................',
      rightLines: ['Date: ................................', 'Contract / PO No.: ................'],
    },
    showLocationDate: false,
    fields: [
      { key: 'consignee', label: 'Consignee / Buyer', multiline: true, lines: 2, dottedWhenEmpty: true },
      { key: 'portOfLoading', label: 'Port of Loading', halfWidth: true, dottedWhenEmpty: true },
      { key: 'portOfDischarge', label: 'Port of Discharge', halfWidth: true, dottedWhenEmpty: true },
      { key: 'incoterms', label: 'Incoterms / Currency', halfWidth: true, dottedWhenEmpty: true },
      { key: 'paymentTerms', label: 'Terms of Payment', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'goods',
        title: 'GOODS DESCRIPTION & VALUE',
        columns: ['No.', 'Description of Goods', 'HS Code', 'Quantity', 'Unit', 'Unit Price', 'Amount'],
        colWidths: ['6%', '34%', '13%', '11%', '9%', '13%', '14%'],
        defaultRowCount: 5,
        footerSummaryLabels: ['Subtotal', 'Freight', 'Insurance', 'Total'],
      },
    ],
    signers: [
      { title: 'AUTHORIZED SIGNATURE & STAMP', note: '(Seller / Exporter)' },
    ],
    signersLayout: 'columns',
    description: 'Commercial Invoice bảng 7 cột (No., Description of Goods, HS Code, Quantity, Unit, Unit Price, Amount) kèm Subtotal/Freight/Insurance/Total.',
    keywords: ['commercial invoice', 'hoa don thuong mai', 'logistics', 'xuat nhap khau', 'hs code', 'incoterms'],
  },
  {
    id: 'std-19',
    number: 19,
    domain: 'VI. Logistics - Vận tải - Xuất nhập khẩu',
    domainTag: 'Logistics - XNK',
    title: 'PACKING LIST',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    englishMode: true,
    customHeader: {
      leftTop: 'EXPORTER / SHIPPER',
      leftMain: '................................................',
      leftSub: 'Address / Tel: ................................',
      rightTop: 'Packing List No.: ................',
      rightLines: ['Date: ................................', 'Invoice No.: ........................'],
    },
    showLocationDate: false,
    fields: [
      { key: 'consignee', label: 'Consignee / Buyer', multiline: true, lines: 2, dottedWhenEmpty: true },
      { key: 'vesselFlight', label: 'Vessel / Flight No.', halfWidth: true, dottedWhenEmpty: true },
      { key: 'containerNo', label: 'Container / Seal No.', halfWidth: true, dottedWhenEmpty: true },
      { key: 'portOfLoading', label: 'Port of Loading', halfWidth: true, dottedWhenEmpty: true },
      { key: 'portOfDischarge', label: 'Port of Discharge', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'packing',
        title: 'PACKING DETAILS',
        columns: ['Carton / Package No.', 'Description of Goods', 'Quantity', 'Unit', 'Net Weight', 'Gross Weight', 'Dimensions'],
        colWidths: ['16%', '28%', '10%', '8%', '12%', '12%', '14%'],
        defaultRowCount: 5,
        footerSummaryLabels: ['Total Packages / NW / GW'],
      },
    ],
    signers: [
      { title: 'AUTHORIZED SIGNATURE & STAMP', note: '(Shipper / Exporter)' },
    ],
    signersLayout: 'columns',
    description: 'Packing List bảng 7 cột (Carton/Package No., Description, Quantity, Unit, Net Weight, Gross Weight, Dimensions).',
    keywords: ['packing list', 'phieu dong goi', 'logistics', 'xuat nhap khau', 'gross weight', 'net weight'],
  },
  {
    id: 'std-20',
    number: 20,
    domain: 'VI. Logistics - Vận tải - Xuất nhập khẩu',
    domainTag: 'Logistics - XNK',
    title: 'BILL OF LADING',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    englishMode: true,
    customHeader: {
      leftTop: 'CARRIER / SHIPPING LINE',
      leftMain: '................................................',
      rightTop: 'B/L No.: ............................',
      rightLines: ['Booking No.: ......................'],
    },
    showLocationDate: false,
    fields: [
      { key: 'shipper', label: 'Shipper', halfWidth: true, multiline: true, lines: 2, dottedWhenEmpty: true },
      { key: 'consignee', label: 'Consignee', halfWidth: true, multiline: true, lines: 2, dottedWhenEmpty: true },
      { key: 'notifyParty', label: 'Notify Party', halfWidth: true, dottedWhenEmpty: true },
      { key: 'vesselVoyage', label: 'Ocean Vessel / Voyage No.', halfWidth: true, dottedWhenEmpty: true },
      { key: 'portOfLoading', label: 'Port of Loading', halfWidth: true, dottedWhenEmpty: true },
      { key: 'portOfDischarge', label: 'Port of Discharge', halfWidth: true, dottedWhenEmpty: true },
      { key: 'placeOfDelivery', label: 'Place of Delivery', halfWidth: true, dottedWhenEmpty: true },
      { key: 'freightPayable', label: 'Freight Payable At', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [
      { key: 'original', label: 'Original', options: ['1/3', '2/3', '3/3'], inline: true, position: 'after-fields' },
    ],
    tables: [
      {
        key: 'cargo',
        title: 'PARTICULARS FURNISHED BY SHIPPER',
        columns: ['Marks & Nos.', 'No. of Packages', 'Description of Goods', 'Gross Weight', 'Measurement'],
        colWidths: ['18%', '15%', '35%', '16%', '16%'],
        defaultRowCount: 4,
      },
    ],
    signers: [
      { title: 'FOR THE CARRIER / MASTER', note: '(Signed at / Date)' },
    ],
    signersLayout: 'columns',
    description: 'Bill of Lading với ô tích Original 1/3, 2/3, 3/3 và bảng 5 cột Marks & Nos., Packages, Description, Gross Weight, Measurement.',
    keywords: ['bill of lading', 'van don', 'bl', 'logistics', 'van tai', 'xuat nhap khau', 'duong bien'],
  },
  {
    id: 'std-21',
    number: 21,
    domain: 'VI. Logistics - Vận tải - Xuất nhập khẩu',
    domainTag: 'Logistics - XNK',
    title: 'TỜ KHAI HÀNG XUẤT KHẨU CƯ DÂN BIÊN GIỚI',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      centeredTop: 'HẢI QUAN VIỆT NAM',
      centeredMain: 'CHI CỤC HẢI QUAN CỬA KHẨU ........................',
      centeredSub: 'Số tờ khai: .................... | Ngày đăng ký: ....../....../20......',
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'declarantName', label: 'Họ và tên người khai hải quan', halfWidth: true, dottedWhenEmpty: true },
      { key: 'idDocInfo', label: 'Số giấy tờ xuất nhập cảnh biên giới', halfWidth: true, dottedWhenEmpty: true },
      { key: 'address', label: 'Địa chỉ cư trú', dottedWhenEmpty: true },
      { key: 'borderGate', label: 'Cửa khẩu xuất cảnh', halfWidth: true, dottedWhenEmpty: true },
      { key: 'transport', label: 'Phương tiện vận chuyển', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'exportGoods',
        title: 'DANH MỤC HÀNG HÓA XUẤT KHẨU',
        columns: ['STT', 'Tên hàng hóa', 'Xuất xứ', 'ĐVT', 'Lượng hàng', 'Đơn giá', 'Trị giá', 'Ghi chép'],
        colWidths: ['6%', '25%', '12%', '8%', '11%', '12%', '13%', '13%'],
        defaultRowCount: 5,
        compact: true,
      },
    ],
    referenceNote: 'Mẫu tham khảo tờ khai nghiệp vụ cư dân biên giới (nền trắng, không bao gồm quốc huy).',
    signers: [
      { title: 'NGƯỜI KHAI HẢI QUAN', note: '(Ký, ghi rõ họ tên)' },
      { title: 'CÔNG CHỨC HẢI QUAN', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Tờ khai hàng xuất khẩu cư dân biên giới đầu trang HẢI QUAN VIỆT NAM, bảng 8 cột và 2 cột ký.',
    keywords: ['to khai', 'hai quan', 'xuat khau', 'bien gioi', 'logistics', 'xnk'],
  },

  // =========================================================================
  // VII. XÂY DỰNG - KIẾN TRÚC - KỸ THUẬT (3 mẫu)
  // =========================================================================
  {
    id: 'std-22',
    number: 22,
    domain: 'VII. Xây dựng - Kiến trúc - Kỹ thuật',
    domainTag: 'Xây dựng - Kỹ thuật',
    title: 'BIÊN BẢN NGHIỆM THU CÔNG VIỆC XÂY DỰNG',
    hasNationalHeader: true,
    nationalHeaderMode: 'center',
    docNumberLabel: 'Số: .../BBNT-...',
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'projectName', label: 'Công trình / Dự án', dottedWhenEmpty: true, boldLabel: true },
      { key: 'workItem', label: 'Hạng mục / Công việc nghiệm thu', dottedWhenEmpty: true },
      { key: 'timePlace', label: 'Thời gian / Địa điểm nghiệm thu', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'inspection',
        title: '2. ĐÁNH GIÁ CHẤT LƯỢNG CÔNG VIỆC XÂY DỰNG',
        columns: ['Nội dung kiểm tra', 'Yêu cầu thiết kế / tiêu chuẩn', 'Kết quả thực tế', 'Đánh giá'],
        colWidths: ['28%', '29%', '28%', '15%'],
        defaultRowCount: 5,
      },
    ],
    sections: [
      { key: 'participants', heading: '1. THÀNH PHẦN TRỰC TIẾP NGHIỆM THU', placeholder: '- Đại diện Chủ đầu tư / Ban QLDA: ...\n- Đại diện Tư vấn giám sát: ...\n- Đại diện Nhà thầu thi công: ...', lines: 3, isBoldHeading: true },
      { key: 'conclusion', heading: '3. KẾT LUẬN', placeholder: 'Chấp nhận nghiệm thu / Chấp nhận sau khi khắc phục / Không chấp nhận nghiệm thu...', lines: 2, isBoldHeading: true },
    ],
    signers: [
      { title: 'CHỦ ĐẦU TƯ', note: '(Ký, ghi rõ họ tên)' },
      { title: 'TƯ VẤN GIÁM SÁT', note: '(Ký, ghi rõ họ tên)' },
      { title: 'NHÀ THẦU THI CÔNG', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Biên bản nghiệm thu xây dựng có quốc hiệu - tiêu ngữ, 3 mục, bảng 4 cột đánh giá chất lượng và 3 cột ký.',
    keywords: ['bien ban nghiem thu', 'nghiem thu', 'xay dung', 'kien truc', 'ky thuat', 'cong trinh'],
  },
  {
    id: 'std-23',
    number: 23,
    domain: 'VII. Xây dựng - Kiến trúc - Kỹ thuật',
    domainTag: 'Xây dựng - Kỹ thuật',
    title: 'NHẬT KÝ THI CÔNG XÂY DỰNG',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'DỰ ÁN / CÔNG TRÌNH ........................',
      leftMain: 'NHÀ THẦU THI CÔNG ..........................',
      rightTop: 'Ngày / Tháng / Năm:',
      rightLines: ['....../....../20...... (Trang số: ....)'],
    },
    showLocationDate: false,
    fields: [
      { key: 'itemLocation', label: 'Hạng mục / Vị trí thi công', dottedWhenEmpty: true },
      { key: 'weatherMorning', label: 'Thời tiết (Sáng / Chiều)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'temperature', label: 'Nhiệt độ (°C)', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'resources',
        title: '1. NHÂN CÔNG VÀ MÁY MÓC THIẾT BỊ',
        columns: ['Nhóm nhân công / Thiết bị', 'Số lượng', 'Ca làm việc', 'Ghi chú'],
        colWidths: ['42%', '14%', '18%', '26%'],
        defaultRowCount: 3,
      },
      {
        key: 'workLog',
        title: '2. CHI TIẾT CÔNG VIỆC THI CÔNG TRONG NGÀY',
        columns: ['STT', 'Công việc / Vị trí', 'Khối lượng', 'Chất lượng / ATLĐ', 'Ghi chú'],
        colWidths: ['7%', '31%', '16%', '26%', '20%'],
        defaultRowCount: 4,
      },
    ],
    sections: [
      { key: 'issues', heading: '3. Ý kiến Tư vấn giám sát / Sự cố phát sinh:', placeholder: 'Ghi nhận sai khác thiết kế, chỉ đạo hiện trường, an toàn lao động...', lines: 2, isBoldHeading: true },
    ],
    signers: [
      { title: 'CHỈ HUY TRƯỞNG / KỸ SƯ THI CÔNG', note: '(Ký, ghi rõ họ tên)' },
      { title: 'TƯ VẤN GIÁM SÁT', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Nhật ký thi công không quốc hiệu gồm thời tiết, nhiệt độ, bảng nhân công/thiết bị, bảng công việc 5 cột và 2 cột ký.',
    keywords: ['nhat ky thi cong', 'thi cong', 'xay dung', 'kien truc', 'ky thuat', 'cong truong'],
  },
  {
    id: 'std-24',
    number: 24,
    domain: 'VII. Xây dựng - Kiến trúc - Kỹ thuật',
    domainTag: 'Xây dựng - Kỹ thuật',
    title: 'PHIẾU YÊU CẦU NGHIỆM THU',
    hasNationalHeader: true,
    nationalHeaderMode: 'center',
    docNumberLabel: 'Số: .../YCNT-...',
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    recipientLabel: 'Kính gửi:',
    recipientDefault: 'Tư vấn giám sát / Ban Quản lý dự án ........................',
    fields: [
      { key: 'projectName', label: 'Công trình / Dự án', dottedWhenEmpty: true, boldLabel: true },
      { key: 'contractor', label: 'Nhà thầu thi công', dottedWhenEmpty: true },
      { key: 'workItem', label: 'Hạng mục đề nghị nghiệm thu', dottedWhenEmpty: true },
      { key: 'location', label: 'Vị trí / Tầng / Khu vực', halfWidth: true, dottedWhenEmpty: true },
      { key: 'scheduledTime', label: 'Thời gian đề nghị nghiệm thu', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [],
    sections: [
      { key: 'description', heading: '1. NỘI DUNG ĐỀ NGHỊ NGHIỆM THU', placeholder: 'Mô tả khối lượng, phạm vi công việc đã hoàn thành và đủ điều kiện nghiệm thu...', lines: 3, isBoldHeading: true },
      { key: 'attachments', heading: '2. HỒ SƠ KÈM THEO', placeholder: '- Bản vẽ hoàn công / shopdrawing ...\n- Chứng chỉ vật tư, kết quả thí nghiệm ...', lines: 3, isBoldHeading: true },
      { key: 'tvgsResponse', heading: '3. Ý KIẾN XÁC NHẬN CỦA TƯ VẤN GIÁM SÁT', placeholder: 'Đồng ý nghiệm thu vào lúc ... / Yêu cầu bổ sung ...', lines: 2, isBoldHeading: true },
    ],
    signers: [
      { title: 'ĐẠI DIỆN NHÀ THẦU', note: '(Ký, ghi rõ họ tên)' },
      { title: 'TƯ VẤN GIÁM SÁT TIẾP NHẬN', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Phiếu yêu cầu nghiệm thu có quốc hiệu - tiêu ngữ, hồ sơ kèm theo và 2 cột ký Nhà thầu | TVGS.',
    keywords: ['phieu yeu cau nghiem thu', 'ycnt', 'xay dung', 'nghiem thu', 'ky thuat'],
  },

  // =========================================================================
  // VIII. BẢO HIỂM - BỒI THƯỜNG (2 mẫu)
  // =========================================================================
  {
    id: 'std-25',
    number: 25,
    domain: 'VIII. Bảo hiểm - Bồi thường',
    domainTag: 'Bảo hiểm - Bồi thường',
    title: 'GIẤY YÊU CẦU GIẢI QUYẾT QUYỀN LỢI BẢO HIỂM',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'CÔNG TY BẢO HIỂM ........................',
      leftMain: 'PHÒNG BỒI THƯỜNG ......................',
      rightTop: 'Số hồ sơ:',
      rightLines: ['HĐBH số: .......................'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'policyHolder', label: 'Bên mua bảo hiểm / Người được BH', halfWidth: true, dottedWhenEmpty: true },
      { key: 'policyNo', label: 'Số hợp đồng / Giấy chứng nhận BH', halfWidth: true, dottedWhenEmpty: true },
      { key: 'phone', label: 'Điện thoại liên hệ', halfWidth: true, dottedWhenEmpty: true },
      { key: 'email', label: 'Email nhận thông báo', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [],
    sections: [
      { key: 'sec1', heading: '1. THÔNG TIN SỰ KIỆN BẢO HIỂM / RỦI RO', placeholder: 'Ngày/giờ xảy ra, địa điểm, nguyên nhân sơ bộ, phạm vi thiệt hại/điều trị...', lines: 3, isBoldHeading: true },
      { key: 'sec2', heading: '2. SỐ TIỀN YÊU CẦU BỒI THƯỜNG', placeholder: 'Tổng số tiền đề nghị chi trả và chi tiết các khoản chi phí...', lines: 2, isBoldHeading: true },
      { key: 'sec3', heading: '3. PHƯƠNG THỨC NHẬN THANH TOÁN', placeholder: 'Chủ tài khoản, Số tài khoản, Ngân hàng / Chi nhánh hoặc nhận trực tiếp...', lines: 2, isBoldHeading: true },
      { key: 'sec4', heading: '4. HỒ SƠ CHỨNG TỪ GỬI KÈM', placeholder: '- Giấy ra viện / Hóa đơn tài chính / Biên bản xác nhận sự kiện / Bản tường trình...', lines: 2, isBoldHeading: true },
    ],
    signers: [
      { title: 'NGƯỜI YÊU CẦU BỒI THƯỜNG', note: '(Ký, ghi rõ họ tên)' },
      { title: 'CÁN BỘ TIẾP NHẬN HỒ SƠ', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Giấy yêu cầu giải quyết quyền lợi bảo hiểm gồm 4 mục thông tin rủi ro, thanh toán, hồ sơ gửi kèm và 2 cột ký.',
    keywords: ['bao hiem', 'boi thuong', 'quyen loi bao hiem', 'claim', 'rui ro'],
  },
  {
    id: 'std-26',
    number: 26,
    domain: 'VIII. Bảo hiểm - Bồi thường',
    domainTag: 'Bảo hiểm - Bồi thường',
    title: 'BẢN TƯỜNG TRÌNH SỰ KIỆN BẢO HIỂM',
    hasNationalHeader: true,
    nationalHeaderMode: 'center',
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    recipientLabel: 'Kính gửi:',
    recipientDefault: 'Công ty Bảo hiểm / Bộ phận Giám định Bồi thường ........................',
    fields: [
      { key: 'fullName', label: 'Họ và tên người tường trình', halfWidth: true, dottedWhenEmpty: true },
      { key: 'policyNo', label: 'Số hợp đồng bảo hiểm', halfWidth: true, dottedWhenEmpty: true },
      { key: 'address', label: 'Địa chỉ liên hệ', halfWidth: true, dottedWhenEmpty: true },
      { key: 'phone', label: 'Điện thoại', halfWidth: true, dottedWhenEmpty: true },
      { key: 'eventTimePlace', label: 'Thời gian & địa điểm xảy ra sự kiện', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [],
    sections: [
      { key: 'sec1', heading: '1. DIỄN BIẾN SỰ KIỆN', placeholder: 'Tường trình chi tiết, trung thực trình tự diễn biến, nguyên nhân và hậu quả/thiệt hại thực tế...', lines: 5, isBoldHeading: true },
      { key: 'sec2', heading: '2. NGƯỜI CHỨNG KIẾN (NẾU CÓ)', placeholder: 'Họ và tên, địa chỉ, số điện thoại liên hệ của người chứng kiến...', lines: 2, isBoldHeading: true },
      { key: 'sec3', heading: '3. TÀI LIỆU / HÌNH ẢNH KÈM THEO', placeholder: 'Hình ảnh hiện trường, hóa đơn, giấy xác nhận của cơ quan chức năng...', lines: 2, isBoldHeading: true },
    ],
    referenceNote: 'Tôi xin cam đoan toàn bộ nội dung tường trình trên là đúng sự thật và hoàn toàn chịu trách nhiệm trước pháp luật.',
    signers: [
      { title: 'NGƯỜI TƯỜNG TRÌNH', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Bản tường trình sự kiện bảo hiểm có quốc hiệu - tiêu ngữ, 3 mục diễn biến / nhân chứng / tài liệu kèm và 1 cột ký.',
    keywords: ['tuong trinh', 'su kien bao hiem', 'bao hiem', 'boi thuong', 'tai nan'],
  },

  // =========================================================================
  // IX. NÔNG NGHIỆP - MÔI TRƯỜNG (3 mẫu, KHÔNG quốc hiệu - tiêu ngữ)
  // =========================================================================
  {
    id: 'std-27',
    number: 27,
    domain: 'IX. Nông nghiệp - Môi trường',
    domainTag: 'Nông nghiệp - Môi trường',
    title: 'NHẬT KÝ SẢN XUẤT THEO VIETGAP',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'CƠ SỞ / HỢP TÁC XÃ SẢN XUẤT',
      leftMain: '................................................',
      rightTop: 'Mã số vùng trồng / lô:',
      rightLines: ['Vụ / Năm: ....................'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'cropType', label: 'Giống / Cây trồng - Vật nuôi', halfWidth: true, dottedWhenEmpty: true },
      { key: 'area', label: 'Diện tích / Quy mô (ha / m²)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'address', label: 'Địa chỉ vùng sản xuất', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'vietgapLog',
        title: 'BẢNG GHI CHÉP QUÁ TRÌNH CANH TÁC & THU HOẠCH',
        columns: [
          'Ngày',
          'Nội dung công việc',
          'Mục đích',
          'Vị trí / lô',
          'Lứa trái',
          'Vật tư / thuốc sử dụng',
          'Liều lượng',
          'Lượng dùng',
          'Sản lượng thu hoạch',
          'Ghi chú',
        ],
        colWidths: ['8%', '14%', '10%', '8%', '7%', '14%', '9%', '9%', '11%', '10%'],
        defaultRowCount: 6,
        ultraCompact: true,
      },
    ],
    signers: [
      { title: 'NGƯỜI GHI CHÉP / SẢN XUẤT', note: '(Ký, ghi rõ họ tên)' },
      { title: 'CÁN BỘ KỸ THUẬT / KIỂM TRA', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    compactLayout: true,
    description: 'Nhật ký sản xuất VietGAP bảng 10 cột theo dõi công việc, lô, vật tư/thuốc, liều lượng, sản lượng và 2 cột ký.',
    keywords: ['vietgap', 'nhat ky san xuat', 'nong nghiep', 'moi truong', 'trong trot', 'thu hoach'],
  },
  {
    id: 'std-28',
    number: 28,
    domain: 'IX. Nông nghiệp - Môi trường',
    domainTag: 'Nông nghiệp - Môi trường',
    title: 'NHẬT KÝ MUA VÀ SỬ DỤNG VẬT TƯ NÔNG NGHIỆP',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'CƠ SỞ / TRANG TRẠI / HTX',
      leftMain: '................................................',
      rightTop: 'Năm theo dõi:',
      rightLines: ['Năm 20......'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'owner', label: 'Chủ cơ sở / Người phụ trách', halfWidth: true, dottedWhenEmpty: true },
      { key: 'storageLocation', label: 'Vị trí kho bảo quản', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'purchase',
        title: '1. THEO DÕI MUA VẬT TƯ NÔNG NGHIỆP',
        columns: ['Ngày mua', 'Tên vật tư', 'Hoạt chất / Thành phần', 'ĐVT', 'Số lượng', 'Nhà cung cấp', 'Số lô / HSD', 'Ghi chú'],
        colWidths: ['10%', '16%', '17%', '7%', '9%', '16%', '13%', '12%'],
        defaultRowCount: 4,
        compact: true,
      },
      {
        key: 'usage',
        title: '2. THEO DÕI SỬ DỤNG VẬT TƯ',
        columns: ['Ngày dùng', 'Tên vật tư', 'Lô / Khu vực', 'Đối tượng', 'Liều lượng', 'Lượng xuất', 'Tồn kho', 'Người thực hiện'],
        colWidths: ['10%', '16%', '12%', '14%', '12%', '11%', '10%', '15%'],
        defaultRowCount: 4,
        compact: true,
      },
    ],
    signers: [
      { title: 'NGƯỜI LẬP NHẬT KÝ / THỦ KHO', note: '(Ký, ghi rõ họ tên)' },
      { title: 'XÁC NHẬN CHỦ CƠ SỞ', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    compactLayout: true,
    description: 'Nhật ký mua và sử dụng vật tư nông nghiệp gồm 2 bảng 8 cột (mua vật tư & theo dõi sử dụng) và 2 cột ký.',
    keywords: ['vat tu nong nghiep', 'phan bon', 'thuoc bvtv', 'nong nghiep', 'moi truong'],
  },
  {
    id: 'std-29',
    number: 29,
    domain: 'IX. Nông nghiệp - Môi trường',
    domainTag: 'Nông nghiệp - Môi trường',
    title: 'PHIẾU KIỂM TRA VÀ THU HOẠCH NÔNG SẢN',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'CƠ SỞ / HTX NÔNG NGHIỆP',
      leftMain: '................................................',
      rightTop: 'Mã lô thu hoạch:',
      rightLines: ['Số: ...................'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'productName', label: 'Tên nông sản / Giống', halfWidth: true, dottedWhenEmpty: true },
      { key: 'plotCode', label: 'Mã vùng trồng / Lô', halfWidth: true, dottedWhenEmpty: true },
      { key: 'buyer', label: 'Đơn vị thu mua / Điểm tập kết', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'preHarvest',
        title: '1. KIỂM TRA TRƯỚC THU HOẠCH',
        columns: ['STT', 'Tiêu chí kiểm tra', 'Yêu cầu / Thời gian cách ly', 'Kết quả thực tế', 'Đạt / Chưa đạt'],
        colWidths: ['7%', '28%', '25%', '24%', '16%'],
        defaultRowCount: 4,
      },
      {
        key: 'harvestInfo',
        title: '2. THÔNG TIN THU HOẠCH',
        columns: ['Ngày thu hoạch', 'Lô / Khu vực', 'Khối lượng (kg)', 'Phân loại', 'Bao bì / Đóng gói', 'Ghi chú'],
        colWidths: ['15%', '15%', '15%', '15%', '20%', '20%'],
        defaultRowCount: 4,
      },
    ],
    signers: [
      { title: 'NGƯỜI KIỂM TRA', note: '(Ký, ghi rõ họ tên)' },
      { title: 'NGƯỜI PHỤ TRÁCH THU HOẠCH', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Phiếu kiểm tra & thu hoạch nông sản gồm bảng 5 cột kiểm tra trước thu hoạch + bảng 6 cột thông tin thu hoạch.',
    keywords: ['thu hoach', 'nong san', 'kiem tra', 'nong nghiep', 'moi truong', 'cach ly'],
  },

  // =========================================================================
  // X. THƯƠNG MẠI - BÁN HÀNG - BÁN LẺ (3 mẫu, KHÔNG quốc hiệu - tiêu ngữ)
  // =========================================================================
  {
    id: 'std-30',
    number: 30,
    domain: 'X. Thương mại - Bán hàng - Bán lẻ',
    domainTag: 'Thương mại - Bán lẻ',
    title: 'ĐƠN ĐẶT HÀNG / PURCHASE ORDER',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'CÔNG TY / ĐƠN VỊ MUA HÀNG',
      leftMain: '................................................',
      leftSub: 'Địa chỉ / MST / ĐT: ........................',
      rightTop: 'Số PO:',
      rightLines: ['Số: ....../PO-......', 'Ngày đặt: ....../....../20......'],
    },
    showLocationDate: false,
    fields: [
      { key: 'supplier', label: 'Nhà cung cấp', halfWidth: true, dottedWhenEmpty: true },
      { key: 'supplierContact', label: 'Người liên hệ / ĐT', halfWidth: true, dottedWhenEmpty: true },
      { key: 'deliveryAddress', label: 'Địa điểm giao hàng', halfWidth: true, dottedWhenEmpty: true },
      { key: 'deliveryDate', label: 'Ngày giao dự kiến', halfWidth: true, dottedWhenEmpty: true },
      { key: 'paymentTerms', label: 'Điều khoản thanh toán', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'poItems',
        title: 'CHI TIẾT HÀNG HÓA ĐẶT MUA',
        columns: ['STT', 'Mã hàng', 'Tên hàng / quy cách', 'ĐVT', 'Số lượng', 'Đơn giá', 'Thành tiền'],
        colWidths: ['6%', '13%', '33%', '8%', '11%', '14%', '15%'],
        defaultRowCount: 5,
        footerSummaryLabels: ['Cộng tiền hàng', 'Thuế GTGT', 'Tổng thanh toán'],
      },
    ],
    signers: [
      { title: 'NGƯỜI LẬP ĐƠN', note: '(Ký, họ tên)' },
      { title: 'TRƯỞNG PHÒNG MUA HÀNG', note: '(Ký, họ tên)' },
      { title: 'GIÁM ĐỐC DUYỆT', note: '(Ký, đóng dấu)' },
      { title: 'NHÀ CUNG CẤP XÁC NHẬN', note: '(Ký, đóng dấu)' },
    ],
    signersLayout: 'columns',
    description: 'Đơn đặt hàng / Purchase Order bảng 7 cột chi tiết hàng hóa, tổng cộng và 4 cột ký duyệt.',
    keywords: ['don dat hang', 'purchase order', 'po', 'thuong mai', 'ban hang', 'ban le'],
  },
  {
    id: 'std-31',
    number: 31,
    domain: 'X. Thương mại - Bán hàng - Bán lẻ',
    domainTag: 'Thương mại - Bán lẻ',
    title: 'PHIẾU GIAO HÀNG',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'ĐƠN VỊ GIAO HÀNG / NHÀ CUNG CẤP',
      leftMain: '................................................',
      leftSub: 'Địa chỉ / ĐT: ................................',
      rightTop: 'Số phiếu giao:',
      rightLines: ['Số: ....../PGH-......', 'Theo PO số: ................'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'receiver', label: 'Đơn vị / Người nhận hàng', halfWidth: true, dottedWhenEmpty: true },
      { key: 'receiverPhone', label: 'Điện thoại người nhận', halfWidth: true, dottedWhenEmpty: true },
      { key: 'address', label: 'Địa chỉ giao hàng', dottedWhenEmpty: true },
      { key: 'shipper', label: 'Người giao / Biển số xe', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'deliveryItems',
        title: 'DANH SÁCH HÀNG HÓA BÀN GIAO',
        columns: ['STT', 'Mã hàng', 'Tên hàng hóa', 'ĐVT', 'Số lượng đặt', 'Số lượng giao', 'Tình trạng'],
        colWidths: ['6%', '13%', '33%', '8%', '12%', '12%', '16%'],
        defaultRowCount: 6,
      },
    ],
    signers: [
      { title: 'NGƯỜI LẬP PHIẾU', note: '(Ký, họ tên)' },
      { title: 'NGƯỜI GIAO HÀNG', note: '(Ký, họ tên)' },
      { title: 'NGƯỜI NHẬN HÀNG', note: '(Ký, ghi rõ họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Phiếu giao hàng bảng 7 cột (STT, Mã hàng, Tên hàng, ĐVT, SL đặt, SL giao, Tình trạng) và 3 cột ký.',
    keywords: ['phieu giao hang', 'giao nhan', 'thuong mai', 'ban hang', 'ban le'],
  },
  {
    id: 'std-32',
    number: 32,
    domain: 'X. Thương mại - Bán hàng - Bán lẻ',
    domainTag: 'Thương mại - Bán lẻ',
    title: 'PHIẾU ĐỔI / TRẢ HÀNG',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'CỬA HÀNG / CÔNG TY ........................',
      leftMain: 'BỘ PHẬN CSKH / KHO ........................',
      rightTop: 'Số phiếu đổi/trả:',
      rightLines: ['Số: ....../ĐTH-......', 'Hóa đơn gốc: ..............'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'customerName', label: 'Họ và tên khách hàng', halfWidth: true, dottedWhenEmpty: true },
      { key: 'phone', label: 'Điện thoại liên hệ', halfWidth: true, dottedWhenEmpty: true },
      { key: 'purchaseDate', label: 'Ngày mua hàng', halfWidth: true, dottedWhenEmpty: true },
      { key: 'returnReason', label: 'Lý do đổi / trả', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'returnItems',
        title: 'CHI TIẾT SẢN PHẨM ĐỔI / TRẢ',
        columns: ['STT', 'Mã hàng', 'Tên sản phẩm', 'SL trả', 'Tình trạng', 'Hướng xử lý', 'SL đổi / hoàn'],
        colWidths: ['6%', '13%', '27%', '10%', '15%', '16%', '13%'],
        defaultRowCount: 5,
      },
    ],
    sections: [
      { key: 'refundNote', heading: 'Ghi chú hoàn tiền / bù chênh lệch:', placeholder: 'Số tiền hoàn lại hoặc chênh lệch đổi hàng...', lines: 2, isBoldHeading: true },
    ],
    signers: [
      { title: 'KHÁCH HÀNG', note: '(Ký, họ tên)' },
      { title: 'NHÂN VIÊN TIẾP NHẬN / KHO', note: '(Ký, họ tên)' },
      { title: 'QUẢN LÝ PHÊ DUYỆT', note: '(Ký, họ tên)' },
    ],
    signersLayout: 'columns',
    description: 'Phiếu đổi / trả hàng bảng 7 cột (STT, Mã hàng, Tên SP, SL trả, Tình trạng, Hướng xử lý, SL đổi/hoàn) và 3 cột ký.',
    keywords: ['doi tra hang', 'tra hang', 'hoan tien', 'thuong mai', 'ban hang', 'ban le', 'cskh'],
  },

  // =========================================================================
  // XI. SẢN XUẤT - CÔNG NGHIỆP - KIỂM SOÁT CHẤT LƯỢNG (3 mẫu, KHÔNG quốc hiệu)
  // =========================================================================
  {
    id: 'std-33',
    number: 33,
    domain: 'XI. Sản xuất - Công nghiệp - Kiểm soát chất lượng',
    domainTag: 'Sản xuất - QC',
    title: 'LỆNH SẢN XUẤT',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'NHÀ MÁY / CÔNG TY ........................',
      leftMain: 'PHÒNG KẾ HOẠCH SẢN XUẤT ..............',
      rightTop: 'Số lệnh SX:',
      rightLines: ['Số: ....../LSX-......', 'Kế hoạch số: ..............'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'productName', label: 'Tên thành phẩm / Mã SP', halfWidth: true, dottedWhenEmpty: true },
      { key: 'quantity', label: 'Số lượng đặt sản xuất', halfWidth: true, dottedWhenEmpty: true },
      { key: 'workshop', label: 'Phân xưởng / Chuyền thực hiện', halfWidth: true, dottedWhenEmpty: true },
      { key: 'timeframe', label: 'Thời gian bắt đầu – hoàn thành', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'bom',
        title: '1. ĐỊNH MỨC NGUYÊN VẬT LIỆU (BOM)',
        columns: ['STT', 'Mã NVL', 'Tên nguyên vật liệu', 'ĐVT', 'Định mức', 'SL cấp phát', 'Ghi chú'],
        colWidths: ['6%', '12%', '30%', '8%', '13%', '14%', '17%'],
        defaultRowCount: 4,
      },
      {
        key: 'stages',
        title: '2. CÁC CÔNG ĐOẠN SẢN XUẤT',
        columns: ['STT', 'Công đoạn / Tổ thực hiện', 'Máy / Thiết bị', 'Tiến độ dự kiến', 'Ghi chú kỹ thuật'],
        colWidths: ['7%', '29%', '20%', '20%', '24%'],
        defaultRowCount: 4,
      },
    ],
    signers: [
      { title: 'NGƯỜI LẬP LỆNH', note: '(Ký, họ tên)' },
      { title: 'QUẢN ĐỐC / PHÂN XƯỞNG', note: '(Ký, họ tên)' },
      { title: 'BỘ PHẬN QC', note: '(Ký, họ tên)' },
      { title: 'GIÁM ĐỐC SẢN XUẤT', note: '(Ký, duyệt)' },
    ],
    signersLayout: 'columns',
    compactLayout: true,
    description: 'Lệnh sản xuất gồm bảng định mức NVL 7 cột + bảng công đoạn 5 cột và 4 cột ký duyệt.',
    keywords: ['lenh san xuat', 'lsx', 'san xuat', 'cong nghiep', 'dinh muc', 'nvl', 'bom'],
  },
  {
    id: 'std-34',
    number: 34,
    domain: 'XI. Sản xuất - Công nghiệp - Kiểm soát chất lượng',
    domainTag: 'Sản xuất - QC',
    title: 'PHIẾU KIỂM TRA CHẤT LƯỢNG SẢN PHẨM (QC)',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'NHÀ MÁY / CÔNG TY ........................',
      leftMain: 'PHÒNG QUẢN LÝ CHẤT LƯỢNG (QC)',
      rightTop: 'Mã phiếu QC:',
      rightLines: ['Số: ....../QC-......', 'Lô SX số: ....................'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'productName', label: 'Tên sản phẩm / Mã SP', halfWidth: true, dottedWhenEmpty: true },
      { key: 'lotQty', label: 'Cỡ lô / Số mẫu kiểm', halfWidth: true, dottedWhenEmpty: true },
      { key: 'stage', label: 'Công đoạn kiểm (IQC / IPQC / OQC)', halfWidth: true, dottedWhenEmpty: true },
      { key: 'standard', label: 'Tiêu chuẩn áp dụng', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'qcChecks',
        title: 'KẾT QUẢ KIỂM TRA CÁC CHỈ TIÊU',
        columns: ['STT', 'Chỉ tiêu kiểm tra', 'Tiêu chuẩn / giới hạn', 'Kết quả đo', 'Đạt / Không đạt', 'Ghi chú'],
        colWidths: ['6%', '25%', '22%', '16%', '15%', '16%'],
        defaultRowCount: 6,
      },
    ],
    sections: [
      { key: 'disposition', heading: 'Kết luận / Hướng xử lý lô hàng:', placeholder: 'Chấp nhận nhập kho / Sàng lọc lại / Tái chế / Loại bỏ...', lines: 2, isBoldHeading: true },
    ],
    signers: [
      { title: 'NHÂN VIÊN QC', note: '(Ký, ghi rõ họ tên)' },
      { title: 'ĐẠI DIỆN SẢN XUẤT', note: '(Ký, ghi rõ họ tên)' },
      { title: 'TRƯỞNG PHÒNG QC', note: '(Ký, phê duyệt)' },
    ],
    signersLayout: 'columns',
    description: 'Phiếu kiểm tra chất lượng (QC) bảng 6 cột chỉ tiêu, tiêu chuẩn, kết quả đo, đạt/không đạt và 3 cột ký.',
    keywords: ['qc', 'kiem tra chat luong', 'san xuat', 'cong nghiep', 'dat khong dat', 'iqc', 'oqc'],
  },
  {
    id: 'std-35',
    number: 35,
    domain: 'XI. Sản xuất - Công nghiệp - Kiểm soát chất lượng',
    domainTag: 'Sản xuất - QC',
    title: 'NHẬT KÝ BẢO TRÌ THIẾT BỊ',
    hasNationalHeader: false,
    nationalHeaderMode: 'none',
    customHeader: {
      leftTop: 'NHÀ MÁY / CÔNG TY ........................',
      leftMain: 'PHÒNG CƠ ĐIỆN / BẢO TRÌ ..............',
      rightTop: 'Mã thiết bị:',
      rightLines: ['Tên máy: ....................', 'Năm: 20......'],
    },
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields: [
      { key: 'machineName', label: 'Tên thiết bị / Dây chuyền', halfWidth: true, dottedWhenEmpty: true },
      { key: 'location', label: 'Vị trí lắp đặt / Phân xưởng', halfWidth: true, dottedWhenEmpty: true },
      { key: 'specs', label: 'Model / Số serial / Công suất', dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [
      {
        key: 'maintenance',
        title: 'LỊCH SỬ BẢO TRÌ - SỬA CHỮA THIẾT BỊ',
        columns: [
          'Ngày thực hiện',
          'Hạng mục bảo trì / kiểm tra',
          'Tình trạng trước bảo trì',
          'Công việc đã thực hiện',
          'Vật tư thay thế',
          'Người thực hiện',
          'Xác nhận',
        ],
        colWidths: ['11%', '17%', '16%', '19%', '14%', '13%', '10%'],
        defaultRowCount: 6,
        compact: true,
      },
    ],
    signers: [
      { title: 'KỸ THUẬT VIÊN BẢO TRÌ', note: '(Ký, họ tên)' },
      { title: 'TỔ TRƯỞNG VẬN HÀNH', note: '(Ký, họ tên)' },
      { title: 'TRƯỞNG PHÒNG KỸ THUẬT', note: '(Ký, duyệt)' },
    ],
    signersLayout: 'columns',
    description: 'Nhật ký bảo trì thiết bị bảng 7 cột (Ngày, Hạng mục, Tình trạng trước, Công việc, Vật tư thay thế, Người thực hiện, Xác nhận) và 3 cột ký.',
    keywords: ['bao tri', 'nhat ky bao tri', 'thiet bi', 'sua chua', 'san xuat', 'cong nghiep', 'co dien'],
  },
];

function groupFieldsIntoRows(fields: StandardFieldDef[]): StandardFieldDef[][] {
  const rows: StandardFieldDef[][] = [];
  let pendingHalf: StandardFieldDef | null = null;
  for (const f of fields) {
    if (f.halfWidth) {
      if (pendingHalf) {
        rows.push([pendingHalf, f]);
        pendingHalf = null;
      } else {
        pendingHalf = f;
      }
    } else {
      if (pendingHalf) {
        rows.push([pendingHalf]);
        pendingHalf = null;
      }
      rows.push([f]);
    }
  }
  if (pendingHalf) rows.push([pendingHalf]);
  return rows;
}

function pushSectionBlocks(blocks: StandardFormBlock[], prefix: string, sec: StandardSectionDef) {
  blocks.push({
    type: 'section-heading',
    id: `${prefix}-sh-${sec.key}`,
    heading: sec.heading,
    bold: sec.isBoldHeading,
    centered: sec.centered,
  });
  if (sec.hasTextArea !== false) {
    blocks.push({
      type: 'dots-lines',
      id: `${prefix}-dl-${sec.key}`,
      key: sec.key,
      heading: sec.heading,
      lines: sec.lines ?? 2,
      placeholder: sec.placeholder,
    });
  }
}

function buildCanonicalBlocks(tpl: RawStandardFormTemplate): StandardFormBlock[] {
  const blocks: StandardFormBlock[] = [];
  const p = tpl.id;

  // 1. Header — strictly national-header ONLY when hasNationalHeader === true
  if (tpl.hasNationalHeader && tpl.nationalHeaderMode !== 'none') {
    blocks.push({
      type: 'national-header',
      id: `${p}-nh`,
      mode: tpl.nationalHeaderMode,
      showLeftOrg: tpl.nationalHeaderMode === 'split',
      showDocNumber: Boolean(tpl.docNumberLabel),
      showLocationDate: tpl.showLocationDate,
    });
  } else if (tpl.customHeader) {
    blocks.push({
      type: 'org-header',
      id: `${p}-oh`,
      leftTop: tpl.customHeader.leftTop,
      leftMain: tpl.customHeader.leftMain,
      leftSub: tpl.customHeader.leftSub,
      rightTop: tpl.customHeader.rightTop,
      rightLines: tpl.customHeader.rightLines,
      centeredTop: tpl.customHeader.centeredTop,
      centeredMain: tpl.customHeader.centeredMain,
      centeredSub: tpl.customHeader.centeredSub,
      showFormBoxRight: tpl.customHeader.showFormBoxRight,
    });
  }

  // 2. Title (with optional date line strictly only when non-national & showLocationDate, plus recipient if defined)
  blocks.push({
    type: 'title',
    id: `${p}-title`,
    subtitle: tpl.subtitle,
    showLocationDateBelow: !tpl.hasNationalHeader && tpl.showLocationDate,
    recipientLabel: tpl.recipientLabel,
    recipientCentered: tpl.number === 1,
    recipientItalic: tpl.number === 1,
  });

  // 3. Special exact interleaved ordering baked into data blocks for #06 (Phiếu khám), #08 (Đề cương HP), #22 (BBNT), #05/#07 (Y tế)
  const fieldRows = groupFieldsIntoRows(tpl.fields);
  const pushAllFields = () => {
    fieldRows.forEach((row, idx) => {
      blocks.push({
        type: 'fields-row',
        id: `${p}-fr-${idx}`,
        fields: row,
      });
    });
  };

  const pushCheckboxes = (positions: Array<string | undefined>) => {
    tpl.checkboxes
      .filter((cb) => positions.includes(cb.position))
      .forEach((cb) => {
        blocks.push({
          type: 'checkbox-row',
          id: `${p}-cb-${cb.key}`,
          checkbox: cb,
        });
      });
  };

  const pushTables = (keys?: string[]) => {
    const list = keys ? tpl.tables.filter((t) => keys.includes(t.key)) : tpl.tables;
    list.forEach((tbl) => {
      blocks.push({
        type: 'table',
        id: `${p}-tbl-${tbl.key}`,
        table: tbl,
      });
    });
  };

  const pushSections = (keys?: string[]) => {
    const secs = tpl.sections || [];
    const list = keys ? secs.filter((s) => keys.includes(s.key)) : secs;
    list.forEach((sec) => pushSectionBlocks(blocks, p, sec));
  };

  if (tpl.number === 5 || tpl.number === 7) {
    // Đơn thuốc / Xét nghiệm: fields -> checkboxes -> table -> sections (Lời dặn / Nhận xét)
    pushAllFields();
    pushCheckboxes([undefined, 'after-fields', 'before-tables']);
    pushTables();
    pushCheckboxes(['after-tables']);
    pushSections();
  } else if (tpl.number === 6) {
    // Phiếu khám bệnh: fields -> checkboxes -> I. Lý do -> II. Bảng sinh tồn -> III. Khám lâm sàng & Hẹn tái khám
    pushAllFields();
    pushCheckboxes([undefined, 'after-fields', 'before-tables']);
    pushSections(['reasonHistory']);
    pushTables(['vitals']);
    pushSections(['clinicalDiag', 'followUp']);
  } else if (tpl.number === 8) {
    // Đề cương học phần: 1. Thông tin -> 2. Mô tả -> 3. CLO -> 4. Kế hoạch dạy -> 5. Đánh giá -> Học liệu
    blocks.push({ type: 'section-heading', id: `${p}-sh-info`, heading: '1. THÔNG TIN HỌC PHẦN', bold: true });
    pushAllFields();
    pushSections(['description']);
    pushTables(['clo', 'teachingPlan', 'assessment']);
    pushSections(['materials']);
  } else if (tpl.number === 22) {
    // BBNT xây dựng: fields -> 1. Thành phần -> 2. Bảng kiểm tra -> 3. Kết luận
    pushAllFields();
    pushSections(['participants']);
    pushTables(['inspection']);
    pushSections(['conclusion']);
  } else {
    pushAllFields();
    pushCheckboxes([undefined, 'after-fields', 'before-tables']);
    pushSections();
    pushTables();
    pushCheckboxes(['after-tables']);
  }

  // 4. Reference note (if present)
  if (tpl.referenceNote) {
    blocks.push({
      type: 'note',
      id: `${p}-note`,
      text: tpl.referenceNote,
    });
  }

  // 5. Signatures block (exact columns count or recipients-and-signer)
  blocks.push({
    type: 'signatures',
    id: `${p}-sig`,
    layout: tpl.signersLayout,
    signers: tpl.signers,
    defaultRecipients: tpl.defaultRecipients,
  });

  return blocks;
}

export const STANDARD_TEMPLATES_35: StandardFormTemplate[] = RAW_STANDARD_TEMPLATES_35.map((raw) => ({
  ...raw,
  blocks: buildCanonicalBlocks(raw),
}));

export function getStandardTemplateById(id: string): StandardFormTemplate | undefined {
  return STANDARD_TEMPLATES_35.find((t) => t.id === id);
}

/**
 * Trả về ngày/tháng/năm hôm nay theo giờ máy người dùng (new Date()):
 * VD: getTodayVietnameseDate("Hà Nội") -> "Hà Nội, ngày 31 tháng 12 năm 2026"
 * VD: getTodayVietnameseDate("") -> "ngày 31 tháng 12 năm 2026"
 */
export function getTodayVietnameseDate(location = 'Hà Nội'): string {
  const d = new Date();
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const datePart = `ngày ${day} tháng ${month} năm ${year}`;
  const cleanLoc = (location ?? '')
    .replace(/[._…]+/g, '')
    .replace(/[,;:\s]+$/g, '')
    .trim();
  return cleanLoc ? `${cleanLoc}, ${datePart}` : datePart;
}

export function isPlaceholderDateText(value: string | undefined | null): boolean {
  const v = (value ?? '').trim();
  if (!v) return true;
  return (
    /ngày\s*[._…]+/i.test(v) ||
    /tháng\s*[._…]+/i.test(v) ||
    /năm\s*(?:20)?[._…]+/i.test(v) ||
    /[._…]{2,}\s*\/\s*[._…]{2,}/.test(v) ||
    /^\s*[._…\s/\-,]+\s*$/.test(v)
  );
}

export function extractLocationFromDateLine(templateDateLine?: string): string {
  const raw = (templateDateLine ?? '').trim();
  if (!raw) return 'Hà Nội';
  const match = raw.match(/^([^,]+),\s*ngày/i);
  if (match) {
    const candidate = match[1].replace(/[._…]+/g, '').trim();
    if (candidate) return candidate;
  }
  return 'Hà Nội';
}

export function isAutoFillableDateField(label: string, key: string): boolean {
  const norm = (s: string) =>
    (s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  const l = norm(label);
  const k = norm(key);

  if (
    /\b(sinh|het han|hsd|han chot|han nop|deadline|ket thuc|du kien|phong van|ngay thi|ky hop dong goc|ngay ky goc)\b/.test(
      l
    ) ||
    /(birth|dob|expir|deadline|enddate|expected|interview|exam)/i.test(k)
  ) {
    return false;
  }

  if (/\b(so ngay|ngay cong|ngay phep|nghi|thoi han|gio)\b/.test(l)) {
    return false;
  }

  if (
    /\bngay\b/.test(l) &&
    /(lap|ban hanh|ky|ghi|chot|theo doi|thuc hien|truc|sang loc|cap phat|tiem|kiem tra|giang|diem danh|khao sat|ban giao|chung tu|nhap kho|xuat kho|kiem ke|mua|dat|thanh toan|phat sinh|hieu luc|ap dung|lam|bao cao|dang ky|tiep nhan|tao|de nghi|xac nhan|gui|nhan|nop|cap|moi|hien tai)/.test(
      l
    )
  ) {
    return true;
  }

  if (/^\s*ngay(\s*[/,-]?\s*thang(\s*[/,-]?\s*nam)?)?\s*[:：]?\s*$/.test(l)) {
    return true;
  }

  if (
    /(^date$|^(issue|created|doc|form|report|purchase|order|sign|effective|record|check|log|handover|entry|receipt)date$)/i.test(
      k
    )
  ) {
    return true;
  }

  return false;
}

export function resolveAutoFilledLocationDate(templateDateLine?: string): string {
  const raw = (templateDateLine ?? '').trim();
  if (raw && !isPlaceholderDateText(raw)) return raw;
  // If template starts directly with "Ngày ..." (no location prefix), keep no location prefix
  if (/^ngày\s*[._…]+/i.test(raw)) {
    const todayNoLoc = getTodayVietnameseDate('');
    return /^Ngày/.test(raw)
      ? todayNoLoc.charAt(0).toUpperCase() + todayNoLoc.slice(1)
      : todayNoLoc;
  }
  return getTodayVietnameseDate(extractLocationFromDateLine(raw));
}

export function resolveAutoFilledDateForField(existing?: string): string {
  const raw = (existing ?? '').trim();
  if (raw && !isPlaceholderDateText(raw)) return raw;
  if (/^([^,]+),\s*ngày/i.test(raw)) {
    return getTodayVietnameseDate(extractLocationFromDateLine(raw));
  }
  const todayNoLoc = getTodayVietnameseDate('');
  return /^Ngày/.test(raw)
    ? todayNoLoc.charAt(0).toUpperCase() + todayNoLoc.slice(1)
    : todayNoLoc;
}

/**
 * Hàm duy nhất khởi tạo values cho MỌI nơi (thẻ Bước 2, màn hình chỉnh sửa, xuất .docx / .pdf).
 * Tự điền ngày/tháng/năm hôm nay (giờ máy người dùng) vào mọi trường ngày trống hoặc dạng dấu chấm.
 */
export function createInitialFormValues(tpl: StandardFormTemplate): StandardFormValues {
  const fields: Record<string, string> = {};
  const checkboxes: Record<string, string[]> = {};
  const tables: Record<string, string[][]> = {};
  const sections: Record<string, string> = {};
  const footerSummary: Record<string, string> = {};

  for (const blk of tpl.blocks) {
    if (blk.type === 'fields-row') {
      for (const f of blk.fields) {
        const rawDefault = f.defaultValue ?? '';
        if (
          isAutoFillableDateField(f.label, f.key) &&
          isPlaceholderDateText(rawDefault)
        ) {
          fields[f.key] = resolveAutoFilledDateForField(rawDefault);
        } else if (
          rawDefault &&
          isPlaceholderDateText(rawDefault) &&
          /ngày\s*[._…]+/i.test(rawDefault)
        ) {
          fields[f.key] = resolveAutoFilledDateForField(rawDefault);
        } else {
          fields[f.key] = rawDefault;
        }
      }
    } else if (blk.type === 'checkbox-row') {
      checkboxes[blk.checkbox.key] = blk.checkbox.defaultSelected
        ? [...blk.checkbox.defaultSelected]
        : [];
    } else if (blk.type === 'dots-lines') {
      const matchedSec = (tpl.sections || []).find((s) => s.key === blk.key);
      sections[blk.key] = matchedSec?.defaultValue ?? '';
    } else if (blk.type === 'table') {
      const tbl = blk.table;
      if (tbl.defaultRows && tbl.defaultRows.length > 0) {
        tables[tbl.key] = tbl.defaultRows.map((r) => [...r]);
      } else {
        const rows: string[][] = [];
        for (let i = 0; i < tbl.defaultRowCount; i++) {
          rows.push(
            tbl.columns.map((col, cIdx) => {
              if (cIdx === 0 && /^(stt|no\.?)$/i.test(col.trim())) return String(i + 1);
              return '';
            })
          );
        }
        tables[tbl.key] = rows;
      }
      for (const label of tbl.footerSummaryLabels || []) {
        footerSummary[`${tbl.key}:${label}`] = '';
      }
    }
  }

  const cleanStampPart = (raw?: string): string => {
    const s = (raw || '')
      .replace(/^(đơn vị|địa chỉ|bộ phận|công ty|cơ sở)\s*:\s*/i, '')
      .replace(/\.{2,}/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();
    if (!s || /^[\s._\-/]+$/.test(s)) return '';
    return s;
  };
  const rawLeftTop = cleanStampPart(tpl.customHeader?.leftTop);
  const rawLeftMain = cleanStampPart(tpl.customHeader?.leftMain);
  const stampOuter =
    rawLeftTop && !/^ĐỊA CHỈ/i.test(tpl.customHeader?.leftTop || '')
      ? rawLeftTop
      : tpl.domainTag.toUpperCase();
  const stampInner =
    rawLeftMain && !/^ĐỊA CHỈ/i.test(tpl.customHeader?.leftMain || '')
      ? rawLeftMain.replace(/^TÊN\s+/, '')
      : 'MẪU NỘI BỘ';

  return {
    titleOverride: tpl.title,
    superiorOrg: tpl.customHeader?.leftTop ?? '',
    orgName: tpl.customHeader?.leftMain ?? '',
    orgSubLine: tpl.customHeader?.leftSub ?? '',
    docNumber: tpl.docNumberLabel ?? '',
    locationDate: tpl.showLocationDate
      ? resolveAutoFilledLocationDate(tpl.locationDateDefault ?? DEFAULT_LOC_DATE)
      : '',
    recipient: tpl.recipientDefault && !tpl.recipientDefault.includes('...') ? tpl.recipientDefault : '',
    fields,
    checkboxes,
    tables,
    sections,
    signerNames: {},
    footerSummary,
    recipientsText: (tpl.defaultRecipients || []).join('\n'),
    stamp: {
      enabled: false,
      outerText: stampOuter,
      innerText: stampInner,
      color: '#c81e1e',
      rotation: -8,
      offsetX: 0,
      offsetY: 0,
    },
    ...(tpl.id === 'std-05' || tpl.id === 'std-06'
      ? {
          clinicalSafety: {
            allergyStatus: 'unknown' as const,
            allergyDetail: '',
            comorbidities: '',
            pregnancyStatus: 'na' as const,
            icd10: '',
            heightCm: '',
          },
        }
      : {}),
    isLocked: false,
    versionNumber: 1,
    auditLog: [],
  };
}

export const createInitialStandardValues = createInitialFormValues;

export function filterStandardTemplates(
  templates: StandardFormTemplate[],
  opts: { domain?: string; keyword?: string }
): StandardFormTemplate[] {
  const norm = (s: string) =>
    (s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();

  const dom = opts.domain && opts.domain !== 'ALL' ? opts.domain : '';
  const kw = norm(opts.keyword || '');

  return templates.filter((tpl) => {
    if (dom && tpl.domain !== dom) return false;
    if (!kw) return true;
    const hay = norm(
      [
        tpl.title,
        tpl.subtitle || '',
        tpl.domain,
        tpl.domainTag,
        tpl.description,
        tpl.keywords.join(' '),
        tpl.fields.map((f) => f.label).join(' '),
        tpl.tables.map((t) => `${t.title || ''} ${t.columns.join(' ')}`).join(' '),
      ].join(' ')
    );
    const words = kw.split(/\s+/).filter(Boolean);
    return words.every((w) => hay.includes(w));
  });
}

export function matchStandardDomainFromPrompt(prompt: string): string {
  const p = (prompt || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
  if (!p) return 'ALL';
  if (/don thuoc|phieu kham|xet nghiem|benh nhan|dau hieu sinh|sinh ton|y te|bhyt/.test(p)) return STANDARD_DOMAINS_11[1];
  if (/de cuong.*hoc phan|syllabus|clo|giang day|bang diem|sinh vien/.test(p)) return STANDARD_DOMAINS_11[2];
  if (/phieu thu|phieu chi|thanh toan|01-tt|02-tt|ke toan|tai chinh/.test(p)) return STANDARD_DOMAINS_11[3];
  if (/hop dong lao dong|nghi phep|cham cong|danh gia nhan vien|nhan su/.test(p)) return STANDARD_DOMAINS_11[4];
  if (/commercial invoice|packing list|bill of lading|hai quan|xuat khau|logistics/.test(p)) return STANDARD_DOMAINS_11[5];
  if (/nghiem thu|nhat ky thi cong|xay dung|kien truc|tvgs/.test(p)) return STANDARD_DOMAINS_11[6];
  if (/bao hiem|boi thuong|tuong trinh su kien/.test(p)) return STANDARD_DOMAINS_11[7];
  if (/vietgap|vat tu nong nghiep|nong san|thu hoach|nong nghiep/.test(p)) return STANDARD_DOMAINS_11[8];
  if (/don dat hang|purchase order|giao hang|doi.*tra hang|ban le/.test(p)) return STANDARD_DOMAINS_11[9];
  if (/lenh san xuat|chat luong.*qc|bao tri thiet bi|san xuat/.test(p)) return STANDARD_DOMAINS_11[10];
  if (/cong van|quyet dinh|don de nghi|bien ban hop|bien ban/.test(p)) return STANDARD_DOMAINS_11[0];
  return 'ALL';
}
