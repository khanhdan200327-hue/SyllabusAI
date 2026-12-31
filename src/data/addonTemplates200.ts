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

const DEFAULT_LOC_DATE = '............, ngày ...... tháng ...... năm 20......';
const D0 = STANDARD_DOMAINS_11[0]; // I. Hành chính - Pháp lý
const D1 = STANDARD_DOMAINS_11[1]; // II. Y tế - Chăm sóc sức khỏe
const D2 = STANDARD_DOMAINS_11[2]; // III. Giáo dục - Đào tạo
const D3 = STANDARD_DOMAINS_11[3]; // IV. Tài chính - Kế toán
const D4 = STANDARD_DOMAINS_11[4]; // V. Nhân sự - Lao động
const D5 = STANDARD_DOMAINS_11[5]; // VI. Logistics - Vận tải - Xuất nhập khẩu
const D6 = STANDARD_DOMAINS_11[6]; // VII. Xây dựng - Kiến trúc - Kỹ thuật
const D7 = STANDARD_DOMAINS_11[7]; // VIII. Bảo hiểm - Bồi thường
const D8 = STANDARD_DOMAINS_11[8]; // IX. Nông nghiệp - Môi trường
const D9 = STANDARD_DOMAINS_11[9]; // X. Thương mại - Bán hàng - Bán lẻ
const D10 = STANDARD_DOMAINS_11[10]; // XI. Sản xuất - Công nghiệp - Kiểm soát chất lượng

const SHARED_REF_NOTE =
  'Biểu mẫu tham khảo dùng dữ liệu giả lập — không thay thế mẫu pháp định hay biểu mẫu riêng của cơ quan, bệnh viện, trường học, ngân hàng.';

/**
 * Independent factory for the 200 supplementary templates (codes 136–335).
 * Strictly isolated from standardTemplates135.ts while reusing the exact same
 * StandardFormTemplate / blocks[] contract for <StandardFormSheet>, editor, DOCX and PDF exports.
 */
export function defineSupplementaryTemplate(
  code: string,
  domain: string,
  title: string,
  hasNationalHeader: boolean,
  headerOrg: string,
  metaPairs: [string, string, string, string, string, string],
  sections3: [string, string, string],
  checkboxes: string[],
  tableColumns: string[],
  tableRows: number,
  referenceNote: string,
  signers: string[],
  useSplitAdminOrgHeader = false
): StandardFormTemplate {
  const num = parseInt(code, 10);
  const id = `std-supp-${code}`;
  const domainTag = STANDARD_DOMAIN_SHORT_LABELS[domain] || domain;

  const orgParts = headerOrg.split('/').map((s) => s.trim()).filter(Boolean);
  const leftTop = useSplitAdminOrgHeader
    ? 'TÊN CƠ QUAN CHỦ QUẢN'
    : (orgParts[0] || headerOrg).toUpperCase();
  const leftMain = useSplitAdminOrgHeader
    ? 'TÊN CƠ QUAN / ĐƠN VỊ'
    : (orgParts.slice(1).join(' / ') || 'BỘ PHẬN / ĐƠN VỊ THỰC HIỆN').toUpperCase();

  const fields: StandardFieldDef[] = metaPairs.map((label, idx) => ({
    key: `m${idx + 1}`,
    label,
    halfWidth: true,
    dottedWhenEmpty: true,
  }));

  const checkboxDefs: StandardCheckboxGroupDef[] =
    checkboxes.length > 0
      ? [
          {
            key: 'statusCheck',
            label: 'Đánh giá / Trạng thái',
            options: checkboxes,
            inline: true,
            position: 'after-fields',
          },
        ]
      : [];

  const tableDef: StandardTableDef = {
    key: 'details',
    title: 'BẢNG GHI NHẬN / THEO DÕI CHI TIẾT',
    columns: tableColumns,
    defaultRowCount: Math.max(1, tableRows),
    compact: tableColumns.length >= 6 && tableColumns.length < 9,
    ultraCompact: tableColumns.length >= 9,
  };

  const sectionDefs: StandardSectionDef[] = sections3.map((heading, idx) => ({
    key: `sec_${idx + 1}`,
    heading,
    lines: idx === 0 ? 2 : idx === 1 ? 3 : 2,
    placeholder: `Nhập ${heading.toLowerCase()}...`,
    isBoldHeading: true,
  }));

  const signerDefs: StandardSignerDef[] = signers.map((s) => ({
    title: s,
    isRecipientBox: /^nơi nhận:?$/i.test(s.trim()),
    note: /^nơi nhận:?$/i.test(s.trim()) ? undefined : '(Ký, ghi rõ họ tên)',
  }));
  const isRecipientsLayout = signerDefs.length >= 2 && Boolean(signerDefs[0].isRecipientBox);

  const blocks: StandardFormBlock[] = [];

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
      leftTop,
      leftMain,
      rightTop: `MÃ MẪU: ${code}`,
      rightLines: ['Số: ........................', 'Ngày: ....../....../20......'],
      showFormBoxRight: true,
    });
  }

  blocks.push({
    type: 'title',
    id: `${id}-title`,
    showLocationDateBelow: !hasNationalHeader,
  });

  for (let r = 0; r < 3; r++) {
    blocks.push({
      type: 'fields-row',
      id: `${id}-fr-${r}`,
      fields: fields.slice(r * 2, r * 2 + 2),
    });
  }

  if (checkboxDefs.length > 0) {
    blocks.push({
      type: 'checkbox-row',
      id: `${id}-cb-0`,
      checkbox: checkboxDefs[0],
    });
  }

  blocks.push({
    type: 'section-heading',
    id: `${id}-sh-0`,
    heading: sectionDefs[0].heading,
    bold: true,
  });
  blocks.push({
    type: 'dots-lines',
    id: `${id}-dl-0`,
    key: sectionDefs[0].key,
    lines: sectionDefs[0].lines ?? 2,
    placeholder: sectionDefs[0].placeholder,
  });

  blocks.push({
    type: 'table',
    id: `${id}-tbl-0`,
    table: tableDef,
  });

  blocks.push({
    type: 'section-heading',
    id: `${id}-sh-1`,
    heading: sectionDefs[1].heading,
    bold: true,
  });
  blocks.push({
    type: 'dots-lines',
    id: `${id}-dl-1`,
    key: sectionDefs[1].key,
    lines: sectionDefs[1].lines ?? 3,
    placeholder: sectionDefs[1].placeholder,
  });

  blocks.push({
    type: 'section-heading',
    id: `${id}-sh-2`,
    heading: sectionDefs[2].heading,
    bold: true,
  });
  blocks.push({
    type: 'dots-lines',
    id: `${id}-dl-2`,
    key: sectionDefs[2].key,
    lines: sectionDefs[2].lines ?? 2,
    placeholder: sectionDefs[2].placeholder,
  });

  blocks.push({
    type: 'note',
    id: `${id}-note`,
    text: referenceNote || SHARED_REF_NOTE,
  });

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
    customHeader: {
      leftTop,
      leftMain,
    },
    docNumberLabel: hasNationalHeader ? `Số: .../${code}-NB` : `Mã: ${code}`,
    showLocationDate: true,
    locationDateDefault: DEFAULT_LOC_DATE,
    fields,
    checkboxes: checkboxDefs,
    tables: [tableDef],
    sections: sectionDefs,
    referenceNote: referenceNote || SHARED_REF_NOTE,
    signers: signerDefs,
    signersLayout: isRecipientsLayout ? 'recipients-and-signer' : 'columns',
    description: `${title} (${code}) — ${domainTag}. ${SHARED_REF_NOTE}`,
    keywords: [
      code,
      title.toLowerCase(),
      domainTag.toLowerCase(),
      ...tableColumns.map((c) => c.toLowerCase()),
    ],
    blocks,
  };
}

// ============================================================================
// I. HÀNH CHÍNH - PHÁP LÝ (20 mẫu: 136–155, có quốc hiệu - tiêu ngữ)
//    140–143 & 148–155 dùng đầu trang 2 cột "TÊN CƠ QUAN CHỦ QUẢN / TÊN CƠ QUAN / ĐƠN VỊ"
// ============================================================================
const ADMIN_META: [string, string, string, string, string, string] = [
  'Số hiệu hồ sơ',
  'Ngày lập',
  'Đơn vị thực hiện',
  'Người phụ trách',
  'Cơ quan / Bên liên quan',
  'Thời hạn xử lý',
];
const ADMIN_SECS: [string, string, string] = [
  'I. Căn cứ và nội dung yêu cầu',
  'II. Diễn biến xử lý / Ghi nhận chi tiết',
  'III. Kết luận và kiến nghị',
];
const ADMIN_CBS = ['Đã xử lý', 'Đang xử lý', 'Cần bổ sung'];
const ADMIN_SIGNERS = ['Nơi nhận:', 'NGƯỜI LẬP BIỂU', 'THỦ TRƯỞNG ĐƠN VỊ'];
const ADMIN_HDR_SPLIT = 'TÊN CƠ QUAN CHỦ QUẢN / TÊN CƠ QUAN / ĐƠN VỊ';

