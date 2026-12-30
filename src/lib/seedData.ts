export interface DefaultTemplateSectionSeed {
  id: string;
  order: number;
  title: string;
  promptGuide: string;
  isRequired: boolean;
  suggestedMaxLength: number;
}

export const DEFAULT_TEMPLATE_ID = 'tmpl_du_an_chuyen_doi_so';

export const DEFAULT_TEMPLATE_META = {
  id: DEFAULT_TEMPLATE_ID,
  name: 'Đề cương Dự án Chuyển đổi số',
  description:
    'Mẫu chuẩn doanh nghiệp gồm 6 mục cố định dùng cho phê duyệt đầu tư, khởi động dự án CNTT và báo cáo ban điều hành.',
  category: 'Dự án CNTT',
  status: 'active' as const,
  version: 1,
};

export const DEFAULT_TEMPLATE_SECTIONS: DefaultTemplateSectionSeed[] = [
  {
    id: 'sec_01_tong_quan',
    order: 1,
    title: 'Tổng quan dự án',
    promptGuide:
      'Tóm tắt bối cảnh nghiệp vụ, vấn đề tồn tại, đơn vị chủ trì và lý do cần triển khai dự án.',
    isRequired: true,
    suggestedMaxLength: 800,
  },
  {
    id: 'sec_02_muc_tieu_kpi',
    order: 2,
    title: 'Mục tiêu & KPI',
    promptGuide:
      'Liệt kê mục tiêu định tính và các chỉ số đo lường KPI định lượng (chỉ lấy con số có trong tài liệu nguồn).',
    isRequired: true,
    suggestedMaxLength: 700,
  },
  {
    id: 'sec_03_pham_vi',
    order: 3,
    title: 'Phạm vi công việc',
    promptGuide:
      'Mô tả rõ các hạng mục trong phạm vi (In-scope), ngoài phạm vi (Out-of-scope), hệ thống tích hợp và sản phẩm bàn giao.',
    isRequired: true,
    suggestedMaxLength: 900,
  },
  {
    id: 'sec_04_lo_trinh',
    order: 4,
    title: 'Lộ trình triển khai',
    promptGuide:
      'Trình bày các giai đoạn, mốc thời gian, ngày bắt đầu/kết thúc và đầu ra nghiệm thu của từng giai đoạn.',
    isRequired: true,
    suggestedMaxLength: 800,
  },
  {
    id: 'sec_05_ngan_sach',
    order: 5,
    title: 'Ngân sách dự kiến',
    promptGuide:
      'Trích xuất chính xác tổng mức đầu tư, cơ cấu chi phí (bản quyền, triển khai, hạ tầng, vận hành). Nếu nguồn thiếu, đánh dấu cần bổ sung.',
    isRequired: true,
    suggestedMaxLength: 600,
  },
  {
    id: 'sec_06_rui_ro',
    order: 6,
    title: 'Quản trị rủi ro',
    promptGuide:
      'Nêu các rủi ro kỹ thuật, vận hành, bảo mật, tiến độ và biện pháp giảm thiểu kèm đầu mối phụ trách nếu có.',
    isRequired: false,
    suggestedMaxLength: 700,
  },
];

export const DEFAULT_LLM_CONFIGS = [
  {
    id: 'cfg_gemini_flash_lite',
    provider: 'gemini' as const,
    displayName: 'Google Gemini 3.5 Flash Lite (Mặc định)',
    modelName: 'gemini-3.5-flash-lite',
    endpointUrl: '',
    isEnabled: true,
    isDefault: true,
  },
  {
    id: 'cfg_gemini_helium',
    provider: 'gemini' as const,
    displayName: 'Google Gemini Helium',
    modelName: 'gemini-helium',
    endpointUrl: '',
    isEnabled: true,
    isDefault: false,
  },
  {
    id: 'cfg_openai',
    provider: 'openai' as const,
    displayName: 'OpenAI GPT-4o Mini',
    modelName: 'gpt-4o-mini',
    endpointUrl: 'https://api.openai.com/v1',
    isEnabled: false,
    isDefault: false,
  },
  {
    id: 'cfg_anthropic',
    provider: 'anthropic' as const,
    displayName: 'Anthropic Claude 3.5 Sonnet',
    modelName: 'claude-3-5-sonnet-latest',
    endpointUrl: 'https://api.anthropic.com',
    isEnabled: false,
    isDefault: false,
  },
];

export const SAMPLE_MEETING_NOTES = `[Biên bản họp khởi động dự án số hóa quy trình phê duyệt hợp đồng]
Ngày họp: 15/11/2026
Chủ trì: Trần Minh Quang (Giám đốc Vận hành)
Thành phần: Khối Công nghệ Thông tin, Phòng Pháp chế, Khối Tài chính - Kế toán.

1. Bối cảnh và vấn đề hiện tại:
Hiện nay quy trình trình ký và lưu trữ hợp đồng mua sắm tại tổng công ty vẫn thực hiện qua email và hồ sơ giấy. Thời gian phê duyệt trung bình mất 7 ngày làm việc, thường xuyên thất lạc phụ lục và khó tra cứu lịch sử chỉnh sửa khi kiểm toán nội bộ yêu cầu.

2. Mục tiêu đề xuất:
Xây dựng cổng quản lý và phê duyệt hợp đồng tập trung trên nền tảng web. Mục tiêu KPI dự kiến trong quý 2/2027: rút ngắn thời gian duyệt hợp đồng từ 7 ngày xuống còn tối đa 48 giờ làm việc; 100% hợp đồng trên 50 triệu đồng được số hóa và lưu dấu vết kiểm toán đầy đủ.

3. Phạm vi công việc đã thống nhất:
- Trong phạm vi: module tạo hồ sơ theo mẫu chuẩn, luồng phê duyệt 3 cấp (Trưởng bộ phận -> Pháp chế -> Ban Giám đốc), tích hợp đăng nhập một lần (SSO) nội bộ và lưu trữ tập trung có phân quyền.
- Ngoài phạm vi giai đoạn 1: chưa tích hợp trực tiếp chữ ký số USB Token bên thứ ba và chưa kết nối phần mềm ERP kế toán.

4. Lộ trình sơ bộ:
- Giai đoạn 1 (01/12/2026 – 15/01/2027): Khảo sát chi tiết nghiệp vụ, chốt biểu mẫu hợp đồng và thiết kế giao diện.
- Giai đoạn 2 (16/01/2027 – 15/03/2027): Phát triển hệ thống, kiểm thử bảo mật và chạy thử nghiệm với Phòng Pháp chế.
- Giai đoạn 3 (16/03/2027 – 31/03/2027): Đào tạo nhân sự và vận hành chính thức toàn công ty.

5. Ngân sách:
Khối Tài chính chưa chốt con số ngân sách chi tiết; cần phòng Mua sắm gửi báo giá hạ tầng đám mây và nhân công trước ngày 25/11/2026.

6. Ghi nhận rủi ro ban đầu:
- Rủi ro nhân sự các phòng ban ngại thay đổi thói quen dùng email truyền thống -> Giải pháp: tổ chức 2 buổi đào tạo thực hành và ban hành quy định bắt buộc từ 01/04/2027.
- Rủi ro bảo mật tài liệu hợp đồng mật -> Yêu cầu phân quyền chặt theo vai trò và ghi nhật ký truy cập không thể chỉnh sửa.`;

export interface DemoDocumentSeed {
  id: string;
  docCode: string;
  title: string;
  status: 'draft' | 'review' | 'approved' | 'archived';
  sourceType: 'text' | 'docx' | 'pdf' | 'txt' | 'multi';
  sourceFileName: string;
  sourceFiles: string[];
  sourceExcerpt: string;
  modelUsed: string;
  currentVersion: number;
  reviewRequestedAt?: string;
  approvedAt?: string;
  approvedByName?: string;
  totalTokens: number;
  processingMs: number;
  sections: Array<{
    id: string;
    order: number;
    title: string;
    status: 'filled' | 'missing' | 'edited';
    content: string;
    missingHint: string;
    missingQuestions: string[];
    isRequired: boolean;
    suggestedMaxLength: number;
    citations: Array<{
      sentence: string;
      source_excerpt: string;
      source_location: string;
      source_label: string;
    }>;
  }>;
}

