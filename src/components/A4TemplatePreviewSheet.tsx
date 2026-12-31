import { Maximize2 } from 'lucide-react';
import React from 'react';
import type { SuggestedTemplate, TemplateLayoutBlock } from '../services/apiClient.ts';
import {
  getDomainVisualTheme,
  getTemplateLayoutIndex,
  getUniqueLayoutSpec,
  parseUserDocumentBrief,
} from '../utils/uniqueA4Layout.ts';
import {
  DEFAULT_STAMP_CONFIG,
  OfficialStampSvg,
  type StampAndSignatureConfig,
} from './OfficialStampSvg.tsx';
import { UniqueA4FrameSvg } from './UniqueA4FrameSvg.tsx';

interface A4TemplatePreviewSheetProps {
  template: SuggestedTemplate;
  mode?: 'thumb' | 'modal';
  userPrompt?: string;
  layoutIndex?: number;
  onClick?: () => void;
  className?: string;
  customOrgName?: string;
  customPlaceDate?: string;
  customSigner?: string;
  superiorOrg?: string;
  docNumber?: string;
  recipientLine?: string;
  stampConfig?: StampAndSignatureConfig;
  coverDataUrl?: string;
  editable?: boolean;
  onUpdateLayoutBlock?: (blockId: string, patch: Partial<TemplateLayoutBlock>) => void;
}

interface EditableBlockTextProps {
  value: string;
  editable: boolean;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  onCommit: (nextValue: string) => void;
}

const EditableBlockText: React.FC<EditableBlockTextProps> = ({
  value,
  editable,
  placeholder,
  className = '',
  style,
  onCommit,
}) => {
  if (!editable) {
    return (
      <div className={className} style={style}>
        {value || placeholder || ''}
      </div>
    );
  }
  return (
    <div
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      tabIndex={0}
      title="Nhấn để chỉnh sửa trực tiếp"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onBlur={(e) => {
        const next = (e.currentTarget.innerText || '').normalize('NFC').replace(/\r\n/g, '\n');
        if (next !== value) {
          onCommit(next);
        }
      }}
      className={`${className} outline-none cursor-text rounded-[2px] hover:ring-1 hover:ring-sky-400/70 focus:ring-2 focus:ring-sky-500 focus:bg-sky-50/40 transition-shadow`}
      style={{ ...style, whiteSpace: 'pre-wrap' }}
    >
      {value || placeholder || ''}
    </div>
  );
};

export const DOMAIN_ACCENTS: Record<string, { bg: string; text: string; border: string; hex: string }> = {
  'Hành chính – Pháp lý': { bg: 'bg-slate-50', text: 'text-slate-900', border: 'border-slate-700', hex: '#111111' },
  'Y tế – Cộng đồng': { bg: 'bg-teal-50', text: 'text-teal-800', border: 'border-teal-700', hex: '#1f6e78' },
  'Giáo dục – Đại học': { bg: 'bg-rose-50', text: 'text-rose-900', border: 'border-rose-800', hex: '#7a1f2b' },
  'Nghiên cứu khoa học': { bg: 'bg-rose-50', text: 'text-rose-950', border: 'border-rose-800', hex: '#6b2135' },
  'Chuyển đổi số – CNTT': { bg: 'bg-slate-50', text: 'text-slate-800', border: 'border-slate-700', hex: '#1e3a4c' },
  'Kinh doanh': { bg: 'bg-slate-50', text: 'text-slate-900', border: 'border-slate-800', hex: '#142c47' },
  'Marketing – Truyền thông': { bg: 'bg-orange-50', text: 'text-orange-900', border: 'border-orange-700', hex: '#b35c3e' },
  'Nhân sự': { bg: 'bg-slate-50', text: 'text-slate-800', border: 'border-slate-600', hex: '#334155' },
  'Tài chính – Kế toán': { bg: 'bg-slate-50', text: 'text-slate-800', border: 'border-slate-700', hex: '#1e3242' },
  'Xây dựng – Kỹ thuật': { bg: 'bg-gray-50', text: 'text-gray-800', border: 'border-gray-700', hex: '#374151' },
  'Sản xuất – Vận hành': { bg: 'bg-slate-50', text: 'text-slate-800', border: 'border-slate-700', hex: '#2c3e50' },
  'Logistics': { bg: 'bg-slate-50', text: 'text-slate-800', border: 'border-slate-700', hex: '#1d4354' },
  'Nông nghiệp – Môi trường': { bg: 'bg-emerald-50', text: 'text-emerald-900', border: 'border-emerald-800', hex: '#2d5243' },
  'Du lịch – Khách sạn': { bg: 'bg-teal-50', text: 'text-teal-800', border: 'border-teal-700', hex: '#2a7b76' },
  'Sự kiện – Hội thảo': { bg: 'bg-cyan-50', text: 'text-cyan-900', border: 'border-cyan-800', hex: '#316b78' },
  'Cộng đồng – Thiện nguyện': { bg: 'bg-emerald-50', text: 'text-emerald-900', border: 'border-emerald-700', hex: '#2d7a64' },
  'Pháp chế – Tuân thủ': { bg: 'bg-slate-50', text: 'text-slate-900', border: 'border-slate-800', hex: '#111111' },
  'Mua sắm – Đấu thầu': { bg: 'bg-slate-50', text: 'text-slate-900', border: 'border-slate-800', hex: '#111111' },
  'Bất động sản': { bg: 'bg-stone-50', text: 'text-stone-900', border: 'border-stone-700', hex: '#3a322c' },
  'Chăm sóc khách hàng': { bg: 'bg-slate-50', text: 'text-slate-800', border: 'border-slate-700', hex: '#26465d' },
};

export function getTemplateAccentHex(domain?: string, _style?: string): string {
  return getDomainVisualTheme(domain).primary;
}

/**
 * Con dấu tròn đỏ minh họa nội bộ (2 vòng viền #c81e1e, opacity 0.82, xoay -8deg).
 * Chỉ ghi tên đơn vị ban hành — tuyệt đối KHÔNG sử dụng quốc huy.
 */