const ADMIN_ITEMS: Array<[string, string, string[], boolean]> = [
  ['136', 'Sổ đăng ký văn bản đến', ['STT', 'Ngày đến', 'Số ký hiệu', 'Cơ quan gửi', 'Trích yếu nội dung', 'Người nhận'], false],
  ['137', 'Sổ đăng ký văn bản đi', ['STT', 'Ngày ban hành', 'Số ký hiệu', 'Nơi nhận', 'Trích yếu nội dung', 'Người ký'], false],
  ['138', 'Phiếu theo dõi giải quyết văn bản đến', ['STT', 'Số đến', 'Đơn vị xử lý', 'Yêu cầu chỉ đạo', 'Hạn hoàn thành', 'Kết quả'], false],
  ['139', 'Phiếu chuyển hồ sơ nội bộ', ['STT', 'Tên hồ sơ', 'Mã hồ sơ', 'Số tờ', 'Bên giao', 'Bên nhận'], false],
  ['140', 'Phiếu yêu cầu cung cấp bản sao, trích lục hồ sơ', ['STT', 'Tên tài liệu', 'Ký hiệu', 'Số bản', 'Mục đích sử dụng', 'Ghi chú'], true],
  ['141', 'Giấy giới thiệu công tác', ['STT', 'Họ và tên', 'Chức vụ', 'Nội dung công tác', 'Nơi đến', 'Thời hạn'], true],
  ['142', 'Giấy đi đường', ['STT', 'Ngày đi/đến', 'Nơi đi / Nơi đến', 'Phương tiện', 'Xác nhận cơ quan đến', 'Ghi chú'], true],
  ['143', 'Giấy triệu tập / mời làm việc', ['STT', 'Thành phần mời', 'Chức vụ / Đơn vị', 'Nội dung chuẩn bị', 'Thời gian', 'Địa điểm'], true],
  ['144', 'Biên bản kiểm kê hồ sơ lưu trữ', ['STT', 'Mã phông / Hộp', 'Tiêu đề hồ sơ', 'Thời gian tài liệu', 'Tình trạng vật lý', 'Số lượng'], false],
  ['145', 'Biên bản giao nhận hồ sơ lưu trữ', ['STT', 'Mã hồ sơ', 'Tên hồ sơ / Tài liệu', 'Số tờ / Quyển', 'Tình trạng', 'Ghi chú'], false],
  ['146', 'Biên bản tiêu hủy tài liệu hết giá trị', ['STT', 'Mã hồ sơ', 'Loại tài liệu', 'Năm hình thành', 'Lý do tiêu hủy', 'Phương thức'], false],
  ['147', 'Phiếu yêu cầu tra cứu hồ sơ', ['STT', 'Mã hồ sơ cần tra', 'Nội dung thông tin', 'Thời gian khai thác', 'Phí (nếu có)', 'Tình trạng'], false],
  ['148', 'Sổ tiếp công dân', ['STT', 'Ngày tiếp', 'Họ tên công dân', 'Nội dung phản ánh', 'Hướng xử lý', 'Chữ ký'], true],
  ['149', 'Phiếu đánh giá kết quả tiếp công dân', ['STT', 'Tiêu chí đánh giá', 'Nội dung ghi nhận', 'Mức độ hài lòng', 'Tồn tại', 'Đề xuất'], true],
  ['150', 'Biên bản xác minh sự việc', ['STT', 'Nội dung xác minh', 'Nguồn chứng cứ', 'Kết quả đối chiếu', 'Người xác nhận', 'Ghi chú'], true],
  ['151', 'Phiếu phân loại và xử lý phản ánh', ['STT', 'Mã phản ánh', 'Nhóm vấn đề', 'Đơn vị phụ trách', 'Hạn phản hồi', 'Trạng thái'], true],
  ['152', 'Báo cáo kết quả thực hiện nhiệm vụ', ['STT', 'Nhiệm vụ được giao', 'Chỉ tiêu kế hoạch', 'Kết quả đạt được', 'Khó khăn', 'Kiến nghị'], true],
  ['153', 'Báo cáo rà soát văn bản nội bộ', ['STT', 'Số ký hiệu văn bản', 'Tên văn bản', 'Hiệu lực hiện hành', 'Đề xuất sửa đổi', 'Lý do'], true],
  ['154', 'Biên bản kiểm tra chấp hành nội quy', ['STT', 'Hạng mục kiểm tra', 'Quy định đối chiếu', 'Thực tế ghi nhận', 'Vi phạm (nếu có)', 'Biện pháp'], true],
  ['155', 'Phiếu đề xuất lập / cập nhật quy trình', ['STT', 'Tên quy trình', 'Mã hiệu', 'Nội dung thay đổi', 'Lý do đề xuất', 'Đơn vị liên quan'], true],
];

// ============================================================================
// II. Y TẾ - CHĂM SÓC SỨC KHỎE (20 mẫu: 156–175, không quốc hiệu)
// ============================================================================
const MED_HDR = 'SỞ Y TẾ / CƠ SỞ KHÁM BỆNH, CHỮA BỆNH';
const MED_CBS = ['Bình thường', 'Cần theo dõi', 'Báo bác sĩ phụ trách'];
const MED_META: [string, string, string, string, string, string] = [
  'Họ và tên người bệnh (giả lập)',
  'Mã người bệnh / Tuổi',
  'Khoa / Phòng điều trị',
  'Giường / Buồng bệnh',
  'Ngày / Ca thực hiện',
  'Bác sĩ / Điều dưỡng phụ trách',
];
const MED_SECS: [string, string, string] = [
  'I. Đánh giá ban đầu và tiền sử liên quan',
  'II. Diễn biến / Nhận định chuyên môn',
  'III. Hướng dẫn theo dõi và bàn giao',
];
const MED_SIGNERS = ['ĐIỀU DƯỠNG / NGƯỜI GHI', 'BÁC SĨ PHỤ TRÁCH'];
const MED_ITEMS: Array<[string, string, string[]]> = [
  ['156', 'Phiếu bàn giao người bệnh giữa các ca trực', ['STT', 'Nội dung bàn giao', 'Chỉ số chính', 'Y lệnh cần thực hiện', 'Lưu ý đặc biệt', 'Người nhận']],
  ['157', 'Kế hoạch chăm sóc người bệnh', ['STT', 'Vấn đề chăm sóc', 'Mục tiêu', 'Can thiệp điều dưỡng', 'Thời gian đánh giá', 'Kết quả']],
  ['158', 'Phiếu theo dõi truyền dịch', ['STT', 'Giờ bắt đầu', 'Loại dịch / Dung tích', 'Tốc độ (giọt/phút)', 'Giờ kết thúc', 'Phản ứng']],
  ['159', 'Phiếu theo dõi truyền máu và chế phẩm máu', ['STT', 'Thời điểm', 'Mã túi / Nhóm máu', 'Mạch / Nhiệt độ', 'Huyết áp / SpO₂', 'Biểu hiện']],
  ['160', 'Bảng kiểm an toàn phẫu thuật', ['STT', 'Giai đoạn kiểm tra', 'Hạng mục xác nhận', 'Đạt', 'Chưa đạt', 'Ghi chú']],
  ['161', 'Phiếu đánh giá trước gây mê', ['STT', 'Hạng mục đánh giá', 'Kết quả ghi nhận', 'Phân loại nguy cơ', 'Dự phòng', 'Ghi chú']],
  ['162', 'Phiếu theo dõi sau phẫu thuật', ['STT', 'Giờ theo dõi', 'Tri giác / Đau', 'Sinh hiệu chính', 'Vết mổ / Dẫn lưu', 'Xử trí']],
  ['163', 'Phiếu đánh giá nguy cơ té ngã', ['STT', 'Yếu tố nguy cơ', 'Điểm đánh giá', 'Mức nguy cơ', 'Biện pháp phòng ngừa', 'Ghi chú']],
  ['164', 'Phiếu đánh giá nguy cơ loét tỳ đè', ['STT', 'Tiêu chí (cảm giác/ẩm/vận động)', 'Điểm số', 'Vùng da kiểm tra', 'Chăm sóc dự phòng', 'Người ký']],
  ['165', 'Phiếu sàng lọc dinh dưỡng', ['STT', 'Chỉ tiêu sàng lọc', 'Giá trị đo', 'Điểm nguy cơ', 'Phân loại', 'Hướng can thiệp']],
  ['166', 'Phiếu đánh giá mức độ đau', ['STT', 'Thời điểm', 'Vị trí đau', 'Điểm đau (0–10)', 'Tính chất đau', 'Đáp ứng']],
  ['167', 'Phiếu ghi nhận dị ứng và phản ứng có hại', ['STT', 'Tác nhân nghi ngờ', 'Đường tiếp xúc', 'Triệu chứng', 'Mức độ', 'Xử trí ban đầu']],
  ['168', 'Phiếu đồng ý tiêm chủng', ['STT', 'Tên vắc xin (giả lập)', 'Mũi tiêm', 'Sàng lọc trước tiêm', 'Tư vấn đã nghe', 'Xác nhận']],
  ['169', 'Phiếu theo dõi sau tiêm chủng', ['STT', 'Mốc thời gian (15/30 phút)', 'Mạch / Nhiệt độ', 'Vị trí tiêm', 'Dấu hiệu toàn thân', 'Xử trí']],
  ['170', 'Phiếu tiếp nhận và bàn giao bệnh phẩm', ['STT', 'Mã bệnh phẩm', 'Loại mẫu', 'Giờ lấy mẫu', 'Điều kiện bảo quản', 'Tình trạng']],
  ['171', 'Phiếu kết quả xét nghiệm vi sinh', ['STT', 'Loại bệnh phẩm', 'Tác nhân phân lập', 'Kết quả soi/cấy', 'Đánh giá tham chiếu', 'Ghi chú']],
  ['172', 'Phiếu ghi nhận thủ thuật nội soi', ['STT', 'Vị trí khảo sát', 'Hình ảnh ghi nhận', 'Thủ thuật thực hiện', 'Sinh thiết', 'Khuyến cáo']],
  ['173', 'Phiếu phân loại cấp cứu ban đầu', ['STT', 'Triệu chứng chính', 'Sinh hiệu nhanh', 'Mức ưu tiên', 'Khu vực chuyển', 'Giờ tiếp nhận']],
  ['174', 'Phiếu hẹn tái khám', ['STT', 'Chuyên khoa', 'Ngày hẹn tái khám', 'Cận lâm sàng chuẩn bị', 'Dấu hiệu cần khám sớm', 'Ghi chú']],
  ['175', 'Phiếu ghi nhận tư vấn / khám từ xa', ['STT', 'Hình thức liên hệ', 'Nội dung trao đổi', 'Hướng chăm sóc chung', 'Khuyến nghị khám trực tiếp', 'Thời lượng']],
];

