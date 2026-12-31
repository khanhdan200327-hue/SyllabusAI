import type { SuggestedTemplate } from '../services/apiClient.ts';
import { getDomainVisualTheme } from './uniqueA4Layout.ts';

export type DomainSchemaType =
  | 'medical'
  | 'admin'
  | 'finance'
  | 'technical'
  | 'academic'
  | 'hr'
  | 'marketing'
  | 'agriculture'
  | 'tourism'
  | 'event'
  | 'community'
  | 'support';

export interface DomainFieldDef {
  key: string;
  label: string;
  placeholder: string;
  type?: 'text' | 'textarea' | 'number';
  halfWidth?: boolean;
  uppercase?: boolean;
  defaultValue?: string;
}

export interface DomainSchemaDef {
  schemaType: DomainSchemaType;
  label: string;
  subtitle: string;
  fields: DomainFieldDef[];
  tableTitle: string;
  tableColumns: string[];
  defaultRows: string[][];
  hasTotalCalc?: boolean;
  vatFieldKey?: string;
  signatureRoles: string[];
  footerNote?: string;
  supportsSeal?: boolean;
}

export interface DomainEditorData {
  title: string;
  subtitle?: string;
  englishTitle?: string;
  metaRows?: Array<{ key: string; label: string; value: string }>;
  fieldValues: Record<string, string>;
  tableHeaders?: string[];
  tableRows: string[][];
  sections: Array<{ id: string; order: number; title: string; content: string }>;
  footerLeft?: string;
  footerRight?: string;
  stampConfig?: {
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
  };
  coverDataUrl?: string;
}

export interface ResolvedTemplateWithSchema extends SuggestedTemplate {
  schemaType: DomainSchemaType;
  fields: DomainFieldDef[];
  tableTitle: string;
  tableColumns: string[];
  defaultRows: string[][];
  signatureRoles: string[];
  hasTotalCalc?: boolean;
  vatFieldKey?: string;
  supportsSeal?: boolean;
}

