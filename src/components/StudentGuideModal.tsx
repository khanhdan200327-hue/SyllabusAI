import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteStudentGuideImage,
  getStudentGuideImage,
  saveStudentGuideImage,
  type StudentGuideImageRecord,
  type StudentGuideKey,
} from '../utils/studentGuideDb.ts';
import { STUDENT_TEMPLATE_IDS } from '../data/studentTemplates2.ts';

const FONT_SERIF = '"Times New Roman", "Liberation Serif", Georgia, serif';

export interface StudentGuideModalProps {
  open: boolean;
  guideKey: StudentGuideKey;
  onChangeGuideKey: (key: StudentGuideKey) => void;
  templateTitle?: string;
  isAdmin: boolean;
  onApplyTemplate?: (templateId: string) => void;
  onNotify?: (msg: string) => void;
  onError?: (msg: string) => void;
  onClose: () => void;
}

const BUILTIN_GUIDE_KEYS = ['defer_exam', 'student_confirm', 'evidence_note'] as const;
type BuiltinGuideKey = (typeof BUILTIN_GUIDE_KEYS)[number];

const GUIDE_META: Record<
  BuiltinGuideKey,
  {
    tabLabel: string;
    title: string;
    subtitle: string;
    targetTemplateId: string;
    applyButtonLabel: string;
  }
> = {
  defer_exam: {
    tabLabel: 'HD Đơn hoãn thi',
    title: 'Hướng dẫn điền Đơn hoãn thi (DHT-SV-01)',
    subtitle:
      'Sơ đồ minh họa 2 trang A4 với các vị trí cần lưu ý khi trình bày lý do, liệt kê và đính kèm minh chứng.',
    targetTemplateId: STUDENT_TEMPLATE_IDS.DEFER_EXAM,
    applyButtonLabel: 'Áp dụng mẫu này ngay',
  },
  student_confirm: {
    tabLabel: 'HD Giấy xác nhận SV',
    title: 'Hướng dẫn điền Giấy xác nhận sinh viên (GXN-SV-01)',
    subtitle:
      'Sơ đồ minh họa 1 trang A4 chuẩn bố cục không kẻ bảng giữa trang, đường kẻ mảnh riêng biệt và chân trang ghim đáy.',
    targetTemplateId: STUDENT_TEMPLATE_IDS.CONFIRM,
    applyButtonLabel: 'Áp dụng mẫu này ngay',
  },
  evidence_note: {
    tabLabel: 'Lưu ý ảnh minh chứng',
    title: 'Lưu ý khi chuẩn bị và chèn ảnh minh chứng',
    subtitle:
      'Hướng dẫn định dạng ảnh hợp lệ, bố cục khung hình rõ nét và cách sắp xếp ảnh trong trang 2 Đơn hoãn thi.',
    targetTemplateId: STUDENT_TEMPLATE_IDS.DEFER_EXAM,
    applyButtonLabel: 'Áp dụng mẫu này ngay',
  },
};

function isBuiltinGuideKey(k: StudentGuideKey): k is BuiltinGuideKey {
  return k === 'defer_exam' || k === 'student_confirm' || k === 'evidence_note';
}

function resolveGuideMeta(guideKey: StudentGuideKey, templateTitle?: string) {
  if (isBuiltinGuideKey(guideKey)) {
    return { ...GUIDE_META[guideKey], isBuiltin: true as const };
  }
  const tplId = guideKey.replace(/^custom_/, '');
  const cleanTitle = (templateTitle || '').trim();
  return {
    tabLabel: 'Hướng dẫn điền mẫu',
    title: cleanTitle ? `Hướng dẫn điền mẫu: ${cleanTitle}` : 'Hướng dẫn điền mẫu',
    subtitle:
      'Xem ảnh hướng dẫn tùy chỉnh (nếu Quản trị viên đã tải lên) hoặc sơ đồ gợi ý chung cho biểu mẫu sinh viên.',
    targetTemplateId: tplId,
    applyButtonLabel: 'Áp dụng mẫu này ngay',
    isBuiltin: false as const,
  };
}

