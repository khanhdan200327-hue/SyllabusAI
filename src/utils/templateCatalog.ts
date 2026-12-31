import type { SuggestedTemplate, SuggestedTemplateSection } from '../services/apiClient.ts';
import { DOMAIN_20_TEMPLATES } from './domainCatalogData.ts';

export const CATALOG_DOMAINS = [
  'Hành chính – Pháp lý',
  'Y tế – Cộng đồng',
  'Giáo dục – Đại học',
  'Nghiên cứu khoa học',
  'Chuyển đổi số – CNTT',
  'Kinh doanh',
  'Marketing – Truyền thông',
  'Nhân sự',
  'Tài chính – Kế toán',
  'Xây dựng – Kỹ thuật',
  'Sản xuất – Vận hành',
  'Logistics',
  'Nông nghiệp – Môi trường',
  'Du lịch – Khách sạn',
  'Sự kiện – Hội thảo',
  'Cộng đồng – Thiện nguyện',
  'Pháp chế – Tuân thủ',
  'Mua sắm – Đấu thầu',
  'Bất động sản',
  'Chăm sóc khách hàng',
] as const;

export type CatalogDomain = (typeof CATALOG_DOMAINS)[number];

export const CATALOG_DOC_TYPES = [
  'Biên bản',
  'Đề cương',
  'Kế hoạch',
  'Báo cáo',
  'Quy trình SOP',
  'Tờ trình',
  'Đề xuất dự án',
  'Thỏa thuận khung',
  'Thông báo / Công văn',
  'Phiếu đánh giá / Khảo sát',
] as const;

export type CatalogDocType = (typeof CATALOG_DOC_TYPES)[number];

export const CATALOG_STYLES = [
  'Hành chính chuẩn',
  'Học thuật',
  'Doanh nghiệp gọn',
  'Chuyên sâu có bảng',
  'Cộng đồng dễ hiểu',
  'Song ngữ Việt – Anh',
] as const;

export type CatalogStyle = (typeof CATALOG_STYLES)[number];

export interface CatalogTemplate extends SuggestedTemplate {
  domain: CatalogDomain;
  docType: CatalogDocType;
  style: CatalogStyle;
  score?: number;
  tags?: string[];
}

