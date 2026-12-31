import type {
  StandardFieldDef,
  StandardFormBlock,
  StandardFormTemplate,
  StandardSignerDef,
  StandardTableDef,
} from './standardTemplates35.ts';
import {
  createInitialFormValues,
  extractLocationFromDateLine,
  getTodayVietnameseDate,
  isAutoFillableDateField,
  isPlaceholderDateText,
  matchStandardDomainFromPrompt,
  resolveAutoFilledDateForField,
  resolveAutoFilledLocationDate,
  STANDARD_DOMAIN_SHORT_LABELS,
  STANDARD_DOMAINS_11,
  STANDARD_TEMPLATES_35,
} from './standardTemplates35.ts';

export type {
  AllergyStatus,
  ClinicalSafetyData,
  PregnancyStatus,
  StandardCheckboxGroupDef,
  StandardFieldDef,
  StandardFormAuditEntry,
  StandardFormBlock,
  StandardFormStampConfig,
  StandardFormTemplate,
  StandardFormValues,
  StandardNationalHeaderMode,
  StandardSectionDef,
  StandardSignerDef,
  StandardTableDef,
} from './standardTemplates35.ts';

export {
  createInitialFormValues,
  extractLocationFromDateLine,
  getTodayVietnameseDate,
  isAutoFillableDateField,
  isPlaceholderDateText,
  matchStandardDomainFromPrompt,
  resolveAutoFilledDateForField,
  resolveAutoFilledLocationDate,
  STANDARD_DOMAIN_SHORT_LABELS,
  STANDARD_DOMAINS_11,
  STANDARD_TEMPLATES_35,
};

const DEFAULT_LOC_DATE = '............, ngày ...... tháng ...... năm 20......';
const D0 = STANDARD_DOMAINS_11[0]; // Hành chính - Pháp lý
const D1 = STANDARD_DOMAINS_11[1]; // Y tế - Chăm sóc sức khỏe
const D2 = STANDARD_DOMAINS_11[2]; // Giáo dục - Đào tạo
const D3 = STANDARD_DOMAINS_11[3]; // Tài chính - Kế toán
const D4 = STANDARD_DOMAINS_11[4]; // Nhân sự - Lao động
const D5 = STANDARD_DOMAINS_11[5]; // Logistics - Vận tải - XNK
const D6 = STANDARD_DOMAINS_11[6]; // Xây dựng - Kiến trúc - Kỹ thuật
const D7 = STANDARD_DOMAINS_11[7]; // Bảo hiểm - Bồi thường
const D8 = STANDARD_DOMAINS_11[8]; // Nông nghiệp - Môi trường
const D9 = STANDARD_DOMAINS_11[9]; // Thương mại - Bán hàng - Bán lẻ
const D10 = STANDARD_DOMAINS_11[10]; // Sản xuất - Công nghiệp - QC

/**
 * Compact factory producing a complete block-driven A4 template for addon codes 001..100.
 * Strictly shares the exact same blocks[] architecture as <StandardFormSheet>, editor, DOCX and PDF exports.
 */
function defineAddonTemplate(
  code: string,
  domain: string,
  title: string,
  headerOrg: string,
  hasNationalHeader: boolean,
  metaPairs: [string, string, string, string, string, string],
  tableColumns: string[],
  note: string,
  signers: string[]
): StandardFormTemplate {
  const num = 35 + parseInt(code, 10);
  const id = `std-addon-${code}`;
  const domainTag = STANDARD_DOMAIN_SHORT_LABELS[domain] || domain;

  const fields: StandardFieldDef[] = metaPairs.map((label, idx) => ({
    key: `m${idx + 1}`,
    label,
    halfWidth: true,
    dottedWhenEmpty: true,
  }));

  const tableDef: StandardTableDef = {
    key: 'details',
    title: 'BẢNG THEO DÕI / DANH MỤC CHI TIẾT',
    columns: tableColumns,
    defaultRowCount: 3,
    compact: tableColumns.length >= 7 && tableColumns.length < 10,
    ultraCompact: tableColumns.length >= 10,
  };

  const signerDefs: StandardSignerDef[] = signers.map((s) => ({
    title: s,
    isRecipientBox: /^nơi nhận:?$/i.test(s.trim()),
    note: /^nơi nhận:?$/i.test(s.trim()) ? undefined : '(Ký, ghi rõ họ tên)',
  }));
  const isRecipientsLayout = signerDefs.length >= 2 && Boolean(signerDefs[0].isRecipientBox);

  const blocks: StandardFormBlock[] = [];

  // 1. Header
  if (hasNationalHeader) {
    blocks.push({
      type: 'national-header',
      id: `${id}-nh`,
      mode: 'split',
      showLeftOrg: true,
      showDocNumber: true,
      showLocationDate: true,
    });
  } else {
    blocks.push({
      type: 'org-header',
      id: `${id}-oh`,
      leftTop: headerOrg.toUpperCase(),
      leftMain: 'BỘ PHẬN / ĐƠN VỊ THỰC HIỆN',
      rightTop: `MÃ BIỂU MẪU: ${code}`,
      rightLines: ['Số: ........................', 'Ngày: ....../....../20......'],
      showFormBoxRight: true,
    });
  }

  // 2. Title (+ right-aligned italic date line below when no national header)
  blocks.push({
    type: 'title',
    id: `${id}-title`,
    showLocationDateBelow: !hasNationalHeader,
  });

  // 3. 3x2 grid of 6 domain-specific metadata fields
  for (let r = 0; r < 3; r++) {
    blocks.push({
      type: 'fields-row',
      id: `${id}-fr-${r}`,
      fields: fields.slice(r * 2, r * 2 + 2),
    });
  }

  // 4. Content section (3 dotted lines)
  blocks.push({
    type: 'section-heading',
    id: `${id}-sh-content`,
    heading: 'NỘI DUNG / THÔNG TIN CHI TIẾT',
    bold: true,
  });
  blocks.push({
    type: 'dots-lines',
    id: `${id}-dl-content`,
    key: 'contentDetail',
    lines: 3,
    placeholder: 'Nhập nội dung / thông tin chi tiết...',
  });

  // 5. Detail tracking table (3 blank rows)
  blocks.push({
    type: 'table',
    id: `${id}-tbl-details`,
    table: tableDef,
  });

  // 6. Conclusion / remarks section (2 dotted lines)
  blocks.push({
    type: 'section-heading',
    id: `${id}-sh-concl`,
    heading: 'KẾT LUẬN / Ý KIẾN / GHI CHÚ',
    bold: true,
  });
  blocks.push({
    type: 'dots-lines',
    id: `${id}-dl-concl`,
    key: 'conclusionNote',
    lines: 2,
    placeholder: 'Nhập kết luận, ý kiến phê duyệt hoặc ghi chú...',
  });

  // 7. Template-specific reference note
  if (note) {
    blocks.push({
      type: 'note',
      id: `${id}-note`,
      text: note,
    });
  }

  // 8. Signatures block
  blocks.push({
    type: 'signatures',
    id: `${id}-sig`,
    layout: isRecipientsLayout ? 'recipients-and-signer' : 'columns',
    signers: signerDefs,
    defaultRecipients: isRecipientsLayout ? ['Như trên;', 'Lưu: VT.'] : undefined,
  });

  return {
    id,
    code,
    number: num,
    domain,
    domainTag,
    title: title.toUpperCase(),
    hasNationalHeader,
    nationalHeaderMode: hasNationalHeader ? 'split' : 'none',
    customHeader: hasNationalHeader
      ? { leftTop: headerOrg.toUpperCase(), leftMain: 'ĐƠN VỊ BAN HÀNH' }
      : {
          leftTop: headerOrg.toUpperCase(),
          leftMain: 'BỘ PHẬN / ĐƠN VỊ THỰC HIỆN',
          rightTop: `MÃ BIỂU MẪU: ${code}`,
          rightLines: ['Số: ........................', 'Ngày: ....../....../20......'],
          showFormBoxRight: true,
        },
    docNumberLabel: hasNationalHeader ? 'Số: ....../......' : undefined,
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields,
    checkboxes: [],
    tables: [tableDef],
    sections: [
      { key: 'contentDetail', heading: 'NỘI DUNG / THÔNG TIN CHI TIẾT', lines: 3, isBoldHeading: true },
      { key: 'conclusionNote', heading: 'KẾT LUẬN / Ý KIẾN / GHI CHÚ', lines: 2, isBoldHeading: true },
    ],
    referenceNote: note,
    signers: signerDefs,
    signersLayout: isRecipientsLayout ? 'recipients-and-signer' : 'columns',
    defaultRecipients: isRecipientsLayout ? ['Như trên;', 'Lưu: VT.'] : undefined,
    description: `Mã ${code} · ${metaPairs.slice(0, 3).join(', ')} — ${tableColumns.length} cột theo dõi.`,
    keywords: [code, title, domainTag, headerOrg, ...tableColumns, ...metaPairs],
    blocks,
  };
}

const REF_SUFFIX = ' (Mẫu tham khảo nhập liệu/kiểm thử — dùng dữ liệu giả lập).';