const RedBadge: React.FC<{ n: number; text: string }> = ({ n, text }) => (
  <span className="inline-flex items-center gap-1.5 rounded-md bg-white border border-[#9f1239] px-2 py-0.5 text-[10.5px] font-bold text-[#9f1239] shadow-sm">
    <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#b91c1c] text-[10px] font-bold text-white">
      {n}
    </span>
    <span>{text}</span>
  </span>
);

const DeferExamDefaultDiagram: React.FC = () => (
  <div className="space-y-6" style={{ fontFamily: FONT_SERIF }}>
    {/* Page 1 */}
    <div className="mx-auto w-[680px] max-w-none bg-white text-[#111111] border border-slate-300 shadow-lg px-10 py-8 space-y-3 text-[12px] leading-[1.6]">
      <div className="text-[10px] font-sans font-bold uppercase tracking-wider text-slate-400 text-right mb-1">
        Trang 1 / 2 — Mẫu đơn
      </div>
      <div className="grid grid-cols-12 gap-3 items-start pb-2">
        <div className="col-span-5 text-center leading-snug">
          <div className="text-[11px]">TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG]</div>
          <div className="text-[11px] font-bold">HỘI ĐỒNG THI KẾT THÚC HỌC PHẦN</div>
          <div className="mx-auto mt-1 h-[1px] w-1/3 bg-[#111111]" />
        </div>
        <div className="col-span-7 text-center leading-snug">
          <div className="text-[11px] font-bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
          <div className="inline-block">
            <div className="text-[11.5px] font-bold">Độc lập - Tự do - Hạnh phúc</div>
            <div className="mt-1 h-[1px] w-full bg-[#111111]" />
          </div>
        </div>
      </div>

      <div className="text-center pt-1">
        <div className="text-[17px] font-bold tracking-wide">ĐƠN HOÃN THI</div>
        <div className="mx-auto mt-1 h-[1px] w-36 bg-[#111111]" />
        <div className="mt-2 text-[12px]">
          <span className="font-bold">Kính gửi:</span> [Đơn vị khảo thí / đào tạo]
        </div>
      </div>

      <div className="space-y-1.5 pt-1 text-[11.5px]">
        <div>Họ và tên: ..........................................................................................................</div>
        <div>Mã số sinh viên: ..................................................................................................</div>
        <div className="grid grid-cols-2 gap-4">
          <div>Số điện thoại: ....................................</div>
          <div>Email: .................................................</div>
        </div>
        <div>Tên học phần: .....................................................................................................</div>
        <div>Mã học phần: ......................................................................................................</div>
        <div className="grid grid-cols-2 gap-4">
          <div>Học kỳ: ..............................................</div>
          <div>Năm học: ............................................</div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>Ngày thi: ............................................</div>
          <div>Giờ thi: ...............................................</div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>Phòng thi: ..........................................</div>
          <div>Lần thi: ...............................................</div>
        </div>
      </div>

      {/* Highlight (1) */}
      <div className="relative rounded border-2 border-[#9f1239] bg-rose-50/45 px-3 py-2 space-y-1">
        <div className="mb-1 flex items-center justify-between gap-2 font-sans">
          <RedBadge n={1} text="Ghi rõ lý do hoãn thi" />
        </div>
        <div className="font-bold">Lý do hoãn thi:</div>
        <div className="text-[11px] italic text-slate-600">
          Ví dụ: Bị ốm có chỉ định nghỉ ngơi từ cơ sở y tế đúng ngày thi / Tham gia công tác do nhà trường cử...
        </div>
        <div className="border-b border-dotted border-slate-500 h-3" />
      </div>

      {/* Highlight (2) */}
      <div className="relative rounded border-2 border-[#9f1239] bg-rose-50/45 px-3 py-2 space-y-1">
        <div className="mb-1 flex items-center justify-between gap-2 font-sans">
          <RedBadge n={2} text="Liệt kê minh chứng kèm theo" />
        </div>
        <div className="font-bold">Minh chứng kèm theo:</div>
        <div className="text-[11px] italic text-slate-600">
          Ví dụ: Giấy xác nhận khám bệnh / Giấy đề cử công tác / Giấy tờ liên quan khác (chụp rõ nét vào Trang 2).
        </div>
        <div className="border-b border-dotted border-slate-500 h-3" />
      </div>

      <div className="text-[11.5px] italic pt-1 leading-relaxed">
        Em xin cam đoan những nội dung trình bày trên là đúng sự thật và hoàn toàn chịu trách nhiệm trước Hội đồng thi nếu có sai sót.
      </div>

      <div className="grid grid-cols-2 pt-3">
        <div />
        <div className="text-center space-y-0.5">
          <div className="text-[11px] italic">[Địa danh], ngày ... tháng ... năm ...</div>
          <div className="font-bold text-[12px]">NGƯỜI LÀM ĐƠN</div>
          <div className="text-[10.5px] italic">(Ký, ghi rõ họ tên)</div>
          <div className="h-10" />
        </div>
      </div>
    </div>

    {/* Page 2 */}
    <div className="mx-auto w-[680px] max-w-none bg-white text-[#111111] border border-slate-300 shadow-lg px-10 py-8 space-y-4 text-[12px] leading-[1.6]">
      <div className="text-[10px] font-sans font-bold uppercase tracking-wider text-slate-400 text-right">
        Trang 2 / 2 — Hướng dẫn &amp; khung minh chứng
      </div>
      <div className="text-center">
        <div className="text-[16px] font-bold">HƯỚNG DẪN HỒ SƠ HOÃN THI</div>
        <div className="mx-auto mt-1 h-[1px] w-44 bg-[#111111]" />
      </div>
      <div className="space-y-1.5 text-[11.5px]">
        <div><strong>1. Tham gia công tác do nhà trường đề cử:</strong> đính kèm quyết định/giấy đề cử có xác nhận của đơn vị tổ chức.</div>
        <div><strong>2. Vấn đề sức khỏe có hồ sơ y tế:</strong> đính kèm giấy khám bệnh, đơn thuốc hoặc giấy ra viện đúng khoảng thời gian thi.</div>
        <div><strong>3. Gia đình có tang:</strong> đính kèm giấy tờ xác nhận hợp lệ và thông tin liên hệ của gia đình để đối chiếu khi cần.</div>
      </div>

      {/* Highlight (3) */}
      <div className="rounded border-2 border-[#9f1239] bg-rose-50/45 p-3 space-y-2">
        <div className="font-sans">
          <RedBadge n={3} text="Chèn ảnh minh chứng vào đây" />
        </div>
        <div className="border border-dashed border-[#111111]/60 bg-white min-h-[260px] flex flex-col items-center justify-center p-6 text-center space-y-2">
          <svg viewBox="0 0 120 80" className="w-24 h-16 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="8" y="10" width="104" height="60" rx="4" />
            <circle cx="34" cy="30" r="7" />
            <path d="M18 60 L44 38 L66 54 L84 40 L102 60" />
          </svg>
          <div className="text-[12px] font-semibold text-slate-700">[Chèn minh chứng tại đây]</div>
          <div className="text-[10.5px] font-sans text-slate-500 max-w-sm">
            Trong trình chỉnh sửa mẫu DHT-SV-01, tải lên 1 hoặc nhiều ảnh (.png, .jpg, .webp). Ảnh sẽ tự sắp xếp gọn trong khung này khi xem trước và xuất PDF / DOCX.
          </div>
        </div>
      </div>
    </div>
  </div>
);