// ============================================================================
// III. GIÁO DỤC - ĐÀO TẠO (20 mẫu: 176–195, không quốc hiệu)
// ============================================================================
const EDU_HDR = 'TRƯỜNG / KHOA / PHÒNG ĐÀO TẠO';
const EDU_CBS = ['Đạt', 'Đạt có điều kiện', 'Chưa đạt'];
const EDU_META: [string, string, string, string, string, string] = [
  'Họ tên người học / Sinh viên',
  'Mã số sinh viên / Lớp',
  'Khoa / Bộ môn',
  'Học kỳ / Năm học',
  'Học phần / Đề tài',
  'Giảng viên phụ trách',
];
const EDU_SECS: [string, string, string] = [
  'I. Mục tiêu và phạm vi thực hiện',
  'II. Nội dung nhận xét / Đánh giá chuyên môn',
  'III. Kết luận và kế hoạch cải thiện',
];
const EDU_SIGNERS = ['GIẢNG VIÊN / NGƯỜI ĐÁNH GIÁ', 'TRƯỞNG BỘ MÔN / KHOA'];
const EDU_ITEMS: Array<[string, string, string[]]> = [
  ['176', 'Phiếu theo dõi cố vấn học tập', ['STT', 'Ngày trao đổi', 'Nội dung học tập', 'Khó khăn gặp phải', 'Giải pháp tư vấn', 'Xác nhận SV']],
  ['177', 'Phiếu tư vấn học tập và hỗ trợ sinh viên', ['STT', 'Chủ đề tư vấn', 'Tình trạng hiện tại', 'Đề xuất hỗ trợ', 'Đơn vị phối hợp', 'Theo dõi']],
  ['178', 'Quyết định / Phiếu phân công giảng viên hướng dẫn khóa luận', ['STT', 'Họ tên SV', 'Mã SV', 'Tên đề tài dự kiến', 'GV hướng dẫn', 'Thời hạn nộp']],
  ['179', 'Phiếu nhận xét khóa luận tốt nghiệp', ['STT', 'Tiêu chí nhận xét', 'Mức độ đáp ứng', 'Ưu điểm', 'Hạn chế cần sửa', 'Điểm gợi ý']],
  ['180', 'Phiếu đánh giá bảo vệ khóa luận / đồ án', ['STT', 'Thành phần đánh giá', 'Trọng số (%)', 'Điểm chấm', 'Nhận xét', 'Ghi chú']],
  ['181', 'Kế hoạch thực tập doanh nghiệp', ['STT', 'Tuần / Thời gian', 'Đơn vị tiếp nhận', 'Nhiệm vụ thực tập', 'Sản phẩm dự kiến', 'Người hướng dẫn']],
  ['182', 'Phiếu theo dõi thực hành phòng thí nghiệm', ['STT', 'Bài thực hành', 'Thiết bị / Hóa chất', 'An toàn PTN', 'Kết quả đo', 'Chữ ký GV']],
  ['183', 'Phiếu dự giờ và nhận xét giảng dạy', ['STT', 'Nội dung quan sát', 'Điểm mạnh', 'Điểm cần điều chỉnh', 'Mức đánh giá', 'Ghi chú']],
  ['184', 'Phiếu đề xuất lịch thi học phần', ['STT', 'Mã học phần', 'Tên học phần', 'Số SV dự thi', 'Hình thức thi', 'Khung giờ đề xuất']],
  ['185', 'Phiếu thẩm định đề thi', ['STT', 'Tiêu chí thẩm định', 'Chuẩn đầu ra (CLO)', 'Độ khó phù hợp', 'Chính xác học thuật', 'Kết luận']],
  ['186', 'Biên bản bàn giao đề thi', ['STT', 'Mã đề / Học phần', 'Số lượng túi đề', 'Tình trạng niêm phong', 'Người giao', 'Người nhận']],
  ['187', 'Biên bản bàn giao bài thi', ['STT', 'Mã lớp / Phòng thi', 'Số bài thực tế', 'Số tờ giấy thi', 'Người giao', 'Người nhận']],
  ['188', 'Biên bản ghi nhận vi phạm quy chế thi', ['STT', 'Họ tên thí sinh', 'SBD / Phòng thi', 'Hành vi ghi nhận', 'Hình thức xử lý', 'Chữ ký']],
  ['189', 'Phiếu tiếp nhận và xử lý phúc khảo', ['STT', 'Mã học phần', 'Điểm ban đầu', 'Lý do đề nghị', 'Điểm sau phúc khảo', 'Kết quả']],
  ['190', 'Phiếu đề nghị điều chỉnh đề cương học phần', ['STT', 'Mục điều chỉnh', 'Nội dung cũ', 'Nội dung mới đề xuất', 'Lý do', 'CLO liên quan']],
  ['191', 'Phiếu đối sánh / công nhận học phần tương đương', ['STT', 'Học phần đã học', 'Số tín chỉ', 'Học phần tương đương', 'Tỷ lệ trùng khớp', 'Kết luận']],
  ['192', 'Phiếu đánh giá năng lực đầu vào', ['STT', 'Kỹ năng / Kiến thức', 'Thang điểm', 'Kết quả đạt', 'Nhận xét phân loại', 'Gợi ý lớp']],
  ['193', 'Biên bản họp hội đồng đánh giá đề cương', ['STT', 'Thành viên góp ý', 'Nội dung góp ý', 'Kết luận hội đồng', 'Yêu cầu chỉnh sửa', 'Hạn nộp']],
  ['194', 'Phiếu đánh giá chất lượng học liệu', ['STT', 'Tên học liệu / Giáo trình', 'Tác giả / Năm', 'Tính cập nhật', 'Phù hợp CLO', 'Xếp loại']],
  ['195', 'Checklist rà soát điều kiện xét tốt nghiệp', ['STT', 'Điều kiện xét duyệt', 'Quy định chuẩn', 'Thực tế sinh viên', 'Đạt / Chưa đạt', 'Ghi chú']],
];