const ADDON_TEMPLATES_100: StandardFormTemplate[] = [
  // === I. HÀNH CHÍNH - PHÁP LÝ: 001..010 (hasNationalHeader: true) ===
  defineAddonTemplate('001', D0, 'Tờ trình phê duyệt chủ trương', 'Cơ quan / Đơn vị chủ quản', true,
    ['Kính gửi', 'Người trình ký', 'Đơn vị đề xuất', 'Lĩnh vực / Chủ đề', 'Dự toán kinh phí', 'Thời hạn phản hồi'],
    ['STT', 'Hạng mục đề xuất', 'Mục tiêu', 'Kinh phí dự kiến', 'Thời gian', 'Ghi chú'],
    'Tham khảo bố cục tờ trình hành chính nội bộ.' + REF_SUFFIX, ['Nơi nhận:', 'THỦ TRƯỞNG ĐƠN VỊ']),
  defineAddonTemplate('002', D0, 'Thông báo lịch công tác / sự kiện', 'Văn phòng đơn vị', true,
    ['Tiêu đề thông báo', 'Thời gian áp dụng', 'Địa điểm tổ chức', 'Đối tượng nhận', 'Đầu mối liên hệ', 'Số điện thoại / Email'],
    ['STT', 'Ngày / Giờ', 'Nội dung công việc', 'Thành phần', 'Địa điểm', 'Phụ trách'],
    'Tham khảo thể thức thông báo hành chính.' + REF_SUFFIX, ['Nơi nhận:', 'NGƯỜI KÝ THÔNG BÁO']),
  defineAddonTemplate('003', D0, 'Báo cáo tổng kết công tác định kỳ', 'Cơ quan / Đơn vị chủ quản', true,
    ['Kỳ báo cáo', 'Phạm vi tổng hợp', 'Người lập báo cáo', 'Ngày chốt số liệu', 'Đơn vị tiếp nhận', 'Mức độ khẩn'],
    ['STT', 'Chỉ tiêu nhiệm vụ', 'Kế hoạch', 'Thực hiện', 'Tỷ lệ (%)', 'Đánh giá'],
    'Tham khảo bố cục báo cáo định kỳ.' + REF_SUFFIX, ['NGƯỜI LẬP BÁO CÁO', 'LÃNH ĐẠO PHÊ DUYỆT']),
  defineAddonTemplate('004', D0, 'Kế hoạch tổ chức thực hiện nhiệm vụ', 'Cơ quan / Đơn vị chủ quản', true,
    ['Tên kế hoạch', 'Thời gian triển khai', 'Địa điểm / Phạm vi', 'Đơn vị chủ trì', 'Đơn vị phối hợp', 'Nguồn lực dự kiến'],
    ['STT', 'Đầu việc chính', 'Sản phẩm đầu ra', 'Thời hạn', 'Người phụ trách', 'Ghi chú'],
    'Tham khảo mẫu kế hoạch hành chính.' + REF_SUFFIX, ['NGƯỜI LẬP KẾ HOẠCH', 'THỦ TRƯỞNG PHÊ DUYỆT']),
  defineAddonTemplate('005', D0, 'Giấy ủy quyền nội bộ', 'Cơ quan / Đơn vị chủ quản', true,
    ['Bên ủy quyền', 'Chức vụ bên ủy quyền', 'Bên được ủy quyền', 'Chức vụ bên nhận', 'Phạm vi ủy quyền', 'Thời hạn hiệu lực'],
    ['STT', 'Nội dung công việc ủy quyền', 'Giới hạn thẩm quyền', 'Điều kiện', 'Từ ngày', 'Đến ngày'],
    'Tham khảo mẫu ủy quyền nội bộ (không thay thế công chứng pháp lý).' + REF_SUFFIX, ['BÊN ỦY QUYỀN', 'BÊN ĐƯỢC ỦY QUYỀN']),
  defineAddonTemplate('006', D0, 'Giấy giới thiệu công tác', 'Cơ quan / Đơn vị chủ quản', true,
    ['Kính gửi đơn vị', 'Họ tên người được giới thiệu', 'Chức vụ / Phòng ban', 'Số thẻ / Mã nhân sự', 'Nội dung liên hệ', 'Giá trị đến ngày'],
    ['STT', 'Nội dung làm việc', 'Tài liệu mang theo', 'Đầu mối tiếp nhận', 'Kết quả sơ bộ', 'Ghi chú'],
    'Tham khảo mẫu giấy giới thiệu công tác.' + REF_SUFFIX, ['Nơi nhận:', 'THỦ TRƯỞNG CƠ QUAN']),
  defineAddonTemplate('007', D0, 'Biên bản bàn giao hồ sơ - tài liệu', 'Văn phòng / Lưu trữ', true,
    ['Thời gian bàn giao', 'Địa điểm bàn giao', 'Bên giao', 'Chức vụ bên giao', 'Bên nhận', 'Chức vụ bên nhận'],
    ['STT', 'Tên hồ sơ / tài liệu', 'Ký hiệu', 'Số tờ / Tập', 'Tình trạng', 'Ghi chú'],
    'Tham khảo mẫu biên bản giao nhận hồ sơ lưu trữ.' + REF_SUFFIX, ['BÊN GIAO', 'BÊN NHẬN', 'NGƯỜI CHỨNG KIẾN']),
  defineAddonTemplate('008', D0, 'Biên bản làm việc liên phòng ban', 'Cơ quan / Đơn vị chủ quản', true,
    ['Chủ đề làm việc', 'Thời gian bắt đầu / kết thúc', 'Địa điểm', 'Chủ trì cuộc họp', 'Thư ký ghi biên bản', 'Tài liệu tham chiếu'],
    ['STT', 'Vấn đề trao đổi', 'Ý kiến thống nhất', 'Người phụ trách', 'Hạn hoàn thành', 'Trạng thái'],
    'Tham khảo mẫu biên bản làm việc.' + REF_SUFFIX, ['CHỦ TRÌ', 'THƯ KÝ', 'ĐẠI DIỆN CÁC BÊN']),
  defineAddonTemplate('009', D0, 'Phiếu lấy ý kiến góp ý dự thảo', 'Văn phòng pháp chế', true,
    ['Tên dự thảo văn bản', 'Đơn vị chủ trì soạn thảo', 'Đơn vị được lấy ý kiến', 'Hạn gửi phản hồi', 'Người tổng hợp', 'Phiên bản dự thảo'],
    ['STT', 'Điều / Khoản', 'Nội dung dự thảo', 'Ý kiến góp ý', 'Đề xuất sửa đổi', 'Lý do'],
    'Tham khảo phiếu đóng góp ý kiến văn bản.' + REF_SUFFIX, ['NGƯỜI GÓP Ý', 'THỦ TRƯỞNG ĐƠN VỊ']),
  defineAddonTemplate('010', D0, 'Bản cam kết tuân thủ quy chế nội bộ', 'Cơ quan / Đơn vị chủ quản', true,
    ['Họ tên người cam kết', 'Chức vụ / Đơn vị', 'Mã nhân sự / Hồ sơ', 'Quy chế áp dụng', 'Ngày hiệu lực', 'Người tiếp nhận'],
    ['STT', 'Điều khoản cam kết', 'Nội dung chính', 'Chế tài tham chiếu', 'Xác nhận', 'Ghi chú'],
    'Tham khảo mẫu cam kết nội bộ.' + REF_SUFFIX, ['NGƯỜI CAM KẾT', 'ĐẠI DIỆN ĐƠN VỊ']),

  // === II. Y TẾ - CHĂM SÓC SỨC KHỎE: 011..020 (hasNationalHeader: false) ===
  defineAddonTemplate('011', D1, 'Phiếu tiếp nhận bệnh nhân ngoại trú', 'Cơ sở khám bệnh, chữa bệnh', false,
    ['Họ và tên bệnh nhân', 'Ngày sinh / Giới tính', 'Số điện thoại', 'Mã bệnh nhân', 'Khoa khám đăng ký', 'Lý do khám ban đầu'],
    ['STT', 'Triệu chứng chính', 'Tiền sử bệnh', 'Dị ứng thuốc', 'Mức ưu tiên', 'Ghi chú'],
    'Mẫu tham khảo quy trình tiếp đón ngoại trú.' + REF_SUFFIX, ['NHÂN VIÊN TIẾP ĐÓN', 'BỆNH NHÂN / NGƯỜI NHÀ']),
  defineAddonTemplate('012', D1, 'Phiếu theo dõi dấu hiệu sinh tồn', 'Khoa Điều trị / Chăm sóc', false,
    ['Họ tên bệnh nhân', 'Mã hồ sơ', 'Buồng / Giường', 'Chẩn đoán sơ bộ', 'Ngày theo dõi', 'Điều dưỡng phụ trách'],
    ['Giờ', 'Mạch (l/p)', 'Nhiệt độ (°C)', 'Huyết áp (mmHg)', 'Nhịp thở', 'SpO2 (%)', 'Ghi chú'],
    'Mẫu tham khảo bảng theo dõi sinh tồn nội bộ.' + REF_SUFFIX, ['ĐIỀU DƯỠNG THEO DÕI', 'BÁC SĨ ĐIỀU TRỊ']),
  defineAddonTemplate('013', D1, 'Phiếu chỉ định cận lâm sàng', 'Phòng khám / Bệnh viện', false,
    ['Họ tên bệnh nhân', 'Tuổi / Giới tính', 'Mã bệnh nhân', 'Khoa chỉ định', 'Chẩn đoán lâm sàng', 'Mức độ khẩn'],
    ['STT', 'Tên dịch vụ cận lâm sàng', 'Nhóm xét nghiệm', 'Vị trí / Mẫu bệnh phẩm', 'Số lượng', 'Ghi chú'],
    'Mẫu tham khảo phiếu chỉ định dịch vụ.' + REF_SUFFIX, ['BÁC SĨ CHỈ ĐỊNH', 'NGƯỜI THỰC HIỆN']),
  defineAddonTemplate('014', D1, 'Phiếu chăm sóc điều dưỡng hàng ngày', 'Khoa Nội trú / Điều dưỡng', false,
    ['Họ tên bệnh nhân', 'Mã bệnh án', 'Buồng / Giường', 'Chẩn đoán', 'Ca trực', 'Ngày thực hiện'],
    ['Thời gian', 'Diễn biến bệnh', 'Nhận định điều dưỡng', 'Can thiệp / Y lệnh', 'Đáp ứng', 'Ký tên'],
    'Mẫu tham khảo hồ sơ chăm sóc điều dưỡng.' + REF_SUFFIX, ['ĐIỀU DƯỠNG CA TRỰC', 'ĐIỀU DƯỠNG TRƯỞNG']),
  defineAddonTemplate('015', D1, 'Biên bản hội chẩn chuyên môn', 'Hội đồng Chuyên môn Y tế', false,
    ['Họ tên bệnh nhân', 'Tuổi / Giới tính', 'Mã hồ sơ', 'Khoa đề nghị hội chẩn', 'Thời gian hội chẩn', 'Chủ tọa hội chẩn'],
    ['STT', 'Họ tên bác sĩ tham gia', 'Chuyên khoa', 'Nhận định chuyên môn', 'Đề xuất phác đồ', 'Ghi chú'],
    'Mẫu tham khảo biên bản hội chẩn.' + REF_SUFFIX, ['THƯ KÝ', 'CHỦ TỌA HỘI CHẨN']),
  defineAddonTemplate('016', D1, 'Phiếu bàn giao ca trực y tế', 'Khoa Lâm sàng', false,
    ['Khoa / Phòng', 'Ngày trực', 'Ca giao', 'Ca nhận', 'Tổng số bệnh nhân', 'Số ca cần theo dõi sát'],
    ['STT', 'Họ tên BN / Giường', 'Tình trạng hiện tại', 'Y lệnh tồn đọng', 'Cảnh báo', 'Ghi chú'],
    'Mẫu tham khảo bàn giao ca trực.' + REF_SUFFIX, ['KÍP TRỰC GIAO', 'KÍP TRỰC NHẬN', 'TRƯỞNG KHOA']),
  defineAddonTemplate('017', D1, 'Phiếu sàng lọc dinh dưỡng', 'Khoa Dinh dưỡng', false,
    ['Họ tên bệnh nhân', 'Tuổi / Giới tính', 'Chiều cao (cm)', 'Cân nặng (kg)', 'Chỉ số BMI', 'Ngày sàng lọc'],
    ['STT', 'Tiêu chí sàng lọc', 'Kết quả đánh giá', 'Điểm số', 'Nguy cơ', 'Hướng can thiệp'],
    'Mẫu tham khảo sàng lọc dinh dưỡng.' + REF_SUFFIX, ['NGƯỜI SÀNG LỌC', 'BÁC SĨ / CHUYÊN GIA DINH DƯỠNG']),
  defineAddonTemplate('018', D1, 'Phiếu cấp phát thuốc - vật tư y tế', 'Khoa Dược / Kho vật tư', false,
    ['Khoa / Phòng nhận', 'Ngày cấp phát', 'Mã phiếu lĩnh', 'Người lĩnh', 'Người phát', 'Nguồn cấp'],
    ['STT', 'Tên thuốc / vật tư', 'Hoạt chất / Quy cách', 'Đơn vị', 'Số lượng', 'Số lô / HSD', 'Ghi chú'],
    'Mẫu tham khảo phiếu cấp phát dược.' + REF_SUFFIX, ['NGƯỜI LĨNH', 'NGƯỜI PHÁT', 'TRƯỞNG KHOA DƯỢC']),
  defineAddonTemplate('019', D1, 'Phiếu theo dõi tiêm chủng / phản ứng', 'Trung tâm Tiêm chủng', false,
    ['Họ tên người tiêm', 'Ngày sinh / Giới tính', 'Số điện thoại liên hệ', 'Ngày tiêm', 'Người khám sàng lọc', 'Phòng tiêm'],
    ['STT', 'Tên vắc xin', 'Mũi số', 'Số lô / HSD', 'Vị trí tiêm', 'Theo dõi sau 30 phút', 'Ghi chú'],
    'Mẫu tham khảo theo dõi tiêm chủng nội bộ.' + REF_SUFFIX, ['CÁN BỘ TIÊM CHỦNG', 'BÁC SĨ SÀNG LỌC']),
  defineAddonTemplate('020', D1, 'Phiếu kiểm soát nhiễm khuẩn môi trường', 'Tổ Kiểm soát nhiễm khuẩn', false,
    ['Khu vực kiểm tra', 'Ngày kiểm tra', 'Ca kiểm tra', 'Người kiểm tra', 'Tần suất khử khuẩn', 'Hóa chất sử dụng'],
    ['STT', 'Hạng mục bề mặt / phòng', 'Tiêu chuẩn vệ sinh', 'Kết quả', 'Điểm lỗi', 'Biện pháp khắc phục'],
    'Mẫu tham khảo kiểm soát nhiễm khuẩn.' + REF_SUFFIX, ['NGƯỜI KIỂM TRA', 'PHỤ TRÁCH KHOA PHÒNG']),

  // === III. GIÁO DỤC - ĐÀO TẠO: 021..030 (hasNationalHeader: false) ===
  defineAddonTemplate('021', D2, 'Giáo án / Kế hoạch bài dạy', 'Trường / Khoa đào tạo', false,
    ['Tên môn học / học phần', 'Tên bài dạy', 'Thời lượng (tiết)', 'Đối tượng học viên', 'Giảng viên biên soạn', 'Ngày giảng'],
    ['STT', 'Hoạt động dạy học', 'Mục tiêu / Chuẩn', 'Phương pháp', 'Thời gian', 'Học liệu'],
    'Mẫu tham khảo kế hoạch bài dạy.' + REF_SUFFIX, ['GIẢNG VIÊN', 'TỔ TRƯỞNG BỘ MÔN']),
  defineAddonTemplate('022', D2, 'Phiếu điểm danh học viên / sinh viên', 'Phòng Đào tạo / Lớp học', false,
    ['Tên lớp / Khóa học', 'Học phần', 'Giảng viên phụ trách', 'Học kỳ / Năm học', 'Phòng học', 'Ngày điểm danh'],
    ['STT', 'Mã HV/SV', 'Họ và tên', 'Buổi 1', 'Buổi 2', 'Buổi 3', 'Ghi chú'],
    'Mẫu tham khảo phiếu điểm danh lớp học.' + REF_SUFFIX, ['LỚP TRƯỞNG', 'GIẢNG VIÊN PHỤ TRÁCH']),
  defineAddonTemplate('023', D2, 'Phiếu đánh giá kết quả thực tập', 'Khoa Chuyên môn / Đơn vị thực tập', false,
    ['Họ tên sinh viên', 'Mã sinh viên', 'Lớp / Khóa', 'Đơn vị thực tập', 'Thời gian thực tập', 'Người hướng dẫn'],
    ['STT', 'Tiêu chí đánh giá', 'Trọng số (%)', 'Điểm tối đa', 'Điểm đạt', 'Nhận xét'],
    'Mẫu tham khảo phiếu đánh giá thực tập.' + REF_SUFFIX, ['ĐƠN VỊ THỰC TẬP', 'GIẢNG VIÊN HƯỚNG DẪN']),
  defineAddonTemplate('024', D2, 'Đề cương nghiên cứu / tiểu luận', 'Khoa / Bộ môn chuyên ngành', false,
    ['Tên đề tài dự kiến', 'Học viên thực hiện', 'Mã học viên', 'Giảng viên hướng dẫn', 'Thời gian thực hiện', 'Loại đề tài'],
    ['STT', 'Nội dung / Chương mục', 'Phương pháp nghiên cứu', 'Sản phẩm dự kiến', 'Tiến độ', 'Ghi chú'],
    'Mẫu tham khảo đề cương học thuật.' + REF_SUFFIX, ['NGƯỜI THỰC HIỆN', 'GIẢNG VIÊN HƯỚNG DẪN']),
  defineAddonTemplate('025', D2, 'Phiếu chấm thi vấn đáp / thực hành', 'Hội đồng Thi / Đánh giá', false,
    ['Tên học phần', 'Ngày thi', 'Phòng thi', 'Ca thi', 'Mã đề / Bài thi', 'Hình thức đánh giá'],
    ['STT', 'Mã SV / SBD', 'Họ tên thí sinh', 'Tiêu chí 1', 'Tiêu chí 2', 'Tổng điểm', 'Ghi chú'],
    'Mẫu tham khảo phiếu chấm thi thực hành.' + REF_SUFFIX, ['CÁN BỘ CHẤM 1', 'CÁN BỘ CHẤM 2', 'TRƯỞNG HỘI ĐỒNG']),
  defineAddonTemplate('026', D2, 'Biên bản họp hội đồng chuyên môn giáo dục', 'Hội đồng Khoa học & Đào tạo', false,
    ['Chủ đề cuộc họp', 'Thời gian', 'Địa điểm', 'Chủ tịch hội đồng', 'Thư ký', 'Số thành viên có mặt'],
    ['STT', 'Nội dung thảo luận', 'Ý kiến biểu quyết', 'Kết luận', 'Phụ trách', 'Hạn hoàn thành'],
    'Mẫu tham khảo biên bản họp chuyên môn.' + REF_SUFFIX, ['THƯ KÝ', 'CHỦ TỊCH HỘI ĐỒNG']),
  defineAddonTemplate('027', D2, 'Phiếu khảo sát ý kiến người học', 'Bộ phận Đảm bảo chất lượng', false,
    ['Tên học phần / khóa học', 'Học kỳ / Đợt khảo sát', 'Đối tượng khảo sát', 'Giảng viên (nếu có)', 'Ngày khảo sát', 'Hình thức'],
    ['STT', 'Nội dung tiêu chí khảo sát', 'Rất đồng ý', 'Đồng ý', 'Bình thường', 'Chưa đồng ý', 'Góp ý'],
    'Mẫu tham khảo phiếu khảo sát chất lượng giảng dạy.' + REF_SUFFIX, ['ĐƠN VỊ KHẢO SÁT']),
  defineAddonTemplate('028', D2, 'Báo cáo tiến độ khóa đào tạo nội bộ', 'Trung tâm Đào tạo', false,
    ['Tên khóa đào tạo', 'Mã khóa học', 'Giảng viên / Trainer', 'Ngày bắt đầu', 'Ngày kết thúc dự kiến', 'Tổng học viên'],
    ['STT', 'Học phần / Module', 'Tiến độ (%)', 'Số buổi đã học', 'Kết quả kiểm tra', 'Vướng mắc'],
    'Mẫu tham khảo báo cáo tiến độ đào tạo.' + REF_SUFFIX, ['GIẢNG VIÊN / ĐIỀU PHỐI', 'QUẢN LÝ ĐÀO TẠO']),
  defineAddonTemplate('029', D2, 'Phiếu đăng ký môn học / chuyên đề', 'Phòng Đào tạo', false,
    ['Họ tên học viên', 'Mã học viên', 'Khoa / Chương trình', 'Học kỳ đăng ký', 'Số điện thoại', 'Email'],
    ['STT', 'Mã học phần', 'Tên học phần', 'Số tín chỉ', 'Nhóm lớp', 'Trạng thái'],
    'Mẫu tham khảo phiếu đăng ký học phần.' + REF_SUFFIX, ['HỌC VIÊN ĐĂNG KÝ', 'PHÒNG ĐÀO TẠO']),
  defineAddonTemplate('030', D2, 'Biên bản bàn giao thiết bị phòng lab / lớp học', 'Phòng Thiết bị & Cơ sở vật chất', false,
    ['Phòng học / Phòng lab', 'Ngày bàn giao', 'Bên giao', 'Bên nhận', 'Mục đích sử dụng', 'Thời hạn mượn'],
    ['STT', 'Tên thiết bị / học cụ', 'Mã tài sản', 'Số lượng', 'Tình trạng giao', 'Tình trạng trả', 'Ghi chú'],
    'Mẫu tham khảo bàn giao thiết bị giảng dạy.' + REF_SUFFIX, ['BÊN GIAO', 'BÊN NHẬN']),

  // === IV. TÀI CHÍNH - KẾ TOÁN: 031..040 (hasNationalHeader: false) ===
  defineAddonTemplate('031', D3, 'Giấy đề nghị tạm ứng', 'Phòng Tài chính - Kế toán', false,
    ['Họ tên người đề nghị', 'Bộ phận / Phòng ban', 'Số tiền tạm ứng', 'Bằng chữ', 'Mục đích tạm ứng', 'Thời hạn hoàn ứng'],
    ['STT', 'Khoản mục chi dự kiến', 'Đơn vị', 'Số lượng', 'Đơn giá', 'Thành tiền'],
    'Mẫu tham khảo đề nghị tạm ứng nội bộ.' + REF_SUFFIX, ['NGƯỜI ĐỀ NGHỊ', 'TRƯỞNG BỘ PHẬN', 'KẾ TOÁN TRƯỞNG', 'GIÁM ĐỐC']),
  defineAddonTemplate('032', D3, 'Giấy thanh toán tạm ứng', 'Phòng Tài chính - Kế toán', false,
    ['Họ tên người thanh toán', 'Bộ phận', 'Số tiền đã tạm ứng', 'Số tiền thực chi', 'Chênh lệch hoàn / chi thêm', 'Ngày chứng từ'],
    ['STT', 'Số chứng từ', 'Ngày HĐ', 'Diễn giải chi phí', 'Số tiền', 'Ghi chú'],
    'Mẫu tham khảo bảng quyết toán tạm ứng.' + REF_SUFFIX, ['NGƯỜI THANH TOÁN', 'KẾ TOÁN KIỂM TRA', 'KẾ TOÁN TRƯỞNG', 'GIÁM ĐỐC']),
  defineAddonTemplate('033', D3, 'Bảng kê chứng từ thanh toán', 'Phòng Kế toán', false,
    ['Tên người nộp bảng kê', 'Đơn vị / Bộ phận', 'Kỳ thanh toán', 'Mã chi phí / Dự án', 'Tổng số chứng từ', 'Tổng cộng tiền'],
    ['STT', 'Số hóa đơn / biên lai', 'Ngày', 'Nhà cung cấp', 'Nội dung chi', 'Thuế VAT', 'Thành tiền'],
    'Mẫu tham khảo bảng kê chứng từ kế toán.' + REF_SUFFIX, ['NGƯỜI LẬP BẢNG', 'KẾ TOÁN THANH TOÁN', 'KẾ TOÁN TRƯỞNG']),
  defineAddonTemplate('034', D3, 'Biên bản đối chiếu công nợ', 'Phòng Tài chính - Kế toán', false,
    ['Đơn vị đối chiếu (Bên A)', 'Khách hàng / NCC (Bên B)', 'Kỳ đối chiếu', 'Số dư đầu kỳ', 'Phát sinh tăng / giảm', 'Số dư cuối kỳ'],
    ['STT', 'Số chứng từ', 'Ngày', 'Diễn giải', 'Phát sinh Nợ', 'Phát sinh Có', 'Ghi chú'],
    'Mẫu tham khảo đối chiếu công nợ.' + REF_SUFFIX, ['ĐẠI DIỆN BÊN A', 'ĐẠI DIỆN BÊN B']),
  defineAddonTemplate('035', D3, 'Phiếu nhập kho', 'Bộ phận Kho - Kế toán', false,
    ['Họ tên người giao', 'Theo chứng từ số', 'Nhập tại kho', 'Địa chỉ kho', 'Ngày nhập kho', 'Tổng tiền bằng chữ'],
    ['STT', 'Tên vật tư / hàng hóa', 'Mã số', 'ĐVT', 'SL chứng từ', 'SL thực nhập', 'Đơn giá', 'Thành tiền'],
    'Mẫu tham khảo phiếu nhập kho vật tư.' + REF_SUFFIX, ['NGƯỜI LẬP', 'NGƯỜI GIAO', 'THỦ KHO', 'KẾ TOÁN TRƯỞNG']),
  defineAddonTemplate('036', D3, 'Phiếu xuất kho', 'Bộ phận Kho - Kế toán', false,
    ['Họ tên người nhận', 'Bộ phận sử dụng', 'Lý do xuất kho', 'Xuất tại kho', 'Ngày xuất kho', 'Chứng từ tham chiếu'],
    ['STT', 'Tên vật tư / hàng hóa', 'Mã số', 'ĐVT', 'SL yêu cầu', 'SL thực xuất', 'Đơn giá', 'Thành tiền'],
    'Mẫu tham khảo phiếu xuất kho vật tư.' + REF_SUFFIX, ['NGƯỜI LẬP', 'NGƯỜI NHẬN', 'THỦ KHO', 'KẾ TOÁN TRƯỞNG']),
  defineAddonTemplate('037', D3, 'Biên bản kiểm kê quỹ tiền mặt', 'Hội đồng Kiểm kê Tài chính', false,
    ['Đơn vị / Quỹ kiểm kê', 'Thời điểm kiểm kê', 'Loại tiền tệ', 'Số dư theo sổ sách', 'Số dư thực tế kiểm kê', 'Chênh lệch thừa / thiếu'],
    ['STT', 'Mệnh giá', 'Số lượng tờ', 'Thành tiền', 'Ghi chú'],
    'Mẫu tham khảo biên bản kiểm kê quỹ.' + REF_SUFFIX, ['THỦ QUỸ', 'KẾ TOÁN TRƯỞNG', 'TRƯỞNG BAN KIỂM KÊ']),
  defineAddonTemplate('038', D3, 'Biên bản kiểm kê tài sản cố định', 'Ban Kiểm kê Tài sản', false,
    ['Bộ phận được kiểm kê', 'Ngày kiểm kê', 'Người phụ trách bộ phận', 'Tài khoản theo dõi', 'Tổng nguyên giá sổ sách', 'Trạng thái chung'],
    ['STT', 'Tên tài sản', 'Mã TS', 'Năm sử dụng', 'SL sổ sách', 'SL thực tế', 'Tình trạng', 'Ghi chú'],
    'Mẫu tham khảo kiểm kê TSCĐ.' + REF_SUFFIX, ['NGƯỜI QUẢN LÝ TS', 'KẾ TOÁN TS', 'TRƯỞNG BAN']),
  defineAddonTemplate('039', D3, 'Dự toán ngân sách bộ phận / dự án', 'Phòng Kế hoạch - Tài chính', false,
    ['Tên dự án / bộ phận', 'Giai đoạn ngân sách', 'Người lập dự toán', 'Ngày lập', 'Tổng dự toán đề xuất', 'Đơn vị tiền tệ'],
    ['STT', 'Hạng mục chi phí', 'ĐVT', 'Số lượng', 'Đơn giá dự kiến', 'Thành tiền', 'Ghi chú'],
    'Mẫu tham khảo bảng lập dự toán ngân sách.' + REF_SUFFIX, ['NGƯỜI LẬP', 'TRƯỞNG BỘ PHẬN', 'KẾ TOÁN TRƯỞNG', 'GIÁM ĐỐC']),
  defineAddonTemplate('040', D3, 'Báo cáo thu chi định kỳ', 'Phòng Tài chính - Kế toán', false,
    ['Kỳ báo cáo', 'Tên quỹ / Tài khoản', 'Số dư đầu kỳ', 'Tổng thu trong kỳ', 'Tổng chi trong kỳ', 'Số dư cuối kỳ'],
    ['STT', 'Ngày', 'Nội dung thu / chi', 'Loại phiếu', 'Số tiền thu', 'Số tiền chi', 'Ghi chú'],
    'Mẫu tham khảo báo cáo thu chi nội bộ.' + REF_SUFFIX, ['NGƯỜI LẬP BÁO CÁO', 'KẾ TOÁN TRƯỞNG', 'GIÁM ĐỐC']),

  // === V. NHÂN SỰ - LAO ĐỘNG: 041..050 (045 hasNationalHeader: true) ===
  defineAddonTemplate('041', D4, 'Phiếu đề xuất tuyển dụng nhân sự', 'Phòng Nhân sự', false,
    ['Bộ phận đề xuất', 'Vị trí tuyển dụng', 'Số lượng cần tuyển', 'Ngày dự kiến nhận việc', 'Mức lương đề xuất', 'Lý do tuyển dụng'],
    ['STT', 'Yêu cầu năng lực / kỹ năng', 'Bắt buộc', 'Ưu tiên', 'Kinh nghiệm', 'Ghi chú'],
    'Mẫu tham khảo đề xuất tuyển dụng.' + REF_SUFFIX, ['TRƯỞNG BỘ PHẬN', 'PHÒNG NHÂN SỰ', 'GIÁM ĐỐC']),
  defineAddonTemplate('042', D4, 'Phiếu đánh giá phỏng vấn ứng viên', 'Bộ phận Tuyển dụng', false,
    ['Họ tên ứng viên', 'Vị trí ứng tuyển', 'Ngày phỏng vấn', 'Người phỏng vấn', 'Kỳ vọng thu nhập', 'Thời gian có thể nhận việc'],
    ['STT', 'Tiêu chí đánh giá', 'Điểm (1-5)', 'Điểm mạnh', 'Điểm cần lưu ý', 'Ghi chú'],
    'Mẫu tham khảo phiếu đánh giá phỏng vấn.' + REF_SUFFIX, ['NGƯỜI PHỎNG VẤN', 'TRƯỞNG PHÒNG NHÂN SỰ']),
  defineAddonTemplate('043', D4, 'Checklist tiếp nhận nhân viên mới (Onboarding)', 'Phòng Nhân sự', false,
    ['Họ tên nhân viên', 'Mã nhân viên', 'Chức danh', 'Phòng ban', 'Ngày nhận việc', 'Người hướng dẫn (Buddy)'],
    ['STT', 'Hạng mục bàn giao / hướng dẫn', 'Bộ phận phụ trách', 'Hạn hoàn thành', 'Đã xong', 'Ghi chú'],
    'Mẫu tham khảo quy trình hội nhập nhân sự.' + REF_SUFFIX, ['NHÂN VIÊN MỚI', 'PHỤ TRÁCH BỘ PHẬN', 'PHÒNG NHÂN SỰ']),
  defineAddonTemplate('044', D4, 'Phụ lục điều chỉnh hợp đồng / công việc', 'Phòng Nhân sự', false,
    ['Số hợp đồng gốc', 'Ngày ký hợp đồng gốc', 'Họ tên người lao động', 'Mã nhân viên', 'Ngày hiệu lực điều chỉnh', 'Nội dung thay đổi chính'],
    ['STT', 'Điều khoản điều chỉnh', 'Nội dung cũ', 'Nội dung mới', 'Ngày áp dụng', 'Ghi chú'],
    'Mẫu tham khảo phụ lục điều chỉnh lao động.' + REF_SUFFIX, ['NGƯỜI LAO ĐỘNG', 'ĐẠI DIỆN CÔNG TY']),
  defineAddonTemplate('045', D4, 'Quyết định bổ nhiệm / điều chuyển nội bộ', 'Cơ quan / Công ty', true,
    ['Họ tên nhân sự', 'Mã nhân viên', 'Vị trí / Đơn vị cũ', 'Vị trí / Đơn vị mới', 'Ngày hiệu lực', 'Căn cứ đề xuất'],
    ['STT', 'Trách nhiệm / Quyền hạn chính', 'Chỉ tiêu KPI bàn giao', 'Thời hạn', 'Người phối hợp', 'Ghi chú'],
    'Mẫu tham khảo quyết định nhân sự nội bộ.' + REF_SUFFIX, ['Nơi nhận:', 'GIÁM ĐỐC / THỦ TRƯỞNG']),
  defineAddonTemplate('046', D4, 'Phiếu đăng ký tăng ca (OT)', 'Phòng Nhân sự - Hành chính', false,
    ['Bộ phận / Ca làm việc', 'Ngày làm thêm', 'Khung giờ tăng ca', 'Số giờ dự kiến', 'Lý do làm thêm', 'Chế độ quy đổi'],
    ['STT', 'Mã NV', 'Họ và tên', 'Công việc thực hiện', 'Giờ bắt đầu', 'Giờ kết thúc', 'Ký nhận'],
    'Mẫu tham khảo phiếu đăng ký làm thêm giờ.' + REF_SUFFIX, ['NGƯỜI ĐỀ XUẤT', 'QUẢN LÝ TRỰC TIẾP', 'PHÒNG NHÂN SỰ']),
  defineAddonTemplate('047', D4, 'Biên bản bàn giao công việc khi nghỉ việc', 'Phòng Nhân sự', false,
    ['Họ tên người bàn giao', 'Chức danh / Bộ phận', 'Ngày làm việc cuối', 'Người nhận bàn giao', 'Mã nhân viên', 'Lý do bàn giao'],
    ['STT', 'Đầu việc / Tài liệu / Tài sản', 'Trạng thái hiện tại', 'Lưu trữ ở đâu', 'Đã bàn giao', 'Ghi chú'],
    'Mẫu tham khảo bàn giao thôi việc.' + REF_SUFFIX, ['NGƯỜI BÀN GIAO', 'NGƯỜI NHẬN', 'TRƯỞNG BỘ PHẬN', 'NHÂN SỰ']),
  defineAddonTemplate('048', D4, 'Phiếu đề xuất đào tạo / nâng cao năng lực', 'Bộ phận Nhân sự - Đào tạo', false,
    ['Tên khóa học / kỹ năng', 'Đơn vị đề xuất', 'Đơn vị đào tạo dự kiến', 'Thời gian dự kiến', 'Số học viên', 'Chi phí ước tính'],
    ['STT', 'Mã NV', 'Họ tên học viên', 'Vị trí', 'Mục tiêu sau khóa học', 'Cam kết'],
    'Mẫu tham khảo đề xuất đào tạo nhân sự.' + REF_SUFFIX, ['NGƯỜI ĐỀ XUẤT', 'PHÒNG NHÂN SỰ', 'GIÁM ĐỐC']),
  defineAddonTemplate('049', D4, 'Biên bản ghi nhận vi phạm / nhắc nhở nội quy', 'Phòng Nhân sự', false,
    ['Họ tên nhân viên', 'Mã NV / Bộ phận', 'Ngày xảy ra sự việc', 'Địa điểm', 'Hình thức nhắc nhở', 'Quy định tham chiếu'],
    ['STT', 'Mô tả sự việc', 'Thời gian', 'Tác động', 'Ý kiến nhân viên', 'Biện pháp khắc phục'],
    'Mẫu tham khảo biên bản nội quy lao động.' + REF_SUFFIX, ['NHÂN VIÊN', 'QUẢN LÝ TRỰC TIẾP', 'PHÒNG NHÂN SỰ']),
  defineAddonTemplate('050', D4, 'Bảng theo dõi KPI / OKR nhân viên', 'Phòng Nhân sự', false,
    ['Họ tên nhân viên', 'Mã NV / Chức danh', 'Phòng ban', 'Kỳ đánh giá', 'Quản lý trực tiếp', 'Điểm tổng hợp'],
    ['STT', 'Mục tiêu / KPI', 'Trọng số (%)', 'Chỉ tiêu', 'Kết quả', 'Điểm quy đổi', 'Ghi chú'],
    'Mẫu tham khảo theo dõi hiệu suất công việc.' + REF_SUFFIX, ['NHÂN VIÊN', 'QUẢN LÝ TRỰC TIẾP', 'PHÒNG NHÂN SỰ']),

  // === VI. LOGISTICS - VẬN TẢI - XUẤT NHẬP KHẨU: 051..060 (hasNationalHeader: false) ===
  defineAddonTemplate('051', D5, 'Phiếu đặt chỗ vận chuyển (Booking Note)', 'Bộ phận Điều vận / Logistics', false,
    ['Khách hàng / Shipper', 'Người nhận (Consignee)', 'Điểm đi (POL)', 'Điểm đến (POD)', 'Loại container / xe', 'Ngày dự kiến khởi hành (ETD)'],
    ['STT', 'Mô tả hàng hóa', 'Số kiện', 'Trọng lượng (kg)', 'Thể tích (CBM)', 'Yêu cầu đặc biệt'],
    'Mẫu tham khảo phiếu booking vận tải.' + REF_SUFFIX, ['NGƯỜI ĐẶT CHỖ', 'ĐƠN VỊ VẬN TẢI']),
  defineAddonTemplate('052', D5, 'Lệnh giao hàng (Delivery Order - D/O)', 'Hãng tàu / Forwarder', false,
    ['Số vận đơn (B/L)', 'Đơn vị nhận hàng', 'Tên tàu / Chuyến', 'Cảng dỡ hàng', 'Số container / seal', 'Hạn lệnh D/O'],
    ['STT', 'Mã hàng / Mô tả', 'Số kiện', 'Trọng lượng', 'Kho / Bãi giao', 'Ghi chú'],
    'Mẫu tham khảo lệnh giao hàng D/O.' + REF_SUFFIX, ['ĐƠN VỊ PHÁT HÀNH LỆNH', 'NGƯỜI NHẬN HÀNG']),
  defineAddonTemplate('053', D5, 'Phiếu giao nhận container (EIR)', 'Bãi Container / Cảng / Kho', false,
    ['Số container', 'Kích cỡ / Loại cont', 'Số seal', 'Biển số xe / rơ moóc', 'Tên tài xế / SĐT', 'Thời gian vào / ra'],
    ['STT', 'Vị trí kiểm tra', 'Vỏ ngoài', 'Cửa / Khóa', 'Sàn / Vách trong', 'Tình trạng / Hư hại'],
    'Mẫu tham khảo phiếu giao nhận container EIR.' + REF_SUFFIX, ['TÀI XẾ VẬN CHUYỂN', 'NHÂN VIÊN KIỂM SOÁT BÃI']),
  defineAddonTemplate('054', D5, 'Phiếu cân hàng hóa / phương tiện', 'Trạm cân kho / Cảng', false,
    ['Số phiếu cân', 'Biển số xe', 'Loại hàng hóa', 'Chủ hàng / Khách hàng', 'Trọng lượng xe + hàng (kg)', 'Trọng lượng bì (kg)'],
    ['STT', 'Lần cân', 'Thời gian', 'Trọng lượng gross (kg)', 'Trọng lượng tare (kg)', 'Trọng lượng net (kg)'],
    'Mẫu tham khảo phiếu cân trọng lượng.' + REF_SUFFIX, ['NHÂN VIÊN TRẠM CÂN', 'TÀI XẾ / ĐẠI DIỆN CHỦ HÀNG']),
  defineAddonTemplate('055', D5, 'Phiếu điều phối xe vận tải', 'Phòng Điều vận', false,
    ['Ngày điều xe', 'Tuyến đường vận chuyển', 'Biển số xe', 'Tài xế phụ trách', 'Số điện thoại tài xế', 'Thời gian giao dự kiến'],
    ['STT', 'Điểm lấy / trả hàng', 'Mã đơn hàng', 'Số kiện / tấn', 'Giờ đến dự kiến', 'Ghi chú'],
    'Mẫu tham khảo lệnh điều xe.' + REF_SUFFIX, ['ĐIỀU PHỐI VIÊN', 'TÀI XẾ']),
  defineAddonTemplate('056', D5, 'Biên bản bàn giao hàng vận chuyển (POD)', 'Bộ phận Giao nhận', false,
    ['Số vận đơn / Mã giao', 'Khách hàng gửi', 'Người nhận hàng', 'Địa chỉ giao hàng', 'Ngày giờ giao thực tế', 'Tình trạng nguyên seal'],
    ['STT', 'Tên hàng / Mã kiện', 'SL gửi', 'SL nhận', 'Chênh lệch / Hư hỏng', 'Ghi chú'],
    'Mẫu tham khảo biên bản xác nhận giao hàng POD.' + REF_SUFFIX, ['NGƯỜI GIAO HÀNG', 'NGƯỜI NHẬN HÀNG']),
  defineAddonTemplate('057', D5, 'Bảng kê đóng hàng / container manifest', 'Kho Xuất hàng / CFS', false,
    ['Số booking / B/L', 'Số container / seal', 'Kho đóng hàng', 'Ngày đóng hàng', 'Tổng số kiện', 'Tổng trọng lượng / CBM'],
    ['STT', 'Mã kiện / Pallet', 'Tên hàng', 'Số lượng', 'Gross (kg)', 'CBM', 'Ghi chú'],
    'Mẫu tham khảo manifest đóng container.' + REF_SUFFIX, ['THỦ KHO ĐÓNG HÀNG', 'ĐẠI DIỆN GIÁM SÁT']),
  defineAddonTemplate('058', D5, 'Phiếu kiểm tra niêm phong (seal) hàng hóa', 'Bộ phận An ninh / Kho vận', false,
    ['Số container / xe tải', 'Loại niêm phong', 'Số seal cũ', 'Số seal mới', 'Thời gian kiểm tra', 'Địa điểm kiểm tra'],
    ['STT', 'Hạng mục kiểm tra', 'Đạt', 'Không đạt', 'Mô tả bất thường', 'Ghi chú'],
    'Mẫu tham khảo kiểm tra seal niêm phong.' + REF_SUFFIX, ['NGƯỜI KIỂM TRA', 'TÀI XẾ / ĐẠI DIỆN']),
  defineAddonTemplate('059', D5, 'Biên bản xác nhận hàng thiếu / hư hỏng khi vận chuyển', 'Bộ phận Bồi thường Logistics', false,
    ['Số vận đơn / Hóa đơn', 'Ngày phát hiện', 'Địa điểm lập biên bản', 'Đơn vị vận tải', 'Người nhận hàng', 'Mức độ tổn thất'],
    ['STT', 'Tên hàng / Mã kiện', 'SL theo chứng từ', 'SL thực nhận', 'SL thiếu / hỏng', 'Mô tả hư hại'],
    'Mẫu tham khảo biên bản sự cố vận tải.' + REF_SUFFIX, ['ĐẠI DIỆN VẬN TẢI', 'ĐẠI DIỆN NHẬN HÀNG']),
  defineAddonTemplate('060', D5, 'Báo cáo cước phí & chi phí vận chuyển', 'Phòng Logistics / Kế toán vận tải', false,
    ['Kỳ báo cáo', 'Mã lô hàng / Tuyến', 'Nhà vận chuyển', 'Loại dịch vụ', 'Tổng chi phí phát sinh', 'Đơn vị tiền tệ'],
    ['STT', 'Loại phí (cước, nâng hạ, lưu bãi)', 'Số hóa đơn', 'ĐVT', 'Số lượng', 'Đơn giá', 'Thành tiền'],
    'Mẫu tham khảo bảng tổng hợp chi phí logistics.' + REF_SUFFIX, ['NGƯỜI LẬP', 'PHỤ TRÁCH LOGISTICS', 'KẾ TOÁN']),

  // === VII. XÂY DỰNG - KIẾN TRÚC - KỸ THUẬT: 061..070 (061 hasNationalHeader: true) ===
  defineAddonTemplate('061', D6, 'Biên bản bàn giao mặt bằng thi công', 'Chủ đầu tư / Ban QLDA', true,
    ['Tên công trình / dự án', 'Địa điểm xây dựng', 'Gói thầu / Hạng mục', 'Bên giao mặt bằng', 'Bên nhận mặt bằng', 'Ngày bàn giao'],
    ['STT', 'Khu vực / Mốc tọa độ', 'Diện tích / Kích thước', 'Hiện trạng bàn giao', 'Tồn tại cần xử lý', 'Ghi chú'],
    'Mẫu tham khảo biên bản bàn giao mặt bằng.' + REF_SUFFIX, ['CHỦ ĐẦU TƯ', 'TƯ VẤN GIÁM SÁT', 'NHÀ THẦU']),
  defineAddonTemplate('062', D6, 'Phiếu yêu cầu nghiệm thu (RFI)', 'Ban Chỉ huy công trường', false,
    ['Công trình / Dự án', 'Hạng mục nghiệm thu', 'Vị trí / Trục / Tầng', 'Thời gian mời nghiệm thu', 'Nhà thầu gửi yêu cầu', 'Bản vẽ tham chiếu'],
    ['STT', 'Nội dung công việc xin nghiệm thu', 'Tiêu chuẩn áp dụng', 'Kết quả tự kiểm', 'Trạng thái', 'Ghi chú'],
    'Mẫu tham khảo phiếu RFI xây dựng.' + REF_SUFFIX, ['NHÀ THẦU THI CÔNG', 'TƯ VẤN GIÁM SÁT']),
  defineAddonTemplate('063', D6, 'Phiếu kiểm tra an toàn lao động công trường', 'Bộ phận HSE / An toàn', false,
    ['Tên công trình', 'Khu vực kiểm tra', 'Ngày kiểm tra', 'Cán bộ an toàn (HSE)', 'Số lượng công nhân', 'Thời tiết'],
    ['STT', 'Hạng mục kiểm tra an toàn', 'Đạt', 'Không đạt', 'Mức rủi ro', 'Biện pháp khắc phục'],
    'Mẫu tham khảo checklist an toàn công trường.' + REF_SUFFIX, ['CÁN BỘ AN TOÀN (HSE)', 'CHỈ HUY TRƯỞNG']),
  defineAddonTemplate('064', D6, 'Phiếu lấy mẫu thí nghiệm vật liệu', 'Phòng Thí nghiệm / TVGS', false,
    ['Tên công trình', 'Loại vật liệu lấy mẫu', 'Vị trí lấy mẫu', 'Ngày lấy mẫu', 'Đơn vị thí nghiệm', 'Tiêu chuẩn thí nghiệm'],
    ['STT', 'Mã tổ mẫu', 'Số lượng mẫu', 'Kích thước / Quy cách', 'Tình trạng niêm phong', 'Ghi chú'],
    'Mẫu tham khảo biên bản lấy mẫu thí nghiệm.' + REF_SUFFIX, ['NHÀ THẦU', 'TƯ VẤN GIÁM SÁT', 'ĐƠN VỊ THÍ NGHIỆM']),
  defineAddonTemplate('065', D6, 'Báo cáo tiến độ thi công tuần / tháng', 'Ban Quản lý dự án', false,
    ['Tên dự án / gói thầu', 'Kỳ báo cáo', 'Tiến độ kế hoạch (%)', 'Tiến độ thực hiện (%)', 'Chênh lệch (+/- %)', 'Người lập báo cáo'],
    ['STT', 'Hạng mục công việc', 'Khối lượng KH', 'Khối lượng TH', 'Tỷ lệ (%)', 'Đánh giá / Đề xuất'],
    'Mẫu tham khảo báo cáo tiến độ công trường.' + REF_SUFFIX, ['CHỈ HUY TRƯỞNG', 'TƯ VẤN GIÁM SÁT', 'CHỦ ĐẦU TƯ']),
  defineAddonTemplate('066', D6, 'Biên bản xử lý kỹ thuật hiện trường', 'Tư vấn giám sát / Thiết kế', false,
    ['Tên công trình', 'Vị trí phát sinh', 'Ngày lập biên bản', 'Số bản vẽ liên quan', 'Nguyên nhân phát sinh', 'Mức độ ảnh hưởng'],
    ['STT', 'Vấn đề kỹ thuật', 'Phương án đề xuất', 'Đơn vị thực hiện', 'Thời hạn', 'Chi phí phát sinh'],
    'Mẫu tham khảo xử lý kỹ thuật công trường.' + REF_SUFFIX, ['CHỦ ĐẦU TƯ', 'TƯ VẤN THIẾT KẾ', 'TVGS', 'NHÀ THẦU']),
  defineAddonTemplate('067', D6, 'Bảng khối lượng hoàn thành (BOQ / IPC)', 'Phòng Kỹ thuật - QS', false,
    ['Tên hợp đồng / gói thầu', 'Đợt thanh toán', 'Từ ngày - Đến ngày', 'Nhà thầu thực hiện', 'Giá trị hợp đồng', 'Giá trị đề nghị kỳ này'],
    ['STT', 'Hạng mục công việc', 'ĐVT', 'KL HĐ', 'KL kỳ trước', 'KL kỳ này', 'Lũy kế', 'Ghi chú'],
    'Mẫu tham khảo bảng tổng hợp khối lượng.' + REF_SUFFIX, ['KỸ SƯ QS NHÀ THẦU', 'TƯ VẤN GIÁM SÁT', 'CHỦ ĐẦU TƯ']),
  defineAddonTemplate('068', D6, 'Phiếu kiểm tra chất lượng vật tư đầu vào', 'Ban Chỉ huy / TVGS', false,
    ['Tên dự án', 'Nhà cung cấp', 'Ngày nhập công trường', 'Số chứng chỉ CO/CQ', 'Vị trí lưu kho', 'Xe / Phiếu giao'],
    ['STT', 'Tên vật tư', 'Quy cách / Chủng loại', 'ĐVT', 'Số lượng', 'Kết quả kiểm tra', 'Ghi chú'],
    'Mẫu tham khảo nghiệm thu vật tư đầu vào.' + REF_SUFFIX, ['NHÀ THẦU', 'TƯ VẤN GIÁM SÁT']),
  defineAddonTemplate('069', D6, 'Phiếu yêu cầu thay đổi thiết kế (RDC/VO)', 'Bộ phận Thiết kế - Kỹ thuật', false,
    ['Tên công trình', 'Số hiệu bản vẽ gốc', 'Người yêu cầu thay đổi', 'Ngày gửi', 'Lý do thay đổi', 'Ảnh hưởng tiến độ'],
    ['STT', 'Chi tiết thay đổi', 'Thiết kế cũ', 'Thiết kế mới', 'Ảnh hưởng chi phí', 'Phê duyệt'],
    'Mẫu tham khảo yêu cầu thay đổi thiết kế.' + REF_SUFFIX, ['ĐƠN VỊ ĐỀ XUẤT', 'TƯ VẤN THIẾT KẾ', 'CHỦ ĐẦU TƯ']),
  defineAddonTemplate('070', D6, 'Biên bản bàn giao hồ sơ hoàn công', 'Ban Quản lý dự án', false,
    ['Tên công trình / hạng mục', 'Ngày bàn giao', 'Bên giao (Nhà thầu)', 'Bên nhận (CĐT / QLDA)', 'Tổng số tập hồ sơ', 'Hình thức (bản giấy / số)'],
    ['STT', 'Tên danh mục hồ sơ hoàn công', 'Ký hiệu', 'Số bộ / bản', 'Định dạng', 'Ghi chú'],
    'Mẫu tham khảo bàn giao hồ sơ hoàn công.' + REF_SUFFIX, ['ĐẠI DIỆN BÊN GIAO', 'ĐẠI DIỆN BÊN NHẬN']),

  // === VIII. BẢO HIỂM - BỒI THƯỜNG: 071..077 (hasNationalHeader: false) ===
  defineAddonTemplate('071', D7, 'Phiếu tiếp nhận thông báo sự kiện bảo hiểm', 'Phòng Bồi thường Bảo hiểm', false,
    ['Số hợp đồng / GCNBH', 'Họ tên người thông báo', 'Số điện thoại liên hệ', 'Ngày giờ xảy ra sự kiện', 'Địa điểm xảy ra', 'Cán bộ tiếp nhận'],
    ['STT', 'Thông tin sơ bộ thiệt hại', 'Đối tượng bảo hiểm', 'Ước tính thiệt hại', 'Chứng từ ban đầu', 'Ghi chú'],
    'Mẫu tham khảo tiếp nhận thông báo sự kiện bảo hiểm.' + REF_SUFFIX, ['NGƯỜI THÔNG BÁO', 'CÁN BỘ TIẾP NHẬN']),
  defineAddonTemplate('072', D7, 'Biên bản giám định hiện trường / tài sản', 'Bộ phận Giám định Bồi thường', false,
    ['Số hồ sơ bồi thường', 'Số hợp đồng bảo hiểm', 'Thời gian giám định', 'Địa điểm giám định', 'Giám định viên', 'Bên được bảo hiểm'],
    ['STT', 'Hạng mục tài sản / bộ phận', 'Tình trạng thực tế', 'Mức độ hư hại', 'Nguyên nhân sơ bộ', 'Ghi chú'],
    'Mẫu tham khảo biên bản giám định tổn thất.' + REF_SUFFIX, ['GIÁM ĐỊNH VIÊN', 'ĐẠI DIỆN KHÁCH HÀNG']),
  defineAddonTemplate('073', D7, 'Bảng kê chi phí / thiệt hại yêu cầu bồi thường', 'Phòng Giải quyết Bồi thường', false,
    ['Số hồ sơ bồi thường', 'Người yêu cầu bồi thường', 'Ngày lập bảng kê', 'Loại hình bảo hiểm', 'Tổng chi phí đề nghị', 'Mức miễn thường tham chiếu'],
    ['STT', 'Hạng mục chi phí / hóa đơn', 'Số chứng từ', 'Ngày', 'Số tiền yêu cầu', 'Số tiền duyệt', 'Ghi chú'],
    'Mẫu tham khảo bảng kê chi phí bồi thường.' + REF_SUFFIX, ['NGƯỜI YÊU CẦU', 'CÁN BỘ THẨM ĐỊNH']),
  defineAddonTemplate('074', D7, 'Phiếu thẩm định hồ sơ bảo hiểm', 'Bộ phận Thẩm định (Underwriting)', false,
    ['Mã hồ sơ yêu cầu', 'Tên khách hàng / Doanh nghiệp', 'Sản phẩm bảo hiểm', 'Số tiền bảo hiểm đề nghị', 'Thời hạn dự kiến', 'Thẩm định viên'],
    ['STT', 'Tiêu chí đánh giá rủi ro', 'Thông tin khai báo', 'Mức rủi ro', 'Điều kiện kèm theo', 'Ghi chú'],
    'Mẫu tham khảo phiếu thẩm định hồ sơ.' + REF_SUFFIX, ['THẨM ĐỊNH VIÊN', 'QUẢN LÝ PHÊ DUYỆT']),
  defineAddonTemplate('075', D7, 'Danh mục bổ sung chứng từ bồi thường', 'Phòng Bồi thường Bảo hiểm', false,
    ['Số hồ sơ bồi thường', 'Tên khách hàng', 'Ngày thông báo bổ sung', 'Hạn nộp chứng từ', 'Cán bộ phụ trách', 'Kênh tiếp nhận'],
    ['STT', 'Tên chứng từ cần bổ sung', 'Lý do yêu cầu', 'Bắt buộc', 'Đã nhận', 'Ghi chú'],
    'Mẫu tham khảo yêu cầu bổ sung hồ sơ bồi thường.' + REF_SUFFIX, ['CÁN BỘ XỬ LÝ', 'NGƯỜI NỘP HỒ SƠ']),
  defineAddonTemplate('076', D7, 'Thỏa thuận giải quyết bồi thường', 'Phòng Giải quyết Bồi thường', false,
    ['Số hợp đồng bảo hiểm', 'Số hồ sơ bồi thường', 'Người thụ hưởng', 'Tổng số tiền chi trả', 'Hình thức thanh toán', 'Thời hạn chi trả dự kiến'],
    ['STT', 'Nội dung thỏa thuận', 'Số tiền', 'Tài khoản nhận', 'Điều kiện hoàn tất', 'Ghi chú'],
    'Mẫu tham khảo thỏa thuận bồi thường nội bộ.' + REF_SUFFIX, ['NGƯỜI THỤ HƯỞNG', 'ĐẠI DIỆN CÔNG TY BẢO HIỂM']),
  defineAddonTemplate('077', D7, 'Báo cáo phân tích rủi ro bảo hiểm', 'Bộ phận Quản trị Rủi ro', false,
    ['Đối tượng đánh giá', 'Kỳ / Ngày khảo sát', 'Loại hình bảo hiểm', 'Chuyên viên đánh giá', 'Xếp loại rủi ro chung', 'Ngày báo cáo'],
    ['STT', 'Nguy cơ / Rủi ro nhận diện', 'Khả năng', 'Mức tác động', 'Biện pháp giảm thiểu', 'Ghi chú'],
    'Mẫu tham khảo báo cáo quản trị rủi ro.' + REF_SUFFIX, ['CHUYÊN VIÊN RỦI RO', 'TRƯỞNG BỘ PHẬN']),

  // === IX. NÔNG NGHIỆP - MÔI TRƯỜNG: 078..084 (hasNationalHeader: false) ===
  defineAddonTemplate('078', D8, 'Nhật ký theo dõi sâu bệnh & sinh trưởng', 'Cơ sở / HTX Nông nghiệp', false,
    ['Tên vùng trồng / Lô thửa', 'Loại cây trồng / giống', 'Diện tích (ha / m²)', 'Giai đoạn sinh trưởng', 'Người ghi chép', 'Mùa vụ'],
    ['Ngày', 'Tình trạng sinh trưởng', 'Sâu bệnh phát hiện', 'Mật độ / Mức độ', 'Biện pháp xử lý', 'Ghi chú'],
    'Mẫu tham khảo nhật ký đồng ruộng.' + REF_SUFFIX, ['NGƯỜI GHI CHÉP', 'CÁN BỘ KỸ THUẬT']),
  defineAddonTemplate('079', D8, 'Phiếu kiểm tra chất lượng đất / nước', 'Phòng Kỹ thuật Môi trường', false,
    ['Vị trí lấy mẫu', 'Loại mẫu (đất / nước)', 'Ngày lấy mẫu', 'Người lấy mẫu', 'Thời tiết khi lấy', 'Mục đích phân tích'],
    ['STT', 'Chỉ tiêu kiểm tra', 'Đơn vị đo', 'Kết quả đo', 'Ngưỡng tham khảo', 'Đánh giá'],
    'Mẫu tham khảo phiếu quan trắc đất / nước.' + REF_SUFFIX, ['NGƯỜI LẤY MẪU', 'PHỤ TRÁCH PHÂN TÍCH']),
  defineAddonTemplate('080', D8, 'Nhật ký sử dụng phân bón / thuốc BVTV', 'Cơ sở / Trang trại sản xuất', false,
    ['Lô / Thửa canh tác', 'Cây trồng', 'Diện tích áp dụng', 'Mùa vụ', 'Chủ hộ / Phụ trách', 'Thời gian cách ly quy định'],
    ['Ngày', 'Tên phân / thuốc BVTV', 'Hoạt chất', 'Liều lượng', 'Phương pháp', 'Ngày cách ly xong'],
    'Mẫu tham khảo nhật ký vật tư nông nghiệp.' + REF_SUFFIX, ['NGƯỜI THỰC HIỆN', 'CÁN BỘ GIÁM SÁT']),
  defineAddonTemplate('081', D8, 'Biên bản thu gom & xử lý chất thải', 'Bộ phận An toàn - Môi trường', false,
    ['Cơ sở phát sinh', 'Đơn vị thu gom', 'Ngày giao nhận', 'Địa điểm lưu giữ', 'Số phương tiện vận chuyển', 'Loại chất thải chính'],
    ['STT', 'Tên chất thải', 'Mã phân loại', 'Trạng thái', 'Khối lượng (kg)', 'Phương pháp xử lý'],
    'Mẫu tham khảo theo dõi chất thải nội bộ.' + REF_SUFFIX, ['BÊN GIAO', 'BÊN THU GOM']),
  defineAddonTemplate('082', D8, 'Phiếu đánh giá tác động môi trường nội bộ', 'Tổ Môi trường', false,
    ['Hoạt động / Hạng mục đánh giá', 'Khu vực', 'Ngày đánh giá', 'Người đánh giá', 'Chu kỳ kiểm tra', 'Tài liệu tham chiếu'],
    ['STT', 'Khía cạnh môi trường', 'Tác động dự kiến', 'Mức độ', 'Biện pháp kiểm soát', 'Ghi chú'],
    'Mẫu tham khảo đánh giá môi trường nội bộ.' + REF_SUFFIX, ['NGƯỜI ĐÁNH GIÁ', 'PHỤ TRÁCH MÔI TRƯỜNG']),
  defineAddonTemplate('083', D8, 'Nhật ký truy xuất nguồn gốc nông sản', 'Hợp tác xã / Cơ sở sơ chế', false,
    ['Tên sản phẩm nông sản', 'Mã lô sản xuất', 'Vùng trồng xuất xứ', 'Ngày thu hoạch', 'Khối lượng lô', 'Đơn vị tiếp nhận'],
    ['STT', 'Công đoạn (thu hoạch, sơ chế, đóng gói)', 'Ngày giờ', 'Địa điểm', 'SL đầu ra', 'Người phụ trách'],
    'Mẫu tham khảo truy xuất nguồn gốc.' + REF_SUFFIX, ['NGƯỜI LẬP LÔ', 'KIỂM SOÁT CHẤT LƯỢNG']),
  defineAddonTemplate('084', D8, 'Báo cáo giám sát môi trường định kỳ', 'Bộ phận Môi trường', false,
    ['Cơ sở / Nhà máy', 'Kỳ báo cáo', 'Người lập báo cáo', 'Ngày lấy mẫu quan trắc', 'Đơn vị phân tích', 'Nhận xét tổng quát'],
    ['STT', 'Thông số (khí thải, nước thải, ồn)', 'Vị trí đo', 'Kết quả', 'Quy chuẩn tham chiếu', 'Đánh giá'],
    'Mẫu tham khảo báo cáo quan trắc môi trường.' + REF_SUFFIX, ['NGƯỜI LẬP BÁO CÁO', 'QUẢN LÝ MÔI TRƯỜNG']),

  // === X. THƯƠNG MẠI - BÁN HÀNG - BÁN LẺ: 085..092 (hasNationalHeader: false) ===
  defineAddonTemplate('085', D9, 'Báo giá sản phẩm / dịch vụ', 'Phòng Kinh doanh', false,
    ['Tên khách hàng', 'Người liên hệ / SĐT', 'Ngày lập báo giá', 'Hiệu lực báo giá', 'Điều kiện thanh toán', 'Thời gian giao hàng'],
    ['STT', 'Tên hàng hóa / dịch vụ', 'ĐVT', 'Số lượng', 'Đơn giá', 'Thuế VAT', 'Thành tiền'],
    'Mẫu tham khảo bảng báo giá thương mại.' + REF_SUFFIX, ['NGƯỜI LẬP BÁO GIÁ', 'TRƯỞNG PHÒNG KINH DOANH']),
  defineAddonTemplate('086', D9, 'Hợp đồng mua bán / cung ứng tham khảo', 'Phòng Kinh doanh - Pháp chế', false,
    ['Bên bán (Bên A)', 'Đại diện Bên A', 'Bên mua (Bên B)', 'Đại diện Bên B', 'Tổng giá trị hợp đồng', 'Thời hạn thực hiện'],
    ['STT', 'Hạng mục hàng hóa / dịch vụ', 'Quy cách', 'ĐVT', 'Số lượng', 'Đơn giá', 'Thành tiền'],
    'Mẫu tham khảo phụ lục hàng hóa hợp đồng mua bán.' + REF_SUFFIX, ['ĐẠI DIỆN BÊN BÁN', 'ĐẠI DIỆN BÊN MUA']),
  defineAddonTemplate('087', D9, 'Phiếu đề nghị xuất hàng / giao nhận', 'Bộ phận Bán hàng - Kho', false,
    ['Mã đơn hàng', 'Tên khách hàng', 'Địa chỉ giao hàng', 'Ngày giao dự kiến', 'Nhân viên kinh doanh', 'Ghi chú đóng gói'],
    ['STT', 'Mã SKU', 'Tên sản phẩm', 'ĐVT', 'SL đặt', 'SL xuất', 'Ghi chú'],
    'Mẫu tham khảo phiếu đề nghị xuất bán.' + REF_SUFFIX, ['NHÂN VIÊN BÁN HÀNG', 'THỦ KHO', 'NGƯỜI GIAO']),
  defineAddonTemplate('088', D9, 'Biên bản bàn giao bảo hành sản phẩm', 'Bộ phận CSKH / Kỹ thuật', false,
    ['Tên khách hàng / SĐT', 'Tên sản phẩm / Model', 'Số serial / IMEI', 'Ngày mua / hóa đơn', 'Ngày tiếp nhận BH', 'Mô tả lỗi ban đầu'],
    ['STT', 'Phụ kiện kèm theo', 'Số lượng', 'Tình trạng ngoại quan', 'Hướng xử lý', 'Ghi chú'],
    'Mẫu tham khảo biên bản tiếp nhận bảo hành.' + REF_SUFFIX, ['KHÁCH HÀNG', 'NHÂN VIÊN BẢO HÀNH']),
  defineAddonTemplate('089', D9, 'Phiếu ghi nhận khiếu nại khách hàng', 'Bộ phận Chăm sóc khách hàng', false,
    ['Tên khách hàng / Liên hệ', 'Mã đơn hàng', 'Ngày tiếp nhận', 'Kênh tiếp nhận', 'Nhân viên xử lý', 'Mức độ ưu tiên'],
    ['STT', 'Nội dung phản ánh', 'Nguyên nhân xác minh', 'Phương án giải quyết', 'Hạn phản hồi', 'Trạng thái'],
    'Mẫu tham khảo xử lý khiếu nại bán lẻ.' + REF_SUFFIX, ['NHÂN VIÊN CSKH', 'QUẢN LÝ CỬA HÀNG']),
  defineAddonTemplate('090', D9, 'Bảng kiểm kê hàng tồn kho cửa hàng', 'Cửa hàng / Kho bán lẻ', false,
    ['Tên cửa hàng / Kho', 'Ngày kiểm kê', 'Ca kiểm kê', 'Trưởng nhóm kiểm kê', 'Tổng số mã SKU', 'Ghi chú chênh lệch'],
    ['STT', 'Mã SKU', 'Tên hàng hóa', 'ĐVT', 'Tồn hệ thống', 'Tồn thực tế', 'Chênh lệch'],
    'Mẫu tham khảo kiểm kê tồn kho cửa hàng.' + REF_SUFFIX, ['NHÂN VIÊN KIỂM KÊ', 'QUẢN LÝ CỬA HÀNG']),
  defineAddonTemplate('091', D9, 'Phiếu đề xuất chương trình khuyến mãi', 'Phòng Marketing - Bán lẻ', false,
    ['Tên chương trình', 'Thời gian áp dụng', 'Kênh / Cửa hàng áp dụng', 'Đối tượng khách hàng', 'Mục tiêu doanh thu', 'Ngân sách dự kiến'],
    ['STT', 'Mã / Nhóm sản phẩm', 'Hình thức ưu đãi', 'Mức giảm', 'Điều kiện áp dụng', 'Ghi chú'],
    'Mẫu tham khảo đề xuất khuyến mãi.' + REF_SUFFIX, ['NGƯỜI ĐỀ XUẤT', 'PHÒNG KINH DOANH', 'GIÁM ĐỐC']),
  defineAddonTemplate('092', D9, 'Báo cáo doanh số bán hàng ngày / tuần', 'Phòng Kinh doanh - Bán lẻ', false,
    ['Cửa hàng / Kênh bán', 'Kỳ báo cáo', 'Nhân viên tổng hợp', 'Mục tiêu doanh số', 'Doanh số thực đạt', 'Tỷ lệ hoàn thành (%)'],
    ['STT', 'Ngày / Nhóm hàng', 'Số đơn', 'Doanh thu gộp', 'Giảm giá / Hoàn', 'Doanh thu thuần', 'Ghi chú'],
    'Mẫu tham khảo báo cáo doanh số.' + REF_SUFFIX, ['NHÂN VIÊN BÁO CÁO', 'QUẢN LÝ BÁN HÀNG']),

  // === XI. SẢN XUẤT - CÔNG NGHIỆP - QC: 093..100 (hasNationalHeader: false) ===
  defineAddonTemplate('093', D10, 'Phiếu xuất nguyên vật liệu sản xuất', 'Kho Vật tư / Phân xưởng', false,
    ['Số lệnh sản xuất', 'Phân xưởng nhận', 'Ngày xuất vật tư', 'Mã sản phẩm thành phẩm', 'Ca sản xuất', 'Người lập phiếu'],
    ['STT', 'Mã NVL', 'Tên nguyên vật liệu', 'ĐVT', 'SL định mức', 'SL thực xuất', 'Số lô'],
    'Mẫu tham khảo phiếu cấp phát NVL.' + REF_SUFFIX, ['NGƯỜI LẬP', 'THỦ KHO', 'QUẢN ĐỐC PHÂN XƯỞNG']),
  defineAddonTemplate('094', D10, 'Nhật ký vận hành máy / dây chuyền', 'Phân xưởng Sản xuất', false,
    ['Tên máy / Dây chuyền', 'Mã thiết bị', 'Ngày vận hành', 'Ca sản xuất', 'Công nhân vận hành', 'Tổng giờ chạy máy'],
    ['Giờ', 'Thông số nhiệt / áp / tốc độ', 'Sản lượng', 'Dừng máy / Sự cố', 'Ghi chú', 'Ký kiểm'],
    'Mẫu tham khảo nhật ký vận hành máy.' + REF_SUFFIX, ['NGƯỜI VẬN HÀNH', 'TỔ TRƯỞNG CA']),
  defineAddonTemplate('095', D10, 'Phiếu kiểm tra nguyên vật liệu đầu vào (IQC)', 'Phòng Quản lý chất lượng (QC)', false,
    ['Nhà cung cấp', 'Số lô / Phiếu nhập', 'Ngày kiểm tra', 'Tên nguyên vật liệu', 'Cỡ mẫu kiểm', 'Nhân viên IQC'],
    ['STT', 'Chỉ tiêu kiểm tra', 'Tiêu chuẩn kỹ thuật', 'Kết quả đo', 'Đạt / Không đạt', 'Ghi chú'],
    'Mẫu tham khảo kiểm tra chất lượng IQC.' + REF_SUFFIX, ['NHÂN VIÊN IQC', 'TRƯỞNG PHÒNG QC']),
  defineAddonTemplate('096', D10, 'Phiếu kiểm tra chất lượng thành phẩm (OQC)', 'Phòng Quản lý chất lượng (QC)', false,
    ['Mã sản phẩm / Tên SP', 'Số lô sản xuất', 'Số lượng lô', 'Ngày xuất xưởng', 'Cỡ mẫu lấy kiểm', 'Kết luận lô hàng'],
    ['STT', 'Hạng mục kiểm tra ngoại quan / chức năng', 'Tiêu chuẩn', 'SL lỗi', 'Đánh giá', 'Ghi chú'],
    'Mẫu tham khảo kiểm tra xuất xưởng OQC.' + REF_SUFFIX, ['NHÂN VIÊN OQC', 'TRƯỞNG PHÒNG QC']),
  defineAddonTemplate('097', D10, 'Báo cáo sản phẩm không phù hợp (NCR)', 'Phòng Quản lý chất lượng (QC)', false,
    ['Mã phiếu NCR', 'Ngày phát hiện', 'Công đoạn phát hiện', 'Mã sản phẩm / Lô', 'Số lượng lỗi', 'Mức độ nghiêm trọng'],
    ['STT', 'Mô tả lỗi / sai khác', 'Nguyên nhân sơ bộ', 'Xử lý tạm thời', 'Người phụ trách', 'Hạn khắc phục'],
    'Mẫu tham khảo báo cáo NCR kiểm soát chất lượng.' + REF_SUFFIX, ['NGƯỜI PHÁT HIỆN', 'SẢN XUẤT', 'TRƯỞNG PHÒNG QC']),
  defineAddonTemplate('098', D10, 'Phiếu hành động khắc phục phòng ngừa (CAPA)', 'Phòng Đảm bảo chất lượng (QA)', false,
    ['Mã phiếu CAPA / NCR liên quan', 'Ngày mở phiếu', 'Bộ phận chịu trách nhiệm', 'Người chủ trì', 'Thời hạn hoàn tất', 'Trạng thái đóng phiếu'],
    ['STT', 'Hành động khắc phục / phòng ngừa', 'Phụ trách', 'Hạn chót', 'Bằng chứng xác nhận', 'Hiệu quả'],
    'Mẫu tham khảo phiếu CAPA cải tiến chất lượng.' + REF_SUFFIX, ['NGƯỜI LẬP CAPA', 'TRƯỞNG BỘ PHẬN', 'QA MANAGER']),
  defineAddonTemplate('099', D10, 'Phiếu hiệu chuẩn / kiểm định thiết bị đo', 'Phòng Kỹ thuật - Đo lường', false,
    ['Tên thiết bị đo', 'Mã tài sản / Serial', 'Phạm vi đo / Độ chính xác', 'Ngày hiệu chuẩn', 'Ngày hết hạn hiệu chuẩn', 'Đơn vị thực hiện'],
    ['STT', 'Điểm chuẩn kiểm tra', 'Giá trị chuẩn', 'Giá trị đo thực tế', 'Sai số', 'Kết luận'],
    'Mẫu tham khảo theo dõi hiệu chuẩn thiết bị.' + REF_SUFFIX, ['KỸ THUẬT VIÊN', 'TRƯỞNG PHÒNG KỸ THUẬT']),
  defineAddonTemplate('100', D10, 'Báo cáo sản lượng & tỷ lệ lỗi theo ca', 'Phân xưởng Sản xuất - QC', false,
    ['Phân xưởng / Dây chuyền', 'Ngày sản xuất', 'Ca sản xuất', 'Mã sản phẩm / Lệnh SX', 'Tổng sản lượng đạt (OK)', 'Tổng sản lượng lỗi (NG)'],
    ['STT', 'Loại lỗi chính', 'Số lượng NG', 'Tỷ lệ lỗi (%)', 'Nguyên nhân', 'Ghi chú khắc phục'],
    'Mẫu tham khảo báo cáo năng suất và chất lượng ca sản xuất.' + REF_SUFFIX, ['TỔ TRƯỞNG SẢN XUẤT', 'NHÂN VIÊN QC', 'QUẢN ĐỐC']),
];

