import type { StandardFormTemplate } from './standardTemplates35.ts';
import {
  STANDARD_DOMAIN_SHORT_LABELS,
  STANDARD_DOMAINS_11,
} from './standardTemplates35.ts';

const EDU_DOMAIN = STANDARD_DOMAINS_11[2]; // III. Giáo dục - Đào tạo
const EDU_TAG = STANDARD_DOMAIN_SHORT_LABELS[EDU_DOMAIN] || 'Giáo dục';

function normText(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export const STUDENT_TEMPLATE_IDS = {
  CONFIRM: 'std-sv-gxn-01',
  DEFER_EXAM: 'std-sv-dht-01',
} as const;

export const STUDENT_CATEGORY_KEY = '__STUDENT__';

export const STUDENT_TEMPLATES_2: StandardFormTemplate[] = [
  {
    id: STUDENT_TEMPLATE_IDS.CONFIRM,
    number: 501,
    code: 'GXN-SV-01',
    domain: EDU_DOMAIN,
    domainTag: EDU_TAG,
    educationLevel: 'Cao đẳng - Đại học',
    studentCategory: true,
    specialLayout: 'student-confirm',
    title: 'GIẤY XÁC NHẬN',
    subtitle: 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG]',
    hasNationalHeader: true,
    nationalHeaderMode: 'split',
    customHeader: {
      leftTop: '[CƠ QUAN CHỦ QUẢN]',
      leftMain: 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG]',
      leftSub: '',
    },
    docNumberLabel: 'Số: …… /GXN-[VIẾT TẮT]',
    showLocationDate: true,
    locationDateDefault: '[Địa danh], ngày ...... tháng ...... năm 20......',
    fields: [
      { key: 'studentName', label: 'Chứng nhận sinh viên', placeholder: '[Họ và tên sinh viên]', dottedWhenEmpty: true },
      { key: 'studentId', label: 'MSSV', placeholder: '[Mã số sinh viên]', dottedWhenEmpty: true },
      { key: 'birthDate', label: 'Sinh ngày', placeholder: '[DD/MM/YYYY]', halfWidth: true, dottedWhenEmpty: true },
      { key: 'birthPlace', label: 'tại', placeholder: '[Tỉnh / Thành phố]', halfWidth: true, dottedWhenEmpty: true },
      { key: 'address', label: 'Địa chỉ thường trú', placeholder: '[Số nhà, đường, phường/xã, tỉnh/thành phố]', dottedWhenEmpty: true },
      { key: 'studyLevel', label: 'Là sinh viên bậc', placeholder: '[Đại học chính quy / Liên thông / ...]', dottedWhenEmpty: true },
      { key: 'className', label: 'Hiện đang học lớp', placeholder: '[Mã lớp] – Học kỳ [..], Năm học [YYYY - YYYY]', dottedWhenEmpty: true },
      { key: 'cohort', label: 'Khóa học', placeholder: '[YYYY - YYYY]', dottedWhenEmpty: true },
      { key: 'purpose', label: 'Mục đích cấp', placeholder: '[Bổ sung hồ sơ / xác nhận ưu đãi / ...]', dottedWhenEmpty: true },
      {
        key: 'footerLine1',
        label: 'Chân trang (Dòng 1)',
        defaultValue: 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG] – [Địa chỉ]',
        placeholder: 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG] – [Địa chỉ]',
      },
      {
        key: 'footerLine2',
        label: 'Chân trang (Dòng 2)',
        defaultValue: 'ĐT: [Số điện thoại] – Website: [Tên miền]',
        placeholder: 'ĐT: [Số điện thoại] – Website: [Tên miền]',
      },
    ],
    checkboxes: [],
    tables: [],
    sections: [],
    signers: [
      {
        title: 'KT. HIỆU TRƯỞNG\nPHÓ HIỆU TRƯỞNG',
        note: '',
      },
    ],
    signersLayout: 'columns',
    description:
      'Giấy xác nhận sinh viên 1 trang A4 chuẩn tham khảo nội bộ (không kẻ bảng giữa trang, chân trang ghim sát đáy). Chỉ dùng dữ liệu giữ chỗ trống.',
    keywords: [
      'gxn-sv-01',
      'giay xac nhan sinh vien',
      'xac nhan sinh vien',
      'giay xac nhan',
      'sinh vien',
      'danh cho sinh vien',
      'hoc sinh sinh vien',
      'bao hiem',
      'vay von',
    ],
    aliases: ['GIẤY XÁC NHẬN SINH VIÊN'],
    blocks: [
      {
        type: 'national-header',
        id: 'std-sv-gxn-01-nh',
        mode: 'split',
        showLeftOrg: true,
        showDocNumber: true,
        showLocationDate: false,
      },
      {
        type: 'title',
        id: 'std-sv-gxn-01-title',
        subtitle: 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG]',
        showLocationDateBelow: false,
      },
      {
        type: 'fields-row',
        id: 'std-sv-gxn-01-f1',
        fields: [{ key: 'studentName', label: 'Chứng nhận sinh viên', placeholder: '[Họ và tên sinh viên]', dottedWhenEmpty: true }],
      },
      {
        type: 'fields-row',
        id: 'std-sv-gxn-01-f2',
        fields: [{ key: 'studentId', label: 'MSSV', placeholder: '[Mã số sinh viên]', dottedWhenEmpty: true }],
      },
      {
        type: 'fields-row',
        id: 'std-sv-gxn-01-f3',
        fields: [
          { key: 'birthDate', label: 'Sinh ngày', placeholder: '[DD/MM/YYYY]', halfWidth: true, dottedWhenEmpty: true },
          { key: 'birthPlace', label: 'tại', placeholder: '[Tỉnh / Thành phố]', halfWidth: true, dottedWhenEmpty: true },
        ],
      },
      {
        type: 'fields-row',
        id: 'std-sv-gxn-01-f4',
        fields: [{ key: 'address', label: 'Địa chỉ thường trú', placeholder: '[Số nhà, đường, phường/xã, tỉnh/thành phố]', dottedWhenEmpty: true }],
      },
      {
        type: 'fields-row',
        id: 'std-sv-gxn-01-f5',
        fields: [{ key: 'studyLevel', label: 'Là sinh viên bậc', placeholder: '[Đại học chính quy / Liên thông / ...]', dottedWhenEmpty: true }],
      },
      {
        type: 'fields-row',
        id: 'std-sv-gxn-01-f6',
        fields: [{ key: 'className', label: 'Hiện đang học lớp', placeholder: '[Mã lớp] – Học kỳ [..], Năm học [YYYY - YYYY]', dottedWhenEmpty: true }],
      },
      {
        type: 'fields-row',
        id: 'std-sv-gxn-01-f7',
        fields: [{ key: 'cohort', label: 'Khóa học', placeholder: '[YYYY - YYYY]', dottedWhenEmpty: true }],
      },
      {
        type: 'fields-row',
        id: 'std-sv-gxn-01-f8',
        fields: [{ key: 'purpose', label: 'Mục đích cấp', placeholder: '[Bổ sung hồ sơ / xác nhận ưu đãi / ...]', dottedWhenEmpty: true }],
      },
      {
        type: 'fields-row',
        id: 'std-sv-gxn-01-footer-fields',
        fields: [
          {
            key: 'footerLine1',
            label: 'Chân trang (Dòng 1)',
            defaultValue: 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG] – [Địa chỉ]',
            placeholder: 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG] – [Địa chỉ]',
          },
          {
            key: 'footerLine2',
            label: 'Chân trang (Dòng 2)',
            defaultValue: 'ĐT: [Số điện thoại] – Website: [Tên miền]',
            placeholder: 'ĐT: [Số điện thoại] – Website: [Tên miền]',
          },
        ],
      },
      {
        type: 'signatures',
        id: 'std-sv-gxn-01-sig',
        layout: 'columns',
        signers: [{ title: 'KT. HIỆU TRƯỞNG\nPHÓ HIỆU TRƯỞNG', note: '' }],
      },
    ],
  },
  {
    id: STUDENT_TEMPLATE_IDS.DEFER_EXAM,
    number: 502,
    code: 'DHT-SV-01',
    domain: EDU_DOMAIN,
    domainTag: EDU_TAG,
    educationLevel: 'Cao đẳng - Đại học',
    studentCategory: true,
    specialLayout: 'defer-exam',
    title: 'ĐƠN HOÃN THI',
    hasNationalHeader: true,
    nationalHeaderMode: 'split',
    customHeader: {
      leftTop: 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG]',
      leftMain: 'HỘI ĐỒNG THI KẾT THÚC HỌC PHẦN',
      leftSub: '',
    },
    docNumberLabel: '',
    showLocationDate: true,
    locationDateDefault: '[Địa danh], ngày ...... tháng ...... năm 20......',
    recipientLabel: 'Kính gửi:',
    recipientDefault: '[Đơn vị khảo thí / đào tạo]',
    fields: [
      { key: 'fullName', label: 'Họ và tên', placeholder: '[Họ và tên sinh viên]', dottedWhenEmpty: true },
      { key: 'studentId', label: 'Mã số sinh viên', placeholder: '[Mã số sinh viên]', dottedWhenEmpty: true },
      { key: 'phone', label: 'Số điện thoại', placeholder: '[Số điện thoại]', halfWidth: true, dottedWhenEmpty: true },
      { key: 'email', label: 'Email', placeholder: '[Email liên hệ]', halfWidth: true, dottedWhenEmpty: true },
      { key: 'courseName', label: 'Tên học phần', placeholder: '[Tên học phần xin hoãn thi]', dottedWhenEmpty: true },
      { key: 'courseCode', label: 'Mã học phần', placeholder: '[Mã học phần]', dottedWhenEmpty: true },
      { key: 'semester', label: 'Học kỳ', placeholder: '[Học kỳ I / II / Hè]', halfWidth: true, dottedWhenEmpty: true },
      { key: 'academicYear', label: 'Năm học', placeholder: '[YYYY - YYYY]', halfWidth: true, dottedWhenEmpty: true },
      { key: 'examDate', label: 'Ngày thi', placeholder: '[DD/MM/YYYY]', halfWidth: true, dottedWhenEmpty: true },
      { key: 'examTime', label: 'Giờ thi', placeholder: '[HH:MM]', halfWidth: true, dottedWhenEmpty: true },
      { key: 'examRoom', label: 'Phòng thi', placeholder: '[Mã phòng thi]', halfWidth: true, dottedWhenEmpty: true },
      { key: 'examAttempt', label: 'Lần thi', placeholder: '[Lần 1 / Lần 2]', halfWidth: true, dottedWhenEmpty: true },
    ],
    checkboxes: [],
    tables: [],
    sections: [
      {
        key: 'reason',
        heading: 'Lý do hoãn thi:',
        placeholder: '[Trình bày ngắn gọn, trung thực lý do xin hoãn thi]',
        lines: 2,
      },
      {
        key: 'evidenceList',
        heading: 'Minh chứng kèm theo:',
        placeholder: '[Liệt kê các giấy tờ minh chứng đính kèm]',
        lines: 2,
      },
    ],
    signers: [
      {
        title: 'NGƯỜI LÀM ĐƠN',
        note: '(Ký, ghi rõ họ tên)',
      },
    ],
    signersLayout: 'columns',
    description:
      'Đơn hoãn thi 2 trang A4 nối tiếp kèm trang Hướng dẫn hồ sơ hoãn thi và khung tải 1 hoặc nhiều ảnh minh chứng (.png, .jpg, .webp) hiển thị gọn khi xuất PDF / DOCX.',
    keywords: [
      'dht-sv-01',
      'don hoan thi',
      'hoan thi',
      'xin hoan thi',
      'minh chung hoan thi',
      'sinh vien',
      'danh cho sinh vien',
      'khao thi',
      'ket thuc hoc phan',
    ],
    aliases: ['ĐƠN XIN HOÃN THI', 'MẪU ĐƠN HOÃN THI KẾT THÚC HỌC PHẦN'],
    blocks: [
      {
        type: 'national-header',
        id: 'std-sv-dht-01-nh',
        mode: 'split',
        showLeftOrg: true,
        showDocNumber: false,
        showLocationDate: false,
      },
      {
        type: 'title',
        id: 'std-sv-dht-01-title',
        showLocationDateBelow: false,
        recipientLabel: 'Kính gửi:',
        recipientCentered: true,
      },
      {
        type: 'fields-row',
        id: 'std-sv-dht-01-f1',
        fields: [{ key: 'fullName', label: 'Họ và tên', placeholder: '[Họ và tên sinh viên]', dottedWhenEmpty: true }],
      },
      {
        type: 'fields-row',
        id: 'std-sv-dht-01-f2',
        fields: [{ key: 'studentId', label: 'Mã số sinh viên', placeholder: '[Mã số sinh viên]', dottedWhenEmpty: true }],
      },
      {
        type: 'fields-row',
        id: 'std-sv-dht-01-f3',
        fields: [
          { key: 'phone', label: 'Số điện thoại', placeholder: '[Số điện thoại]', halfWidth: true, dottedWhenEmpty: true },
          { key: 'email', label: 'Email', placeholder: '[Email liên hệ]', halfWidth: true, dottedWhenEmpty: true },
        ],
      },
      {
        type: 'fields-row',
        id: 'std-sv-dht-01-f4',
        fields: [{ key: 'courseName', label: 'Tên học phần', placeholder: '[Tên học phần xin hoãn thi]', dottedWhenEmpty: true }],
      },
      {
        type: 'fields-row',
        id: 'std-sv-dht-01-f5',
        fields: [{ key: 'courseCode', label: 'Mã học phần', placeholder: '[Mã học phần]', dottedWhenEmpty: true }],
      },
      {
        type: 'fields-row',
        id: 'std-sv-dht-01-f6',
        fields: [
          { key: 'semester', label: 'Học kỳ', placeholder: '[Học kỳ I / II / Hè]', halfWidth: true, dottedWhenEmpty: true },
          { key: 'academicYear', label: 'Năm học', placeholder: '[YYYY - YYYY]', halfWidth: true, dottedWhenEmpty: true },
        ],
      },
      {
        type: 'fields-row',
        id: 'std-sv-dht-01-f7',
        fields: [
          { key: 'examDate', label: 'Ngày thi', placeholder: '[DD/MM/YYYY]', halfWidth: true, dottedWhenEmpty: true },
          { key: 'examTime', label: 'Giờ thi', placeholder: '[HH:MM]', halfWidth: true, dottedWhenEmpty: true },
        ],
      },
      {
        type: 'fields-row',
        id: 'std-sv-dht-01-f8',
        fields: [
          { key: 'examRoom', label: 'Phòng thi', placeholder: '[Mã phòng thi]', halfWidth: true, dottedWhenEmpty: true },
          { key: 'examAttempt', label: 'Lần thi', placeholder: '[Lần 1 / Lần 2]', halfWidth: true, dottedWhenEmpty: true },
        ],
      },
      {
        type: 'section-heading',
        id: 'std-sv-dht-01-sh-reason',
        heading: 'Lý do hoãn thi:',
        bold: true,
      },
      {
        type: 'dots-lines',
        id: 'std-sv-dht-01-dl-reason',
        key: 'reason',
        lines: 2,
        placeholder: '[Trình bày ngắn gọn, trung thực lý do xin hoãn thi]',
      },
      {
        type: 'section-heading',
        id: 'std-sv-dht-01-sh-evidence',
        heading: 'Minh chứng kèm theo:',
        bold: true,
      },
      {
        type: 'dots-lines',
        id: 'std-sv-dht-01-dl-evidence',
        key: 'evidenceList',
        lines: 2,
        placeholder: '[Liệt kê các giấy tờ minh chứng đính kèm]',
      },
      {
        type: 'signatures',
        id: 'std-sv-dht-01-sig',
        layout: 'columns',
        signers: [{ title: 'NGƯỜI LÀM ĐƠN', note: '(Ký, ghi rõ họ tên)' }],
      },
    ],
  },
];

const STUDENT_MATCH_RE =
  /\b(sinh vien|mssv|khoa luan|luan van|thuc tap|phuc khao|hoan thi|bao luu|hoc bong|xac nhan sv|gxn-sv|dht-sv|do an tot nghiep|tieu luan|tot nghiep|dang ky hoc phan|chuyen nganh|xin nghi hoc|ren luyen)\b/i;

export function isStudentTemplate(tpl: StandardFormTemplate): boolean {
  if (tpl.studentCategory) return true;
  if (tpl.code === 'GXN-SV-01' || tpl.code === 'DHT-SV-01') return true;
  if (tpl.domain !== EDU_DOMAIN) return false;
  const hay = normText(
    [
      tpl.code || '',
      tpl.title,
      tpl.description,
      (tpl.aliases || []).join(' '),
      tpl.keywords.join(' '),
    ].join(' ')
  );
  return STUDENT_MATCH_RE.test(hay);
}