export const DEMO_DOCUMENTS_SEED: DemoDocumentSeed[] = [
  {
    id: 'doc_demo_01_clm',
    docCode: 'DF-2026-001',
    title: 'Đề cương Hệ thống Quản lý Hợp đồng Tập trung',
    status: 'approved',
    sourceType: 'multi',
    sourceFileName: 'Bien_ban_khoi_dong_CLM.docx, Bao_gia_ha_tang.pdf',
    sourceFiles: ['Bien_ban_khoi_dong_CLM.docx', 'Bao_gia_ha_tang.pdf'],
    sourceExcerpt: `=== NGUỒN: Bien_ban_khoi_dong_CLM.docx ===
[Đoạn 1] Hiện nay quy trình trình ký và lưu trữ hợp đồng mua sắm tại tổng công ty vẫn thực hiện qua email và hồ sơ giấy, thời gian duyệt trung bình 7 ngày làm việc và khó tra cứu khi kiểm toán.
[Đoạn 2] Mục tiêu quý 2/2027: rút ngắn thời gian duyệt hợp đồng xuống còn tối đa 48 giờ làm việc; 100% hợp đồng trên 50 triệu đồng được số hóa và lưu dấu vết kiểm toán.
[Đoạn 3] Phạm vi giai đoạn 1 gồm mô-đun tạo hồ sơ theo mẫu chuẩn, luồng phê duyệt 3 cấp (Trưởng bộ phận, Pháp chế, Ban Giám đốc) và đăng nhập một lần nội bộ. Chưa tích hợp chữ ký số USB Token và ERP kế toán.
[Đoạn 4] Lộ trình: Giai đoạn 1 khảo sát (01/12/2026 – 15/01/2027); Giai đoạn 2 phát triển và kiểm thử bảo mật (16/01/2027 – 15/03/2027); Giai đoạn 3 đào tạo và vận hành toàn công ty (16/03/2027 – 31/03/2027).
[Đoạn 5] Rủi ro nhân sự ngại đổi thói quen email sẽ được xử lý bằng 2 buổi đào tạo thực hành và quy định bắt buộc từ 01/04/2027.

=== NGUỒN: Bao_gia_ha_tang.pdf ===
[Trang 1] Tổng dự toán giai đoạn 1 là 1,45 tỷ đồng, bao gồm: chi phí phát triển phần mềm 850 triệu đồng, hạ tầng đám mây năm đầu 320 triệu đồng, kiểm thử bảo mật 150 triệu đồng và dự phòng 130 triệu đồng.`,
    modelUsed: 'gemini-helium',
    currentVersion: 3,
    reviewRequestedAt: '2026-12-20T02:00:00.000Z',
    approvedAt: '2026-12-20T20:00:00.000Z',
    approvedByName: 'Nguyễn Hoàng Nam (Giám đốc CNTT)',
    totalTokens: 2840,
    processingMs: 3250,
    sections: [
      {
        id: 'sec_01_tong_quan',
        order: 1,
        title: 'Tổng quan dự án',
        status: 'filled',
        content:
          'Dự án xây dựng hệ thống quản lý hợp đồng tập trung nhằm thay thế quy trình trình ký qua email và hồ sơ giấy hiện hành. Hiện tại mỗi hợp đồng mua sắm mất trung bình 7 ngày làm việc để phê duyệt và gây khó khăn khi truy xuất phục vụ kiểm toán nội bộ.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [
          {
            sentence: 'Hiện tại mỗi hợp đồng mua sắm mất trung bình 7 ngày làm việc để phê duyệt và gây khó khăn khi truy xuất phục vụ kiểm toán nội bộ.',
            source_excerpt: 'thời gian duyệt trung bình 7 ngày làm việc và khó tra cứu khi kiểm toán.',
            source_location: 'Đoạn 1',
            source_label: 'Bien_ban_khoi_dong_CLM.docx',
          },
        ],
      },
      {
        id: 'sec_02_muc_tieu_kpi',
        order: 2,
        title: 'Mục tiêu & KPI',
        status: 'filled',
        content:
          '- Rút ngắn thời gian phê duyệt hợp đồng từ 7 ngày xuống tối đa 48 giờ làm việc trong quý 2/2027.\n- Số hóa 100% hợp đồng có giá trị trên 50 triệu đồng kèm dấu vết kiểm toán đầy đủ.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 700,
        citations: [
          {
            sentence: 'Rút ngắn thời gian phê duyệt hợp đồng từ 7 ngày xuống tối đa 48 giờ làm việc trong quý 2/2027.',
            source_excerpt: 'rút ngắn thời gian duyệt hợp đồng xuống còn tối đa 48 giờ làm việc',
            source_location: 'Đoạn 2',
            source_label: 'Bien_ban_khoi_dong_CLM.docx',
          },
          {
            sentence: 'Số hóa 100% hợp đồng có giá trị trên 50 triệu đồng kèm dấu vết kiểm toán đầy đủ.',
            source_excerpt: '100% hợp đồng trên 50 triệu đồng được số hóa và lưu dấu vết kiểm toán.',
            source_location: 'Đoạn 2',
            source_label: 'Bien_ban_khoi_dong_CLM.docx',
          },
        ],
      },
      {
        id: 'sec_03_pham_vi',
        order: 3,
        title: 'Phạm vi công việc',
        status: 'filled',
        content:
          '- Trong phạm vi: mô-đun tạo hồ sơ theo mẫu chuẩn, luồng phê duyệt 3 cấp (Trưởng bộ phận, Pháp chế, Ban Giám đốc) và tích hợp đăng nhập một lần nội bộ.\n- Ngoài phạm vi giai đoạn 1: chưa tích hợp chữ ký số USB Token và hệ thống ERP kế toán.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 900,
        citations: [
          {
            sentence: 'Trong phạm vi: mô-đun tạo hồ sơ theo mẫu chuẩn, luồng phê duyệt 3 cấp và tích hợp đăng nhập một lần nội bộ.',
            source_excerpt: 'Phạm vi giai đoạn 1 gồm mô-đun tạo hồ sơ theo mẫu chuẩn, luồng phê duyệt 3 cấp (Trưởng bộ phận, Pháp chế, Ban Giám đốc) và đăng nhập một lần nội bộ.',
            source_location: 'Đoạn 3',
            source_label: 'Bien_ban_khoi_dong_CLM.docx',
          },
        ],
      },
      {
        id: 'sec_04_lo_trinh',
        order: 4,
        title: 'Lộ trình triển khai',
        status: 'filled',
        content:
          '- Giai đoạn 1 (01/12/2026 – 15/01/2027): Khảo sát nghiệp vụ chi tiết.\n- Giai đoạn 2 (16/01/2027 – 15/03/2027): Phát triển hệ thống và kiểm thử bảo mật.\n- Giai đoạn 3 (16/03/2027 – 31/03/2027): Đào tạo người dùng và vận hành toàn công ty.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [
          {
            sentence: 'Giai đoạn 1 khảo sát (01/12/2026 – 15/01/2027); Giai đoạn 2 phát triển và kiểm thử; Giai đoạn 3 vận hành chính thức.',
            source_excerpt: 'Giai đoạn 1 khảo sát (01/12/2026 – 15/01/2027); Giai đoạn 2 phát triển và kiểm thử bảo mật (16/01/2027 – 15/03/2027); Giai đoạn 3 đào tạo và vận hành toàn công ty (16/03/2027 – 31/03/2027).',
            source_location: 'Đoạn 4',
            source_label: 'Bien_ban_khoi_dong_CLM.docx',
          },
        ],
      },
      {
        id: 'sec_05_ngan_sach',
        order: 5,
        title: 'Ngân sách dự kiến',
        status: 'edited',
        content:
          'Tổng dự toán giai đoạn 1 là 1,45 tỷ đồng, phân bổ gồm:\n- Phát triển phần mềm: 850 triệu đồng.\n- Hạ tầng đám mây năm đầu: 320 triệu đồng.\n- Kiểm thử bảo mật: 150 triệu đồng.\n- Chi phí dự phòng: 130 triệu đồng.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 600,
        citations: [
          {
            sentence: 'Tổng dự toán giai đoạn 1 là 1,45 tỷ đồng.',
            source_excerpt: 'Tổng dự toán giai đoạn 1 là 1,45 tỷ đồng, bao gồm: chi phí phát triển phần mềm 850 triệu đồng, hạ tầng đám mây năm đầu 320 triệu đồng, kiểm thử bảo mật 150 triệu đồng và dự phòng 130 triệu đồng.',
            source_location: 'Trang 1',
            source_label: 'Bao_gia_ha_tang.pdf',
          },
        ],
      },
      {
        id: 'sec_06_rui_ro',
        order: 6,
        title: 'Quản trị rủi ro',
        status: 'filled',
        content:
          '- Rủi ro chuyển đổi thói quen làm việc: nhân sự ngại rời bỏ email truyền thống. Biện pháp giảm thiểu là tổ chức 2 buổi đào tạo thực hành và ban hành quy định áp dụng bắt buộc từ 01/04/2027.',
        missingHint: '',
        missingQuestions: [],
        isRequired: false,
        suggestedMaxLength: 700,
        citations: [
          {
            sentence: 'Biện pháp giảm thiểu là tổ chức 2 buổi đào tạo thực hành và ban hành quy định áp dụng bắt buộc từ 01/04/2027.',
            source_excerpt: 'Rủi ro nhân sự ngại đổi thói quen email sẽ được xử lý bằng 2 buổi đào tạo thực hành và quy định bắt buộc từ 01/04/2027.',
            source_location: 'Đoạn 5',
            source_label: 'Bien_ban_khoi_dong_CLM.docx',
          },
        ],
      },
    ],
  },
  {
    id: 'doc_demo_02_bi',
    docCode: 'DF-2026-002',
    title: 'Đề cương Nền tảng Phân tích Dữ liệu Bán hàng Đa kênh',
    status: 'review',
    sourceType: 'pdf',
    sourceFileName: 'De_xuat_khoi_Kinh_doanh_BI.pdf',
    sourceFiles: ['De_xuat_khoi_Kinh_doanh_BI.pdf'],
    sourceExcerpt: `=== NGUỒN: De_xuat_khoi_Kinh_doanh_BI.pdf ===
[Trang 1] Khối Kinh doanh cần hợp nhất dữ liệu bán hàng từ 4 kênh (cửa hàng, web, sàn thương mại điện tử và đại lý B2B) thay vì tổng hợp thủ công bằng Excel mỗi sáng thứ Hai.
[Trang 2] Chỉ tiêu KPI: giảm thời gian lập báo cáo doanh thu từ 16 giờ xuống dưới 15 phút; độ chính xác đối soát đơn hàng đạt tối thiểu 99,5%.
[Trang 2] Phạm vi gồm kho dữ liệu trung tâm, bảng điều khiển doanh thu theo khu vực và cảnh báo tồn kho tự động.
[Trang 3] Lộ trình triển khai 14 tuần từ 01/02/2027 đến 10/05/2027. Ngân sách đề xuất 980 triệu đồng cho bản quyền công cụ BI và tích hợp dữ liệu.
[Trang 3] Rủi ro chất lượng dữ liệu đầu vào thiếu đồng nhất mã SKU giữa các kênh; cần chuẩn hóa danh mục trước tuần thứ 3.`,
    modelUsed: 'gemini-helium',
    currentVersion: 2,
    reviewRequestedAt: '2026-12-26T08:00:00.000Z',
    totalTokens: 2150,
    processingMs: 2890,
    sections: [
      {
        id: 'sec_01_tong_quan',
        order: 1,
        title: 'Tổng quan dự án',
        status: 'filled',
        content:
          'Xây dựng nền tảng phân tích dữ liệu nhằm hợp nhất báo cáo bán hàng từ 4 kênh (cửa hàng, web, sàn thương mại điện tử và đại lý B2B), loại bỏ thao tác tổng hợp thủ công bằng bảng tính vào sáng thứ Hai hằng tuần.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [
          {
            sentence: 'Hợp nhất báo cáo bán hàng từ 4 kênh nhằm loại bỏ thao tác tổng hợp thủ công bằng bảng tính.',
            source_excerpt: 'hợp nhất dữ liệu bán hàng từ 4 kênh (cửa hàng, web, sàn thương mại điện tử và đại lý B2B) thay vì tổng hợp thủ công bằng Excel mỗi sáng thứ Hai.',
            source_location: 'Trang 1',
            source_label: 'De_xuat_khoi_Kinh_doanh_BI.pdf',
          },
        ],
      },
      {
        id: 'sec_02_muc_tieu_kpi',
        order: 2,
        title: 'Mục tiêu & KPI',
        status: 'filled',
        content:
          '- Giảm thời gian lập báo cáo doanh thu định kỳ từ 16 giờ xuống dưới 15 phút.\n- Đảm bảo độ chính xác đối soát đơn hàng tối thiểu 99,5%.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 700,
        citations: [
          {
            sentence: 'Giảm thời gian lập báo cáo từ 16 giờ xuống dưới 15 phút và đối soát đạt 99,5%.',
            source_excerpt: 'giảm thời gian lập báo cáo doanh thu từ 16 giờ xuống dưới 15 phút; độ chính xác đối soát đơn hàng đạt tối thiểu 99,5%.',
            source_location: 'Trang 2',
            source_label: 'De_xuat_khoi_Kinh_doanh_BI.pdf',
          },
        ],
      },
      {
        id: 'sec_03_pham_vi',
        order: 3,
        title: 'Phạm vi công việc',
        status: 'filled',
        content:
          'Xây dựng kho dữ liệu trung tâm, bảng điều khiển theo dõi doanh thu theo từng khu vực và chức năng cảnh báo tồn kho tự động.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 900,
        citations: [
          {
            sentence: 'Phạm vi gồm kho dữ liệu trung tâm, bảng điều khiển doanh thu và cảnh báo tồn kho.',
            source_excerpt: 'Phạm vi gồm kho dữ liệu trung tâm, bảng điều khiển doanh thu theo khu vực và cảnh báo tồn kho tự động.',
            source_location: 'Trang 2',
            source_label: 'De_xuat_khoi_Kinh_doanh_BI.pdf',
          },
        ],
      },
      {
        id: 'sec_04_lo_trinh',
        order: 4,
        title: 'Lộ trình triển khai',
        status: 'filled',
        content: 'Triển khai trong vòng 14 tuần, dự kiến từ ngày 01/02/2027 đến ngày 10/05/2027.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [
          {
            sentence: 'Triển khai trong 14 tuần từ 01/02/2027 đến 10/05/2027.',
            source_excerpt: 'Lộ trình triển khai 14 tuần từ 01/02/2027 đến 10/05/2027.',
            source_location: 'Trang 3',
            source_label: 'De_xuat_khoi_Kinh_doanh_BI.pdf',
          },
        ],
      },
      {
        id: 'sec_05_ngan_sach',
        order: 5,
        title: 'Ngân sách dự kiến',
        status: 'filled',
        content:
          'Tổng ngân sách đề xuất là 980 triệu đồng, chi trả cho bản quyền công cụ phân tích và dịch vụ tích hợp dữ liệu.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 600,
        citations: [
          {
            sentence: 'Tổng ngân sách đề xuất là 980 triệu đồng.',
            source_excerpt: 'Ngân sách đề xuất 980 triệu đồng cho bản quyền công cụ BI và tích hợp dữ liệu.',
            source_location: 'Trang 3',
            source_label: 'De_xuat_khoi_Kinh_doanh_BI.pdf',
          },
        ],
      },
      {
        id: 'sec_06_rui_ro',
        order: 6,
        title: 'Quản trị rủi ro',
        status: 'filled',
        content:
          'Rủi ro mã sản phẩm (SKU) chưa đồng nhất giữa các kênh bán hàng. Biện pháp xử lý: hoàn tất chuẩn hóa danh mục trước tuần thứ 3 của dự án.',
        missingHint: '',
        missingQuestions: [],
        isRequired: false,
        suggestedMaxLength: 700,
        citations: [
          {
            sentence: 'Rủi ro mã SKU chưa đồng nhất cần chuẩn hóa trước tuần thứ 3.',
            source_excerpt: 'Rủi ro chất lượng dữ liệu đầu vào thiếu đồng nhất mã SKU giữa các kênh; cần chuẩn hóa danh mục trước tuần thứ 3.',
            source_location: 'Trang 3',
            source_label: 'De_xuat_khoi_Kinh_doanh_BI.pdf',
          },
        ],
      },
    ],
  },
  {
    id: 'doc_demo_03_procurement',
    docCode: 'DF-2026-003',
    title: 'Đề cương Số hóa Quy trình Mua sắm Nội bộ',
    status: 'draft',
    sourceType: 'docx',
    sourceFileName: 'Ghi_chu_hop_Mua_sam.docx',
    sourceFiles: ['Ghi_chu_hop_Mua_sam.docx'],
    sourceExcerpt: `=== NGUỒN: Ghi_chu_hop_Mua_sam.docx ===
[Đoạn 1] Phòng Hành chính và Mua sắm đề xuất cổng gửi yêu cầu mua sắm tập trung cho 12 chi nhánh nhằm loại bỏ phiếu giấy.
[Đoạn 2] Mục tiêu giảm 50% thời gian lập đề nghị mua hàng và kiểm soát chặt hạn mức chi tiêu theo phòng ban.
[Đoạn 3] Phạm vi gồm biểu mẫu đề nghị mua sắm, so sánh 3 báo giá nhà cung cấp và gửi duyệt theo hạn mức.
[Đoạn 4] Dự kiến khởi động trong quý 1/2027, hoàn thành thí điểm ở hội sở sau 2 tháng. Chưa bàn về ngân sách và phương án quản trị rủi ro.`,
    modelUsed: 'gemini-helium',
    currentVersion: 1,
    totalTokens: 1620,
    processingMs: 2410,
    sections: [
      {
        id: 'sec_01_tong_quan',
        order: 1,
        title: 'Tổng quan dự án',
        status: 'filled',
        content:
          'Xây dựng cổng gửi yêu cầu mua sắm tập trung cho 12 chi nhánh nhằm thay thế hoàn toàn phiếu đề nghị giấy tại Phòng Hành chính và Mua sắm.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [
          {
            sentence: 'Cổng yêu cầu mua sắm tập trung phục vụ 12 chi nhánh thay thế phiếu giấy.',
            source_excerpt: 'cổng gửi yêu cầu mua sắm tập trung cho 12 chi nhánh nhằm loại bỏ phiếu giấy.',
            source_location: 'Đoạn 1',
            source_label: 'Ghi_chu_hop_Mua_sam.docx',
          },
        ],
      },
      {
        id: 'sec_02_muc_tieu_kpi',
        order: 2,
        title: 'Mục tiêu & KPI',
        status: 'filled',
        content:
          'Giảm 50% thời gian lập đề nghị mua hàng và đảm bảo kiểm soát chặt hạn mức chi tiêu của từng phòng ban.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 700,
        citations: [
          {
            sentence: 'Giảm 50% thời gian lập đề nghị mua hàng.',
            source_excerpt: 'Mục tiêu giảm 50% thời gian lập đề nghị mua hàng và kiểm soát chặt hạn mức chi tiêu theo phòng ban.',
            source_location: 'Đoạn 2',
            source_label: 'Ghi_chu_hop_Mua_sam.docx',
          },
        ],
      },
      {
        id: 'sec_03_pham_vi',
        order: 3,
        title: 'Phạm vi công việc',
        status: 'filled',
        content:
          'Gồm biểu mẫu đề nghị mua sắm trực tuyến, tính năng so sánh 3 báo giá nhà cung cấp và luồng trình duyệt tự động theo hạn mức.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 900,
        citations: [
          {
            sentence: 'Phạm vi gồm biểu mẫu trực tuyến, so sánh 3 báo giá và duyệt theo hạn mức.',
            source_excerpt: 'Phạm vi gồm biểu mẫu đề nghị mua sắm, so sánh 3 báo giá nhà cung cấp và gửi duyệt theo hạn mức.',
            source_location: 'Đoạn 3',
            source_label: 'Ghi_chu_hop_Mua_sam.docx',
          },
        ],
      },
      {
        id: 'sec_04_lo_trinh',
        order: 4,
        title: 'Lộ trình triển khai',
        status: 'filled',
        content: 'Khởi động trong quý 1/2027 và hoàn thành thí điểm tại hội sở sau 2 tháng triển khai.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [
          {
            sentence: 'Khởi động quý 1/2027, thí điểm hội sở sau 2 tháng.',
            source_excerpt: 'Dự kiến khởi động trong quý 1/2027, hoàn thành thí điểm ở hội sở sau 2 tháng.',
            source_location: 'Đoạn 4',
            source_label: 'Ghi_chu_hop_Mua_sam.docx',
          },
        ],
      },
      {
        id: 'sec_05_ngan_sach',
        order: 5,
        title: 'Ngân sách dự kiến',
        status: 'missing',
        content:
          '[Cần bổ sung thông tin] Tài liệu nguồn chưa có số liệu dự toán chi phí phần mềm, hạ tầng hoặc nguồn vốn phê duyệt.',
        missingHint: 'Cần Phòng Tài chính – Kế toán cung cấp hạn mức ngân sách và báo giá sơ bộ từ đơn vị triển khai.',
        missingQuestions: [
          'Tổng mức đầu tư tối đa dự kiến cho giai đoạn thí điểm tại hội sở là bao nhiêu?',
          'Chi phí bản quyền phần mềm sẽ tính theo gói năm hay đầu tư một lần?',
          'Nguồn kinh phí trích từ quỹ chuyển đổi số hay ngân sách vận hành của Khối Hành chính?',
        ],
        isRequired: true,
        suggestedMaxLength: 600,
        citations: [],
      },
      {
        id: 'sec_06_rui_ro',
        order: 6,
        title: 'Quản trị rủi ro',
        status: 'missing',
        content:
          '[Cần bổ sung thông tin] Chưa có đánh giá rủi ro triển khai và biện pháp dự phòng trong biên bản nguồn.',
        missingHint: 'Cần Phòng Mua sắm và Khối CNTT bổ sung rủi ro về chuyển đổi dữ liệu nhà cung cấp và phân quyền hạn mức.',
        missingQuestions: [
          'Ai là người chịu trách nhiệm kiểm duyệt tính hợp lệ của dữ liệu nhà cung cấp khi chuyển đổi?',
          'Có phương án xử lý dự phòng khi hệ thống gián đoạn đối với các yêu cầu mua hàng khẩn cấp không?',
        ],
        isRequired: false,
        suggestedMaxLength: 700,
        citations: [],
      },
    ],
  },
  {
    id: 'doc_demo_04_cskh',
    docCode: 'DF-2026-004',
    title: 'Đề cương Cổng Chăm sóc Khách hàng Doanh nghiệp',
    status: 'draft',
    sourceType: 'txt',
    sourceFileName: 'Yeu_cau_CSKH_B2B.txt',
    sourceFiles: ['Yeu_cau_CSKH_B2B.txt'],
    sourceExcerpt: `=== NGUỒN: Yeu_cau_CSKH_B2B.txt ===
[Đoạn 1] Bộ phận Dịch vụ Khách hàng muốn xây dựng cổng tự phục vụ để khách hàng B2B tra cứu trạng thái yêu cầu bảo hành và tải hóa đơn điện tử.
[Đoạn 2] KPI mục tiêu: giảm 35% số cuộc gọi lặp lại vào tổng đài trong 6 tháng sau khi vận hành.
[Đoạn 3] Phạm vi: giao diện tra cứu vé hỗ trợ, lịch sử hợp đồng dịch vụ và thông báo qua email tự động.
[Đoạn 4] Thời gian dự kiến: thiết kế tháng 2/2027, phát triển tháng 3–4/2027, mở thử nghiệm với 20 khách hàng lớn vào tháng 5/2027.
[Đoạn 5] Rủi ro chính là rò rỉ dữ liệu hóa đơn giữa các tài khoản nếu phân quyền sai; yêu cầu kiểm thử xâm nhập trước ngày vận hành.`,
    modelUsed: 'gemini-3.5-flash-lite',
    currentVersion: 1,
    totalTokens: 1790,
    processingMs: 1950,
    sections: [
      {
        id: 'sec_01_tong_quan',
        order: 1,
        title: 'Tổng quan dự án',
        status: 'filled',
        content:
          'Xây dựng cổng tự phục vụ cho khách hàng doanh nghiệp để chủ động tra cứu trạng thái bảo hành và tải hóa đơn điện tử trực tuyến.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [
          {
            sentence: 'Cổng tự phục vụ cho phép khách hàng B2B tra cứu bảo hành và tải hóa đơn điện tử.',
            source_excerpt: 'cổng tự phục vụ để khách hàng B2B tra cứu trạng thái yêu cầu bảo hành và tải hóa đơn điện tử.',
            source_location: 'Đoạn 1',
            source_label: 'Yeu_cau_CSKH_B2B.txt',
          },
        ],
      },
      {
        id: 'sec_02_muc_tieu_kpi',
        order: 2,
        title: 'Mục tiêu & KPI',
        status: 'filled',
        content: 'Giảm 35% số cuộc gọi lặp lại vào tổng đài trong vòng 6 tháng đầu sau khi vận hành.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 700,
        citations: [
          {
            sentence: 'Giảm 35% cuộc gọi lặp lại trong 6 tháng sau vận hành.',
            source_excerpt: 'giảm 35% số cuộc gọi lặp lại vào tổng đài trong 6 tháng sau khi vận hành.',
            source_location: 'Đoạn 2',
            source_label: 'Yeu_cau_CSKH_B2B.txt',
          },
        ],
      },
      {
        id: 'sec_03_pham_vi',
        order: 3,
        title: 'Phạm vi công việc',
        status: 'filled',
        content:
          'Bao gồm giao diện tra cứu phiếu hỗ trợ, lịch sử hợp đồng dịch vụ và hệ thống thông báo tự động qua thư điện tử.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 900,
        citations: [
          {
            sentence: 'Giao diện tra cứu phiếu hỗ trợ, lịch sử hợp đồng và thông báo tự động.',
            source_excerpt: 'giao diện tra cứu vé hỗ trợ, lịch sử hợp đồng dịch vụ và thông báo qua email tự động.',
            source_location: 'Đoạn 3',
            source_label: 'Yeu_cau_CSKH_B2B.txt',
          },
        ],
      },
      {
        id: 'sec_04_lo_trinh',
        order: 4,
        title: 'Lộ trình triển khai',
        status: 'filled',
        content:
          '- Tháng 2/2027: Thiết kế trải nghiệm và giao diện.\n- Tháng 3–4/2027: Phát triển tính năng.\n- Tháng 5/2027: Thử nghiệm với 20 khách hàng lớn.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [
          {
            sentence: 'Thiết kế tháng 2/2027, phát triển tháng 3–4/2027 và thử nghiệm tháng 5/2027.',
            source_excerpt: 'thiết kế tháng 2/2027, phát triển tháng 3–4/2027, mở thử nghiệm với 20 khách hàng lớn vào tháng 5/2027.',
            source_location: 'Đoạn 4',
            source_label: 'Yeu_cau_CSKH_B2B.txt',
          },
        ],
      },
      {
        id: 'sec_05_ngan_sach',
        order: 5,
        title: 'Ngân sách dự kiến',
        status: 'missing',
        content:
          '[Cần bổ sung thông tin] Tài liệu yêu cầu chưa đề cập chi phí phát triển cổng khách hàng và phí kiểm thử an ninh.',
        missingHint: 'Cần Khối CNTT và Phòng Dịch vụ Khách hàng lập dự toán chi tiết trước khi trình duyệt.',
        missingQuestions: [
          'Ngân sách dự kiến cho phát triển phần mềm và hạ tầng lưu trữ hóa đơn là bao nhiêu?',
          'Chi phí thuê đơn vị kiểm thử xâm nhập độc lập có nằm trong dự toán này không?',
        ],
        isRequired: true,
        suggestedMaxLength: 600,
        citations: [],
      },
      {
        id: 'sec_06_rui_ro',
        order: 6,
        title: 'Quản trị rủi ro',
        status: 'filled',
        content:
          'Rủi ro rò rỉ dữ liệu hóa đơn giữa các tài khoản doanh nghiệp nếu cấu hình phân quyền sai. Yêu cầu bắt buộc thực hiện kiểm thử xâm nhập trước ngày vận hành chính thức.',
        missingHint: '',
        missingQuestions: [],
        isRequired: false,
        suggestedMaxLength: 700,
        citations: [
          {
            sentence: 'Rủi ro rò rỉ hóa đơn giữa các tài khoản, bắt buộc kiểm thử xâm nhập trước vận hành.',
            source_excerpt: 'rò rỉ dữ liệu hóa đơn giữa các tài khoản nếu phân quyền sai; yêu cầu kiểm thử xâm nhập trước ngày vận hành.',
            source_location: 'Đoạn 5',
            source_label: 'Yeu_cau_CSKH_B2B.txt',
          },
        ],
      },
    ],
  },
  {
    id: 'doc_demo_05_network',
    docCode: 'DF-2025-019',
    title: 'Đề cương Nâng cấp Hạ tầng Mạng Chi nhánh Miền Nam',
    status: 'archived',
    sourceType: 'text',
    sourceFileName: '',
    sourceFiles: ['Văn bản dán tay'],
    sourceExcerpt: `=== NGUỒN: Văn bản dán tay ===
[Đoạn 1] Đề án nâng cấp đường truyền và thiết bị chuyển mạch lõi tại 6 chi nhánh khu vực miền Nam thực hiện trong năm 2025.
[Đoạn 2] Đạt độ sẵn sàng mạng nội bộ 99,9% và giảm độ trễ kết nối về trung tâm dữ liệu xuống dưới 20ms.
[Đoạn 3] Tổng kinh phí đã giải ngân: 620 triệu đồng. Dự án đã hoàn tất nghiệm thu và đưa vào lưu trữ hồ sơ.`,
    modelUsed: 'gemini-helium',
    currentVersion: 4,
    reviewRequestedAt: '2025-10-10T03:00:00.000Z',
    approvedAt: '2025-10-11T15:00:00.000Z',
    approvedByName: 'Lê Minh Tuấn (Phó Tổng Giám đốc)',
    totalTokens: 1340,
    processingMs: 1840,
    sections: [
      {
        id: 'sec_01_tong_quan',
        order: 1,
        title: 'Tổng quan dự án',
        status: 'filled',
        content: 'Nâng cấp đồng bộ đường truyền và thiết bị chuyển mạch lõi tại 6 chi nhánh khu vực miền Nam năm 2025.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [
          {
            sentence: 'Nâng cấp đường truyền và thiết bị chuyển mạch tại 6 chi nhánh miền Nam.',
            source_excerpt: 'nâng cấp đường truyền và thiết bị chuyển mạch lõi tại 6 chi nhánh khu vực miền Nam thực hiện trong năm 2025.',
            source_location: 'Đoạn 1',
            source_label: 'Văn bản dán tay',
          },
        ],
      },
      {
        id: 'sec_02_muc_tieu_kpi',
        order: 2,
        title: 'Mục tiêu & KPI',
        status: 'filled',
        content: 'Đạt độ sẵn sàng mạng nội bộ 99,9% và độ trễ kết nối về trung tâm dữ liệu dưới 20ms.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 700,
        citations: [
          {
            sentence: 'Độ sẵn sàng 99,9% và độ trễ dưới 20ms.',
            source_excerpt: 'Đạt độ sẵn sàng mạng nội bộ 99,9% và giảm độ trễ kết nối về trung tâm dữ liệu xuống dưới 20ms.',
            source_location: 'Đoạn 2',
            source_label: 'Văn bản dán tay',
          },
        ],
      },
      {
        id: 'sec_03_pham_vi',
        order: 3,
        title: 'Phạm vi công việc',
        status: 'filled',
        content: 'Thay thế thiết bị chuyển mạch lõi và nâng cấp đường truyền chuyên dụng tại 6 chi nhánh miền Nam.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 900,
        citations: [],
      },
      {
        id: 'sec_04_lo_trinh',
        order: 4,
        title: 'Lộ trình triển khai',
        status: 'filled',
        content: 'Thực hiện và hoàn tất nghiệm thu trong năm tài chính 2025.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [],
      },
      {
        id: 'sec_05_ngan_sach',
        order: 5,
        title: 'Ngân sách dự kiến',
        status: 'filled',
        content: 'Tổng kinh phí thực tế đã giải ngân: 620 triệu đồng.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 600,
        citations: [
          {
            sentence: 'Tổng kinh phí đã giải ngân là 620 triệu đồng.',
            source_excerpt: 'Tổng kinh phí đã giải ngân: 620 triệu đồng.',
            source_location: 'Đoạn 3',
            source_label: 'Văn bản dán tay',
          },
        ],
      },
      {
        id: 'sec_06_rui_ro',
        order: 6,
        title: 'Quản trị rủi ro',
        status: 'filled',
        content: 'Đã hoàn tất chuyển đổi ngoài giờ hành chính và không phát sinh sự cố gián đoạn diện rộng.',
        missingHint: '',
        missingQuestions: [],
        isRequired: false,
        suggestedMaxLength: 700,
        citations: [],
      },
    ],
  },
];