const SCHEMAS: Record<DomainSchemaType, DomainSchemaDef> = {
  medical: {
    schemaType: 'medical',
    label: 'Phiếu chuyên môn y tế',
    subtitle: 'Mẫu tham khảo chuyên môn nội bộ — không thay thế hồ sơ bệnh án pháp lý',
    fields: [
      { key: 'facility', label: 'Cơ sở y tế / Đơn vị', placeholder: 'VD: Phòng khám / Khoa chuyên môn', uppercase: true, halfWidth: true },
      { key: 'patientCode', label: 'Mã hồ sơ / Mã bệnh nhân', placeholder: 'VD: HS-2026-001', halfWidth: true },
      { key: 'patientName', label: 'Họ tên bệnh nhân', placeholder: 'Nhập họ và tên', halfWidth: true },
      { key: 'ageGender', label: 'Tuổi / Giới tính', placeholder: 'VD: 35 / Nam', halfWidth: true },
      { key: 'address', label: 'Địa chỉ liên hệ', placeholder: 'Nhập địa chỉ hoặc số điện thoại' },
      { key: 'diagnosis', label: 'Chẩn đoán / Lý do khám', placeholder: 'Ghi chẩn đoán chuyên môn hoặc ghi chú ban đầu', type: 'textarea' },
      { key: 'advice', label: 'Lời dặn & Hẹn tái khám', placeholder: 'Chế độ theo dõi, lịch tái khám...', type: 'textarea' },
      { key: 'placeDate', label: 'Địa danh & Ngày lập phiếu', placeholder: 'VD: TP. Hồ Chí Minh, ngày ... tháng ... năm ...', halfWidth: true },
      { key: 'signerTitle', label: 'Bác sĩ / Người lập phiếu', placeholder: 'VD: BÁC SĨ ĐIỀU TRỊ', uppercase: true, halfWidth: true },
    ],
    tableTitle: 'Đơn thuốc / Chỉ định chuyên môn',
    tableColumns: ['STT', 'Tên thuốc / Hoạt chất', 'Hàm lượng', 'Số lượng', 'Liều dùng & cách dùng'],
    defaultRows: [
      ['1', '[Cần bổ sung]', '...', '...', '...'],
      ['2', '[Cần bổ sung]', '...', '...', '...'],
      ['3', '[Cần bổ sung]', '...', '...', '...'],
    ],
    signatureRoles: ['Bác sĩ / Người lập phiếu', 'Xác nhận người tiếp nhận'],
    footerNote: 'Phiếu mẫu nội bộ mang tính tham khảo trình bày, không thay thế chỉ định y khoa chính thức.',
  },

  admin: {
    schemaType: 'admin',
    label: 'Văn bản hành chính / Biên bản',
    subtitle: 'Giấy trắng trơn, Times New Roman, thể thức 2 cột chuẩn Việt Nam',
    fields: [
      { key: 'superiorOrg', label: 'Cơ quan chủ quản (tùy chọn)', placeholder: 'VD: CƠ QUAN CHỦ QUẢN', uppercase: true, halfWidth: true },
      { key: 'organization', label: 'Đơn vị ban hành', placeholder: 'VD: ĐƠN VỊ BAN HÀNH', uppercase: true, halfWidth: true },
      { key: 'docNumber', label: 'Số / Ký hiệu văn bản', placeholder: 'VD: 12/BB-VP', halfWidth: true },
      { key: 'placeDate', label: 'Địa danh & Ngày tháng', placeholder: 'VD: TP. Hồ Chí Minh, ngày ... tháng ... năm ...', halfWidth: true },
      { key: 'recipient', label: 'Kính gửi (tùy chọn)', placeholder: 'VD: Các đơn vị, cá nhân liên quan', halfWidth: true },
      { key: 'signerTitle', label: 'Chức danh ký', placeholder: 'VD: THỦ TRƯỞNG ĐƠN VỊ', uppercase: true, halfWidth: true },
      { key: 'meetingTimePlace', label: 'Thời gian & Địa điểm làm việc', placeholder: 'VD: 09h00 ngày ..., tại phòng họp ...', halfWidth: true },
      { key: 'participants', label: 'Thành phần tham dự', placeholder: 'VD: Đại diện các đơn vị liên quan...', halfWidth: true },
      { key: 'commitments', label: 'Cam kết / Ý kiến các bên', placeholder: 'Ghi nhận ý kiến thống nhất và cam kết thực hiện...', type: 'textarea' },
    ],
    tableTitle: 'Phụ lục nội dung (tùy chọn)',
    tableColumns: ['STT', 'Nội dung ghi nhận', 'Đơn vị phụ trách', 'Ghi chú'],
    defaultRows: [],
    signatureRoles: ['Đại diện bên liên quan', 'Chủ trì / Thủ trưởng đơn vị'],
    supportsSeal: true,
  },

  finance: {
    schemaType: 'finance',
    label: 'Chứng từ / Bảng kê chi phí',
    subtitle: 'Tự động tính tạm tính, thuế VAT và tổng cộng kèm phê duyệt 3 cấp',
    fields: [
      { key: 'organization', label: 'Đơn vị phát hành', placeholder: 'VD: CÔNG TY / ĐƠN VỊ', uppercase: true, halfWidth: true },
      { key: 'docNumber', label: 'Mã chứng từ / Hợp đồng', placeholder: 'VD: BG-2026-001', halfWidth: true },
      { key: 'partner', label: 'Đối tác / Khách hàng', placeholder: 'Tên công ty hoặc khách hàng', halfWidth: true },
      { key: 'taxId', label: 'Mã số thuế / Địa chỉ', placeholder: 'Nhập MST hoặc địa chỉ liên hệ', halfWidth: true },
      { key: 'placeDate', label: 'Ngày lập chứng từ', placeholder: 'VD: ngày 30 tháng 12 năm 2026', halfWidth: true },
      { key: 'vatRate', label: 'Thuế suất VAT (%)', placeholder: '10', type: 'number', halfWidth: true, defaultValue: '8' },
    ],
    tableTitle: 'Bảng kê hạng mục – đơn giá – thành tiền',
    tableColumns: ['STT', 'Hạng mục / Dịch vụ', 'ĐVT', 'Số lượng', 'Đơn giá (đ)', 'Thành tiền (đ)'],
    defaultRows: [
      ['1', 'Hạng mục triển khai chính', 'Gói', '1', '0', '0'],
      ['2', 'Chi phí phối hợp & bàn giao', 'Gói', '1', '0', '0'],
    ],
    hasTotalCalc: true,
    vatFieldKey: 'vatRate',
    signatureRoles: ['Người lập biểu', 'Kế toán / Kiểm soát', 'Giám đốc phê duyệt'],
  },

  technical: {
    schemaType: 'technical',
    label: 'Phiếu kiểm tra kỹ thuật / SOP',
    subtitle: 'Kiểm soát mã tài liệu, phiên bản, bảng thông số Đạt / Chưa đạt và nghiệm thu',
    fields: [
      { key: 'organization', label: 'Đơn vị kỹ thuật / Bộ phận', placeholder: 'VD: PHÒNG KỸ THUẬT', uppercase: true, halfWidth: true },
      { key: 'docNumber', label: 'Mã tài liệu / SOP', placeholder: 'VD: SOP-KT-001', halfWidth: true },
      { key: 'version', label: 'Phiên bản', placeholder: 'VD: v1.0', halfWidth: true, defaultValue: 'v1.0' },
      { key: 'systemName', label: 'Hệ thống / Hạng mục kiểm tra', placeholder: 'VD: Dây chuyền / Phần mềm / Công trình', halfWidth: true },
      { key: 'assignee', label: 'Người phụ trách kiểm tra', placeholder: 'Họ tên / Chức danh', halfWidth: true },
      { key: 'placeDate', label: 'Ngày thực hiện / Nghiệm thu', placeholder: 'VD: ngày 30 tháng 12 năm 2026', halfWidth: true },
    ],
    tableTitle: 'Bảng thông số / Bước thực hiện kiểm tra',
    tableColumns: ['STT', 'Bước / Thông số kiểm tra', 'Yêu cầu kỹ thuật', 'Đạt / Chưa đạt', 'Ghi chú'],
    defaultRows: [
      ['1', 'Kiểm tra điều kiện đầu vào & an toàn', 'Đủ hồ sơ, đúng quy chuẩn', 'Đạt', ''],
      ['2', 'Thực hiện vận hành / kiểm thử chuẩn', 'Hoạt động ổn định', 'Đạt', ''],
      ['3', 'Lưu hồ sơ & bàn giao nghiệm thu', 'Ký xác nhận đầy đủ', 'Chưa đạt', 'Cần bổ sung'],
    ],
    signatureRoles: ['Kỹ thuật viên thực hiện', 'Phụ trách nghiệm thu'],
  },

  academic: {
    schemaType: 'academic',
    label: 'Đề cương học phần / Phiếu chấm điểm',
    subtitle: 'Bảng chuẩn đầu ra, trọng số đánh giá và kế hoạch buổi học',
    fields: [
      { key: 'organization', label: 'Cơ sở đào tạo / Viện nghiên cứu', placeholder: 'VD: KHOA CHUYÊN MÔN', uppercase: true, halfWidth: true },
      { key: 'department', label: 'Bộ môn / Hội đồng', placeholder: 'VD: Bộ môn Hệ thống thông tin', halfWidth: true },
      { key: 'courseCode', label: 'Mã học phần / Mã đề tài', placeholder: 'VD: HP-2026-101', halfWidth: true },
      { key: 'credits', label: 'Số tín chỉ / Thời lượng', placeholder: 'VD: 03 tín chỉ (45 tiết)', halfWidth: true },
      { key: 'instructor', label: 'Giảng viên / Chủ nhiệm đề tài', placeholder: 'Họ tên, học vị', halfWidth: true },
      { key: 'placeDate', label: 'Học kỳ / Thời gian áp dụng', placeholder: 'VD: Học kỳ I, năm học 2026–2027', halfWidth: true },
    ],
    tableTitle: 'Chuẩn đầu ra, trọng số đánh giá & kế hoạch buổi học',
    tableColumns: ['STT', 'Buổi / Chuẩn đầu ra (CĐR)', 'Nội dung giảng dạy / Nghiên cứu', 'Trọng số (%)', 'Hình thức đánh giá'],
    defaultRows: [
      ['1', 'Buổi 1–3 · CĐR1', 'Cơ sở lý luận và phương pháp tiếp cận', '20%', 'Chuyên cần / Thảo luận'],
      ['2', 'Buổi 4–6 · CĐR2', 'Thực hành phân tích & bài tập nhóm', '30%', 'Bài tập giữa kỳ'],
      ['3', 'Buổi 7–10 · CĐR3', 'Tổng hợp báo cáo và bảo vệ đề cương', '50%', 'Tiểu luận / Vấn đáp'],
    ],
    signatureRoles: ['Giảng viên / Chủ nhiệm', 'Trưởng bộ môn / Hội đồng'],
  },

  hr: {
    schemaType: 'hr',
    label: 'Hồ sơ nhân sự / Đánh giá KPI',
    subtitle: 'Bảng chỉ tiêu KPI cá nhân, mức độ hoàn thành và lộ trình phát triển',
    fields: [
      { key: 'organization', label: 'Công ty / Phòng nhân sự', placeholder: 'VD: PHÒNG NHÂN SỰ', uppercase: true, halfWidth: true },
      { key: 'employeeCode', label: 'Mã nhân viên / Đợt tuyển', placeholder: 'VD: NV-018', halfWidth: true },
      { key: 'employeeName', label: 'Họ tên nhân sự / Ứng viên', placeholder: 'Nhập họ và tên', halfWidth: true },
      { key: 'position', label: 'Vị trí / Chức danh', placeholder: 'VD: Chuyên viên nghiệp vụ', halfWidth: true },
      { key: 'reviewPeriod', label: 'Kỳ đánh giá', placeholder: 'VD: Quý IV/2026', halfWidth: true },
      { key: 'manager', label: 'Quản lý trực tiếp', placeholder: 'Họ tên người đánh giá', halfWidth: true },
    ],
    tableTitle: 'Bảng đánh giá KPI & năng lực chuyên môn',
    tableColumns: ['STT', 'Tiêu chí / Mục tiêu KPI', 'Tỷ trọng', 'Kết quả thực tế', 'Nhận xét'],
    defaultRows: [
      ['1', 'Hoàn thành kế hoạch công việc đúng hạn', '40%', '...', ''],
      ['2', 'Chất lượng chuyên môn & tuân thủ quy trình', '40%', '...', ''],
      ['3', 'Phối hợp nhóm & đề xuất cải tiến', '20%', '...', ''],
    ],
    signatureRoles: ['Nhân sự thực hiện', 'Quản lý trực tiếp'],
  },

  marketing: {
    schemaType: 'marketing',
    label: 'Kế hoạch chiến dịch & Truyền thông',
    subtitle: 'Bản tóm tắt thương hiệu, kênh triển khai, KPI và phân bổ ngân sách',
    fields: [
      { key: 'organization', label: 'Thương hiệu / Đơn vị', placeholder: 'VD: BAN TRUYỀN THÔNG', uppercase: true, halfWidth: true },
      { key: 'campaignCode', label: 'Mã chiến dịch', placeholder: 'VD: MKT-2026-Q4', halfWidth: true },
      { key: 'targetAudience', label: 'Đối tượng mục tiêu', placeholder: 'Nhân khẩu học, nhu cầu chính', halfWidth: true },
      { key: 'channels', label: 'Kênh triển khai chính', placeholder: 'VD: Website, Mạng xã hội, PR', halfWidth: true },
      { key: 'timeline', label: 'Thời gian chiến dịch', placeholder: 'VD: 01/01/2027 – 31/03/2027', halfWidth: true },
      { key: 'budget', label: 'Ngân sách dự kiến', placeholder: 'VD: [Cần bổ sung]', halfWidth: true },
    ],
    tableTitle: 'Kế hoạch kênh truyền thông & KPI',
    tableColumns: ['STT', 'Kênh / Hạng mục', 'Thông điệp chính', 'KPI mục tiêu', 'Ngân sách'],
    defaultRows: [
      ['1', 'Nội dung số & MXH', '...', '...', '...'],
      ['2', 'Sự kiện / PR báo chí', '...', '...', '...'],
    ],
    signatureRoles: ['Phụ trách Marketing', 'Giám đốc thương hiệu'],
  },

  agriculture: {
    schemaType: 'agriculture',
    label: 'Nhật ký kỹ thuật nông nghiệp / ESG',
    subtitle: 'Theo dõi vùng canh tác, chỉ tiêu môi trường và biện pháp khắc phục',
    fields: [
      { key: 'organization', label: 'Đơn vị / Hợp tác xã', placeholder: 'VD: ĐƠN VỊ SẢN XUẤT XANH', uppercase: true, halfWidth: true },
      { key: 'zoneCode', label: 'Mã vùng / Khu vực', placeholder: 'VD: VUNG-A01', halfWidth: true },
      { key: 'areaSize', label: 'Quy mô / Diện tích', placeholder: 'VD: ... ha', halfWidth: true },
      { key: 'standard', label: 'Tiêu chuẩn áp dụng', placeholder: 'VD: VietGAP / ESG nội bộ', halfWidth: true },
      { key: 'cycle', label: 'Chu kỳ / Mùa vụ', placeholder: 'VD: Vụ Đông Xuân 2026–2027', halfWidth: true },
      { key: 'supervisor', label: 'Cán bộ phụ trách', placeholder: 'Họ tên kỹ sư phụ trách', halfWidth: true },
    ],
    tableTitle: 'Bảng giám sát môi trường & canh tác',
    tableColumns: ['STT', 'Hạng mục giám sát', 'Chỉ tiêu chuẩn', 'Thực tế đo', 'Đánh giá'],
    defaultRows: [
      ['1', 'Chất lượng nguồn nước & đất', 'Đạt ngưỡng cho phép', '...', 'Đạt'],
      ['2', 'Quản lý phụ phẩm & chất thải', 'Phân loại tại nguồn', '...', 'Theo dõi'],
    ],
    signatureRoles: ['Cán bộ kỹ thuật', 'Đại diện đơn vị'],
  },

  tourism: {
    schemaType: 'tourism',
    label: 'Lịch trình tour / Phiếu dịch vụ lưu trú',
    subtitle: 'Chi tiết khung giờ, điểm đến, dịch vụ bao gồm và điều hành phụ trách',
    fields: [
      { key: 'organization', label: 'Đơn vị lữ hành / Khách sạn', placeholder: 'VD: BỘ PHẬN ĐIỀU HÀNH', uppercase: true, halfWidth: true },
      { key: 'bookingCode', label: 'Mã đoàn / Mã đặt dịch vụ', placeholder: 'VD: TOUR-2026-08', halfWidth: true },
      { key: 'guestCount', label: 'Số lượng khách', placeholder: 'VD: 25 khách', halfWidth: true },
      { key: 'duration', label: 'Thời gian đi – về', placeholder: 'VD: 3 ngày 2 đêm', halfWidth: true },
      { key: 'pickupPoint', label: 'Điểm tập trung / Nhận phòng', placeholder: 'Địa điểm cụ thể', halfWidth: true },
      { key: 'operator', label: 'Hướng dẫn viên / Điều hành', placeholder: 'Họ tên & số liên hệ', halfWidth: true },
    ],
    tableTitle: 'Lịch trình & danh mục dịch vụ',
    tableColumns: ['STT', 'Ngày / Khung giờ', 'Hoạt động & Điểm đến', 'Dịch vụ bao gồm', 'Phụ trách'],
    defaultRows: [
      ['1', 'Ngày 1 · 08:00', 'Đón khách & tham quan điểm đầu', 'Xe, HDV, ăn trưa', 'Điều hành'],
      ['2', 'Ngày 2 · 09:00', 'Trải nghiệm & lưu trú', 'Phòng, ăn sáng', 'Lễ tân'],
    ],
    signatureRoles: ['Điều hành dịch vụ', 'Xác nhận khách hàng'],
  },

  event: {
    schemaType: 'event',
    label: 'Kịch bản điều phối sự kiện / Hội thảo',
    subtitle: 'Run-of-show chi tiết theo khung giờ, nhân sự phụ trách và hậu cần',
    fields: [
      { key: 'organization', label: 'Ban tổ chức', placeholder: 'VD: BAN TỔ CHỨC SỰ KIỆN', uppercase: true, halfWidth: true },
      { key: 'eventCode', label: 'Mã chương trình', placeholder: 'VD: EVT-2026-05', halfWidth: true },
      { key: 'venue', label: 'Địa điểm tổ chức', placeholder: 'Hội trường / Địa chỉ', halfWidth: true },
      { key: 'eventDate', label: 'Ngày & Giờ khai mạc', placeholder: 'VD: 08:30 ngày ...', halfWidth: true },
      { key: 'guestScale', label: 'Quy mô đại biểu / khách mời', placeholder: 'VD: 150 đại biểu', halfWidth: true },
      { key: 'coordinator', label: 'Điều phối viên chính', placeholder: 'Họ tên phụ trách', halfWidth: true },
    ],
    tableTitle: 'Kịch bản chương trình (Run-of-Show)',
    tableColumns: ['STT', 'Khung giờ', 'Nội dung chương trình', 'Phụ trách', 'Hậu cần / Kỹ thuật'],
    defaultRows: [
      ['1', '08:00 – 08:30', 'Đón tiếp & check-in đại biểu', 'Lễ tân', 'Bàn đón, thẻ tên'],
      ['2', '08:30 – 09:00', 'Khai mạc & phát biểu chào mừng', 'MC / BTC', 'Âm thanh, slide'],
      ['3', '09:00 – 10:30', 'Phiên thảo luận chính & hỏi đáp', 'Diễn giả', 'Micro không dây'],
    ],
    signatureRoles: ['Điều phối BTC', 'Phê duyệt chương trình'],
  },

  community: {
    schemaType: 'community',
    label: 'Báo cáo chương trình cộng đồng / Thiện nguyện',
    subtitle: 'Minh bạch hạng mục hỗ trợ, nguồn đóng góp và đối tượng thụ hưởng',
    fields: [
      { key: 'organization', label: 'Đơn vị / Nhóm điều phối', placeholder: 'VD: NHÓM TÌNH NGUYỆN', uppercase: true, halfWidth: true },
      { key: 'programCode', label: 'Mã chương trình', placeholder: 'VD: CD-2026-03', halfWidth: true },
      { key: 'location', label: 'Địa bàn thực hiện', placeholder: 'Xã / Phường / Tỉnh', halfWidth: true },
      { key: 'beneficiaries', label: 'Đối tượng thụ hưởng', placeholder: 'Nhóm đối tượng & số lượng', halfWidth: true },
      { key: 'placeDate', label: 'Thời gian triển khai', placeholder: 'VD: ngày ... tháng ... năm ...', halfWidth: true },
      { key: 'coordinator', label: 'Đại diện phụ trách', placeholder: 'Họ tên & vai trò', halfWidth: true },
    ],
    tableTitle: 'Bảng tổng hợp hạng mục hỗ trợ & minh bạch nguồn lực',
    tableColumns: ['STT', 'Hạng mục hỗ trợ', 'Số lượng / Giá trị', 'Nguồn đóng góp', 'Người phụ trách'],
    defaultRows: [
      ['1', 'Phần quà / Vật phẩm thiết yếu', '...', '...', '...'],
      ['2', 'Chi phí vận chuyển & hậu cần', '...', '...', '...'],
    ],
    signatureRoles: ['Đại diện ban điều phối', 'Xác nhận địa phương'],
  },

  support: {
    schemaType: 'support',
    label: 'Phiếu tiếp nhận & Xử lý yêu cầu khách hàng',
    subtitle: 'Theo dõi ticket phản hồi, phương án xử lý, thời hạn SLA và trạng thái',
    fields: [
      { key: 'organization', label: 'Bộ phận chăm sóc khách hàng', placeholder: 'VD: TRUNG TÂM CSKH', uppercase: true, halfWidth: true },
      { key: 'ticketCode', label: 'Mã yêu cầu / Ticket', placeholder: 'VD: TK-2026-091', halfWidth: true },
      { key: 'customerName', label: 'Khách hàng / Đơn vị liên hệ', placeholder: 'Tên khách hàng', halfWidth: true },
      { key: 'contactChannel', label: 'Kênh tiếp nhận', placeholder: 'VD: Tổng đài / Email / Trực tiếp', halfWidth: true },
      { key: 'priority', label: 'Mức độ ưu tiên', placeholder: 'VD: Bình thường / Cao / Khẩn', halfWidth: true },
      { key: 'placeDate', label: 'Thời gian tiếp nhận', placeholder: 'VD: ngày ... tháng ... năm ...', halfWidth: true },
    ],
    tableTitle: 'Chi tiết phản hồi & tiến độ xử lý (SLA)',
    tableColumns: ['STT', 'Nội dung phản hồi', 'Hướng xử lý', 'Thời hạn SLA', 'Trạng thái'],
    defaultRows: [
      ['1', '[Cần bổ sung]', 'Tiếp nhận và phân loại', '24 giờ', 'Đang xử lý'],
      ['2', 'Phản hồi kết quả tới khách hàng', 'Gọi điện / Email xác nhận', '48 giờ', 'Chờ xác nhận'],
    ],
    signatureRoles: ['Nhân viên xử lý', 'Trưởng nhóm CSKH'],
  },
};