const StudentConfirmDefaultDiagram: React.FC = () => (
  <div
    className="mx-auto w-[680px] max-w-none bg-white text-[#111111] border border-slate-300 shadow-lg px-10 py-8 flex flex-col justify-between min-h-[820px] text-[12px]"
    style={{ fontFamily: FONT_SERIF }}
  >
    <div className="space-y-4">
      <div className="rounded border-2 border-[#9f1239] bg-rose-50/40 p-2.5">
        <div className="mb-1.5 font-sans">
          <RedBadge n={1} text="Điền tên cơ quan chủ quản, tên trường và số hiệu xác nhận" />
        </div>
        <div className="grid grid-cols-12 gap-3 items-start">
          <div className="col-span-5 text-center leading-snug">
            <div className="text-[10.5px]">[CƠ QUAN CHỦ QUẢN]</div>
            <div className="text-[11px] font-bold">TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG]</div>
            <div className="mx-auto mt-1 h-[1px] w-1/3 bg-[#111111]" />
            <div className="mt-1 text-[10.5px]">Số: …… /GXN-[VIẾT TẮT]</div>
          </div>
          <div className="col-span-7 text-center leading-snug">
            <div className="text-[10.5px] font-bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
            <div className="inline-block">
              <div className="text-[11px] font-bold">Độc lập - Tự do - Hạnh phúc</div>
              <div className="mt-1 h-[1px] w-full bg-[#111111]" />
            </div>
          </div>
        </div>
      </div>

      <div className="text-center pt-1">
        <div className="text-[18px] font-bold">GIẤY XÁC NHẬN</div>
        <div className="text-[12.5px] font-bold mt-0.5">TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG]</div>
        <div className="mx-auto mt-1 h-[1px] w-36 bg-[#111111]" />
      </div>

      <div className="rounded border-2 border-[#9f1239] bg-rose-50/40 p-3 space-y-1 leading-[1.75]">
        <div className="mb-1.5 font-sans">
          <RedBadge n={2} text="Nhập thông tin sinh viên chính xác, không kẻ bảng giữa trang" />
        </div>
        <div>Chứng nhận sinh viên: [Họ và tên sinh viên]</div>
        <div>MSSV: [Mã số sinh viên]</div>
        <div className="grid grid-cols-2 gap-4">
          <div>Sinh ngày: [DD/MM/YYYY]</div>
          <div>tại: [Tỉnh / Thành phố]</div>
        </div>
        <div>Địa chỉ thường trú: [Địa chỉ giả lập]</div>
        <div>Là sinh viên bậc: [Đại học chính quy]</div>
        <div>Hiện đang học lớp: [Mã lớp · Học kỳ · Năm học]</div>
        <div>Khóa học: [YYYY - YYYY]</div>
        <div>Mục đích cấp: [Mục đích xác nhận]</div>
      </div>

      <div className="rounded border-2 border-[#9f1239] bg-rose-50/40 p-2.5">
        <div className="mb-1 font-sans">
          <RedBadge n={3} text="Khối chữ ký lệch phải (con dấu tròn mặc định đang ẩn)" />
        </div>
        <div className="grid grid-cols-2">
          <div />
          <div className="text-center leading-snug">
            <div className="text-[11px] italic">[Địa danh], ngày ... tháng ... năm ...</div>
            <div className="font-bold mt-1">KT. HIỆU TRƯỞNG</div>
            <div className="font-bold">PHÓ HIỆU TRƯỞNG</div>
            <div className="h-12" />
            <div className="font-bold">[Họ tên người ký]</div>
          </div>
        </div>
      </div>
    </div>

    <div className="pt-4">
      <div className="h-[1px] w-full bg-[#111111]" />
      <div className="text-center text-[10.5px] mt-1.5 leading-snug">
        <div>TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG] – [Địa chỉ]</div>
        <div>ĐT: [Số điện thoại] – Website: [Tên miền]</div>
      </div>
    </div>
  </div>
);