// ============================================================================
// IV. TÀI CHÍNH - KẾ TOÁN - NGÂN HÀNG (20 mẫu: 196–215, không quốc hiệu)
// ============================================================================
const FIN_HDR = 'TÊN ĐƠN VỊ / DOANH NGHIỆP / NGÂN HÀNG';
const FIN_CBS = ['Hợp lệ', 'Cần bổ sung', 'Từ chối / Chưa phê duyệt'];
const FIN_META: [string, string, string, string, string, string] = [
  'Tên đơn vị / Khách hàng',
  'Mã số thuế / Mã hồ sơ',
  'Bộ phận / Chi nhánh',
  'Kỳ kế toán / Thời điểm',
  'Số tài khoản (giả lập)',
  'Người lập / Giao dịch viên',
];
const FIN_SECS: [string, string, string] = [
  'I. Cơ sở đối chiếu / Mục đích đề nghị',
  'II. Diễn giải chênh lệch hoặc chứng từ kèm theo',
  'III. Ý kiến kiểm soát và phê duyệt',
];
const FIN_SIGNERS = ['NGƯỜI LẬP BIỂU', 'KẾ TOÁN TRƯỞNG / KIỂM SOÁT', 'GIÁM ĐỐC / PHÊ DUYỆT'];
const FIN_ITEMS: Array<[string, string, string[]]> = [
  ['196', 'Biên bản đối chiếu số dư ngân hàng', ['STT', 'Nội dung đối chiếu', 'Số dư sổ sách', 'Số dư sao kê', 'Chênh lệch', 'Nguyên nhân']],
  ['197', 'Bảng đối chiếu công nợ phải thu theo hóa đơn', ['STT', 'Số hóa đơn', 'Ngày hóa đơn', 'Giá trị phải thu', 'Đã thanh toán', 'Còn lại']],
  ['198', 'Bảng đối chiếu công nợ phải trả nhà cung cấp', ['STT', 'Số chứng từ', 'Nhà cung cấp', 'Số tiền phát sinh', 'Đã trả', 'Số dư cuối kỳ']],
  ['199', 'Phiếu đề nghị hoàn ứng chi phí', ['STT', 'Nội dung chi phí', 'Số hóa đơn / Phiếu', 'Đã tạm ứng', 'Thực chi', 'Hoàn lại / Chi thêm']],
  ['200', 'Bảng thanh toán công tác phí', ['STT', 'Hạng mục công tác', 'Số ngày / Lượt', 'Định mức', 'Thành tiền', 'Chứng từ']],
  ['201', 'Phiếu đề xuất ngân sách năm', ['STT', 'Khoản mục chi', 'Thực hiện năm trước', 'Đề xuất năm tới', 'Chênh lệch (%)', 'Thuyết minh']],
  ['202', 'Bảng phân bổ ngân sách theo phòng ban', ['STT', 'Phòng ban / Bộ phận', 'Ngân sách được giao', 'Tỷ trọng (%)', 'Kỳ áp dụng', 'Ghi chú']],
  ['203', 'Bảng dự báo dòng tiền', ['STT', 'Khoản thu / chi', 'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tổng cộng']],
  ['204', 'Báo cáo tuổi nợ phải thu', ['STT', 'Khách hàng', 'Chưa đến hạn', '1–30 ngày', '31–90 ngày', 'Trên 90 ngày']],
  ['205', 'Đề nghị thanh toán nhà cung cấp', ['STT', 'Số hợp đồng / PO', 'Số hóa đơn', 'Giá trị thanh toán', 'Hạn thanh toán', 'Tài khoản nhận']],
  ['206', 'Giấy đề nghị vay vốn kinh doanh', ['STT', 'Mục đích sử dụng vốn', 'Số tiền đề nghị', 'Thời hạn vay', 'Nguồn trả nợ', 'Tài sản đảm bảo']],
  ['207', 'Bảng kê tài sản bảo đảm khoản vay', ['STT', 'Loại tài sản', 'Giấy tờ sở hữu', 'Giá trị ước tính', 'Tỷ lệ nhận đảm bảo', 'Tình trạng']],
  ['208', 'Phiếu đề nghị mở / đóng tài khoản thanh toán', ['STT', 'Loại tài khoản', 'Loại tiền tệ', 'Yêu cầu (Mở/Đóng)', 'Chữ ký ủy quyền', 'Ghi chú']],
  ['209', 'Phiếu đăng ký dịch vụ ngân hàng điện tử', ['STT', 'Người dùng', 'Vai trò phân quyền', 'Hạn mức giao dịch', 'Số ĐT nhận OTP', 'Trạng thái']],
  ['210', 'Phiếu đề nghị phát hành / điều chỉnh bảo lãnh', ['STT', 'Loại bảo lãnh', 'Bên thụ hưởng', 'Giá trị bảo lãnh', 'Thời hạn hiệu lực', 'Ký quỹ']],
  ['211', 'Bảng tính phân bổ chi phí trả trước', ['STT', 'Tên khoản mục', 'Tổng giá trị', 'Số kỳ phân bổ', 'Đã phân bổ', 'Còn lại']],
  ['212', 'Bảng theo dõi tạm ứng theo nhân viên', ['STT', 'Nhân viên', 'Ngày tạm ứng', 'Số tiền tạm ứng', 'Đã quyết toán', 'Quá hạn']],
  ['213', 'Phiếu kiểm soát hạn mức chi tiêu', ['STT', 'Hạng mục', 'Hạn mức duyệt', 'Đã sử dụng', 'Đề nghị lần này', 'Còn lại']],
  ['214', 'Bảng đánh giá hiệu quả đầu tư', ['STT', 'Chỉ tiêu (NPV/IRR/Hoàn vốn)', 'Kịch bản cơ sở', 'Kịch bản thận trọng', 'Ngưỡng mục tiêu', 'Nhận định']],
  ['215', 'Biên bản xác nhận số liệu quyết toán', ['STT', 'Chỉ tiêu quyết toán', 'Số đề nghị', 'Số xác nhận', 'Chênh lệch', 'Giải trình']],
];

// ============================================================================
// V. NHÂN SỰ - LAO ĐỘNG (20 mẫu: 216–235, không quốc hiệu)
// ============================================================================
const HR_HDR = 'TÊN DOANH NGHIỆP / PHÒNG NHÂN SỰ';
const HR_CBS = ['Đạt yêu cầu', 'Cần hỗ trợ', 'Chưa đạt yêu cầu'];
const HR_META: [string, string, string, string, string, string] = [
  'Họ và tên nhân sự / Ứng viên',
  'Mã nhân viên / Hồ sơ',
  'Vị trí / Chức danh',
  'Phòng ban / Bộ phận',
  'Ngày lập / Đánh giá',
  'Quản lý trực tiếp',
];
const HR_SECS: [string, string, string] = [
  'I. Thông tin chung và mục tiêu',
  'II. Nội dung đánh giá / Ghi nhận chi tiết',
  'III. Đề xuất của quản lý và Phòng Nhân sự',
];
const HR_SIGNERS = ['NHÂN VIÊN / ỨNG VIÊN', 'TRƯỞNG BỘ PHẬN', 'PHÒNG NHÂN SỰ'];
const HR_ITEMS: Array<[string, string, string[]]> = [
  ['216', 'Bản mô tả công việc (Job Description)', ['STT', 'Nhóm nhiệm vụ', 'Mô tả công việc chính', 'Kết quả đầu ra', 'KPI đo lường', 'Tỷ trọng (%)']],
  ['217', 'Phiếu đánh giá phỏng vấn ứng viên', ['STT', 'Tiêu chí năng lực', 'Thang điểm (1–5)', 'Điểm đạt', 'Minh chứng phỏng vấn', 'Nhận xét']],
  ['218', 'Phiếu đồng ý kiểm tra thông tin ứng viên', ['STT', 'Nội dung xác minh', 'Nguồn tham chiếu', 'Đồng ý (Có/Không)', 'Phạm vi sử dụng', 'Ghi chú']],
  ['219', 'Phiếu đánh giá kết quả thử việc', ['STT', 'Mục tiêu thử việc', 'Kết quả thực tế', 'Tự đánh giá', 'Đánh giá của QL', 'Xếp loại']],
  ['220', 'Checklist tiếp nhận nhân sự mới', ['STT', 'Hạng mục hội nhập', 'Đơn vị phụ trách', 'Ngày hoàn thành', 'Đã xong', 'Ghi chú']],
  ['221', 'Phiếu phỏng vấn nghỉ việc', ['STT', 'Chủ đề trao đổi', 'Lý do chính', 'Mức độ hài lòng', 'Góp ý cải thiện', 'Bảo mật']],
  ['222', 'Checklist thanh lý / bàn giao khi nghỉ việc', ['STT', 'Tài sản / Quyền truy cập', 'Số lượng / Mã', 'Tình trạng trả', 'Xác nhận bộ phận', 'Ghi chú']],
  ['223', 'Phiếu đề xuất điều chuyển / luân chuyển nhân sự', ['STT', 'Nội dung thay đổi', 'Thông tin hiện tại', 'Thông tin đề xuất', 'Ngày hiệu lực', 'Lý do']],
  ['224', 'Biên bản bàn giao công việc khi thay đổi vị trí', ['STT', 'Đầu việc / Hồ sơ', 'Tiến độ hiện tại', 'Tài liệu đính kèm', 'Người nhận', 'Lưu ý']],
  ['225', 'Phiếu khảo sát nhu cầu đào tạo', ['STT', 'Kỹ năng / Kiến thức cần học', 'Mức độ ưu tiên', 'Hình thức mong muốn', 'Thời gian phù hợp', 'Ghi chú']],
  ['226', 'Phiếu đánh giá sau đào tạo', ['STT', 'Tiêu chí đánh giá', 'Điểm (1–5)', 'Áp dụng vào công việc', 'Điểm cải thiện', 'Đề xuất']],
  ['227', 'Ma trận năng lực vị trí công việc', ['STT', 'Năng lực yêu cầu', 'Mức chuẩn vị trí', 'Mức hiện tại', 'Khoảng trống', 'Kế hoạch bù đắp']],
  ['228', 'Biên bản họp xem xét kỷ luật lao động', ['STT', 'Nội dung sự việc', 'Ý kiến người lao động', 'Căn cứ nội quy', 'Kiến nghị xử lý', 'Xác nhận']],
  ['229', 'Phiếu đề xuất khen thưởng / ghi nhận thành tích', ['STT', 'Thành tích đạt được', 'Minh chứng số liệu', 'Hình thức đề xuất', 'Mức thưởng gợi ý', 'Ý kiến duyệt']],
  ['230', 'Phiếu đăng ký làm việc từ xa', ['STT', 'Ngày làm việc từ xa', 'Công việc cam kết', 'Kênh liên lạc', 'Thiết bị sử dụng', 'Phê duyệt']],
  ['231', 'Đơn đề nghị đi công tác', ['STT', 'Địa điểm công tác', 'Từ ngày / Đến ngày', 'Mục đích chuyến đi', 'Dự trù chi phí', 'Phê duyệt']],
  ['232', 'Phiếu đăng ký nghỉ bù / nghỉ phép tồn', ['STT', 'Loại phép', 'Từ ngày / Đến ngày', 'Số ngày nghỉ', 'Số phép còn lại', 'Người thay thế']],
  ['233', 'Phiếu ghi nhận ý kiến / khiếu nại của người lao động', ['STT', 'Ngày ghi nhận', 'Nội dung phản ánh', 'Đề nghị của NLĐ', 'Hướng giải quyết', 'Hạn phản hồi']],
  ['234', 'Kế hoạch kế thừa nhân sự', ['STT', 'Vị trí trọng yếu', 'Nhân sự hiện tại', 'Ứng viên kế thừa', 'Mức sẵn sàng', 'Lộ trình đào tạo']],
  ['235', 'Phiếu đánh giá mức độ hài lòng của nhân viên', ['STT', 'Khía cạnh khảo sát', 'Điểm (1–5)', 'Điều hài lòng nhất', 'Đề xuất thay đổi', 'Ghi chú']],
];