/**
 * 4 bộ đề cương mẫu chu kỳ năm 2026 (có mốc thời gian, KPI, ngân sách và đầu mối cụ thể của năm 2026)
 * để người dùng có thể tích chọn và chạy thử tính năng "Cập nhật hàng loạt theo năm / chu kỳ mới" ngay lập tức.
 */
export const BATCH_2026_DEMO_DOCUMENTS: DemoDocumentSeed[] = [
  {
    id: 'doc_demo_2026_daotao',
    docCode: 'DF-2026-101',
    title: 'Kế hoạch Chuyển đổi số Đào tạo & LMS năm 2026',
    status: 'approved',
    sourceType: 'text',
    sourceFileName: 'Ke_hoach_LMS_2026.txt',
    sourceFiles: ['Ke_hoach_LMS_2026.txt'],
    sourceExcerpt:
      'Kế hoạch Chuyển đổi số Đào tạo & LMS năm 2026 do Phòng Đào tạo và Trung tâm CNTT chủ trì. KPI năm 2026: 100% học phần lý thuyết đưa tài liệu lên LMS trước ngày 15/08/2026, mức độ hài lòng sinh viên đạt 86%. Phạm vi gồm 18 khoa đào tạo và tích hợp hệ thống khảo thí trực tuyến. Lộ trình triển khai từ 01/03/2026 đến 30/11/2026. Ngân sách dự kiến năm 2026 là 1,45 tỷ đồng (bao gồm bản quyền SaaS 950 triệu đồng và đào tạo giảng viên 500 triệu đồng). Đầu mối phụ trách: ThS. Nguyễn Hoàng Nam (Phòng Đào tạo). Rủi ro chính là giảng viên lớn tuổi chậm làm quen tính năng chấm điểm tự động.',
    modelUsed: 'gemini-helium',
    currentVersion: 1,
    totalTokens: 1620,
    processingMs: 3900,
    approvedAt: '2026-02-20T09:00:00.000Z',
    approvedByName: 'Ban Giám hiệu',
    sections: [
      {
        id: 'sec_01_tong_quan',
        order: 1,
        title: 'Tổng quan dự án',
        status: 'filled',
        content:
          'Dự án chuẩn hóa hoạt động dạy học kết hợp trên hệ thống LMS cho năm học 2026, do Phòng Đào tạo phối hợp Trung tâm CNTT chủ trì. Đầu mối điều phối năm 2026 là ThS. Nguyễn Hoàng Nam (Phòng Đào tạo).',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [
          {
            sentence: 'Đầu mối điều phối năm 2026 là ThS. Nguyễn Hoàng Nam (Phòng Đào tạo).',
            source_excerpt: 'Đầu mối phụ trách: ThS. Nguyễn Hoàng Nam (Phòng Đào tạo).',
            source_location: 'Đoạn 1',
            source_label: 'Ke_hoach_LMS_2026.txt',
          },
        ],
      },
      {
        id: 'sec_02_muc_tieu_kpi',
        order: 2,
        title: 'Mục tiêu & KPI',
        status: 'filled',
        content:
          'Mục tiêu năm 2026: 100% học phần lý thuyết đăng tải đầy đủ học liệu lên LMS trước ngày 15/08/2026; chỉ số hài lòng sinh viên đạt tối thiểu 86%; thời gian trả điểm giữa kỳ rút ngắn còn 5 ngày làm việc.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 700,
        citations: [
          {
            sentence: 'Chỉ số hài lòng sinh viên đạt tối thiểu 86%.',
            source_excerpt: 'mức độ hài lòng sinh viên đạt 86%.',
            source_location: 'Đoạn 1',
            source_label: 'Ke_hoach_LMS_2026.txt',
          },
        ],
      },
      {
        id: 'sec_03_pham_vi',
        order: 3,
        title: 'Phạm vi công việc',
        status: 'filled',
        content:
          'Triển khai cho 18 khoa đào tạo trong năm 2026, tích hợp đồng bộ dữ liệu thời khóa biểu và hệ thống khảo thí trực tuyến hiện hành. Không bao gồm thay đổi quy chế tuyển sinh đại học.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 900,
        citations: [],
      },
      {
        id: 'sec_04_lo_trinh',
        order: 4,
        title: 'Lộ trình triển khai',
        status: 'filled',
        content:
          'Giai đoạn 1 (01/03/2026 – 30/05/2026): nâng cấp nền tảng và tập huấn giảng viên cốt cán. Giai đoạn 2 (01/06/2026 – 15/08/2026): mở rộng học liệu toàn trường. Giai đoạn 3 (16/08/2026 – 30/11/2026): vận hành học kỳ chính và nghiệm thu năm 2026.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [],
      },
      {
        id: 'sec_05_ngan_sach',
        order: 5,
        title: 'Ngân sách dự kiến',
        status: 'filled',
        content:
          'Tổng ngân sách năm 2026 là 1,45 tỷ đồng, gồm 950 triệu đồng bản quyền SaaS LMS và 500 triệu đồng chi phí tập huấn, hỗ trợ giảng viên.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 600,
        citations: [
          {
            sentence: 'Tổng ngân sách năm 2026 là 1,45 tỷ đồng.',
            source_excerpt: 'Ngân sách dự kiến năm 2026 là 1,45 tỷ đồng',
            source_location: 'Đoạn 1',
            source_label: 'Ke_hoach_LMS_2026.txt',
          },
        ],
      },
      {
        id: 'sec_06_rui_ro',
        order: 6,
        title: 'Quản trị rủi ro',
        status: 'filled',
        content:
          'Rủi ro giảng viên chưa quen tính năng chấm điểm tự động và quá tải truy cập tuần đầu học kỳ. Biện pháp: duy trì tổ hỗ trợ trực tuyến 24/7 trong tháng 9/2026 và thực hiện kiểm thử tải trước khi khai giảng.',
        missingHint: '',
        missingQuestions: [],
        isRequired: false,
        suggestedMaxLength: 700,
        citations: [],
      },
    ],
  },
  {
    id: 'doc_demo_2026_baomat',
    docCode: 'DF-2026-102',
    title: 'Đề cương An toàn Thông tin & Đánh giá SOC năm 2026',
    status: 'approved',
    sourceType: 'text',
    sourceFileName: 'Chinh_sach_ATTT_2026.txt',
    sourceFiles: ['Chinh_sach_ATTT_2026.txt'],
    sourceExcerpt:
      'Đề cương bảo đảm an toàn thông tin năm 2026 tuân thủ chuẩn ISO/IEC 27001. Đơn vị chủ trì: Ban An toàn Thông tin. Đầu mối: Ông Trần Minh Đức. KPI năm 2026: phát hiện và cô lập sự cố trong dưới 30 phút, 100% tài khoản quản trị bật xác thực đa yếu tố (MFA), diễn tập ứng cứu sự cố 2 lần trong năm 2026 (tháng 5 và tháng 11/2026). Phạm vi gồm toàn bộ máy chủ trung tâm dữ liệu, hệ thống email và cổng thông tin sinh viên. Ngân sách năm 2026: 1,1 tỷ đồng (giám sát SOC 24/7 và kiểm thử xâm nhập pentest định kỳ).',
    modelUsed: 'gemini-helium',
    currentVersion: 1,
    totalTokens: 1490,
    processingMs: 3650,
    approvedAt: '2026-01-25T10:30:00.000Z',
    approvedByName: 'Ban Giám đốc',
    sections: [
      {
        id: 'sec_01_tong_quan',
        order: 1,
        title: 'Tổng quan dự án',
        status: 'filled',
        content:
          'Chương trình bảo đảm an toàn thông tin chu kỳ năm 2026 nhằm duy trì tuân thủ ISO/IEC 27001 và giảm thiểu nguy cơ gián đoạn dịch vụ số. Đơn vị chủ trì là Ban An toàn Thông tin, đầu mối năm 2026 là Ông Trần Minh Đức.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [],
      },
      {
        id: 'sec_02_muc_tieu_kpi',
        order: 2,
        title: 'Mục tiêu & KPI',
        status: 'filled',
        content:
          'Chỉ tiêu năm 2026: thời gian phát hiện và cô lập sự cố nghiêm trọng dưới 30 phút; 100% tài khoản đặc quyền kích hoạt xác thực đa yếu tố (MFA); hoàn tất 2 đợt diễn tập ứng cứu sự cố trong năm 2026.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 700,
        citations: [],
      },
      {
        id: 'sec_03_pham_vi',
        order: 3,
        title: 'Phạm vi công việc',
        status: 'filled',
        content:
          'Bao phủ toàn bộ hạ tầng máy chủ tại trung tâm dữ liệu, hệ thống thư điện tử doanh nghiệp và cổng thông tin trực tuyến. Duy trì quy định phân quyền tối thiểu và mã hóa dữ liệu nhạy cảm theo chính sách nội bộ hiện hành.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 900,
        citations: [],
      },
      {
        id: 'sec_04_lo_trinh',
        order: 4,
        title: 'Lộ trình triển khai',
        status: 'filled',
        content:
          'Quý 1/2026: rà soát lỗ hổng đầu năm. Tháng 05/2026: diễn tập ứng cứu sự cố đợt 1 và pentest độc lập. Tháng 11/2026: diễn tập đợt 2 và tổng kết đánh giá năm 2026.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [],
      },
      {
        id: 'sec_05_ngan_sach',
        order: 5,
        title: 'Ngân sách dự kiến',
        status: 'filled',
        content:
          'Ngân sách an toàn thông tin năm 2026 là 1,1 tỷ đồng, phân bổ cho dịch vụ giám sát SOC 24/7 và hợp đồng kiểm thử xâm nhập (pentest) định kỳ.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 600,
        citations: [],
      },
      {
        id: 'sec_06_rui_ro',
        order: 6,
        title: 'Quản trị rủi ro',
        status: 'filled',
        content:
          'Rủi ro tấn công lừa đảo email (phishing) tăng cao dịp tuyển sinh và cuối năm tài chính. Giữ nguyên quy chế báo cáo sự cố trong vòng 2 giờ và diễn tập mô phỏng email lừa đảo định kỳ hàng quý.',
        missingHint: '',
        missingQuestions: [],
        isRequired: false,
        suggestedMaxLength: 700,
        citations: [],
      },
    ],
  },
  {
    id: 'doc_demo_2026_muasam',
    docCode: 'DF-2026-103',
    title: 'Đề xuất Nâng cấp Hạ tầng Cloud & Lưu trữ dữ liệu năm 2026',
    status: 'review',
    sourceType: 'text',
    sourceFileName: 'Ha_tang_Cloud_2026.txt',
    sourceFiles: ['Ha_tang_Cloud_2026.txt'],
    sourceExcerpt:
      'Dự án mở rộng hạ tầng điện toán đám mây năm 2026 để đáp ứng lưu trữ hồ sơ điện tử và sao lưu dự phòng. KPI năm 2026: độ sẵn sàng hệ thống 99,9%, dung lượng lưu trữ khả dụng 45 TB, sao lưu tự động 1 lần/ngày. Lộ trình từ tháng 04/2026 đến tháng 10/2026. Ngân sách dự kiến năm 2026 là 880 triệu đồng. Phụ trách: Phòng Hạ tầng CNTT (Ông Lê Quốc Bảo).',
    modelUsed: 'gemini-helium',
    currentVersion: 1,
    totalTokens: 1380,
    processingMs: 3400,
    reviewRequestedAt: '2026-03-10T14:00:00.000Z',
    sections: [
      {
        id: 'sec_01_tong_quan',
        order: 1,
        title: 'Tổng quan dự án',
        status: 'filled',
        content:
          'Nâng cấp cụm máy chủ ảo hóa và hệ thống sao lưu đám mây cho năm 2026 nhằm bảo đảm năng lực lưu trữ hồ sơ điện tử tăng 30%. Đơn vị phụ trách là Phòng Hạ tầng CNTT, đầu mối Ông Lê Quốc Bảo.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [],
      },
      {
        id: 'sec_02_muc_tieu_kpi',
        order: 2,
        title: 'Mục tiêu & KPI',
        status: 'filled',
        content:
          'KPI năm 2026: độ sẵn sàng hạ tầng đạt 99,9%; tổng dung lượng lưu trữ khả dụng đạt 45 TB; tần suất sao lưu tự động 1 lần/ngày.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 700,
        citations: [],
      },
      {
        id: 'sec_03_pham_vi',
        order: 3,
        title: 'Phạm vi công việc',
        status: 'filled',
        content:
          'Mở rộng cụm lưu trữ chính và thiết lập vùng sao lưu dự phòng độc lập khác vùng địa lý. Tuân thủ quy định lưu trữ hồ sơ kế toán tối thiểu 10 năm.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 900,
        citations: [],
      },
      {
        id: 'sec_04_lo_trinh',
        order: 4,
        title: 'Lộ trình triển khai',
        status: 'filled',
        content:
          'Khởi động và đấu thầu từ tháng 04/2026, di chuyển dữ liệu vào tháng 08/2026, nghiệm thu và vận hành chính thức tháng 10/2026.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [],
      },
      {
        id: 'sec_05_ngan_sach',
        order: 5,
        title: 'Ngân sách dự kiến',
        status: 'filled',
        content:
          'Tổng ngân sách năm 2026 dự kiến là 880 triệu đồng, bao gồm thuê hạ tầng Cloud dự phòng và bản quyền phần mềm sao lưu.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 600,
        citations: [],
      },
      {
        id: 'sec_06_rui_ro',
        order: 6,
        title: 'Quản trị rủi ro',
        status: 'filled',
        content:
          'Nguy cơ biến động chi phí lưu lượng truyền dữ liệu ra ngoài (egress) và gián đoạn ngắn khi chuyển đổi cụm máy chủ. Giải pháp: chuyển đổi vào khung giờ bảo trì cuối tuần và cấu hình cảnh báo ngưỡng chi phí hàng tháng.',
        missingHint: '',
        missingQuestions: [],
        isRequired: false,
        suggestedMaxLength: 700,
        citations: [],
      },
    ],
  },
  {
    id: 'doc_demo_2026_nhansu',
    docCode: 'DF-2026-104',
    title: 'Kế hoạch Đào tạo Nội bộ & Phát triển Năng lực Số năm 2026',
    status: 'draft',
    sourceType: 'text',
    sourceFileName: 'Dao_tao_noi_bo_2026.txt',
    sourceFiles: ['Dao_tao_noi_bo_2026.txt'],
    sourceExcerpt:
      'Kế hoạch bồi dưỡng kỹ năng số và quản trị dữ liệu cho cán bộ nhân viên năm 2026. Đơn vị chủ trì: Phòng Nhân sự. Đầu mối: Bà Phạm Thu Trang. Mục tiêu năm 2026: 12 khóa đào tạo chuyên đề, tối thiểu 420 lượt học viên tham dự, tỷ lệ hoàn thành chứng chỉ nội bộ đạt 82%. Phạm vi gồm khối văn phòng và trưởng phó bộ phận. Lộ trình từ tháng 02/2026 đến tháng 12/2026. Ngân sách năm 2026: 360 triệu đồng.',
    modelUsed: 'gemini-helium',
    currentVersion: 1,
    totalTokens: 1310,
    processingMs: 3200,
    sections: [
      {
        id: 'sec_01_tong_quan',
        order: 1,
        title: 'Tổng quan dự án',
        status: 'filled',
        content:
          'Chương trình đào tạo nội bộ năm 2026 tập trung nâng cao năng lực số, phân tích dữ liệu cơ bản và sử dụng công cụ cộng tác cho cán bộ nhân viên. Phòng Nhân sự chủ trì, đầu mối Bà Phạm Thu Trang.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [],
      },
      {
        id: 'sec_02_muc_tieu_kpi',
        order: 2,
        title: 'Mục tiêu & KPI',
        status: 'filled',
        content:
          'Chỉ tiêu năm 2026: tổ chức 12 khóa chuyên đề, đạt tối thiểu 420 lượt học viên và tỷ lệ hoàn thành bài kiểm tra cuối khóa đạt 82%.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 700,
        citations: [],
      },
      {
        id: 'sec_03_pham_vi',
        order: 3,
        title: 'Phạm vi công việc',
        status: 'filled',
        content:
          'Áp dụng cho toàn bộ chuyên viên khối văn phòng, hành chính và đội ngũ quản lý cấp trung. Học viên hoàn thành đủ 80% thời lượng sẽ được ghi nhận vào hồ sơ đánh giá cuối năm.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 900,
        citations: [],
      },
      {
        id: 'sec_04_lo_trinh',
        order: 4,
        title: 'Lộ trình triển khai',
        status: 'filled',
        content:
          'Triển khai đều đặn 1 khóa/tháng từ tháng 02/2026 đến tháng 12/2026; đánh giá tác động sau đào tạo vào tuần đầu tháng 12/2026.',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 800,
        citations: [],
      },
      {
        id: 'sec_05_ngan_sach',
        order: 5,
        title: 'Ngân sách dự kiến',
        status: 'filled',
        content:
          'Ngân sách dự kiến cho chương trình năm 2026 là 360 triệu đồng (chi phí giảng viên thỉnh giảng, học liệu và chứng nhận nội bộ).',
        missingHint: '',
        missingQuestions: [],
        isRequired: true,
        suggestedMaxLength: 600,
        citations: [],
      },
      {
        id: 'sec_06_rui_ro',
        order: 6,
        title: 'Quản trị rủi ro',
        status: 'filled',
        content:
          'Rủi ro trùng lịch công tác cao điểm khiến tỷ lệ tham dự trực tiếp giảm. Biện pháp: ghi hình bài giảng và mở bài thi trực tuyến trong vòng 7 ngày sau mỗi buổi học.',
        missingHint: '',
        missingQuestions: [],
        isRequired: false,
        suggestedMaxLength: 700,
        citations: [],
      },
    ],
  },
];