const EvidenceNoteDefaultDiagram: React.FC = () => (
  <div className="mx-auto w-[680px] max-w-none bg-white text-[#111111] border border-slate-300 shadow-lg px-9 py-7 space-y-5 font-sans">
    <div className="text-center border-b border-slate-200 pb-3">
      <div className="text-base font-bold text-[#9f1239]">
        HƯỚNG DẪN CHỤP &amp; CHÈN ẢNH MINH CHỨNG ĐẠT CHUẨN
      </div>
      <p className="text-xs text-slate-600 mt-1">
        Áp dụng cho khung <span className="font-semibold">[Chèn minh chứng tại đây]</span> tại Trang 2 mẫu DHT-SV-01
      </p>
    </div>

    <div className="grid grid-cols-2 gap-4">
      <div className="rounded-xl border-2 border-emerald-500/70 bg-emerald-50/45 p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white text-[11px]">
            ✓
          </span>
          <span>NÊN THỰC HIỆN</span>
        </div>
        <div className="bg-white border border-emerald-300 rounded-md h-28 flex items-center justify-center p-3">
          <div className="w-32 h-22 border border-slate-400 rounded-xs p-2 space-y-1.5">
            <div className="h-1.5 w-3/4 bg-slate-700 rounded-full" />
            <div className="h-1 w-full bg-slate-300 rounded-full" />
            <div className="h-1 w-5/6 bg-slate-300 rounded-full" />
            <div className="h-1 w-4/5 bg-slate-300 rounded-full" />
            <div className="h-3 w-8 rounded-full border border-rose-400/70 ml-auto mt-1" />
          </div>
        </div>
        <ul className="text-[11px] text-slate-700 space-y-1 list-disc pl-4">
          <li>Định dạng hợp lệ: <strong>.PNG, .JPG, .WEBP</strong>.</li>
          <li>Chụp thẳng góc, đủ sáng, rõ 4 mép giấy tờ.</li>
          <li>Chữ, ngày cấp và thông tin xác nhận đọc rõ.</li>
        </ul>
      </div>

      <div className="rounded-xl border-2 border-[#9f1239] bg-rose-50/45 p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-[#9f1239]">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#b91c1c] text-white text-[11px]">
            !
          </span>
          <span>CẦN TRÁNH</span>
        </div>
        <div className="bg-white border border-rose-300 rounded-md h-28 flex items-center justify-center p-3">
          <div className="w-32 h-22 border border-slate-400 rounded-xs p-2 space-y-1.5 rotate-12 opacity-60 blur-[1px]">
            <div className="h-1.5 w-2/3 bg-slate-500 rounded-full" />
            <div className="h-1 w-full bg-slate-300 rounded-full" />
            <div className="h-1 w-1/2 bg-slate-300 rounded-full" />
          </div>
        </div>
        <ul className="text-[11px] text-slate-700 space-y-1 list-disc pl-4">
          <li>Ảnh bị mờ, lóa đèn, bóng che hoặc mất góc.</li>
          <li>Chụp nghiêng quá nhiều khiến chữ khó đọc.</li>
          <li>Tải lên ảnh chứa dữ liệu nhạy cảm không cần thiết khi trình diễn.</li>
        </ul>
      </div>
    </div>

    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-[11.5px] text-slate-700 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <RedBadge n={1} text="Định dạng" />
        <span>Chỉ chấp nhận ảnh .png, .jpg, .webp (tối đa 10 MB đối với ảnh hướng dẫn tùy chỉnh).</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <RedBadge n={2} text="Nhiều ảnh" />
        <span>Có thể tải 1 hoặc nhiều ảnh minh chứng; hệ thống tự xếp lưới gọn bên trong khung Trang 2.</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <RedBadge n={3} text="Xuất tệp" />
        <span>Khi xuất PDF hoặc DOCX, toàn bộ ảnh minh chứng đã tải được nhúng trực tiếp vào Trang 2.</span>
      </div>
    </div>
  </div>
);