export function stripDiacritics(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

interface DocTypeSectionDef {
  title: string;
  guide: string;
  length: number;
}

const DOC_TYPE_SECTIONS: Record<CatalogDocType, DocTypeSectionDef[]> = {
  'Biên bản': [
    { title: '1. Thời gian, địa điểm & Thành phần tham dự', guide: 'Ghi rõ giờ, ngày, địa điểm và đại diện có thẩm quyền của các bên.', length: 500 },
    { title: '2. Mục đích & Nội dung làm việc', guide: 'Lý do tiến hành cuộc họp, đối thoại hoặc tiếp nhận thông tin.', length: 600 },
    { title: '3. Ý kiến thảo luận & Các ý kiến đóng góp', guide: 'Chi tiết quan điểm, lập luận và đề xuất của từng thành viên/bộ phận.', length: 800 },
    { title: '4. Kết luận thống nhất & Cam kết chung', guide: 'Các nội dung đã được các bên đồng thuận và cam kết tuân thủ.', length: 600 },
    { title: '5. Phân công trách nhiệm & Kế hoạch triển khai', guide: 'Chỉ định cá nhân/đơn vị phụ trách cùng mốc thời gian hoàn tất.', length: 600 },
    { title: '6. Chữ ký xác nhận & Hiệu lực biên bản', guide: 'Thời điểm có hiệu lực pháp lý và chữ ký của đại diện các bên tham gia.', length: 400 },
  ],
  'Đề cương': [
    { title: '1. Sự cần thiết & Căn cứ xây dựng đề cương', guide: 'Bối cảnh pháp lý, thực tiễn và tính cấp thiết cần thực hiện nhiệm vụ.', length: 600 },
    { title: '2. Mục tiêu tổng quát & Các chỉ tiêu cụ thể', guide: 'Đích đến cốt lõi và các chỉ số đo lường kết quả hoàn thành.', length: 600 },
    { title: '3. Đối tượng, phạm vi áp dụng & Thời gian thực hiện', guide: 'Giới hạn không gian, thời gian và nhóm đối tượng thụ hưởng chính.', length: 500 },
    { title: '4. Nội dung nhiệm vụ trọng tâm & Giải pháp chuyên môn', guide: 'Các nhóm công việc kỹ thuật cốt lõi và phương pháp triển khai.', length: 900 },
    { title: '5. Dự kiến sản phẩm đầu ra & Hiệu quả đạt được', guide: 'Danh mục tài liệu, sản phẩm cụ thể và tác động kinh tế - xã hội.', length: 700 },
    { title: '6. Dự toán kinh phí, nguồn lực & Tổ chức thực hiện', guide: 'Khái toán ngân sách, nhân sự tham gia và phân công hội đồng/ban chỉ đạo.', length: 600 },
  ],
  'Kế hoạch': [
    { title: '1. Căn cứ xây dựng kế hoạch & Yêu cầu chỉ đạo', guide: 'Các văn bản chỉ đạo cấp trên và mục đích yêu cầu của đợt công tác.', length: 500 },
    { title: '2. Mục tiêu, chỉ tiêu phấn đấu & Thời hạn hoàn thành', guide: 'Các mốc thời gian bắt buộc và chỉ tiêu định lượng cần đạt.', length: 600 },
    { title: '3. Nội dung công việc chi tiết & Phân kỳ giai đoạn', guide: 'Chia tách lộ trình theo từng pha: Chuẩn bị, Triển khai và Tổng kết.', length: 900 },
    { title: '4. Đơn vị chủ trì, đơn vị phối hợp & Phân công nhiệm vụ', guide: 'Xác định rõ vai trò đầu mối và cơ chế phối hợp liên đơn vị.', length: 700 },
    { title: '5. Dự trù ngân sách, trang thiết bị & Nguồn lực', guide: 'Nguồn vốn phân bổ, cơ sở vật chất và điều kiện bảo đảm.', length: 600 },
    { title: '6. Đánh giá rủi ro & Phương án dự phòng xử lý sự cố', guide: 'Dự báo nguy cơ chậm tiến độ, sự cố phát sinh và kịch bản ứng phó.', length: 600 },
  ],
  'Báo cáo': [
    { title: '1. Bối cảnh, mục tiêu & Tình hình triển khai chung', guide: 'Khái quát quá trình tổ chức triển khai trong chu kỳ vừa qua.', length: 500 },
    { title: '2. Kết quả đạt được & Số liệu thống kê chi tiết', guide: 'Báo cáo chi tiết số liệu thực tế so với mục tiêu và kế hoạch đề ra.', length: 900 },
    { title: '3. Tồn tại, hạn chế & Phân tích nguyên nhân', guide: 'Chỉ rõ các điểm chưa đạt, vướng mắc khách quan và chủ quan.', length: 700 },
    { title: '4. Bài học kinh nghiệm & Đánh giá hiệu quả thực tế', guide: 'Tổng kết bài học thực tiễn giúp cải tiến quy trình công tác.', length: 600 },
    { title: '5. Nhiệm vụ trọng tâm & Phương hướng giai đoạn tiếp theo', guide: 'Kế hoạch hành động và các chỉ tiêu cần tập trung cho kỳ tới.', length: 700 },
    { title: '6. Đề xuất, kiến nghị với các cấp có thẩm quyền', guide: 'Kiến nghị tháo gỡ chính sách, bổ sung nguồn lực và cơ chế khen thưởng.', length: 500 },
  ],
  'Quy trình SOP': [
    { title: '1. Mục đích, phạm vi áp dụng & Định nghĩa thuật ngữ', guide: 'Chuẩn hóa quy trình, giải thích các từ viết tắt và phạm vi áp dụng.', length: 500 },
    { title: '2. Trách nhiệm của các phòng ban & Cá nhân thực hiện', guide: 'Phân định quyền hạn và trách nhiệm thực thi của từng vị trí.', length: 600 },
    { title: '3. Lưu đồ quy trình (Workflow) & Các cổng kiểm soát', guide: 'Sơ đồ tuần tự các bước kèm điểm dừng phê duyệt bắt buộc.', length: 700 },
    { title: '4. Hướng dẫn chi tiết từng bước tác nghiệp chuẩn hóa', guide: 'Thao tác cụ thể: ai làm, làm gì, khi nào, bằng công cụ gì.', length: 900 },
    { title: '5. Biểu mẫu, hồ sơ kiểm soát chất lượng đi kèm', guide: 'Danh mục mẫu biểu, biên bản kiểm tra và quy định lưu trữ.', length: 500 },
    { title: '6. Biện pháp xử lý bất thường & Cải tiến liên tục', guide: 'Cách xử lý khi phát hiện sai lỗi và quy định cập nhật SOP định kỳ.', length: 600 },
  ],
  'Tờ trình': [
    { title: '1. Kính gửi & Căn cứ thẩm quyền xem xét quyết định', guide: 'Xác định đúng cơ quan có thẩm quyền phê duyệt và căn cứ pháp lý.', length: 400 },
    { title: '2. Sự cần thiết, bối cảnh & Lý do trình phê duyệt', guide: 'Lập luận thuyết phục vì sao cần ban hành hoặc cấp phép thời điểm này.', length: 700 },
    { title: '3. Nội dung đề xuất cụ thể & Các phương án lựa chọn', guide: 'Nêu rõ đề xuất cốt lõi, so sánh ưu - nhược điểm các phương án.', length: 900 },
    { title: '4. Đánh giá tác động kinh tế, xã hội & Tính khả thi', guide: 'Phân tích lợi ích - chi phí, tác động đến các bên liên quan.', length: 700 },
    { title: '5. Nguồn lực đề xuất, tiến độ thực hiện & Thời hạn trình', guide: 'Dự toán kinh phí cần duyệt và lộ trình triển khai sau khi phê duyệt.', length: 600 },
    { title: '6. Kiến nghị cấp có thẩm quyền xem xét, phê duyệt', guide: 'Lời đề nghị trang trọng kính mong cấp có thẩm quyền ký quyết định.', length: 400 },
  ],
  'Đề xuất dự án': [
    { title: '1. Tóm tắt dự án & Tuyên bố bài toán / Cơ hội', guide: 'Executive summary nêu bật khoảng trống thị trường hoặc vấn đề giải quyết.', length: 600 },
    { title: '2. Mục tiêu dự án, chỉ số KPI & Khung kết quả kỳ vọng', guide: 'Bộ chỉ số thành công SMART và kết quả đầu ra đo lường được.', length: 700 },
    { title: '3. Phương pháp luận & Mô hình kiến trúc giải pháp', guide: 'Cách tiếp cận giải quyết bài toán và kiến trúc công nghệ/nghiệp vụ.', length: 900 },
    { title: '4. Kế hoạch triển khai & Các mốc nghiệm thu (Milestones)', guide: 'Timeline công việc, mốc bàn giao sản phẩm và tiêu chí nghiệm thu.', length: 800 },
    { title: '5. Phân tích tài chính, ngân sách & Hiệu quả đầu tư (ROI)', guide: 'Bảng dự toán chi phí chi tiết và phân tích hiệu quả hoàn vốn/lợi ích.', length: 700 },
    { title: '6. Cơ cấu quản trị dự án & Ma trận trách nhiệm (RACI)', guide: 'Ban quản lý dự án, trách nhiệm tư vấn, thực hiện và phê duyệt.', length: 600 },
  ],
  'Thỏa thuận khung': [
    { title: '1. Thông tin pháp lý & Tư cách đại diện của các bên', guide: 'Tên pháp nhân, mã số thuế, địa chỉ trụ sở và người đại diện theo pháp luật.', length: 500 },
    { title: '2. Mục tiêu, nguyên tắc & Phạm vi quan hệ hợp tác', guide: 'Tôn chỉ hợp tác bình đẳng, cùng có lợi trên các lĩnh vực cam kết.', length: 600 },
    { title: '3. Quyền hạn, nghĩa vụ & Cam kết cụ thể của từng bên', guide: 'Phần việc cam kết thực hiện, nghĩa vụ tài chính và cung cấp tài nguyên.', length: 900 },
    { title: '4. Cơ chế trao đổi thông tin, bảo mật & Sở hữu trí tuệ', guide: 'Cam kết bảo mật dữ liệu kinh doanh và phân chia quyền sở hữu trí tuệ.', length: 700 },
    { title: '5. Giải quyết tranh chấp, bất khả kháng & Chấm dứt thỏa thuận', guide: 'Quy trình thương lượng hòa giải hoặc trọng tài kinh tế/tòa án.', length: 600 },
    { title: '6. Thời hạn hiệu lực, điều khoản sửa đổi & Chữ ký xác nhận', guide: 'Thời hạn hợp tác, điều kiện gia hạn và ký đóng dấu xác nhận.', length: 400 },
  ],
  'Thông báo / Công văn': [
    { title: '1. Cơ sở ban hành & Mục đích thông báo / Chỉ đạo', guide: 'Nêu rõ văn bản chỉ đạo của lãnh đạo hoặc căn cứ phát sinh thông báo.', length: 400 },
    { title: '2. Nội dung thông báo / Yêu cầu cụ thể cần triển khai', guide: 'Nội dung cốt lõi yêu cầu các cơ quan, đơn vị, cá nhân thực hiện.', length: 700 },
    { title: '3. Đối tượng áp dụng & Thời hạn phản hồi / Hoàn thành', guide: 'Phạm vi các phòng ban nhận thông báo và deadline gửi báo cáo/hồ sơ.', length: 500 },
    { title: '4. Hướng dẫn nghiệp vụ, biểu mẫu & Hồ sơ gửi kèm', guide: 'Đính kèm các biểu mẫu, hướng dẫn tải mẫu và quy cách nộp hồ sơ.', length: 600 },
    { title: '5. Trách nhiệm kiểm tra, đôn đốc & Tổ chức thực hiện', guide: 'Đơn vị chịu trách nhiệm theo dõi tiến độ và báo cáo lãnh đạo.', length: 400 },
  ],
  'Phiếu đánh giá / Khảo sát': [
    { title: '1. Thông tin đối tượng được đánh giá / khảo sát', guide: 'Thông tin cá nhân/tổ chức, đơn vị công tác và thời gian đánh giá.', length: 400 },
    { title: '2. Mục đích khảo sát & Hướng dẫn phương pháp cho điểm', guide: 'Quy định thang điểm đánh giá (1-5 sao, thang điểm 100 hoặc mức độ hài lòng).', length: 500 },
    { title: '3. Bộ tiêu chí đánh giá định lượng (Thang điểm chuẩn)', guide: 'Bảng tiêu chí theo các nhóm năng lực, chất lượng và tiến độ.', length: 900 },
    { title: '4. Nhận xét định tính, điểm mạnh nổi bật & Thành tựu', guide: 'Ghi nhận những đóng góp vượt trội và ưu điểm nổi bật.', length: 600 },
    { title: '5. Các hạn chế cần khắc phục & Đề xuất cải tiến', guide: 'Chỉ rõ các điểm cần bổ sung, đào tạo nâng cao hoặc hoàn thiện thêm.', length: 600 },
    { title: '6. Kết luận xếp loại chung & Chữ ký của thẩm định viên', guide: 'Tổng điểm quy đổi xếp loại và chữ ký xác nhận của người đánh giá.', length: 400 },
  ],
};

const DOMAIN_CONTEXTS: Record<CatalogDomain, { focus: string; keywords: string[] }> = {
  'Hành chính – Pháp lý': {
    focus: 'tuân thủ thủ tục hành chính công, chuẩn mực văn bản quy phạm và hồ sơ pháp lý',
    keywords: ['phap ly', 'hanh chinh', 'quyet dinh', 'cong van', 'luat', 'nghi dinh', 'thong tu', 'ho so'],
  },
  'Y tế – Cộng đồng': {
    focus: 'chăm sóc sức khỏe, y tế dự phòng, khám chữa bệnh, hiến tạng và bảo trợ cộng đồng',
    keywords: ['y te', 'suc khoe', 'benh vien', 'hien tang', 'ghep tang', 'cong dong', 'kham chua benh', 'duoc'],
  },
  'Giáo dục – Đại học': {
    focus: 'quản lý đào tạo học thuật, khảo thí, giảng dạy đại học và phát triển năng lực sinh viên',
    keywords: ['giao duc', 'dai hoc', 'giang vien', 'sinh vien', 'hoc tap', 'khoa hoc', 'chuong trinh', 'khao thi'],
  },
  'Nghiên cứu khoa học': {
    focus: 'nghiên cứu thực nghiệm, phương pháp luận học thuật, công bố tạp chí và bảo vệ đề tài',
    keywords: ['nghien cuu', 'khoa hoc', 'de tai', 'luan van', 'thuc nghiem', 'bao cao khoa hoc', 'hoc thuat'],
  },
  'Chuyển đổi số – CNTT': {
    focus: 'hiện đại hóa công nghệ, số hóa dữ liệu, an toàn an ninh mạng và tích hợp hệ thống phần mềm',
    keywords: ['cntt', 'chuyen doi so', 'cong nghe', 'phan mem', 'it', 'ha tang', 'du lieu', 'an toan mang'],
  },
  'Kinh doanh': {
    focus: 'phát triển thị trường, xúc tiến thương mại, tăng trưởng doanh số và tối ưu kênh phân phối',
    keywords: ['kinh doanh', 'doanh thu', 'thi truong', 'ban hang', 'hop dong', 'khach hang', 'loi nhuan'],
  },
  'Marketing – Truyền thông': {
    focus: 'chiến dịch quảng bá thương hiệu, truyền thông đa kênh, quan hệ công chúng và đo lường tiếp cận',
    keywords: ['marketing', 'truyen thong', 'thuong hieu', 'quang cao', 'pr', 'chien dich', 'mang xa hoi'],
  },
  'Nhân sự': {
    focus: 'tuyển dụng nhân tài, đào tạo nội bộ, đánh giá KPI nhân sự và xây dựng văn hóa doanh nghiệp',
    keywords: ['nhan su', 'tuyen dung', 'kpi', 'nhan vien', 'dao tao', 'tien luong', 'chinh sach'],
  },
  'Tài chính – Kế toán': {
    focus: 'quản trị dòng tiền, kiểm toán nội bộ, quyết toán ngân sách, báo cáo tài chính và tối ưu thuế',
    keywords: ['tai chinh', 'ke toan', 'ngan sach', 'dong tien', 'kiem toan', 'thue', 'chi phi', 'doanh thu'],
  },
  'Xây dựng – Kỹ thuật': {
    focus: 'quản lý thi công công trình, an toàn lao động, giám sát chất lượng và nghiệm thu bàn giao kỹ thuật',
    keywords: ['xay dung', 'ky thuat', 'cong trinh', 'thi cong', 'an toan', 'nghiem thu', 'ban ve'],
  },
  'Sản xuất – Vận hành': {
    focus: 'năng suất dây chuyền, kiểm soát chất lượng QA/QC, tiêu chuẩn Lean và giảm thiểu lãng phí',
    keywords: ['san xuat', 'van hanh', 'qa', 'qc', 'nha may', 'day chuyen', 'chat luong', 'bao tri'],
  },
  'Logistics': {
    focus: 'quản trị kho bãi, vận tải giao nhận hàng hóa, tối ưu chuỗi cung ứng và thủ tục hải quan',
    keywords: ['logistics', 'kho bai', 'van chuyen', 'chuoi cung ung', 'giao hang', 'hai quan', 'xuat nhap khau'],
  },
  'Nông nghiệp – Môi trường': {
    focus: 'canh tác công nghệ cao, bảo vệ sinh thái, xử lý chất thải và phát triển kinh tế tuần hoàn ESG',
    keywords: ['nong nghiep', 'moi truong', 'sinh thai', 'phat thai', 'esg', 'cay trong', 'ben vung', 'rac thai'],
  },
  'Du lịch – Khách sạn': {
    focus: 'dịch vụ lưu trú, trải nghiệm tour lữ hành, quản lý lễ tân và nâng tầm chất lượng dịch vụ khách hàng',
    keywords: ['du lich', 'khach san', 'lu hanh', 'tour', 'nghi duong', 'nha hang', 'dich vu'],
  },
  'Sự kiện – Hội thảo': {
    focus: 'lập kế hoạch sự kiện, kịch bản điều phối chương trình, lễ tân hậu cần và tổ chức hội nghị',
    keywords: ['su kien', 'hoi thao', 'hoi nghi', 'kich ban', 'to chuc', 'hau can', 'le tan'],
  },
  'Cộng đồng – Thiện nguyện': {
    focus: 'hoạt động nhân đạo xã hội, cứu trợ thiện nguyện, gắn kết tình nguyện viên và minh bạch đóng góp',
    keywords: ['thien nguyen', 'cong dong', 'tu thien', 'nhan dao', 'tinh nguyen', 'ung ho', 'tai tro'],
  },
  'Pháp chế – Tuân thủ': {
    focus: 'thẩm tra hợp đồng, phòng ngừa rủi ro pháp lý, kiểm soát nội bộ và tuân thủ quy chuẩn ngành',
    keywords: ['phap che', 'tuan thu', 'hop dong', 'rui ro', 'quy che', 'thanh tra', 'phap ly'],
  },
  'Mua sắm – Đấu thầu': {
    focus: 'lập hồ sơ mời thầu, thẩm định giá chào, đánh giá nhà cung ứng và ký kết hợp đồng mua sắm',
    keywords: ['mua sam', 'dau thau', 'nha cung cap', 'bao gia', 'goi thau', 'hop dong', 'vat tu'],
  },
  'Bất động sản': {
    focus: 'phát triển quỹ đất, pháp lý dự án bất động sản, giao dịch chuyển nhượng và quản lý tòa nhà',
    keywords: ['bat dong san', 'nha dat', 'du an', 'toa nha', 'chuyen nhuong', 'dia oc', 'can ho'],
  },
  'Chăm sóc khách hàng': {
    focus: 'tiếp nhận phản hồi, xử lý khiếu nại, nâng cao chỉ số hài lòng CSAT/NPS và chăm sóc khách hàng VIP',
    keywords: ['cskh', 'cham soc khach hang', 'khieu nai', 'csat', 'nps', 'tong dai', 'phan hoi'],
  },
};

const STYLE_PROFILES: Record<CatalogStyle, { tag: string; descSuffix: string; lengthFactor: number }> = {
  'Hành chính chuẩn': {
    tag: 'Chuẩn thể thức Nghị định 30/2020',
    descSuffix: 'Được biên soạn theo thể thức văn bản hành chính quy chuẩn, văn phong trang trọng, chuẩn mực pháp lý.',
    lengthFactor: 1.0,
  },
  'Học thuật': {
    tag: 'Phương pháp luận & Trích dẫn',
    descSuffix: 'Thiết kế theo chuẩn học thuật với cơ sở lý luận, phương pháp nghiên cứu thực chứng và chuẩn trích dẫn nghiêm ngặt.',
    lengthFactor: 1.25,
  },
  'Doanh nghiệp gọn': {
    tag: 'Executive Brief & Tinh gọn',
    descSuffix: 'Cấu trúc cô đọng theo phong cách doanh nghiệp hiện đại, tập trung vào hành động cốt lõi và số liệu ra quyết định.',
    lengthFactor: 0.8,
  },
  'Chuyên sâu có bảng': {
    tag: 'Bảng biểu & Ma trận dữ liệu',
    descSuffix: 'Tích hợp các khung bảng biểu, ma trận chỉ số định lượng, ma trận trách nhiệm RACI và bảng đối chiếu chi tiết.',
    lengthFactor: 1.15,
  },
  'Cộng đồng dễ hiểu': {
    tag: 'Ngôn ngữ bình dân & Trực quan',
    descSuffix: 'Diễn đạt bằng ngôn từ bình dân, minh bạch, dễ tiếp thu cho đại chúng và quần chúng nhân dân.',
    lengthFactor: 0.9,
  },
  'Song ngữ Việt – Anh': {
    tag: 'Bilingual Vietnamese – English',
    descSuffix: 'Trình bày song ngữ Việt – Anh chuẩn mực, sẵn sàng cho các dự án hợp tác quốc tế và doanh nghiệp đa quốc gia.',
    lengthFactor: 1.2,
  },
};

const DISALLOWED_GOV_DOC_REGEX =
  /\b(cccd|cmnd|can cuoc cong dan|chung minh nhan dan|ho chieu|passport|giay phep lai xe|bang lai xe|giay khai sinh|dang ky ket hon|giay chung tu|so ho khau|so do|giay chung nhan quyen su dung dat|quoc huy)\b/i;

export function isAllowedTemplateTitle(title?: string): boolean {
  if (!title) return true;
  return !DISALLOWED_GOV_DOC_REGEX.test(stripDiacritics(title));
}

// Singleton cache for the 400 specialized templates (20 domains × 20 distinct templates)
let cachedCatalog: CatalogTemplate[] | null = null;

export function generateTemplateCatalog(): CatalogTemplate[] {
  if (cachedCatalog) return cachedCatalog;

  const catalog: CatalogTemplate[] = [];
  const domainCount = CATALOG_DOMAINS.length; // 20
  const variantsPerDomain = 20;

  // Interleave across variants and domains so Page 1 (12 cards) showcases
  // admin_vn, medical_rx, edu_cover, and diverse business templates immediately.
  for (let v = 0; v < variantsPerDomain; v++) {
    for (let dIdx = 0; dIdx < domainCount; dIdx++) {
      const domain = CATALOG_DOMAINS[dIdx];
      const domainCtx = DOMAIN_CONTEXTS[domain];
      const items = DOMAIN_20_TEMPLATES[domain] || [];
      const item = items[v];
      if (!item) continue;

      const id = `tpl-${dIdx}-v${v}`;
      const styleProfile = STYLE_PROFILES[item.style];
      const baseDocSections = DOC_TYPE_SECTIONS[item.docType];

      const sections: SuggestedTemplateSection[] = item.sectionTitles.map((secTitle, secIdx) => {
        const refGuide = baseDocSections[secIdx]?.guide || `Ghi rõ thông tin cho mục "${secTitle}".`;
        const refLen = baseDocSections[secIdx]?.length || 550;
        return {
          id: `${id}-sec-${secIdx + 1}`,
          order: secIdx + 1,
          title: `${secIdx + 1}. ${secTitle}`,
          promptGuide: refGuide,
          isRequired: secIdx < 3,
          suggestedMaxLength: Math.round(refLen * styleProfile.lengthFactor),
        };
      });

      const archetypeTag =
        item.archetype === 'admin_vn'
          ? 'Khuôn hành chính VN'
          : item.archetype === 'medical_rx'
            ? 'Khuôn y tế chuẩn'
            : 'Khuôn học thuật / giáo trình';

      catalog.push({
        id,
        name: item.title,
        domain,
        docType: item.docType,
        style: item.style,
        archetype: item.archetype,
        layoutVariant: v,
        englishTitle: item.englishTitle,
        description: `${item.note} (${domainCtx.focus})`,
        tags: [domain, item.docType, item.style, archetypeTag],
        sections,
        isWeb: false,
      });
    }
  }

  cachedCatalog = catalog;
  return catalog;
}

export interface SearchCatalogOptions {
  domain?: string;
  docType?: string;
  style?: string;
  keyword?: string;
  topic?: string;
}

/**
 * Lọc sạch mọi chuỗi kỹ thuật như "=== NGUỒN: ... ===", Markdown,
 * các tiền tố câu lệnh "Tạo 1 cái...", v.v.
 */
export function cleanTechnicalPrefixes(rawText?: string): string {
  if (!rawText) return '';
  let clean = rawText;

  // Xóa mọi khối định danh hệ thống dạng === NGUỒN: ... === hoặc === ... ===
  clean = clean.replace(/===[^=\n]*?===/gi, ' ');
  clean = clean.replace(/===[\s\S]*?===/g, ' ');

  // Xóa tiền tố markdown và dấu phân cách đặc biệt
  clean = clean.replace(/[#*_`>~]/g, '');

  // Lấy dòng có nội dung thực tế đầu tiên
  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('==='));
  clean = lines[0] || '';

  // Xóa các câu lệnh khẩu ngữ mở đầu
  clean = clean
    .replace(
      /^(hay\s+|vui\s+long\s+|xin\s+|giup\s+toi\s+|toi\s+muon\s+|ban\s+hay\s+)?(tạo|soạn\s+thảo|soạn|viết|lập|xây\s+dựng|làm|thiết\s+kế)(\s+giúp|\s+cho|\s+hộ)?(\s+tôi|\s+mình|\s+em|\s+anh|\s+chị)?(\s+\d+|\s+một)?(\s+cái|\s+bản|\s+mẫu|\s+tài\s+liệu|\s+văn\s+bản)?(\s+về|\s+việc|\s+cho)?\s+/i,
      ''
    )
    .trim();

  // Xóa tiền tố "một cái về việc ..." nếu còn sót
  clean = clean.replace(/^(1|một)?\s*(cái|bản|mẫu)?\s*(về\s+việc|về)\s+/i, '').trim();

  // Chuẩn hóa khoảng trắng
  clean = clean.replace(/\s+/g, ' ').trim();

  // Cắt ngắn nếu quá dài
  if (clean.length > 90) {
    clean = clean.slice(0, 90).replace(/\s+\S*$/, '') + '...';
  }

  // Viết hoa chữ cái đầu tiên
  if (clean.length > 0) {
    clean = clean.charAt(0).toUpperCase() + clean.slice(1);
  }

  return clean;
}

const VIETNAMESE_STOPWORDS = new Set([
  'tao',
  'cho',
  'toi',
  'minh',
  'em',
  'anh',
  'chi',
  'mot',
  'cai',
  'chiec',
  've',
  'viec',
  'cua',
  'giup',
  'lam',
  'viet',
  'soan',
  'thao',
  'lap',
  'xay',
  'dung',
  'ban',
  'mau',
  'tai',
  'lieu',
  'van',
  'hay',
  'vui',
  'long',
  'xin',
  'can',
  'muon',
  'duoc',
  'voi',
  'trong',
  'cac',
  'nhung',
  'nay',
  'do',
  'khi',
  'neu',
  'hoac',
  'va',
  'la',
  'co',
  'khong',
  'nhu',
  'the',
  'nao',
  'de',
  'den',
  'tu',
  'tai',
  'theo',
  'tren',
  'duoi',
  'mot',
  'hai',
  'ba',
  'bon',
  'nam',
  'sau',
  'mot',
  'rat',
  'nhe',
  'nha',
  'di',
  'ra',
  'vao',
  'ho',
  'noi',
  'gom',
  'chuan',
]);

export function extractQueryTokens(rawText: string): string[] {
  if (!rawText) return [];
  const cleaned = cleanTechnicalPrefixes(rawText);
  const stripped = stripDiacritics(`${cleaned} ${rawText.replace(/===[^=\n]*?===/gi, ' ')}`);
  const words = stripped
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !/^\d+$/.test(w) && !VIETNAMESE_STOPWORDS.has(w));
  return Array.from(new Set(words));
}

const DOC_TYPE_PATTERNS: Array<{ docType: CatalogDocType; patterns: string[] }> = [
  { docType: 'Biên bản', patterns: ['bien ban', 'bb '] },
  { docType: 'Đề cương', patterns: ['de cuong'] },
  { docType: 'Kế hoạch', patterns: ['ke hoach'] },
  { docType: 'Báo cáo', patterns: ['bao cao', 'tong ket'] },
  { docType: 'Quy trình SOP', patterns: ['quy trinh', 'sop', 'huong dan thao tac'] },
  { docType: 'Tờ trình', patterns: ['to trinh'] },
  { docType: 'Đề xuất dự án', patterns: ['de xuat du an', 'de xuat', 'proposal'] },
  { docType: 'Thỏa thuận khung', patterns: ['thoa thuan khung', 'thoa thuan', 'hop dong', 'bien ban ghi nho', 'mou'] },
  { docType: 'Thông báo / Công văn', patterns: ['thong bao', 'cong van', 'quyet dinh', 'chi thi'] },
  { docType: 'Phiếu đánh giá / Khảo sát', patterns: ['phieu danh gia', 'khao sat', 'bang hoi', 'phieu khao sat', 'danh gia'] },
];

export function detectDocTypeFromText(rawText: string): CatalogDocType | null {
  if (!rawText) return null;
  const cleaned = stripDiacritics(rawText.replace(/===[^=\n]*?===/gi, ' '));
  if (!cleaned) return null;
  for (const entry of DOC_TYPE_PATTERNS) {
    for (const pattern of entry.patterns) {
      if (cleaned.includes(pattern)) {
        return entry.docType;
      }
    }
  }
  return null;
}

export function extractTopicContext(topicText?: string): string {
  return cleanTechnicalPrefixes(topicText);
}

/**
 * Tách và chuẩn hóa tên hiển thị trên trang bìa A4:
 * Trả về { docType, mainTitle, style }
 */
export function parseCoverTitleParts(
  templateName: string,
  fallbackDocType = 'VĂN BẢN',
  fallbackStyle = 'Hành chính chuẩn'
): {
  docType: string;
  mainTitle: string;
  style: string;
} {
  let name = cleanTechnicalPrefixes(templateName);

  // Lấy style trong ngoặc đơn cuối cùng nếu có: ví dụ "... (Hành chính chuẩn)"
  let style = fallbackStyle;
  const styleMatch = name.match(/\(([^)]+)\)$/);
  if (styleMatch) {
    style = styleMatch[1].trim();
    name = name.replace(/\(([^)]+)\)$/, '').trim();
  }

  // Tách loại văn bản nếu có tiền tố dạng "Biên bản: ..." hoặc "Kế hoạch: ..."
  let docType = fallbackDocType;
  let mainTitle = name;

  const colonMatch = name.match(/^([^:]+):\s*(.+)$/);
  if (colonMatch) {
    docType = colonMatch[1].trim();
    mainTitle = colonMatch[2].trim();
  } else {
    // Thử tách theo từ đầu tiên nếu là loại văn bản quen thuộc
    const knownTypes = [
      'Biên bản',
      'Đề cương',
      'Kế hoạch',
      'Báo cáo',
      'Quy trình SOP',
      'Tờ trình',
      'Đề xuất dự án',
      'Thỏa thuận khung',
      'Thông báo / Công văn',
      'Phiếu đánh giá / Khảo sát',
    ];
    for (const kt of knownTypes) {
      if (name.toLowerCase().startsWith(kt.toLowerCase())) {
        docType = kt;
        mainTitle = name.slice(kt.length).replace(/^[\s–—:-]+/, '').trim() || kt;
        break;
      }
    }
  }

  return {
    docType: docType.toUpperCase(),
    mainTitle: mainTitle.toUpperCase(),
    style,
  };
}