const InternalRedSealSvg: React.FC<{ unitName: string; size: number }> = ({ unitName, size }) => {
  const cleanUnit = (unitName || 'ĐƠN VỊ BAN HÀNH').normalize('NFC').trim().toUpperCase();
  const words = cleanUnit.split(/\s+/).filter(Boolean);
  const line1 = words.slice(0, Math.min(2, words.length)).join(' ');
  const line2 = words.length > 2 ? words.slice(2, 5).join(' ') : 'NỘI BỘ';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      width={size}
      height={size}
      aria-hidden="true"
      className="pointer-events-none select-none"
      style={{ opacity: 0.82, transform: 'rotate(-8deg)' }}
    >
      <circle cx="60" cy="60" r="54" fill="none" stroke="#c81e1e" strokeWidth="3.2" />
      <circle cx="60" cy="60" r="46" fill="none" stroke="#c81e1e" strokeWidth="1.2" />
      <line x1="20" y1="45" x2="100" y2="45" stroke="#c81e1e" strokeWidth="0.9" />
      <line x1="20" y1="75" x2="100" y2="75" stroke="#c81e1e" strokeWidth="0.9" />
      <text
        x="60"
        y="36"
        textAnchor="middle"
        fill="#c81e1e"
        fontSize="8.5"
        fontWeight="700"
        fontFamily="Times New Roman, serif"
      >
        DẤU MINH HỌA
      </text>
      <text
        x="60"
        y="57"
        textAnchor="middle"
        fill="#c81e1e"
        fontSize="8.8"
        fontWeight="700"
        fontFamily="Times New Roman, serif"
      >
        {line1.slice(0, 14)}
      </text>
      <text
        x="60"
        y="69"
        textAnchor="middle"
        fill="#c81e1e"
        fontSize="8.2"
        fontWeight="700"
        fontFamily="Times New Roman, serif"
      >
        {line2.slice(0, 16)}
      </text>
      <text
        x="60"
        y="90"
        textAnchor="middle"
        fill="#c81e1e"
        fontSize="7.6"
        fontWeight="700"
        fontFamily="Times New Roman, serif"
      >
        LƯU HÀNH NỘI BỘ
      </text>
    </svg>
  );
};