const CustomTemplateDefaultDiagram: React.FC<{ title?: string }> = ({ title }) => (
  <div className="mx-auto w-[680px] max-w-none bg-white text-[#111111] border border-slate-300 shadow-lg px-10 py-8 space-y-5 font-sans">
    <div className="text-center border-b border-slate-200 pb-3">
      <div className="text-base font-bold text-teal-800">
        {title ? `HƯỚNG DẪN ĐIỀN MẪU: ${title.toUpperCase()}` : 'HƯỚNG DẪN ĐIỀN BIỂU MẪU SINH VIÊN'}
      </div>
      <p className="text-xs text-slate-600 mt-1">
        Sơ đồ gợi ý chung — Quản trị viên có thể bấm &quot;Thay đổi ảnh&quot; để gắn ảnh hướng dẫn riêng cho biểu mẫu này.
      </p>
    </div>

    <div className="rounded-lg border border-teal-300 bg-teal-50/45 p-4 space-y-2.5 text-xs text-slate-800">
      <div className="flex items-start gap-2.5">
        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white text-[11px] font-bold">
          1
        </span>
        <div>
          <div className="font-bold">Phần đầu trang &amp; thông tin chung</div>
          <p className="text-slate-600 mt-0.5">Kiểm tra tên cơ quan/trường, số hiệu (nếu có), ngày tháng và kính gửi ở mục <strong>1. Đầu trang &amp; thông tin chính</strong>.</p>
        </div>
      </div>
      <div className="flex items-start gap-2.5">
        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white text-[11px] font-bold">
          2
        </span>
        <div>
          <div className="font-bold">Phần nội dung &amp; bảng kê</div>
          <p className="text-slate-600 mt-0.5">Điền đầy đủ các trường thông tin tại mục <strong>2. Nội dung biểu mẫu</strong>. Chỉ dùng dữ liệu giả lập khi trình diễn.</p>
        </div>
      </div>
      <div className="flex items-start gap-2.5">
        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white text-[11px] font-bold">
          3
        </span>
        <div>
          <div className="font-bold">Chữ ký &amp; xuất tệp</div>
          <p className="text-slate-600 mt-0.5">Kiểm tra bố cục A4 bên phải, cập nhật tên người ký tại mục <strong>3. Chữ ký &amp; con dấu</strong> rồi bấm xuất <strong>.docx / .pdf</strong>.</p>
        </div>
      </div>
    </div>
  </div>
);