export const STANDARD_TEMPLATES_135: StandardFormTemplate[] = [
  ...STANDARD_TEMPLATES_35,
  ...ADDON_TEMPLATES_100,
];

export function getStandardTemplate135ById(id: string): StandardFormTemplate | undefined {
  return STANDARD_TEMPLATES_135.find((t) => t.id === id);
}

/**
 * Accent-insensitive search across title, code (001..100), domain tag, description,
 * keywords, metadata field labels, AND table column names.
 */
export function filterStandardTemplates135(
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
    const displayNum = tpl.code || String(tpl.number).padStart(2, '0');
    const hay = norm(
      [
        tpl.code || '',
        `#${displayNum}`,
        displayNum,
        tpl.title,
        tpl.subtitle || '',
        tpl.domain,
        tpl.domainTag,
        `#${tpl.domainTag}`,
        tpl.description,
        tpl.keywords.join(' '),
        (tpl.aliases || []).join(' '),
        tpl.educationLevel || '',
        tpl.fields.map((f) => f.label).join(' '),
        tpl.tables.map((t) => `${t.title || ''} ${t.columns.join(' ')}`).join(' '),
      ].join(' ')
    );
    const words = kw.split(/\s+/).filter(Boolean);
    return words.every((w) => hay.includes(w));
  });
}

export function getStandardTemplateBadgeCode(tpl: StandardFormTemplate): string {
  return tpl.code ? tpl.code : `#${String(tpl.number).padStart(2, '0')}`;
}