export const A4TemplatePreviewSheet: React.FC<A4TemplatePreviewSheetProps> = ({
  template,
  mode = 'thumb',
  userPrompt,
  layoutIndex,
  onClick,
  className = '',
  customOrgName,
  customPlaceDate,
  customSigner,
  superiorOrg,
  docNumber,
  recipientLine,
  stampConfig,
  coverDataUrl,
  editable = false,
  onUpdateLayoutBlock,
}) => {
  const isModal = mode === 'modal';
  const domain = (template.domain || 'Hành chính – Pháp lý').normalize('NFC');
  const style = (template.style || 'Hành chính chuẩn').normalize('NFC');
  const docTypeRaw = (template.docType || 'Văn bản').normalize('NFC');
  const sections = template.sections || [];

  const n =
    typeof layoutIndex === 'number' && Number.isFinite(layoutIndex)
      ? ((Math.floor(layoutIndex) % 1200) + 1200) % 1200
      : getTemplateLayoutIndex(template);
  const spec = getUniqueLayoutSpec(n, domain);

  // Bóc trực tiếp nội dung từ mô tả người dùng nhập ở bước trước
  const brief = parseUserDocumentBrief(
    userPrompt,
    docTypeRaw,
    (template.name || '').normalize('NFC')
  );

  const displayTitle = (
    !isModal && brief.hasUserPrompt
      ? brief.docTitle
      : template.name || brief.docTitle || 'Tài liệu theo yêu cầu'
  ).normalize('NFC');

  const displayOrg = (
    customOrgName ||
    (!isModal && brief.hasUserPrompt ? brief.orgName : template.issuingAgency || brief.orgName) ||
    'ĐƠN VỊ BAN HÀNH'
  )
    .normalize('NFC')
    .trim();

  const displaySuperiorOrg = (superiorOrg ?? '').normalize('NFC').trim();
  const displayDocNumber = (docNumber || `${100 + (n % 899)}/${spec.code.slice(1)}`).normalize('NFC');
  const displayRecipient = (recipientLine || 'Các đơn vị, cá nhân liên quan').normalize('NFC').trim();
  const displayPlaceDate = (
    customPlaceDate ||
    (!isModal && brief.hasUserPrompt ? brief.locationDate : template.placeDate || brief.locationDate) ||
    (isModal ? 'Ngày ... tháng ... năm ...' : '..., ngày ... tháng ... năm ...')
  ).normalize('NFC');
  const displaySigner = (customSigner || template.signer || 'THỦ TRƯỞNG ĐƠN VỊ').normalize('NFC');

  const cleanSectionTitles = sections
    .map((s) =>
      (s.title || '')
        .normalize('NFC')
        .replace(/\s*\([^)]*\)\s*$/, '')
        .trim()
    )
    .filter(Boolean);

  const previewLines: string[] = (() => {
    if (!isModal && brief.hasUserPrompt && brief.keyLines.length > 0) {
      if (brief.keyLines.length >= 4) return brief.keyLines.slice(0, 6);
      const merged = [...brief.keyLines];
      for (const secTitle of cleanSectionTitles) {
        if (merged.length >= 5) break;
        if (!merged.includes(secTitle)) merged.push(secTitle);
      }
      return merged.slice(0, 6);
    }
    if (cleanSectionTitles.length > 0) return cleanSectionTitles.slice(0, isModal ? 8 : 5);
    return ['Nội dung chi tiết được biên soạn theo yêu cầu người dùng.'];
  })();

  const formatSentenceSubject = (rawTitle: string): string => {
    const cleaned = (rawTitle || '').normalize('NFC').trim();
    if (!cleaned) return '';
    const letters = cleaned.replace(/[^A-Za-zÀ-ỹ]/g, '');
    const upperCount = cleaned.replace(/[^A-ZÀ-Ỹ]/g, '').length;
    if (letters.length > 4 && upperCount / letters.length > 0.8) {
      const lower = cleaned.toLocaleLowerCase('vi-VN');
      return lower.charAt(0).toLocaleUpperCase('vi-VN') + lower.slice(1);
    }
    return cleaned;
  };

  const coverBanner =
    isModal && coverDataUrl ? (
      <div className="mb-2 overflow-hidden rounded border border-slate-200 max-h-24 shrink-0">
        <img src={coverDataUrl} alt="Ảnh bìa" className="w-full h-20 object-cover object-center" />
      </div>
    ) : null;

  // 1. NHÓM HÀNH CHÍNH & CÔNG VỤ — Giấy trắng trơn, KHÔNG viền SVG màu hay dải màu bên hông
  // Thể thức chuẩn văn bản hành chính Việt Nam (Times New Roman, mực #111111, line-height 1.45)
  const renderAdminLayout = () => {
    const docTypeHead = (
      isModal
        ? (template.name || '').includes(':')
          ? (template.name || '').split(':')[0].trim()
          : docTypeRaw
        : brief.docTypeLabel || docTypeRaw
    ).toLocaleUpperCase('vi-VN');

    const rawSubject =
      isModal && (template.name || '').includes(':')
        ? (template.name || '').split(':').slice(1).join(':').trim()
        : displayTitle
            .replace(new RegExp(`^${docTypeHead}\\s*[–—:-]*\\s*`, 'i'), '')
            .trim() || displayTitle;
    const adminSubject = formatSentenceSubject(rawSubject);

    const hasAppendixTable = /báo\s+cáo|kế\s+hoạch|phiếu|quy\s+trình/i.test(docTypeRaw);
    const isMinutes = /biên\s+bản|thỏa\s+thuận/i.test(docTypeRaw);

    const activeStamp: StampAndSignatureConfig | null = isModal
      ? stampConfig || {
          ...DEFAULT_STAMP_CONFIG,
          enabled: true,
          opacity: 0.82,
          inkColor: '#c81e1e',
          rotationDeg: -8,
          outerTopText: displaySuperiorOrg || 'DẤU MINH HỌA NỘI BỘ',
          outerBottomText: displayPlaceDate.split(',')[0]?.trim() || 'NỘI BỘ',
          centerText: displayOrg,
          offsetX: -24,
          signerFullName: '',
        }
      : null;

    const modalParagraphs = sections.map((s, sIdx) => {
      const text = (s.content || s.promptGuide || '').normalize('NFC').trim();
      const lines = text
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      return {
        key: s.id || `sec-${sIdx}`,
        title: (s.title || '').normalize('NFC').trim(),
        lines:
          lines.length > 0
            ? lines
            : ['Nội dung mục này sẽ được hoàn thiện theo yêu cầu thực tế của đơn vị.'],
      };
    });

    return (
      <div
        className={`w-full flex flex-col justify-between bg-white ${
          isModal ? 'min-h-[540px] px-7 py-8 sm:px-8 sm:py-9' : 'h-full px-3 py-3'
        }`}
        style={{
          fontFamily: '"Times New Roman", "Liberation Serif", Georgia, serif',
          color: '#111111',
          backgroundColor: '#ffffff',
          lineHeight: 1.45,
          overflow: 'visible',
        }}
      >
        <div>
          {/* Đầu trang 2 cột chuẩn văn bản hành chính Việt Nam */}
          <div
            className={`grid grid-cols-12 items-start ${isModal ? 'gap-2 mb-2' : 'gap-1 mb-1'}`}
            style={{ lineHeight: 1.35 }}
          >
            {/* Cột trái */}
            <div className="col-span-5 text-center">
              {displaySuperiorOrg && (
                <div
                  className="uppercase"
                  style={{ fontSize: isModal ? '8.5px' : '4px', fontWeight: 400, color: '#111111' }}
                >
                  {displaySuperiorOrg}
                </div>
              )}
              <div
                className="uppercase font-bold"
                style={{
                  fontSize: isModal ? '9px' : '4.4px',
                  fontWeight: 700,
                  color: '#111111',
                  lineHeight: 1.35,
                  textDecoration: 'none',
                }}
              >
                {displayOrg}
              </div>
              {/* Đường kẻ ngang riêng rộng 1/3 cột, không dùng text-decoration */}
              <span
                style={{
                  display: 'block',
                  width: '33.333%',
                  height: '1px',
                  backgroundColor: '#111111',
                  margin: isModal ? '4px auto 5px' : '2px auto 2px',
                }}
              />
              <div style={{ fontSize: isModal ? '8.5px' : '3.9px', color: '#111111' }}>
                Số: {displayDocNumber}
              </div>
            </div>

            {/* Cột phải */}
            <div className="col-span-7 text-center">
              <div
                className="uppercase font-bold"
                style={{
                  fontSize: isModal ? '9px' : '4.2px',
                  fontWeight: 700,
                  color: '#111111',
                  lineHeight: 1.3,
                }}
              >
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
              </div>
              <div className="mt-0.5">
                <span className="inline-block max-w-full" style={{ textDecoration: 'none' }}>
                  <span
                    className="font-bold"
                    style={{
                      display: 'block',
                      fontSize: isModal ? '9px' : '4.2px',
                      fontWeight: 700,
                      color: '#111111',
                      lineHeight: 1.35,
                      textDecoration: 'none',
                    }}
                  >
                    Độc lập - Tự do - Hạnh phúc
                  </span>
                  <span
                    style={{
                      display: 'block',
                      height: '1px',
                      width: '100%',
                      backgroundColor: '#111111',
                      margin: isModal ? '4px auto 0' : '1.5px auto 0',
                    }}
                  />
                </span>
              </div>
              <div
                className="italic text-right truncate"
                style={{
                  fontSize: isModal ? '8.5px' : '3.8px',
                  color: '#111111',
                  marginTop: isModal ? '6px' : '2.5px',
                }}
              >
                {displayPlaceDate}
              </div>
            </div>
          </div>

          {coverBanner}

          {/* Tiêu đề loại văn bản & Trích yếu */}
          <div
            className="text-center"
            style={{
              marginTop: isModal ? '16px' : '7px',
              marginBottom: isModal ? '10px' : '4px',
              overflow: 'visible',
            }}
          >
            <div
              className="uppercase font-bold"
              style={{
                fontSize: isModal ? '13.5px' : '6.8px',
                fontWeight: 700,
                color: '#111111',
                lineHeight: 1.4,
                textDecoration: 'none',
              }}
            >
              {docTypeHead}
            </div>
            {adminSubject && (
              <div className="mt-0.5" style={{ overflow: 'visible' }}>
                <div className="inline-block max-w-full" style={{ textDecoration: 'none' }}>
                  <span
                    className="font-bold line-clamp-2"
                    style={{
                      display: 'block',
                      fontSize: isModal ? '11.5px' : '5.2px',
                      fontWeight: 700,
                      color: '#111111',
                      lineHeight: 1.4,
                      textDecoration: 'none',
                    }}
                  >
                    {adminSubject}
                  </span>
                  <span
                    style={{
                      display: 'block',
                      height: '1px',
                      width: isModal ? '48%' : '40%',
                      backgroundColor: '#111111',
                      margin: isModal ? '4px auto 0' : '2px auto 0',
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Kính gửi */}
          {!isMinutes && (recipientLine || !isModal) && (
            <div
              className="text-center"
              style={{
                fontSize: isModal ? '10px' : '4.4px',
                color: '#111111',
                marginBottom: isModal ? '10px' : '4px',
                lineHeight: 1.4,
              }}
            >
              <span className="font-bold italic">Kính gửi:</span>{' '}
              <span>{displayRecipient}</span>
            </div>
          )}

          {/* Thân văn bản */}
          <div
            style={{
              fontSize: isModal ? '10px' : '4.45px',
              lineHeight: 1.45,
              color: '#111111',
              textAlign: 'justify',
            }}
          >
            {isModal ? (
              <>
                {modalParagraphs.map((sec) => (
                  <div key={sec.key} style={{ marginBottom: '8px' }}>
                    {sec.title && (
                      <div
                        className="font-bold"
                        style={{
                          textIndent: 0,
                          textAlign: 'left',
                          marginBottom: '3px',
                          color: '#111111',
                          lineHeight: 1.45,
                        }}
                      >
                        {sec.title}
                      </div>
                    )}
                    {sec.lines.map((line, lIdx) => (
                      <p
                        key={lIdx}
                        style={{
                          textIndent: '28px',
                          marginBottom: '3px',
                          textAlign: 'justify',
                          color: '#111111',
                          lineHeight: 1.45,
                          whiteSpace: 'pre-wrap',
                        }}
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                ))}
                <p style={{ textIndent: '28px', textAlign: 'justify', color: '#111111' }}>
                  Trân trọng thông báo và đề nghị các đơn vị, cá nhân liên quan nghiêm túc triển khai thực hiện./.
                </p>
              </>
            ) : (
              <>
                <p
                  className="italic"
                  style={{
                    textIndent: '9px',
                    marginBottom: '2.5px',
                    textAlign: 'justify',
                  }}
                >
                  Căn cứ yêu cầu công tác thực tế của {displayOrg.toLocaleLowerCase('vi-VN')};
                </p>
                {previewLines.slice(0, hasAppendixTable ? 3 : 4).map((line, idx) => (
                  <div key={idx} style={{ marginBottom: '2px' }}>
                    <div
                      className="font-bold"
                      style={{ textIndent: 0, textAlign: 'left', lineHeight: 1.35 }}
                    >
                      {idx + 1}. {line.length > 56 ? `${line.slice(0, 54)}...` : line}
                    </div>
                  </div>
                ))}
                {hasAppendixTable && (
                  <table
                    className="w-full border-collapse my-1"
                    style={{ fontSize: '3.9px', border: '0.6px solid #111111' }}
                  >
                    <thead>
                      <tr>
                        <th className="px-1 py-0.5 text-center" style={{ border: '0.5px solid #111111', width: '14%' }}>STT</th>
                        <th className="px-1 py-0.5 text-left" style={{ border: '0.5px solid #111111' }}>Nội dung / Chỉ tiêu</th>
                        <th className="px-1 py-0.5 text-center" style={{ border: '0.5px solid #111111', width: '24%' }}>Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewLines.slice(0, 2).map((ln, idx) => (
                        <tr key={idx}>
                          <td className="px-1 py-0.5 text-center" style={{ border: '0.5px solid #111111' }}>{idx + 1}</td>
                          <td className="px-1 py-0.5 truncate max-w-[90px]" style={{ border: '0.5px solid #111111' }}>{ln}</td>
                          <td className="px-1 py-0.5 text-center" style={{ border: '0.5px solid #111111' }}>Thực hiện</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <p style={{ textIndent: '9px', textAlign: 'justify', marginTop: '2px' }}>
                  Nội dung được thống nhất ghi nhận để tổ chức thực hiện./.
                </p>
              </>
            )}
          </div>
        </div>

        {/* Chân trang 2 cột: Nơi nhận (trái) + Chữ ký & con dấu tròn đỏ nội bộ (phải) */}
        <div
          className="grid grid-cols-12 items-start"
          style={{
            marginTop: isModal ? '20px' : '6px',
            paddingTop: isModal ? '4px' : '2px',
            overflow: 'visible',
          }}
        >
          <div
            className="col-span-5 text-left"
            style={{
              fontSize: isModal ? '8px' : '3.8px',
              lineHeight: 1.4,
              color: '#111111',
            }}
          >
            <div className="font-bold italic" style={{ fontSize: isModal ? '8.5px' : '4px' }}>
              Nơi nhận:
            </div>
            <div>- Như trên;</div>
            {isMinutes ? (
              <div>- Các bên tham dự;</div>
            ) : (
              <div>- Lãnh đạo đơn vị;</div>
            )}
            <div>- Lưu: VT, HS.</div>
          </div>

          <div
            className="col-span-7 text-center relative"
            style={{ overflow: 'visible', minHeight: isModal ? '104px' : '34px' }}
          >
            <div
              className="uppercase font-bold relative z-10"
              style={{ fontSize: isModal ? '9.5px' : '4.2px', fontWeight: 700, color: '#111111', lineHeight: 1.35 }}
            >
              {isMinutes ? 'ĐẠI DIỆN ĐƠN VỊ' : displaySigner}
            </div>
            <div
              className="italic relative z-10"
              style={{ fontSize: isModal ? '7.5px' : '3.5px', color: '#333333' }}
            >
              (Ký, ghi rõ họ tên và đóng dấu)
            </div>

            <div
              className="relative flex items-center justify-center z-10"
              style={{ height: isModal ? '52px' : '15px', marginTop: isModal ? '4px' : '1px' }}
            >
              {isModal && activeStamp?.customSignatureDataUrl ? (
                <img
                  src={activeStamp.customSignatureDataUrl}
                  alt="Chữ ký"
                  className="max-h-full max-w-[120px] object-contain pointer-events-none select-none"
                />
              ) : null}
            </div>

            {/* Con dấu tròn đỏ minh họa nội bộ đè ~1/3 bên trái chữ ký (không dùng quốc huy) */}
            {isModal && activeStamp?.enabled ? (
              <div
                className="pointer-events-none absolute z-20"
                style={{
                  top: '10px',
                  left: '50%',
                  marginLeft: `${-76 + (activeStamp.offsetX || 0)}px`,
                }}
              >
                <OfficialStampSvg config={activeStamp} size={92} />
              </div>
            ) : !isModal ? (
              <div
                className="pointer-events-none absolute z-20"
                style={{ top: '2px', left: '16%' }}
              >
                <InternalRedSealSvg unitName={displayOrg} size={30} />
              </div>
            ) : null}

            <div
              className="font-bold relative z-10"
              style={{
                fontSize: isModal ? '9.5px' : '4.1px',
                fontWeight: 700,
                color: '#111111',
                marginTop: isModal ? '2px' : '1px',
                minHeight: isModal ? '14px' : '5px',
              }}
            >
              {activeStamp?.signerFullName || ''}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // 2. NHÓM GIÁO DỤC, NGHIÊN CỨU & Y TẾ — Viền mảnh trầm (đỏ đô / xanh y tế nhạt)
  const renderAcademicHealthLayout = () => {
    const { primary, primaryDark, primarySoft, primaryBorder, fontCss } = spec;
    const isMedical = domain === 'Y tế – Cộng đồng';
    return (
      <div
        className={`w-full h-full flex flex-col justify-between bg-white ${
          isModal ? 'min-h-[540px] px-8 py-9 gap-4' : 'px-3.5 py-3.5 gap-1.5'
        }`}
        style={{ fontFamily: fontCss, color: '#1e293b', lineHeight: 1.4 }}
      >
        <div className={isModal ? 'space-y-3' : 'space-y-1.5'}>
          {/* Header học thuật / y tế */}
          <div className="text-center pb-1.5" style={{ borderBottom: `1px solid ${primaryBorder}` }}>
            <div
              className="uppercase font-bold tracking-wider"
              style={{ fontSize: isModal ? '8.5px' : '4.1px', color: primary }}
            >
              {displayOrg}
            </div>
            <span
              style={{
                display: 'block',
                width: '28%',
                height: '1px',
                backgroundColor: primary,
                margin: isModal ? '4px auto' : '2px auto',
              }}
            />
            <div
              className="uppercase font-semibold tracking-wide"
              style={{ fontSize: isModal ? '8px' : '3.8px', color: '#475569' }}
            >
              {isMedical ? `PHIẾU CHUYÊN MÔN · ${brief.docTypeLabel}` : `ĐỀ CƯƠNG / BÁO CÁO · ${brief.docTypeLabel}`}
            </div>
            <div
              className="font-bold mt-1 line-clamp-2"
              style={{ fontSize: isModal ? '13.5px' : '6.6px', color: primaryDark, lineHeight: 1.35 }}
            >
              {displayTitle}
            </div>
          </div>

          {coverBanner}

          {/* Hộp thông tin chuyên môn */}
          <div
            className={`rounded-[2px] ${isModal ? 'px-3 py-2 text-[9px]' : 'px-2 py-1 text-[4px]'}`}
            style={{ backgroundColor: primarySoft, border: `0.6px solid ${primaryBorder}` }}
          >
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">Mã hồ sơ:</span>
              <span className="font-mono font-semibold" style={{ color: primaryDark }}>{displayDocNumber}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">Thời gian:</span>
              <span className="truncate">{displayPlaceDate}</span>
            </div>
          </div>

          {/* Danh sách mục */}
          <div className={isModal ? 'space-y-2' : 'space-y-1'}>
            {previewLines.slice(0, isModal ? 6 : 4).map((line, idx) => (
              <div key={idx} className="border-b pb-0.5" style={{ borderColor: '#e2e8f0' }}>
                <div
                  className="font-semibold line-clamp-2"
                  style={{ fontSize: isModal ? '9.8px' : '4.35px', color: '#1e293b', lineHeight: 1.35 }}
                >
                  <span style={{ color: primary }}>{idx + 1}.</span> {line}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          className="text-center pt-1 mt-auto"
          style={{ borderTop: `0.75px solid ${primaryBorder}`, fontSize: isModal ? '8.5px' : '3.9px', color: '#475569' }}
        >
          <span className="font-semibold" style={{ color: primaryDark }}>{displaySigner}</span> · {displayPlaceDate}
        </div>
      </div>
    );
  };

  // 3. NHÓM DOANH NGHIỆP & TÀI CHÍNH — Trắng sạch, dải tiêu đề mảnh xanh navy / xám than, bảng số liệu & phê duyệt
  const renderCorporateLayout = () => {
    const { primary, primaryDark, primarySoft, primaryBorder, fontCss } = spec;
    return (
      <div
        className={`w-full h-full flex flex-col justify-between bg-white ${
          isModal ? 'min-h-[540px] px-7 py-7 gap-4' : 'px-3 py-3 gap-1.5'
        }`}
        style={{ fontFamily: fontCss, color: '#0f172a', lineHeight: 1.38 }}
      >
        <div className={isModal ? 'space-y-3' : 'space-y-1.5'}>
          {/* Header doanh nghiệp mảnh */}
          <div className="pb-1.5" style={{ borderBottom: `1.5px solid ${primary}` }}>
            <div className="flex items-center justify-between gap-1">
              <span className="uppercase font-bold truncate" style={{ fontSize: isModal ? '8.5px' : '4.2px', color: primary }}>
                {displayOrg}
              </span>
              <span className="font-mono text-slate-500 shrink-0" style={{ fontSize: isModal ? '8px' : '3.8px' }}>
                {displayDocNumber}
              </span>
            </div>
            <div
              className="font-bold mt-1 line-clamp-2"
              style={{ fontSize: isModal ? '13.5px' : '6.6px', color: primaryDark, lineHeight: 1.3 }}
            >
              {displayTitle}
            </div>
            <div className="text-slate-500 mt-0.5" style={{ fontSize: isModal ? '8.5px' : '3.9px' }}>
              {brief.docTypeLabel} · {displayPlaceDate}
            </div>
          </div>

          {coverBanner}

          {/* Hàng chỉ số tóm tắt */}
          <div className="grid grid-cols-3 gap-1 text-center">
            {['PHẠM VI', 'TIẾN ĐỘ', 'PHÊ DUYỆT'].map((lbl, idx) => (
              <div
                key={lbl}
                className={isModal ? 'py-1.5 px-1 rounded-[2px]' : 'py-0.5 px-0.5 rounded-[1px]'}
                style={{ backgroundColor: primarySoft, border: `0.5px solid ${primaryBorder}` }}
              >
                <div className="text-slate-500 font-semibold" style={{ fontSize: isModal ? '7.5px' : '3.3px' }}>{lbl}</div>
                <div className="font-bold" style={{ fontSize: isModal ? '9px' : '3.8px', color: primaryDark }}>
                  {idx === 0 ? 'Nội bộ' : idx === 1 ? 'Đang lập' : 'Chờ ký'}
                </div>
              </div>
            ))}
          </div>

          {/* Bảng nội dung / số liệu */}
          <table className="w-full border-collapse text-left" style={{ fontSize: isModal ? '9px' : '4px', border: `0.6px solid ${primaryBorder}` }}>
            <thead>
              <tr style={{ backgroundColor: primary, color: '#ffffff' }}>
                <th className={isModal ? 'px-2 py-1 w-8' : 'px-1 py-0.5 w-4'}>STT</th>
                <th className={isModal ? 'px-2 py-1' : 'px-1 py-0.5'}>Hạng mục nội dung</th>
                <th className={isModal ? 'px-2 py-1 w-16 text-right' : 'px-1 py-0.5 w-9 text-right'}>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {previewLines.slice(0, isModal ? 5 : 4).map((line, idx) => (
                <tr key={idx} style={{ backgroundColor: idx % 2 === 1 ? primarySoft : '#ffffff', borderTop: `0.5px solid ${primaryBorder}` }}>
                  <td className="px-1 py-0.5 font-mono text-center" style={{ color: primaryDark }}>{String(idx + 1).padStart(2, '0')}</td>
                  <td className="px-1 py-0.5"><div className="line-clamp-1">{line}</div></td>
                  <td className="px-1 py-0.5 text-right text-slate-600">Kế hoạch</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Khối phê duyệt nội bộ */}
        <div className="grid grid-cols-2 gap-2 pt-1.5 mt-auto border-t text-center" style={{ borderColor: primaryBorder, fontSize: isModal ? '8.5px' : '3.8px' }}>
          <div>
            <div className="font-bold uppercase text-slate-700">Người lập</div>
            <div className="italic text-slate-400">(Ký tên)</div>
          </div>
          <div>
            <div className="font-bold uppercase" style={{ color: primaryDark }}>Phê duyệt</div>
            <div className="italic text-slate-400">{displaySigner}</div>
          </div>
        </div>
      </div>
    );
  };

  // 4. NHÓM KỸ THUẬT, CNTT & VẬN HÀNH — Hồ sơ kỹ thuật / SOP có ô mã TL, phiên bản, bảng quy trình & checklist
  const renderTechnicalLayout = () => {
    const { primary, primaryDark, primarySoft, primaryBorder, fontCss, docVersion } = spec;
    return (
      <div
        className={`w-full h-full flex flex-col justify-between bg-white ${
          isModal ? 'min-h-[540px] px-7 py-8 gap-3.5' : 'px-3.5 py-3.5 gap-1.5'
        }`}
        style={{ fontFamily: fontCss, color: '#1e293b', lineHeight: 1.35 }}
      >
        <div className={isModal ? 'space-y-3' : 'space-y-1.5'}>
          {/* Ô thông tin kiểm soát tài liệu kỹ thuật */}
          <div className="grid grid-cols-12 border" style={{ borderColor: primaryBorder }}>
            <div className="col-span-8 p-1.5 border-r" style={{ borderColor: primaryBorder }}>
              <div className="font-mono uppercase font-bold" style={{ fontSize: isModal ? '7.5px' : '3.4px', color: primary }}>
                {brief.docTypeLabel} · {spec.themeLabel}
              </div>
              <div className="font-bold line-clamp-2 mt-0.5" style={{ fontSize: isModal ? '12.5px' : '6px', color: primaryDark }}>
                {displayTitle}
              </div>
            </div>
            <div className="col-span-4 text-left font-mono" style={{ backgroundColor: primarySoft, fontSize: isModal ? '7.5px' : '3.4px' }}>
              <div className="px-1.5 py-0.5 border-b" style={{ borderColor: primaryBorder }}>
                <strong>MÃ:</strong> {spec.code.slice(1)}
              </div>
              <div className="px-1.5 py-0.5 border-b" style={{ borderColor: primaryBorder }}>
                <strong>VER:</strong> {docVersion}
              </div>
              <div className="px-1.5 py-0.5 truncate">
                <strong>ĐV:</strong> {displayOrg.slice(0, 10)}
              </div>
            </div>
          </div>

          {coverBanner}

          {/* Bảng quy trình từng bước */}
          <table className="w-full border-collapse text-left" style={{ fontSize: isModal ? '9px' : '3.95px', border: `0.6px solid ${primaryBorder}` }}>
            <thead>
              <tr style={{ backgroundColor: primary, color: '#ffffff' }}>
                <th className="px-1 py-0.5 w-6 text-center">Bước</th>
                <th className="px-1 py-0.5">Nội dung thực hiện</th>
                <th className="px-1 py-0.5 w-7 text-center">Kiểm</th>
              </tr>
            </thead>
            <tbody>
              {previewLines.slice(0, isModal ? 6 : 4).map((line, idx) => (
                <tr key={idx} style={{ backgroundColor: idx % 2 === 1 ? primarySoft : '#ffffff', borderTop: `0.5px solid ${primaryBorder}` }}>
                  <td className="px-1 py-0.5 font-mono font-bold text-center" style={{ color: primary }}>B{idx + 1}</td>
                  <td className="px-1 py-0.5"><div className="line-clamp-2">{line}</div></td>
                  <td className="px-1 py-0.5 text-center font-mono">☐</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Danh mục kiểm tra nhanh */}
          <div className={isModal ? 'space-y-1 text-[8.5px]' : 'space-y-0.5 text-[3.8px]'} style={{ color: '#334155' }}>
            <div className="font-bold uppercase" style={{ color: primaryDark }}>Danh mục kiểm tra:</div>
            <div className="flex items-center gap-1"><span>☐</span><span>Đối chiếu thông số &amp; phạm vi áp dụng</span></div>
            <div className="flex items-center gap-1"><span>☐</span><span>Xác nhận người phụ trách &amp; lưu hồ sơ</span></div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1 mt-auto border-t font-mono text-slate-500" style={{ borderColor: primaryBorder, fontSize: isModal ? '8px' : '3.6px' }}>
          <span>{displayOrg}</span>
          <span>{displayPlaceDate}</span>
        </div>
      </div>
    );
  };

  // 5. NHÓM TRUYỀN THÔNG, SỰ KIỆN & CỘNG ĐỒNG — Hiện đại thoáng, dải nhấn dịu xanh ngọc / cam đất, thẻ nội dung rõ ràng
  const renderModernLayout = () => {
    const { primary, primaryDark, primarySoft, primaryBorder, secondary, fontCss } = spec;
    return (
      <div
        className={`w-full h-full flex flex-col justify-between bg-white ${
          isModal ? 'min-h-[540px] px-7 py-8 gap-4' : 'px-3.5 py-3.5 gap-1.5'
        }`}
        style={{ fontFamily: fontCss, color: '#1e293b', lineHeight: 1.4 }}
      >
        <div className={isModal ? 'space-y-3' : 'space-y-1.5'}>
          <div className="pb-1.5">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span
                className="uppercase font-semibold rounded-[2px]"
                style={{
                  backgroundColor: primarySoft,
                  color: primaryDark,
                  border: `0.5px solid ${primaryBorder}`,
                  fontSize: isModal ? '8px' : '3.7px',
                  padding: isModal ? '2px 6px' : '1px 3px',
                }}
              >
                {brief.docTypeLabel}
              </span>
              <span className="truncate font-semibold uppercase" style={{ fontSize: isModal ? '8px' : '3.7px', color: secondary }}>
                {displayOrg}
              </span>
            </div>
            <div
              className="font-bold line-clamp-2"
              style={{ fontSize: isModal ? '14px' : '6.8px', color: primaryDark, lineHeight: 1.32 }}
            >
              {displayTitle}
            </div>
            <span
              style={{
                display: 'block',
                width: '32%',
                height: '2px',
                backgroundColor: primary,
                marginTop: isModal ? '5px' : '2.5px',
              }}
            />
          </div>

          {coverBanner}

          <div className={`grid grid-cols-1 ${isModal ? 'gap-2.5' : 'gap-1.5'}`}>
            {previewLines.slice(0, isModal ? 5 : 4).map((line, idx) => (
              <div
                key={idx}
                className={`rounded-[3px] ${isModal ? 'p-2.5' : 'p-1.5'}`}
                style={{
                  backgroundColor: idx === 0 ? primarySoft : '#ffffff',
                  border: `0.6px solid ${primaryBorder}`,
                  borderLeft: `2.5px solid ${idx % 2 === 0 ? primary : secondary}`,
                }}
              >
                <div
                  className="font-semibold line-clamp-2"
                  style={{ fontSize: isModal ? '9.5px' : '4.25px', color: '#1e293b', lineHeight: 1.35 }}
                >
                  {line}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          className="flex items-center justify-between pt-1 mt-auto border-t text-slate-500"
          style={{ borderColor: primaryBorder, fontSize: isModal ? '8.5px' : '3.8px' }}
        >
          <span className="font-medium truncate" style={{ color: primaryDark }}>{displayOrg}</span>
          <span className="shrink-0">{displayPlaceDate}</span>
        </div>
      </div>
    );
  };

  // Bố cục dựng lại từ ảnh (CustomTemplateModal layoutBlocks)
  const hasCustomLayoutBlocks =
    Array.isArray(template.layoutBlocks) && template.layoutBlocks.length > 0;

  const renderCustomLayoutBlocks = () => {
    const blocks = template.layoutBlocks || [];
    const primary = template.accentColor || spec.primary;
    const secondary = template.secondaryColor || spec.primarySoft;
    const isSerif = template.fontFamily === 'serif';
    const fontCss = isSerif
      ? '"Times New Roman", "Liberation Serif", Georgia, serif'
      : '"Be Vietnam Pro", "Inter", system-ui, -apple-system, sans-serif';
    const canEdit = Boolean(editable && onUpdateLayoutBlock);
    const updateBlock = (blockId: string, patch: Partial<TemplateLayoutBlock>) => {
      if (onUpdateLayoutBlock) onUpdateLayoutBlock(blockId, patch);
    };

    return (
      <div
        className={`w-full flex flex-col justify-start bg-white text-slate-900 ${
          isModal ? 'min-h-[540px] px-6 py-6 sm:px-7 sm:py-7 gap-3' : 'h-full p-3 gap-1.5 overflow-hidden'
        }`}
        style={{ fontFamily: fontCss, color: '#0f172a', backgroundColor: '#ffffff', lineHeight: 1.4 }}
      >
        {coverBanner}
        {(isModal ? blocks : blocks.slice(0, 6)).map((blk) => {
          const key = `${blk.id}-${blk.type}-${blk.label.length}-${blk.content.length}`;
          if (blk.type === 'header-two-col') {
            return (
              <div
                key={key}
                className={`grid grid-cols-12 items-start border-b pb-1.5 ${isModal ? 'gap-3' : 'gap-1'}`}
                style={{ borderColor: `${primary}55` }}
              >
                <div className="col-span-5 text-center">
                  <EditableBlockText
                    value={blk.label}
                    editable={canEdit}
                    placeholder="Cơ quan / Đơn vị"
                    onCommit={(val) => updateBlock(blk.id, { label: val })}
                    className="font-bold uppercase"
                    style={{ fontSize: isModal ? '9px' : '4.6px', color: primary, lineHeight: 1.35 }}
                  />
                  <span style={{ display: 'block', width: '36%', height: '1px', backgroundColor: primary, margin: isModal ? '3px auto 0' : '1.5px auto 0' }} />
                </div>
                <div className="col-span-7 text-center">
                  <EditableBlockText
                    value={blk.content}
                    editable={canEdit}
                    placeholder="Thông tin bên phải"
                    onCommit={(val) => updateBlock(blk.id, { content: val })}
                    className="font-semibold"
                    style={{ fontSize: isModal ? '9px' : '4.5px', color: '#0f172a', lineHeight: 1.35 }}
                  />
                </div>
              </div>
            );
          }

          if (blk.type === 'banner') {
            return (
              <div key={key} className={`rounded-sm text-white ${isModal ? 'px-4 py-3' : 'px-2 py-1.5'}`} style={{ backgroundColor: primary }}>
                {(blk.label || canEdit) && (
                  <EditableBlockText
                    value={blk.label}
                    editable={canEdit}
                    placeholder="Tên đơn vị / Nhóm"
                    onCommit={(val) => updateBlock(blk.id, { label: val })}
                    className="uppercase tracking-wider opacity-90"
                    style={{ fontSize: isModal ? '8.5px' : '4.2px' }}
                  />
                )}
                <EditableBlockText
                  value={blk.content}
                  editable={canEdit}
                  placeholder="Tiêu đề biểu mẫu"
                  onCommit={(val) => updateBlock(blk.id, { content: val })}
                  className="font-bold uppercase leading-snug mt-0.5"
                  style={{ fontSize: isModal ? '13px' : '6.4px' }}
                />
              </div>
            );
          }

          if (blk.type === 'title') {
            return (
              <div key={key} className={`text-center ${isModal ? 'py-1.5' : 'py-0.5'}`}>
                <EditableBlockText
                  value={blk.label}
                  editable={canEdit}
                  placeholder="TIÊU ĐỀ TÀI LIỆU"
                  onCommit={(val) => updateBlock(blk.id, { label: val })}
                  className="font-bold uppercase leading-snug"
                  style={{ fontSize: isModal ? '14px' : '6.8px', color: primary }}
                />
                {(blk.content || canEdit) && (
                  <EditableBlockText
                    value={blk.content}
                    editable={canEdit}
                    placeholder="Trích yếu / Phụ đề"
                    onCommit={(val) => updateBlock(blk.id, { content: val })}
                    className="font-medium mt-0.5 italic"
                    style={{ fontSize: isModal ? '10px' : '4.8px', color: '#334155' }}
                  />
                )}
                <span style={{ display: 'block', width: '28%', height: '1.5px', backgroundColor: primary, margin: isModal ? '5px auto 0' : '2px auto 0' }} />
              </div>
            );
          }

          if (blk.type === 'meta-grid') {
            const lines = (blk.content || '').replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean);
            return (
              <div key={key} className={`rounded-sm border ${isModal ? 'p-2.5' : 'p-1.5'}`} style={{ backgroundColor: secondary, borderColor: `${primary}35` }}>
                {(blk.label || canEdit) && (
                  <EditableBlockText
                    value={blk.label}
                    editable={canEdit}
                    placeholder="Thông tin chung"
                    onCommit={(val) => updateBlock(blk.id, { label: val })}
                    className="font-bold uppercase mb-1"
                    style={{ fontSize: isModal ? '9px' : '4.5px', color: primary }}
                  />
                )}
                <div className={`grid grid-cols-2 ${isModal ? 'gap-x-4 gap-y-1' : 'gap-x-1.5 gap-y-0.5'}`}>
                  {(lines.length > 0 ? lines.slice(0, isModal ? 12 : 4) : ['Đơn vị: ........', 'Ngày: ........']).map((line, i) => (
                    <div key={i} style={{ fontSize: isModal ? '9px' : '4.2px', color: '#1e293b' }} className="truncate">
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          if (blk.type === 'table') {
            const cols = blk.columns && blk.columns.length > 0 ? blk.columns : ['STT', 'Nội dung', 'Ghi chú'];
            const rows = (blk.content || '').replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean).map((line) => line.split('|').map((c) => c.trim()));
            return (
              <div key={key} className="space-y-1">
                {(blk.label || canEdit) && (
                  <EditableBlockText
                    value={blk.label}
                    editable={canEdit}
                    placeholder="Tiêu đề bảng"
                    onCommit={(val) => updateBlock(blk.id, { label: val })}
                    className="font-bold"
                    style={{ fontSize: isModal ? '10px' : '4.8px', color: primary, textIndent: 0 }}
                  />
                )}
                <div className="border rounded-xs overflow-hidden" style={{ borderColor: `${primary}60` }}>
                  <table className="w-full border-collapse text-left" style={{ fontSize: isModal ? '9px' : '4.1px' }}>
                    <thead>
                      <tr style={{ backgroundColor: primary, color: '#ffffff' }}>
                        {cols.map((col, cIdx) => (
                          <th key={cIdx} className={isModal ? 'px-2 py-1 border font-semibold' : 'px-1 py-0.5 border font-semibold'} style={{ borderColor: `${primary}80` }}>
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(rows.length > 0 ? (isModal ? rows : rows.slice(0, 3)) : [cols.map(() => '...')]).map((row, rIdx) => (
                        <tr key={rIdx} style={{ backgroundColor: rIdx % 2 === 1 ? secondary : '#ffffff' }}>
                          {cols.map((_, cIdx) => (
                            <td key={cIdx} className={isModal ? 'px-2 py-1 border align-top' : 'px-1 py-0.5 border truncate max-w-[80px]'} style={{ borderColor: '#cbd5e1', color: '#1e293b' }}>
                              {row[cIdx] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          }

          if (blk.type === 'signature') {
            const labelParts = (blk.label || '').split('|').map((s) => s.trim());
            const contentParts = (blk.content || '').split('|').map((s) => s.trim());
            return (
              <div key={key} className={`mt-auto border-t ${isModal ? 'pt-3 mt-4' : 'pt-1.5 mt-1'}`} style={{ borderColor: '#e2e8f0' }}>
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div>
                    <div className="font-bold uppercase" style={{ fontSize: isModal ? '9.5px' : '4.4px', color: '#0f172a' }}>{labelParts[0] || 'Đại diện bên A'}</div>
                    <div className="italic text-slate-500 mt-0.5" style={{ fontSize: isModal ? '8.5px' : '3.9px' }}>{contentParts[0] || '(Ký, ghi rõ họ tên)'}</div>
                    <div style={{ height: isModal ? '28px' : '10px' }} />
                  </div>
                  <div>
                    <div className="font-bold uppercase" style={{ fontSize: isModal ? '9.5px' : '4.4px', color: '#0f172a' }}>{labelParts[1] || 'Đại diện bên B'}</div>
                    <div className="italic text-slate-500 mt-0.5" style={{ fontSize: isModal ? '8.5px' : '3.9px' }}>{contentParts[1] || '(Ký, ghi rõ họ tên)'}</div>
                    <div style={{ height: isModal ? '28px' : '10px' }} />
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div key={key}>
              {(blk.label || canEdit) && (
                <EditableBlockText
                  value={blk.label}
                  editable={canEdit}
                  placeholder="Tiêu đề mục"
                  onCommit={(val) => updateBlock(blk.id, { label: val })}
                  className="font-bold"
                  style={{ fontSize: isModal ? '10.5px' : '4.8px', color: primary, textIndent: 0, textAlign: 'left', lineHeight: 1.4 }}
                />
              )}
              <EditableBlockText
                value={blk.content}
                editable={canEdit}
                placeholder="Nội dung đoạn văn..."
                onCommit={(val) => updateBlock(blk.id, { content: val })}
                style={{ fontSize: isModal ? '9.8px' : '4.4px', color: '#1e293b', textAlign: 'justify', lineHeight: 1.45, textIndent: isSerif && isModal ? '18px' : '0px' }}
              />
            </div>
          );
        })}
      </div>
    );
  };

  const renderSheetContent = () => {
    if (hasCustomLayoutBlocks) {
      return renderCustomLayoutBlocks();
    }
    if (isModal && style === 'Hành chính chuẩn') {
      return renderAdminLayout();
    }
    switch (spec.group) {
      case 'admin':
        return renderAdminLayout();
      case 'academic-health':
        return renderAcademicHealthLayout();
      case 'corporate':
        return renderCorporateLayout();
      case 'technical':
        return renderTechnicalLayout();
      case 'modern':
      default:
        return renderModernLayout();
    }
  };

  const showFrameSvg =
    !hasCustomLayoutBlocks &&
    !(isModal && style === 'Hành chính chuẩn') &&
    spec.group !== 'admin';
  const allowNaturalFlow =
    isModal && (spec.group === 'admin' || style === 'Hành chính chuẩn' || hasCustomLayoutBlocks);

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`relative w-full shadow-md transition-all bg-white ${editable ? 'select-text' : 'select-none'} ${
        allowNaturalFlow ? 'h-auto overflow-visible' : 'aspect-[210/297] overflow-hidden'
      } ${
        isModal
          ? 'max-w-[560px] mx-auto rounded-lg shadow-2xl'
          : 'max-w-[280px] mx-auto rounded-sm group hover:shadow-xl hover:scale-[1.015] cursor-pointer'
      } ${className}`}
      data-layout-code={spec.code}
      data-domain-group={spec.group}
    >
      <div className="relative z-0 w-full h-full">{renderSheetContent()}</div>
      {showFrameSvg && <UniqueA4FrameSvg spec={spec} />}
      {template.backgroundDataUrl && (
        <img
          src={template.backgroundDataUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-[0.14] z-10 mix-blend-multiply"
        />
      )}

      {!isModal && onClick && (
        <div className="absolute inset-0 z-20 bg-slate-900/0 group-hover:bg-slate-950/20 backdrop-blur-[0.5px] transition-all flex items-center justify-center opacity-0 group-hover:opacity-100 pointer-events-none">
          <div className="rounded-full bg-slate-900/85 text-white px-3 py-1.5 shadow-lg flex items-center gap-1.5 text-[11px] font-semibold transform translate-y-1 group-hover:translate-y-0 transition-transform">
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Xem &amp; Chỉnh sửa trang A4</span>
          </div>
        </div>
      )}
    </div>
  );
};