export const StudentGuideModal: React.FC<StudentGuideModalProps> = ({
  open,
  guideKey,
  onChangeGuideKey,
  templateTitle,
  isAdmin,
  onApplyTemplate,
  onNotify,
  onError,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [customRecord, setCustomRecord] = useState<StudentGuideImageRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [localError, setLocalError] = useState('');
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setLocalError('');
    setConfirmRestore(false);
    setZoom(1);
    getStudentGuideImage(guideKey)
      .then((rec) => {
        if (active) setCustomRecord(rec);
      })
      .catch(() => {
        if (active) setCustomRecord(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, guideKey]);

  if (!open) return null;

  const meta = resolveGuideMeta(guideKey, templateTitle);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSaving(true);
    setLocalError('');
    try {
      const saved = await saveStudentGuideImage(guideKey, file);
      setCustomRecord(saved);
      setConfirmRestore(false);
      onNotify?.(`Đã lưu ảnh hướng dẫn tùy chỉnh cho "${meta.tabLabel}".`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể lưu ảnh hướng dẫn.';
      setLocalError(msg);
      onError?.(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRestore = async () => {
    setSaving(true);
    setLocalError('');
    try {
      await deleteStudentGuideImage(guideKey);
      setCustomRecord(null);
      setConfirmRestore(false);
      onNotify?.(`Đã khôi phục sơ đồ hướng dẫn mặc định cho "${meta.tabLabel}".`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể khôi phục ảnh mặc định.';
      setLocalError(msg);
      onError?.(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4">
      <div className="relative flex flex-col w-full max-w-5xl h-[92vh] rounded-2xl border border-slate-300/80 dark:border-white/15 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex flex-wrap items-start justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-white/10">
          <div className="space-y-1 min-w-0">
            <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
              {meta.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{meta.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Submenu tabs + zoom + Admin-only actions */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/85 dark:bg-slate-800/50">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-md bg-teal-600 dark:bg-teal-500 px-2.5 py-1 text-xs font-semibold text-white dark:text-slate-950 shadow-xs">
              {meta.tabLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Zoom controls */}
            <div className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                aria-label="Thu nhỏ"
                className="p-0.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[40px] text-center font-semibold tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                aria-label="Phóng to"
                className="p-0.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                title="Đặt lại 100%"
                className="p-0.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border-l border-slate-200 dark:border-white/10 pl-1"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>

            {/* Admin-only controls — completely hidden for Editor & Viewer */}
            {isAdmin && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2942] dark:bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163A5C] dark:hover:bg-sky-500 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5" />
                  )}
                  <span>Thay đổi ảnh</span>
                </button>
                {customRecord && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmRestore(true)}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Khôi phục ảnh mặc định</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Inline confirmation banner for Admin restoring default image */}
        {isAdmin && confirmRestore && (
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-5 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-300/70 dark:border-amber-500/30 text-xs text-amber-900 dark:text-amber-100">
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>Xóa ảnh hướng dẫn tùy chỉnh hiện tại và quay về sơ đồ mặc định?</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmRestore(false)}
                className="rounded-md border border-slate-300 dark:border-white/20 bg-white dark:bg-slate-800 px-2.5 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmRestore()}
                className="rounded-md bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                Xác nhận khôi phục
              </button>
            </div>
          </div>
        )}

        {localError && (
          <div className="shrink-0 px-5 py-2 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-300/70 text-xs font-medium text-rose-800 dark:text-rose-200">
            {localError}
          </div>
        )}

        {/* Scrollable & zoomable viewer body */}
        <div className="flex-1 overflow-auto bg-slate-200/85 dark:bg-slate-950/85 p-5 sm:p-6">
          {loading ? (
            <div className="h-full flex items-center justify-center text-slate-500 gap-2 text-xs">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Đang tải hướng dẫn...</span>
            </div>
          ) : (
            <div
              className="origin-top mx-auto flex flex-col items-center transition-transform duration-150"
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: 'top center',
              }}
            >
              {customRecord ? (
                <div className="bg-white rounded-lg border border-slate-300 shadow-lg p-3 max-w-[900px]">
                  <img
                    src={customRecord.dataUrl}
                    alt={meta.title}
                    className="max-w-full max-h-[75vh] object-contain mx-auto rounded"
                  />
                </div>
              ) : guideKey === 'defer_exam' ? (
                <DeferExamDefaultDiagram />
              ) : guideKey === 'student_confirm' ? (
                <StudentConfirmDefaultDiagram />
              ) : guideKey === 'evidence_note' ? (
                <EvidenceNoteDefaultDiagram />
              ) : (
                <CustomTemplateDefaultDiagram title={templateTitle} />
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {customRecord
              ? `Đang hiển thị ảnh tùy chỉnh (${customRecord.fileName}).`
              : 'Đang hiển thị sơ đồ hướng dẫn mặc định với dữ liệu giả lập trung tính.'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-white/15 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Đóng
            </button>
            {onApplyTemplate && (
              <button
                type="button"
                onClick={() => onApplyTemplate(meta.targetTemplateId)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2 text-xs font-bold text-white dark:text-slate-950 shadow-sm transition-colors"
              >
                <span>{meta.applyButtonLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