// ============================================================================
// VI. LOGISTICS - VẬN TẢI - XUẤT NHẬP KHẨU (20 mẫu: 236–255, không quốc hiệu)
// ============================================================================
const LOG_HDR = 'TÊN DOANH NGHIỆP / ĐƠN VỊ KHAI THÁC';
const LOG_CBS = ['Nguyên vẹn', 'Thiếu hàng', 'Hư hỏng', 'Chờ xác minh'];
const LOG_META: [string, string, string, string, string, string] = [
  'Số vận đơn / Mã lô hàng',
  'Số Container / Số Seal',
  'Đơn vị gửi / Chủ hàng',
  'Đơn vị nhận / Đại lý',
  'Cảng / Điểm đi - Điểm đến',
  'Ngày giao nhận / Phương tiện',
];
const LOG_SECS: [string, string, string] = [
  'I. Thông tin chuyến hàng và chứng từ đi kèm',
  'II. Ghi nhận tình trạng thực tế khi kiểm tra',
  'III. Xác nhận chênh lệch / Ý kiến các bên',
];
const LOG_SIGNERS = ['ĐẠI DIỆN BÊN GIAO / TÀI XẾ', 'ĐẠI DIỆN KHO / CẢNG', 'ĐẠI DIỆN BÊN NHẬN'];
const LOG_ITEMS: Array<[string, string, string[]]> = [
  ['236', 'Lệnh giao hàng (Delivery Order)', ['STT', 'Số B/L', 'Mô tả hàng hóa', 'Số kiện', 'Trọng lượng (kg)', 'Hạn lệnh']],
  ['237', 'Lệnh cấp / nhận hàng tại cảng', ['STT', 'Mã container', 'Kích cỡ / Loại', 'Vị trí bãi', 'Hạn lấy hàng', 'Ghi chú']],
  ['238', 'Phiếu giao nhận vỏ container', ['STT', 'Số container', 'Loại (20/40/HC)', 'Số seal', 'Tình trạng vỏ', 'Đánh dấu hư hỏng']],
  ['239', 'Biên bản kiểm tra tình trạng container', ['STT', 'Hạng mục (Sàn/Vách/Cửa/Mái)', 'Đạt chuẩn', 'Lỗi ghi nhận', 'Mức độ', 'Ảnh chụp']],
  ['240', 'Phiếu cân container / hàng hóa', ['STT', 'Biển số / Số cont', 'Tổng trọng lượng', 'Tự trọng', 'Trọng lượng hàng', 'Giờ cân']],
  ['241', 'Shipping Instruction - Hướng dẫn lập vận đơn', ['STT', 'Shipper / Consignee', 'Mô tả hàng / HS Code', 'Số lượng / CBM', 'Điều kiện cước', 'Ghi chú đặc biệt']],
  ['242', 'Bản khai hàng hóa (Cargo Manifest)', ['STT', 'Số vận đơn', 'Người gửi / Người nhận', 'Tên hàng', 'Số kiện / GW', 'Cảng dỡ']],
  ['243', 'Phiếu đếm hàng khi xếp / dỡ (Tally Sheet)', ['STT', 'Mã kiện / Pallet', 'Số lượng dự kiến', 'Số lượng thực đếm', 'Chênh lệch', 'Tình trạng']],
  ['244', 'Biên bản bàn giao hàng hóa cho đơn vị vận chuyển', ['STT', 'Tên hàng / Mã lô', 'Số lượng', 'Quy cách đóng gói', 'Tình trạng bàn giao', 'Xác nhận']],
  ['245', 'Phiếu xác nhận giao hàng (Proof of Delivery)', ['STT', 'Mã đơn hàng', 'Sản phẩm / Số kiện', 'Thời gian giao', 'Tình trạng nhận', 'Người ký nhận']],
  ['246', 'Nhật ký theo dõi nhiệt độ lô hàng', ['STT', 'Ngày / Giờ đo', 'Vị trí cảm biến', 'Nhiệt độ (°C)', 'Độ ẩm (%)', 'Đánh giá']],
  ['247', 'Kế hoạch điều phối tuyến vận tải', ['STT', 'Tuyến / Điểm dừng', 'Biển số xe / Tài xế', 'Giờ xuất phát', 'Giờ đến dự kiến', 'Tải trọng']],
  ['248', 'Checklist kiểm tra xe trước chuyến', ['STT', 'Hạng mục (Phanh/Lốp/Đèn/Dầu)', 'Đạt', 'Cần sửa', 'Mức độ an toàn', 'Ghi chú']],
  ['249', 'Sổ theo dõi nhiên liệu và bảo dưỡng xe', ['STT', 'Ngày', 'Số km công tơ mét', 'Nhiên liệu (lít)', 'Hạng mục bảo dưỡng', 'Chi phí']],
  ['250', 'Đề nghị gia hạn lệnh / lưu container', ['STT', 'Số container / B/L', 'Hạn cũ', 'Hạn đề nghị gia hạn', 'Lý do phát sinh', 'Phụ phí dự kiến']],
  ['251', 'Bảng báo giá cước vận chuyển', ['STT', 'Tuyến / Phương thức', 'Loại cont / Tấn', 'Cước chính', 'Phụ phí local', 'Hiệu lực báo giá']],
  ['252', 'Biên bản đối chiếu cước và phụ phí vận tải', ['STT', 'Số hóa đơn / Vận đơn', 'Cước theo báo giá', 'Thực tế xuất hóa đơn', 'Chênh lệch', 'Xử lý']],
  ['253', 'Phiếu khiếu nại tổn thất hàng hóa trong vận chuyển', ['STT', 'Mã hàng / Số kiện', 'Mô tả tổn thất', 'Giá trị ước tính', 'Hồ sơ đính kèm', 'Yêu cầu bồi thường']],
  ['254', 'Phiếu điều chuyển vị trí lưu kho', ['STT', 'Mã hàng / Lô', 'Vị trí cũ', 'Vị trí mới', 'Số lượng', 'Lý do điều chuyển']],
  ['255', 'Biên bản xác nhận chênh lệch giao nhận', ['STT', 'Mã hàng', 'SL theo chứng từ', 'SL thực nhận', 'Thừa / Thiếu', 'Nguyên nhân nghi ngờ']],
];