function stripDocTypeLead(topicText: string, docType: string): string {
  const cleaned = cleanTechnicalPrefixes(topicText);
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();
  const docTypeTokens = [
    docType.toLowerCase(),
    'biên bản',
    'đề cương',
    'kế hoạch',
    'báo cáo',
    'quy trình sop',
    'quy trình',
    'tờ trình',
    'đề xuất dự án',
    'đề xuất',
    'thỏa thuận khung',
    'thỏa thuận',
    'thông báo',
    'công văn',
    'phiếu đánh giá',
    'khảo sát',
  ];
  let result = cleaned;
  for (const prefix of docTypeTokens) {
    if (lower.startsWith(prefix + ' ')) {
      result = cleaned.slice(prefix.length).replace(/^[\s–—:-]+(về\s+việc|về|cho)?\s*/i, '').trim();
      break;
    }
  }
  result = result.replace(/^(về\s+việc|về)\s+/i, '').trim();
  if (result.length > 0) {
    result = result.charAt(0).toUpperCase() + result.slice(1);
  }
  return result || cleaned;
}

export function searchCatalog(
  allTemplates: CatalogTemplate[],
  options: SearchCatalogOptions
): CatalogTemplate[] {
  const { domain, docType, style, keyword, topic } = options;

  const normalizedDomain = domain && domain !== 'ALL' && domain !== 'Tất cả' ? domain : null;
  const normalizedDocType = docType && docType !== 'ALL' && docType !== 'Tất cả' ? docType : null;
  const normalizedStyle = style && style !== 'ALL' && style !== 'Tất cả' ? style : null;

  const rawKeyword = (keyword || '').trim();
  const cleanKeyword = rawKeyword ? stripDiacritics(rawKeyword) : '';
  const cleanTopic = topic ? stripDiacritics(topic) : '';
  const hasActiveFilter = Boolean(
    normalizedDomain || normalizedDocType || normalizedStyle || cleanKeyword
  );

  // Filter strictly across all 1,200 templates (and drop any disallowed government ID/civil registry titles)
  const filtered = allTemplates.filter((tmpl) => {
    if (!isAllowedTemplateTitle(tmpl.name)) return false;

    if (normalizedDomain) {
      const normDomStripped = stripDiacritics(normalizedDomain);
      const domStripped = stripDiacritics(tmpl.domain);
      const tagMatched =
        Array.isArray(tmpl.tags) &&
        tmpl.tags.some((t: string) => stripDiacritics(t).includes(normDomStripped));
      if (tmpl.domain !== normalizedDomain && !domStripped.includes(normDomStripped) && !tagMatched) {
        return false;
      }
    }
    if (normalizedDocType) {
      const normTypeStripped = stripDiacritics(normalizedDocType);
      const typeStripped = stripDiacritics(tmpl.docType);
      if (tmpl.docType !== normalizedDocType && !typeStripped.includes(normTypeStripped)) {
        return false;
      }
    }
    if (normalizedStyle) {
      const normStyleStripped = stripDiacritics(normalizedStyle);
      const styleStripped = stripDiacritics(tmpl.style);
      if (tmpl.style !== normalizedStyle && !styleStripped.includes(normStyleStripped)) {
        return false;
      }
    }
    return true;
  });

  // Khi ô tìm kiếm trống và chưa chọn tag/dropdown: giữ nguyên đủ 1.200 mẫu theo thứ tự xen kẽ
  if (!hasActiveFilter) {
    return filtered;
  }

  const queryTokens = extractQueryTokens(rawKeyword || topic || '');
  const detectedDocType =
    detectDocTypeFromText(rawKeyword) ||
    (normalizedDocType ? (normalizedDocType as CatalogDocType) : null);

  return filtered
    .map((tmpl, originalIndex) => {
      let score = 0;
      const strippedName = stripDiacritics(tmpl.name);
      const strippedDomain = stripDiacritics(tmpl.domain);
      const strippedDocType = stripDiacritics(tmpl.docType);
      const strippedStyle = stripDiacritics(tmpl.style);
      const strippedDesc = stripDiacritics(tmpl.description);
      const strippedSections = stripDiacritics(
        (tmpl.sections || []).map((s) => `${s.title} ${s.promptGuide || ''}`).join(' ')
      );

      // +100 điểm khi khớp docType nhận diện từ từ khóa hoặc bộ lọc
      if (detectedDocType && tmpl.docType === detectedDocType) {
        score += 100;
      }

      if (cleanKeyword) {
        if (strippedName.includes(cleanKeyword)) score += 60;
        if (strippedDomain.includes(cleanKeyword)) score += 45;
        if (strippedDocType.includes(cleanKeyword)) score += 40;
        if (strippedSections.includes(cleanKeyword)) score += 40;
        if (strippedDesc.includes(cleanKeyword)) score += 20;
      }

      // +40 điểm mỗi từ khóa có nghĩa khớp domain / title / sections
      for (const token of queryTokens) {
        if (
          strippedDomain.includes(token) ||
          strippedName.includes(token) ||
          strippedSections.includes(token)
        ) {
          score += 40;
        } else if (strippedDesc.includes(token) || strippedStyle.includes(token)) {
          score += 10;
        }
      }

      const domainCtx = DOMAIN_CONTEXTS[tmpl.domain];
      if (domainCtx && (cleanKeyword || cleanTopic)) {
        for (const kw of domainCtx.keywords) {
          if (cleanKeyword && cleanKeyword.includes(kw)) {
            score += 35;
          } else if (cleanTopic && cleanTopic.includes(kw)) {
            score += 15;
          }
        }
      }

      return {
        tmpl: { ...tmpl, score },
        originalIndex,
      };
    })
    .filter((entry) => {
      if (!cleanKeyword) return true;
      return (entry.tmpl.score || 0) > 0;
    })
    .sort((a, b) => {
      const diff = (b.tmpl.score || 0) - (a.tmpl.score || 0);
      if (diff !== 0) return diff;
      // Preserve interleaved diversity when scores tie
      return a.originalIndex - b.originalIndex;
    })
    .map((entry) => entry.tmpl);
}