export function getSchemaTypeForDomain(domain?: string): DomainSchemaType {
  switch (domain) {
    case 'Y tế – Cộng đồng':
      return 'medical';
    case 'Hành chính – Pháp lý':
    case 'Pháp chế – Tuân thủ':
    case 'Mua sắm – Đấu thầu':
      return 'admin';
    case 'Tài chính – Kế toán':
    case 'Kinh doanh':
    case 'Bất động sản':
      return 'finance';
    case 'Chuyển đổi số – CNTT':
    case 'Xây dựng – Kỹ thuật':
    case 'Sản xuất – Vận hành':
    case 'Logistics':
      return 'technical';
    case 'Giáo dục – Đại học':
    case 'Nghiên cứu khoa học':
      return 'academic';
    case 'Nhân sự':
      return 'hr';
    case 'Marketing – Truyền thông':
      return 'marketing';
    case 'Nông nghiệp – Môi trường':
      return 'agriculture';
    case 'Du lịch – Khách sạn':
      return 'tourism';
    case 'Sự kiện – Hội thảo':
      return 'event';
    case 'Cộng đồng – Thiện nguyện':
      return 'community';
    case 'Chăm sóc khách hàng':
      return 'support';
    default: {
      const grp = getDomainVisualTheme(domain).group;
      if (grp === 'admin') return 'admin';
      if (grp === 'technical') return 'technical';
      if (grp === 'corporate') return 'finance';
      if (grp === 'academic-health') return 'academic';
      return 'event';
    }
  }
}

export function getDomainSchemaDef(domain?: string, overrideSchemaType?: DomainSchemaType): DomainSchemaDef {
  const type = overrideSchemaType || getSchemaTypeForDomain(domain);
  return SCHEMAS[type] || SCHEMAS.admin;
}

export function attachSchemaToTemplate(template: SuggestedTemplate): ResolvedTemplateWithSchema {
  const schema = getDomainSchemaDef(template.domain, template.schemaType as DomainSchemaType | undefined);
  return {
    ...template,
    schemaType: schema.schemaType,
    fields: schema.fields,
    tableTitle: schema.tableTitle,
    tableColumns: schema.tableColumns,
    defaultRows: schema.defaultRows.map((r) => [...r]),
    signatureRoles: schema.signatureRoles,
    hasTotalCalc: schema.hasTotalCalc,
    vatFieldKey: schema.vatFieldKey,
    supportsSeal: schema.supportsSeal,
  };
}

export function parseNumericValue(raw?: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.');
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export function formatVnd(amount: number): string {
  if (!Number.isFinite(amount)) return '0';
  return Math.round(amount).toLocaleString('vi-VN');
}