// ============================================================================
// VII. XÂY DỰNG - KIẾN TRÚC - KỸ THUẬT (20 mẫu: 256–275, không quốc hiệu)
// ============================================================================
const CON_HDR = 'CHỦ ĐẦU TƯ / BAN QUẢN LÝ DỰ ÁN / NHÀ THẦU';
const CON_CBS = ['Chấp thuận', 'Chấp thuận có điều kiện', 'Không chấp thuận'];
const CON_META: [string, string, string, string, string, string] = [
  'Tên dự án / Công trình',
  'Gói thầu / Hạng mục',
  'Địa điểm thi công',
  'Đơn vị thi công / Nhà thầu',
  'Số hiệu biên bản / Phiếu',
  'Ngày kiểm tra / Trình duyệt',
];
const CON_SECS: [string, string, string] = [
  'I. Căn cứ tiêu chuẩn / Bản vẽ áp dụng',
  'II. Nội dung kiểm tra, thử nghiệm hoặc quan sát',
  'III. Kết luận và yêu cầu khắc phục',
];
const CON_SIGNERS = ['ĐẠI DIỆN NHÀ THẦU', 'TƯ VẤN GIÁM SÁT', 'CHỦ ĐẦU TƯ / BQLDA'];
const CON_ITEMS: Array<[string, string, string[]]> = [
  ['256', 'Biên bản bàn giao mặt bằng thi công', ['STT', 'Khu vực / Ranh giới', 'Mốc tọa độ / Cao độ', 'Hiện trạng bàn giao', 'Công trình ngầm', 'Ghi chú']],
  ['257', 'Phiếu trình duyệt bản vẽ thi công', ['STT', 'Mã hiệu bản vẽ', 'Tên bản vẽ', 'Lần trình', 'Tỷ lệ / Khổ giấy', 'Ý kiến duyệt']],
  ['258', 'Phiếu trình duyệt vật liệu / mẫu vật tư', ['STT', 'Tên vật tư / Hãng', 'Quy cách / Tiêu chuẩn', 'Nguồn gốc xuất xứ', 'Tài liệu đính kèm', 'Kết quả']],
  ['259', 'Giấy phép đổ bê tông', ['STT', 'Cấu kiện / Vị trí', 'Mác bê tông / Độ sụt', 'Khối lượng dự kiến', 'Kiểm tra cốp pha/thép', 'Cho phép đổ']],
  ['260', 'Phiếu kiểm tra cốt thép trước khi đổ bê tông', ['STT', 'Cấu kiện', 'Đường kính / Bước thép', 'Lớp bê tông bảo vệ', 'Nối buộc / Con kê', 'Kết luận']],
  ['261', 'Phiếu lấy mẫu và theo dõi thử nghiệm bê tông', ['STT', 'Ký hiệu mẫu', 'Cấu kiện / Ngày đúc', 'Tuổi nén (7/28 ngày)', 'Cường độ đạt', 'Đánh giá']],
  ['262', 'Phiếu ghi nhận không phù hợp chất lượng thi công', ['STT', 'Vị trí / Hạng mục', 'Mô tả lỗi NCR', 'Tiêu chuẩn vi phạm', 'Biện pháp sửa chữa', 'Hạn đóng lỗi']],
  ['263', 'Phiếu quan sát an toàn công trường', ['STT', 'Khu vực quan sát', 'Hành vi / Điều kiện', 'Mức độ rủi ro', 'Hành động ngay', 'Người chịu trách nhiệm']],
  ['264', 'Giấy phép đào đất / đào hố móng', ['STT', 'Vị trí / Độ sâu đào', 'Kiểm tra cáp/ống ngầm', 'Biện pháp chống sạt', 'Biển cảnh báo', 'Hiệu lực phép']],
  ['265', 'Giấy phép làm việc trong không gian hạn chế', ['STT', 'Vị trí / Loại không gian', 'Đo nồng độ khí/O₂', 'Thông gió / Chiếu sáng', 'Người trực canh', 'Thiết bị cứu hộ']],
  ['266', 'Phương án / Phiếu phê duyệt công tác nâng hạ', ['STT', 'Tên vật nâng / Tải trọng', 'Loại thiết bị nâng', 'Bán kính làm việc', 'Kiểm tra cáp / móc', 'Phê duyệt']],
  ['267', 'Checklist kiểm tra giàn giáo', ['STT', 'Hạng mục (Chân đế/Giằng/Lan can)', 'Đạt', 'Không đạt', 'Yêu cầu khắc phục', 'Người ký']],
  ['268', 'Phiếu theo dõi kiểm định / hiệu chuẩn thiết bị', ['STT', 'Tên thiết bị / Mã số', 'Đơn vị kiểm định', 'Ngày kiểm định', 'Ngày hết hạn', 'Trạng thái']],
  ['269', 'Phiếu đề nghị thay đổi thiết kế / khối lượng', ['STT', 'Nội dung thay đổi', 'Lý do kỹ thuật', 'Ảnh hưởng khối lượng', 'Ảnh hưởng tiến độ', 'Phê duyệt']],
  ['270', 'Bảng xác nhận khối lượng thanh toán đợt', ['STT', 'Mã công tác', 'Nội dung công việc', 'ĐVT', 'KL theo hợp đồng', 'KL hoàn thành đợt']],
  ['271', 'Biên bản nghiệm thu công tác thử nghiệm', ['STT', 'Tên phép thử', 'Tiêu chuẩn áp dụng', 'Kết quả đo thực tế', 'Giới hạn cho phép', 'Kết luận']],
  ['272', 'Phiếu theo dõi xử lý tồn tại sau kiểm tra', ['STT', 'Mô tả tồn tại', 'Vị trí', 'Người phụ trách', 'Hạn khắc phục', 'Ngày đóng']],
  ['273', 'Checklist bàn giao hạng mục / công trình', ['STT', 'Hạng mục / Hồ sơ hoàn công', 'Tình trạng thực tế', 'Đã bàn giao', 'Tồn tại nhỏ', 'Ghi chú']],
  ['274', 'Biên bản kiểm tra bảo hành công trình', ['STT', 'Vị trí kiểm tra', 'Hiện tượng phát sinh', 'Nguyên nhân đánh giá', 'Phương án xử lý', 'Hạn hoàn thành']],
  ['275', 'Phiếu kiểm tra vệ sinh và môi trường công trường', ['STT', 'Tiêu chí (Bụi/Ồn/Rác thải/Nước)', 'Thực trạng', 'Đạt / Chưa đạt', 'Biện pháp giảm thiểu', 'Người kiểm tra']],
];

// ============================================================================
// VIII. BẢO HIỂM - BỒI THƯỜNG (15 mẫu: 276–290, không quốc hiệu)
// ============================================================================
const INS_HDR = 'DOANH NGHIỆP BẢO HIỂM / PHÒNG BỒI THƯỜNG';
const INS_CBS = ['Đủ hồ sơ', 'Cần bổ sung hồ sơ', 'Từ chối / Chờ giám định'];
const INS_META: [string, string, string, string, string, string] = [
  'Số hợp đồng / Giấy chứng nhận BH',
  'Mã hồ sơ bồi thường',
  'Bên mua / Người được bảo hiểm',
  'Ngày xảy ra sự kiện',
  'Giám định viên phụ trách',
  'Ngày lập hồ sơ',
];
const INS_SECS: [string, string, string] = [
  'I. Thông tin sự kiện bảo hiểm',
  'II. Nội dung xác minh, giám định thiệt hại',
  'III. Đề xuất phương án giải quyết bồi thường',
];
const INS_SIGNERS = ['KHÁCH HÀNG / NGƯỜI KHAI BÁO', 'GIÁM ĐỊNH VIÊN', 'PHÊ DUYỆT BỒI THƯỜNG'];
const INS_ITEMS: Array<[string, string, string[]]> = [
  ['276', 'Phiếu tiếp nhận thông báo tổn thất', ['STT', 'Thời điểm thông báo', 'Loại hình bảo hiểm', 'Mô tả ngắn tổn thất', 'Ước tính sơ bộ', 'Người tiếp nhận']],
  ['277', 'Checklist hồ sơ yêu cầu bồi thường', ['STT', 'Tên giấy tờ yêu cầu', 'Đã nộp', 'Còn thiếu', 'Hạn bổ sung', 'Ghi chú']],
  ['278', 'Biên bản giám định hiện trường', ['STT', 'Vị trí / Hiện trạng', 'Nguyên nhân nghi ngờ', 'Mức độ hư hại', 'Ảnh / Biên bản kèm', 'Xác nhận']],
  ['279', 'Phiếu khảo sát rủi ro trước cấp đơn', ['STT', 'Hạng mục khảo sát', 'Mức độ rủi ro', 'Biện pháp phòng ngừa', 'Khuyến cáo', 'Ghi chú']],
  ['280', 'Phiếu đề nghị sửa đổi bổ sung hợp đồng BH', ['STT', 'Nội dung sửa đổi', 'Điều khoản cũ', 'Điều khoản mới', 'Ngày hiệu lực', 'Phí điều chỉnh']],
  ['281', 'Bảng kê chứng từ chi phí điều trị / sửa chữa', ['STT', 'Số hóa đơn', 'Ngày lập', 'Nội dung chi phí', 'Số tiền yêu cầu', 'Số tiền duyệt']],
  ['282', 'Phiếu thông báo bổ sung hồ sơ bồi thường', ['STT', 'Hồ sơ cần bổ sung', 'Lý do cần bổ sung', 'Hình thức nộp', 'Thời hạn', 'Trạng thái']],
  ['283', 'Biên bản thỏa thuận mức bồi thường', ['STT', 'Hạng mục tổn thất', 'Giá trị xác định', 'Mức khấu trừ', 'Số tiền chi trả', 'Ghi chú']],
  ['284', 'Phiếu đề xuất chi trả bồi thường', ['STT', 'Mã hồ sơ', 'Người thụ hưởng', 'Tài khoản nhận', 'Số tiền đề xuất', 'Cấp duyệt']],
  ['285', 'Phiếu thông báo từ chối bồi thường (mẫu tham khảo)', ['STT', 'Hạng mục bị từ chối', 'Điều khoản loại trừ', 'Căn cứ xác minh', 'Hướng dẫn khiếu nại', 'Ghi chú']],
  ['286', 'Giấy đề nghị tạm ứng bồi thường', ['STT', 'Sự kiện bảo hiểm', 'Tổn thất ước tính', 'Số tiền xin tạm ứng', 'Cam kết hoàn tất HS', 'Phê duyệt']],
  ['287', 'Phiếu đánh giá tái tục hợp đồng bảo hiểm', ['STT', 'Hợp đồng hiện tại', 'Tỷ lệ bồi thường', 'Thay đổi rủi ro', 'Phí tái tục gợi ý', 'Nhận định']],
  ['288', 'Biên bản bàn giao tài sản thu hồi / thế quyền', ['STT', 'Tên tài sản thu hồi', 'Số lượng', 'Tình trạng hiện tại', 'Giá trị dự kiến', 'Bên nhận']],
  ['289', 'Phiếu giải quyết khiếu nại khách hàng BH', ['STT', 'Nội dung khiếu nại', 'Kết quả rà soát', 'Phương án phản hồi', 'Thời gian xử lý', 'Trạng thái']],
  ['290', 'Báo cáo tổng hợp hồ sơ bồi thường theo kỳ', ['STT', 'Nhóm nghiệp vụ', 'Số hồ sơ tiếp nhận', 'Đã giải quyết', 'Tồn đọng', 'Tổng chi trả']],
];