export const SAMPLE_CYCLE_2027_UPDATE_NOTES = `=== THÔNG BÁO ĐỊNH HƯỚNG KẾ HOẠCH CHUYỂN ĐỔI SỐ & VẬN HÀNH NĂM 2027 ===
(Ban hành ngày 15/12/2026 — Áp dụng cho chu kỳ năm 2027)

1. Lộ trình & Đầu mối điều phối năm 2027:
- Thời gian triển khai kế hoạch trọng điểm năm 2027 bắt đầu từ ngày 01/02/2027 đến ngày 30/11/2027.
- Riêng mảng Đào tạo & LMS: mở rộng phạm vi từ 18 lên 22 khoa đào tạo; hạn hoàn tất đăng tải học liệu trực tuyến là ngày 10/08/2027; chỉ tiêu mức độ hài lòng sinh viên nâng lên 90%. Đầu mối điều phối mới từ tháng 01/2027 là TS. Đỗ Minh Quân (Phòng Đào tạo).
- Lưu ý: Ngân sách LMS năm 2027 CHƯA được Hội đồng duyệt (sẽ họp chốt cuối Quý 1/2027), không được tự ước tính số tiền.

2. Chỉ tiêu An toàn Thông tin & Hạ tầng Cloud năm 2027:
- Ban An toàn Thông tin nâng tiêu chuẩn thời gian phát hiện & cô lập sự cố xuống dưới 15 phút; tổ chức 3 đợt diễn tập ứng cứu sự cố trong năm 2027 (tháng 3, tháng 7 và tháng 11/2027). Ngân sách an toàn thông tin năm 2027 được duyệt là 1,35 tỷ đồng.
- Hạ tầng Cloud & Lưu trữ: nâng độ sẵn sàng lên 99,95%, mở rộng dung lượng lưu trữ khả dụng lên 80 TB, sao lưu tự động 2 lần/ngày (cả sáng và tối). Thời gian di chuyển mở rộng dự kiến từ tháng 03/2027 đến tháng 09/2027. Ngân sách Cloud năm 2027 là 1,12 tỷ đồng.

3. Đào tạo Nội bộ năm 2027:
- Phòng Nhân sự đặt mục tiêu năm 2027 tăng lên 16 khóa chuyên đề (bổ sung chuyên đề Ứng dụng AI có trách nhiệm), tối thiểu 600 lượt học viên và tỷ lệ hoàn thành chứng chỉ nội bộ đạt 88%. Đầu mối tiếp tục là Bà Phạm Thu Trang. Ngân sách năm 2027 được duyệt tạm ứng là 450 triệu đồng.

4. Quy định chung giữ nguyên:
- Giữ nguyên chuẩn tuân thủ ISO/IEC 27001, quy chế báo cáo sự cố trong vòng 2 giờ, quy định lưu trữ hồ sơ kế toán tối thiểu 10 năm và yêu cầu hoàn thành đủ 80% thời lượng đào tạo nội bộ.`;