// ============================================================================
// IX. NÔNG NGHIỆP - MÔI TRƯỜNG (15 mẫu: 291–305, không quốc hiệu)
// ============================================================================
const AGRI_HDR = 'HTX / DOANH NGHIỆP NÔNG NGHIỆP / PHÒNG MÔI TRƯỜNG';
const AGRI_CBS = ['Đạt chuẩn', 'Cần khắc phục', 'Không đạt'];
const AGRI_META: [string, string, string, string, string, string] = [
  'Tên cơ sở / Vùng trồng / Trang trại',
  'Mã số vùng trồng / Hồ sơ',
  'Địa điểm thực hiện',
  'Mùa vụ / Kỳ quan trắc',
  'Loại cây trồng / Vật nuôi',
  'Người phụ trách kỹ thuật',
];
const AGRI_SECS: [string, string, string] = [
  'I. Thông tin vùng sản xuất / Mẫu quan trắc',
  'II. Ghi nhận quy trình canh tác hoặc chỉ tiêu môi trường',
  'III. Kết luận và biện pháp khắc phục',
];
const AGRI_SIGNERS = ['NGƯỜI THỰC HIỆN / KỸ THUẬT VIÊN', 'QUẢN LÝ CHẤT LƯỢNG / ĐẠI DIỆN HTX'];
const AGRI_ITEMS: Array<[string, string, string[]]> = [
  ['291', 'Nhật ký theo dõi sử dụng phân bón', ['STT', 'Ngày bón', 'Tên phân bón', 'Liều lượng / Ha', 'Lô / Thửa đất', 'Người thực hiện']],
  ['292', 'Nhật ký sử dụng thuốc bảo vệ thực vật', ['STT', 'Ngày phun', 'Tên thuốc / Hoạt chất', 'Liều pha', 'Thời gian cách ly', 'Ghi chú']],
  ['293', 'Phiếu kiểm tra thời gian cách ly trước thu hoạch', ['STT', 'Lô cây trồng', 'Ngày phun cuối', 'Ngày thu hoạch dự kiến', 'Đủ cách ly', 'Xác nhận']],
  ['294', 'Phiếu ghi nhận thu hoạch nông sản', ['STT', 'Ngày thu hoạch', 'Mã lô / Vùng trồng', 'Sản lượng (kg)', 'Phân loại chất lượng', 'Nơi chuyển']],
  ['295', 'Phiếu đánh giá nguồn nước tưới tiêu', ['STT', 'Vị trí lấy mẫu', 'Chỉ tiêu (pH/EC/Vi sinh)', 'Kết quả đo', 'Giới hạn chuẩn', 'Đánh giá']],
  ['296', 'Phiếu lấy mẫu đất nông nghiệp', ['STT', 'Mã mẫu đất', 'Độ sâu lấy mẫu', 'Tọa độ / Thửa', 'Chỉ tiêu phân tích', 'Ngày gửi mẫu']],
  ['297', 'Biên bản kiểm tra kho vật tư nông nghiệp', ['STT', 'Hạng mục kiểm tra', 'Nhãn mác / HSD', 'Sắp xếp an toàn', 'Tồn kho thực tế', 'Yêu cầu sửa']],
  ['298', 'Nhật ký theo dõi dịch hại và biện pháp sinh học', ['STT', 'Ngày kiểm tra', 'Loại sâu bệnh', 'Mật độ gây hại', 'Biện pháp xử lý', 'Hiệu quả']],
  ['299', 'Phiếu truy xuất nguồn gốc lô nông sản', ['STT', 'Mã QR / Mã lô', 'Vùng nguyên liệu', 'Ngày đóng gói', 'Đơn vị kiểm tra', 'Đích đến']],
  ['300', 'Biên bản bàn giao chất thải nguy hại', ['STT', 'Tên chất thải / Mã', 'Khối lượng (kg)', 'Hình thức đóng gói', 'Đơn vị thu gom', 'Ghi chú']],
  ['301', 'Nhật ký vận hành hệ thống xử lý nước thải', ['STT', 'Ngày / Ca', 'Lưu lượng (m³)', 'pH / DO / Nhiệt độ', 'Hóa chất sử dụng', 'Sự cố']],
  ['302', 'Phiếu quan trắc chất lượng không khí & tiếng ồn', ['STT', 'Điểm đo', 'Chỉ tiêu (Bụi/CO/dBA)', 'Kết quả đo', 'Quy chuẩn so sánh', 'Đánh giá']],
  ['303', 'Checklist kiểm tra tuân thủ VietGAP định kỳ', ['STT', 'Nhóm yêu cầu', 'Nội dung kiểm tra', 'Đạt / Chưa đạt', 'Bằng chứng', 'Hạn sửa']],
  ['304', 'Biên bản kiểm tra an toàn thực phẩm sơ chế', ['STT', 'Khu vực sơ chế', 'Vệ sinh thiết bị / Nhân viên', 'Nhiệt độ bảo quản', 'Đánh giá', 'Hành động']],
  ['305', 'Báo cáo tiêu thụ năng lượng & giảm phát thải', ['STT', 'Nguồn (Điện/Nước/Nhiên liệu)', 'Kỳ trước', 'Kỳ này', 'Chênh lệch (%)', 'Đề xuất tiết kiệm']],
];

// ============================================================================
// X. THƯƠNG MẠI - BÁN HÀNG - BÁN LẺ (15 mẫu: 306–320, không quốc hiệu)
// ============================================================================
const COM_HDR = 'TÊN DOANH NGHIỆP / BỘ PHẬN KINH DOANH - BÁN LẺ';
const COM_CBS = ['Phê duyệt', 'Chờ xác nhận', 'Từ chối'];
const COM_META: [string, string, string, string, string, string] = [
  'Tên khách hàng / Đối tác',
  'Mã đơn hàng / Phiếu',
  'Cửa hàng / Kênh bán',
  'Nhân viên kinh doanh',
  'Số điện thoại / Email',
  'Ngày lập phiếu',
];
const COM_SECS: [string, string, string] = [
  'I. Thông tin chương trình / Yêu cầu khách hàng',
  'II. Chi tiết điều kiện thương mại / Giao nhận',
  'III. Ý kiến phê duyệt và ghi chú',
];
const COM_SIGNERS = ['NHÂN VIÊN PHỤ TRÁCH', 'CỬA HÀNG TRƯỞNG / QUẢN LÝ', 'XÁC NHẬN KHÁCH HÀNG'];
const COM_ITEMS: Array<[string, string, string[]]> = [
  ['306', 'Phiếu đề nghị mở mã khách hàng đại lý', ['STT', 'Thông tin pháp lý', 'Hạn mức công nợ đề xuất', 'Chiết khấu dự kiến', 'Khu vực phụ trách', 'Duyệt']],
  ['307', 'Phiếu khảo sát thị trường và giá đối thủ', ['STT', 'Sản phẩm khảo sát', 'Giá đơn vị mình', 'Giá đối thủ', 'Chương trình KM', 'Nhận xét']],
  ['308', 'Kế hoạch chương trình khuyến mãi', ['STT', 'Mã / Tên sản phẩm', 'Hình thức giảm giá', 'Thời gian áp dụng', 'Kênh áp dụng', 'Dự toán chi phí']],
  ['309', 'Biên bản bàn giao hàng trưng bày / POSM', ['STT', 'Tên vật phẩm / Mẫu', 'Số lượng', 'Vị trí trưng bày', 'Tình trạng', 'Hạn thu hồi']],
  ['310', 'Phiếu đề nghị chiết khấu đặc biệt', ['STT', 'Sản phẩm / SKU', 'Giá niêm yết', 'Mức giảm đề xuất', 'Lý do', 'Cấp phê duyệt']],
  ['311', 'Phiếu ghi nhận đổi trả / hoàn tiền bán lẻ', ['STT', 'Mã hàng / Số hóa đơn', 'Số lượng trả', 'Lý do đổi trả', 'Giá trị hoàn', 'Trạng thái hàng']],
  ['312', 'Phiếu kiểm kê hàng hóa cửa hàng', ['STT', 'Mã SKU', 'Tên sản phẩm', 'Tồn hệ thống', 'Tồn thực tế', 'Chênh lệch']],
  ['313', 'Biên bản xử lý hàng cận hạn / hư hỏng', ['STT', 'Mã SKU / Lô', 'Hạn sử dụng', 'Số lượng', 'Phương án (Giảm giá/Hủy)', 'Phê duyệt']],
  ['314', 'Phiếu đặt hàng bổ sung cho điểm bán', ['STT', 'Mã SKU', 'Tên hàng', 'Tồn hiện tại', 'SL đề nghị đặt', 'Ngày cần hàng']],
  ['315', 'Phiếu tiếp nhận phản hồi khách hàng', ['STT', 'Kênh tiếp nhận', 'Nội dung góp ý / Khiếu nại', 'Bộ phận xử lý', 'Thời hạn phản hồi', 'Kết quả']],
  ['316', 'Biên bản đối soát doanh số bán hàng / hoa hồng', ['STT', 'Nhân viên / Đại lý', 'Doanh số thực hiện', 'Tỷ lệ hoa hồng', 'Tiền hoa hồng', 'Ghi chú']],
  ['317', 'Phiếu giao nhận ca thu ngân', ['STT', 'Hình thức (Tiền mặt/CK/Thẻ)', 'Số liệu máy POS', 'Thực đếm bàn giao', 'Chênh lệch', 'Xác nhận']],
  ['318', 'Phiếu đề nghị cấp phát quà tặng / Voucher', ['STT', 'Loại voucher / Quà', 'Mệnh giá', 'Số lượng phát', 'Mục đích chiến dịch', 'Người nhận']],
  ['319', 'Bảng đánh giá nhà cung cấp thương mại', ['STT', 'Tiêu chí (Giá/Giao hàng/Chất lượng)', 'Trọng số (%)', 'Điểm đánh giá', 'Tồn tại', 'Xếp hạng']],
  ['320', 'Báo cáo kết quả doanh thu ngày / tuần', ['STT', 'Nhóm hàng / Ngành hàng', 'Mục tiêu doanh thu', 'Thực đạt', 'Tỷ lệ hoàn thành (%)', 'Nhận định']],
];

// ============================================================================
// XI. SẢN XUẤT - CÔNG NGHIỆP - KIỂM SOÁT CHẤT LƯỢNG (15 mẫu: 321–335, không quốc hiệu)
// ============================================================================
const MFG_HDR = 'NHÀ MÁY / PHÒNG SẢN XUẤT & QC';
const MFG_CBS = ['Đạt (OK)', 'Sửa lại (Rework)', 'Loại bỏ (NG)'];
const MFG_META: [string, string, string, string, string, string] = [
  'Mã lệnh sản xuất / Lot',
  'Tên sản phẩm / Mã hàng',
  'Dây chuyền / Tổ sản xuất',
  'Ca sản xuất / Ngày',
  'Phiên bản bản vẽ / SOP',
  'Kỹ sư / QC phụ trách',
];
const MFG_SECS: [string, string, string] = [
  'I. Yêu cầu kỹ thuật và thông số vận hành',
  'II. Ghi nhận kiểm tra chất lượng / Sự cố dây chuyền',
  'III. Quyết định xử lý lô hàng và hành động phòng ngừa',
];
const MFG_SIGNERS = ['TỔ TRƯỞNG SẢN XUẤT', 'KIỂM SOÁT CHẤT LƯỢNG (QC)', 'QUẢN ĐỐC NHÀ MÁY'];
const MFG_ITEMS: Array<[string, string, string[]]> = [
  ['321', 'Phiếu kiểm tra nguyên vật liệu đầu vào (IQC)', ['STT', 'Tên vật liệu / Lô', 'Chỉ tiêu kiểm tra', 'Tiêu chuẩn kỹ thuật', 'Kết quả đo', 'OK / NG']],
  ['322', 'Phiếu kiểm tra chất lượng trong công đoạn (IPQC)', ['STT', 'Công đoạn', 'Thông số kiểm tra', 'Tần suất đo', 'Kết quả thực tế', 'Đánh giá']],
  ['323', 'Phiếu kiểm tra thành phẩm trước xuất xưởng (OQC)', ['STT', 'Mã lô / Số lượng', 'Mẫu lấy kiểm', 'Lỗi phát hiện', 'Tỷ lệ lỗi (%)', 'Kết luận']],
  ['324', 'Báo cáo sản xuất theo ca', ['STT', 'Mã sản phẩm', 'Kế hoạch ca', 'Thực đạt (OK)', 'Phế phẩm (NG)', 'Thời gian dừng máy']],
  ['325', 'Phiếu cấp phát nguyên vật liệu sản xuất', ['STT', 'Mã NVL', 'Tên NVL', 'Định mức lệnh', 'SL thực cấp', 'Ghi chú']],
  ['326', 'Phiếu hoàn trả nguyên vật liệu thừa', ['STT', 'Mã NVL / Lô', 'SL cấp ban đầu', 'SL đã dùng', 'SL hoàn kho', 'Tình trạng']],
  ['327', 'Phiếu ghi nhận lỗi và cách ly hàng NG', ['STT', 'Mã hàng / Lot', 'Số lượng NG', 'Mô tả dạng lỗi', 'Vị trí cách ly', 'Phương án xử lý']],
  ['328', 'Phiếu yêu cầu hành động khắc phục (CAPA)', ['STT', 'Vấn đề phát sinh', 'Nguyên nhân gốc rễ', 'Hành động khắc phục', 'Người phụ trách', 'Hạn đóng']],
  ['329', 'Checklist khởi động dây chuyền đầu ca', ['STT', 'Hạng mục thiết bị / An toàn', 'Tiêu chuẩn', 'Đạt', 'Chưa đạt', 'Ghi chú']],
  ['330', 'Nhật ký dừng máy và sự cố thiết bị', ['STT', 'Tên máy / Mã', 'Giờ dừng - Chạy lại', 'Nguyên nhân sự cố', 'Hướng khắc phục', 'Kỹ thuật viên']],
  ['331', 'Phiếu bảo dưỡng phòng ngừa thiết bị (PM)', ['STT', 'Hạng mục bảo dưỡng', 'Chu kỳ (Tuần/Tháng)', 'Tình trạng trước', 'Công việc đã làm', 'Người xác nhận']],
  ['332', 'Phiếu đề nghị thay đổi kỹ thuật (ECN)', ['STT', 'Mã chi tiết / Bản vẽ', 'Nội dung trước đổi', 'Nội dung sau đổi', 'Lý do thay đổi', 'Ngày áp dụng']],
  ['333', 'Bảng kiểm soát 5S nhà xưởng', ['STT', 'Tiêu chí (S1–S5)', 'Khu vực kiểm tra', 'Điểm đánh giá', 'Điểm chưa đạt', 'Người phụ trách']],
  ['334', 'Phiếu xác nhận năng suất & tỷ lệ OEE', ['STT', 'Dây chuyền', 'Khả dụng (%)', 'Hiệu suất (%)', 'Chất lượng (%)', 'OEE tổng hợp']],
  ['335', 'Biên bản bàn giao ca sản xuất', ['STT', 'Nội dung bàn giao', 'Tình trạng đơn hàng', 'Tồn bán thành phẩm', 'Lưu ý thiết bị', 'Ký nhận ca']],
];

export const ADDON_TEMPLATES_200: StandardFormTemplate[] = [
  ...ADMIN_ITEMS.map(([code, title, cols, splitHdr]) =>
    defineSupplementaryTemplate(
      code,
      D0,
      title,
      true,
      ADMIN_HDR_SPLIT,
      ADMIN_META,
      ADMIN_SECS,
      ADMIN_CBS,
      cols,
      4,
      SHARED_REF_NOTE,
      ADMIN_SIGNERS,
      splitHdr
    )
  ),
  ...MED_ITEMS.map(([code, title, cols]) =>
    defineSupplementaryTemplate(
      code,
      D1,
      title,
      false,
      MED_HDR,
      MED_META,
      MED_SECS,
      MED_CBS,
      cols,
      4,
      'Biểu mẫu tham khảo nội bộ cơ sở y tế — chỉ dùng dữ liệu giả lập, không thay thế hồ sơ bệnh án pháp định hay chỉ định chuyên môn.',
      MED_SIGNERS
    )
  ),
  ...EDU_ITEMS.map(([code, title, cols]) =>
    defineSupplementaryTemplate(
      code,
      D2,
      title,
      false,
      EDU_HDR,
      EDU_META,
      EDU_SECS,
      EDU_CBS,
      cols,
      4,
      SHARED_REF_NOTE,
      EDU_SIGNERS
    )
  ),
  ...FIN_ITEMS.map(([code, title, cols]) =>
    defineSupplementaryTemplate(
      code,
      D3,
      title,
      false,
      FIN_HDR,
      FIN_META,
      FIN_SECS,
      FIN_CBS,
      cols,
      4,
      SHARED_REF_NOTE,
      FIN_SIGNERS
    )
  ),
  ...HR_ITEMS.map(([code, title, cols]) =>
    defineSupplementaryTemplate(
      code,
      D4,
      title,
      false,
      HR_HDR,
      HR_META,
      HR_SECS,
      HR_CBS,
      cols,
      4,
      SHARED_REF_NOTE,
      HR_SIGNERS
    )
  ),
  ...LOG_ITEMS.map(([code, title, cols]) =>
    defineSupplementaryTemplate(
      code,
      D5,
      title,
      false,
      LOG_HDR,
      LOG_META,
      LOG_SECS,
      LOG_CBS,
      cols,
      4,
      SHARED_REF_NOTE,
      LOG_SIGNERS
    )
  ),
  ...CON_ITEMS.map(([code, title, cols]) =>
    defineSupplementaryTemplate(
      code,
      D6,
      title,
      false,
      CON_HDR,
      CON_META,
      CON_SECS,
      CON_CBS,
      cols,
      4,
      SHARED_REF_NOTE,
      CON_SIGNERS
    )
  ),
  ...INS_ITEMS.map(([code, title, cols]) =>
    defineSupplementaryTemplate(
      code,
      D7,
      title,
      false,
      INS_HDR,
      INS_META,
      INS_SECS,
      INS_CBS,
      cols,
      4,
      SHARED_REF_NOTE,
      INS_SIGNERS
    )
  ),
  ...AGRI_ITEMS.map(([code, title, cols]) =>
    defineSupplementaryTemplate(
      code,
      D8,
      title,
      false,
      AGRI_HDR,
      AGRI_META,
      AGRI_SECS,
      AGRI_CBS,
      cols,
      4,
      SHARED_REF_NOTE,
      AGRI_SIGNERS
    )
  ),
  ...COM_ITEMS.map(([code, title, cols]) =>
    defineSupplementaryTemplate(
      code,
      D9,
      title,
      false,
      COM_HDR,
      COM_META,
      COM_SECS,
      COM_CBS,
      cols,
      4,
      SHARED_REF_NOTE,
      COM_SIGNERS
    )
  ),
  ...MFG_ITEMS.map(([code, title, cols]) =>
    defineSupplementaryTemplate(
      code,
      D10,
      title,
      false,
      MFG_HDR,
      MFG_META,
      MFG_SECS,
      MFG_CBS,
      cols,
      4,
      SHARED_REF_NOTE,
      MFG_SIGNERS
    )
  ),
];
