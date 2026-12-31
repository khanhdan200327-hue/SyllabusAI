import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  FileUp,
  Link2,
  List,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  analyzeTemplateFromImage,
  extractUploadedFile,
  fetchImageFromUrl,
  type TemplateLayoutBlock,
} from '../services/apiClient.ts';
import {
  MAX_CUSTOM_TEMPLATE_BG_BYTES,
  extractSectionTitlesFromText,
  saveUserCustomTemplate,
  type UserCustomTemplate,
} from '../lib/customTemplateStore.ts';
import {
  CATALOG_DOC_TYPES,
  CATALOG_DOMAINS,
  CATALOG_STYLES,
} from '../utils/templateCatalog.ts';
import { A4TemplatePreviewSheet, getTemplateAccentHex } from './A4TemplatePreviewSheet.tsx';

interface CustomTemplateModalProps {
  open: boolean;
  initialTemplate?: UserCustomTemplate | null;
  onClose: () => void;
  onSaved: (saved: UserCustomTemplate) => void;
}

const ALLOWED_ANALYZE_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

function extractBase64FromDataUrl(dataUrl: string): { base64: string; mimeType: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (!match) return null;
  return {
    mimeType: match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase(),
    base64: match[2],
  };
}

function deriveSectionsFromBlocks(blocks: TemplateLayoutBlock[]): string[] {
  const titles: string[] = [];
  for (const blk of blocks) {
    if (blk.type === 'header-two-col' || blk.type === 'signature') continue;
    const raw =
      blk.type === 'banner'
        ? blk.content || blk.label
        : blk.label || blk.content.split('\n')[0] || '';
    const cleaned = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
    if (cleaned && !titles.includes(cleaned)) {
      titles.push(cleaned.slice(0, 120));
    }
  }
  return titles.length > 0 ? titles : ['1. Nội dung chính'];
}

export const CustomTemplateModal: React.FC<CustomTemplateModalProps> = ({
  open,
  initialTemplate,
  onClose,
  onSaved,
}) => {
  const isEditing = Boolean(initialTemplate);
  const [title, setTitle] = useState('');
  const [domain, setDomain] = useState<string>(CATALOG_DOMAINS[0] || 'Kinh doanh');
  const [docType, setDocType] = useState<string>(CATALOG_DOC_TYPES[0] || 'Báo cáo');
  const [style, setStyle] = useState<string>(CATALOG_STYLES[0] || 'Doanh nghiệp gọn');
  const [summary, setSummary] = useState('');
  const [sections, setSections] = useState<string[]>([
    '1. Mục tiêu và phạm vi áp dụng',
    '2. Nội dung triển khai chi tiết',
    '3. Tiến độ và phân công thực hiện',
    '4. Kết luận và kiến nghị',
  ]);
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');

  // Auto-reconstruct from image or URL
  const [sourceImageDataUrl, setSourceImageDataUrl] = useState<string | null>(null);
  const [sourceImageBase64, setSourceImageBase64] = useState<string | null>(null);
  const [sourceImageMime, setSourceImageMime] = useState<string | null>(null);
  const [sourceImageLabel, setSourceImageLabel] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [blockedReason, setBlockedReason] = useState('');

  // Reconstructed layout state
  const [accentColor, setAccentColor] = useState<string | undefined>(undefined);
  const [secondaryColor, setSecondaryColor] = useState<string | undefined>(undefined);
  const [fontFamily, setFontFamily] = useState<'serif' | 'sans' | undefined>(undefined);
  const [layoutBlocks, setLayoutBlocks] = useState<TemplateLayoutBlock[]>([]);

  const [extractingFile, setExtractingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const docExtractInputRef = useRef<HTMLInputElement | null>(null);
  const analyzeImgInputRef = useRef<HTMLInputElement | null>(null);

  const loadSourceImageFile = useCallback((file: File, labelPrefix = '') => {
    const normalizedType =
      file.type.toLowerCase() === 'image/jpg' ? 'image/jpeg' : file.type.toLowerCase();
    if (!ALLOWED_ANALYZE_IMAGE_TYPES.has(normalizedType)) {
      setError('Chỉ hỗ trợ ảnh định dạng .png, .jpg, .webp hoặc .gif.');
      return;
    }
    if (file.size > MAX_CUSTOM_TEMPLATE_BG_BYTES) {
      setError('Dung lượng ảnh tối đa 10 MB.');
      return;
    }
    setError('');
    setBlockedReason('');
    setInfoMsg('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const extracted = extractBase64FromDataUrl(reader.result);
      if (!extracted) {
        setError('Không thể đọc dữ liệu base64 từ tệp ảnh.');
        return;
      }
      setSourceImageDataUrl(reader.result);
      setSourceImageBase64(extracted.base64);
      setSourceImageMime(extracted.mimeType);
      setSourceImageLabel(labelPrefix ? `${labelPrefix} (${file.name || 'ảnh chụp'})` : file.name || 'Ảnh đã nạp');
    };
    reader.onerror = () => setError('Không thể đọc tệp ảnh đã chọn.');
    reader.readAsDataURL(file);
  }, []);

  useEffect(() => {
    if (!open) return;
    setError('');
    setInfoMsg('');
    setBlockedReason('');
    setBulkMode(false);
    setSourceImageDataUrl(null);
    setSourceImageBase64(null);
    setSourceImageMime(null);
    setSourceImageLabel('');
    setImageUrlInput('');
    setFetchingUrl(false);
    setAnalyzingImage(false);

    if (initialTemplate) {
      setTitle(initialTemplate.name || '');
      setDomain(
        CATALOG_DOMAINS.includes(initialTemplate.domain as (typeof CATALOG_DOMAINS)[number])
          ? (initialTemplate.domain as string)
          : CATALOG_DOMAINS[0]
      );
      setDocType(
        CATALOG_DOC_TYPES.includes(initialTemplate.docType as (typeof CATALOG_DOC_TYPES)[number])
          ? (initialTemplate.docType as string)
          : CATALOG_DOC_TYPES[0]
      );
      setStyle(
        CATALOG_STYLES.includes(initialTemplate.style as (typeof CATALOG_STYLES)[number])
          ? initialTemplate.style
          : CATALOG_STYLES[0]
      );
      setSummary(initialTemplate.description || '');
      const initialSecs =
        initialTemplate.sections && initialTemplate.sections.length > 0
          ? initialTemplate.sections.map((s) => s.title || '').filter(Boolean)
          : ['1. Nội dung chính'];
      setSections(initialSecs);
      setBulkText(initialSecs.join('\n'));
      setAccentColor(initialTemplate.accentColor || undefined);
      setSecondaryColor(initialTemplate.secondaryColor || undefined);
      setFontFamily(initialTemplate.fontFamily || undefined);
      setLayoutBlocks(
        Array.isArray(initialTemplate.layoutBlocks) ? initialTemplate.layoutBlocks : []
      );
    } else {
      setTitle('');
      setDomain(CATALOG_DOMAINS[5] || CATALOG_DOMAINS[0]);
      setDocType(CATALOG_DOC_TYPES[0]);
      setStyle('Doanh nghiệp gọn');
      setSummary('');
      const defaults = [
        '1. Mục tiêu và phạm vi áp dụng',
        '2. Nội dung triển khai chi tiết',
        '3. Tiến độ và phân công thực hiện',
        '4. Kết luận và kiến nghị',
      ];
      setSections(defaults);
      setBulkText(defaults.join('\n'));
      setAccentColor(undefined);
      setSecondaryColor(undefined);
      setFontFamily(undefined);
      setLayoutBlocks([]);
    }
  }, [open, initialTemplate]);

  // Listen for Ctrl+V image paste while modal is open
  useEffect(() => {
    if (!open) return;
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            loadSourceImageFile(file, 'Ảnh dán từ bộ nhớ tạm');
            setInfoMsg('Đã dán ảnh chụp màn hình. Bấm "Phân tích & dựng lại mẫu" để bắt đầu.');
            return;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [open, loadSourceImageFile]);

  if (!open) return null;

  const handleFetchImageFromUrl = async () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) {
      setError('Vui lòng dán đường dẫn URL ảnh (https://...).');
      return;
    }
    setFetchingUrl(true);
    setError('');
    setBlockedReason('');
    setInfoMsg('');
    try {
      const result = await fetchImageFromUrl(trimmed);
      setSourceImageDataUrl(result.dataUrl);
      setSourceImageBase64(result.base64);
      setSourceImageMime(result.mimeType);
      const sizeKb = Math.max(1, Math.round(result.sizeBytes / 1024));
      setSourceImageLabel(`Ảnh từ liên kết (${sizeKb} KB)`);
      setInfoMsg('Đã tải ảnh từ liên kết thành công. Bấm "Phân tích & dựng lại mẫu" để dựng bố cục.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể tải ảnh từ đường dẫn đã nhập.'
      );
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleAnalyzeSourceImage = async () => {
    if (!sourceImageBase64 || !sourceImageMime) {
      setError('Vui lòng tải tệp ảnh, dán ảnh (Ctrl+V) hoặc nhập link ảnh trước.');
      return;
    }
    setAnalyzingImage(true);
    setError('');
    setBlockedReason('');
    setInfoMsg('');
    try {
      const result = await analyzeTemplateFromImage({
        imageBase64: sourceImageBase64,
        mimeType: sourceImageMime,
      });

      if (result.blocked) {
        setBlockedReason(
          result.reason ||
            'Hệ thống từ chối dựng mẫu từ hình ảnh này vì liên quan đến giấy tờ tùy thân, hộ tịch nhà nước hoặc quốc huy. Chỉ hỗ trợ mẫu nội bộ, học thuật, doanh nghiệp và trang trí cá nhân.'
        );
        return;
      }

      if (result.title) setTitle(result.title.normalize('NFC'));
      if (result.summary) setSummary(result.summary.normalize('NFC'));
      if (CATALOG_DOMAINS.includes(result.domain as (typeof CATALOG_DOMAINS)[number])) {
        setDomain(result.domain);
      }
      if (CATALOG_DOC_TYPES.includes(result.docType as (typeof CATALOG_DOC_TYPES)[number])) {
        setDocType(result.docType);
      }
      if (CATALOG_STYLES.includes(result.style as (typeof CATALOG_STYLES)[number])) {
        setStyle(result.style);
      }
      setAccentColor(result.accentColor || undefined);
      setSecondaryColor(result.secondaryColor || undefined);
      setFontFamily(result.fontFamily === 'serif' ? 'serif' : 'sans');

      const blocks = Array.isArray(result.layoutBlocks) ? result.layoutBlocks : [];
      setLayoutBlocks(blocks);
      const derivedSecs = deriveSectionsFromBlocks(blocks);
      setSections(derivedSecs);
      setBulkText(derivedSecs.join('\n'));
      setBulkMode(false);
      setInfoMsg(
        `Đã dựng lại ${blocks.length} khối bố cục từ ảnh. Bạn có thể nhấn trực tiếp vào từng khối trong khung "Xem trước bố cục A4" bên phải để sửa chữ trước khi lưu.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể phân tích bố cục từ hình ảnh lúc này. Vui lòng thử lại.'
      );
    } finally {
      setAnalyzingImage(false);
    }
  };

  const handleUpdateLayoutBlock = (blockId: string, patch: Partial<TemplateLayoutBlock>) => {
    setLayoutBlocks((prev) => {
      const next = prev.map((blk) => (blk.id === blockId ? { ...blk, ...patch } : blk));
      const derivedSecs = deriveSectionsFromBlocks(next);
      setSections(derivedSecs);
      setBulkText(derivedSecs.join('\n'));
      return next;
    });
  };

  const handleClearReconstructedLayout = () => {
    setLayoutBlocks([]);
    setAccentColor(undefined);
    setSecondaryColor(undefined);
    setFontFamily(undefined);
    setInfoMsg('Đã chuyển về chế độ xem trước theo phong cách mặc định.');
  };

  const handleToggleBulkMode = () => {
    if (!bulkMode) {
      setBulkText(sections.join('\n'));
      setBulkMode(true);
    } else {
      const parsed = bulkText
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      setSections(parsed.length > 0 ? parsed : ['1. Nội dung chính']);
      setBulkMode(false);
    }
  };

  const handleExtractSectionsFromFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.docx') && !lowerName.endsWith('.txt')) {
      setError('Vui lòng chọn tệp .docx hoặc .txt để trích xuất tiêu đề mục.');
      return;
    }

    setExtractingFile(true);
    setError('');
    setInfoMsg('');
    try {
      let text = '';
      if (lowerName.endsWith('.txt')) {
        text = await file.text();
      } else {
        const extracted = await extractUploadedFile(file);
        text = extracted.text || '';
      }
      const titles = extractSectionTitlesFromText(text);
      if (titles.length === 0) {
        setError('Không tìm thấy dòng tiêu đề phù hợp trong tệp đã chọn.');
        return;
      }
      setSections(titles);
      setBulkText(titles.join('\n'));
      setBulkMode(false);
      setInfoMsg(`Đã trích xuất ${titles.length} tiêu đề mục từ "${file.name}".`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể trích xuất tiêu đề mục từ tệp.'
      );
    } finally {
      setExtractingFile(false);
    }
  };

  const handleMoveUp = (idx: number) => {
    if (idx <= 0) return;
    setSections((prev) => {
      const next = [...prev];
      const tmp = next[idx - 1];
      next[idx - 1] = next[idx];
      next[idx] = tmp;
      return next;
    });
  };

  const handleMoveDown = (idx: number) => {
    setSections((prev) => {
      if (idx >= prev.length - 1) return prev;
      const next = [...prev];
      const tmp = next[idx + 1];
      next[idx + 1] = next[idx];
      next[idx] = tmp;
      return next;
    });
  };

  const handleSave = async () => {
    const cleanTitle = title.normalize('NFC').trim();
    if (!cleanTitle) {
      setError('Vui lòng nhập tên mẫu tài liệu.');
      return;
    }

    const effectiveSectionTitles = (
      bulkMode
        ? bulkText
            .replace(/\r\n/g, '\n')
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
        : sections.map((l) => l.trim()).filter(Boolean)
    ).map((l) => l.normalize('NFC'));

    if (effectiveSectionTitles.length === 0) {
      setError('Vui lòng thêm ít nhất 1 tiêu đề mục cho mẫu.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const id =
        initialTemplate?.id ||
        `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const now = new Date().toISOString();
      const record: UserCustomTemplate = {
        id,
        name: cleanTitle,
        domain,
        docType,
        style,
        description:
          summary.normalize('NFC').trim() ||
          `Biểu mẫu tự tạo thuộc lĩnh vực ${domain}, bố cục ${style}.`,
        accentColor: accentColor || getTemplateAccentHex(domain, style),
        ...(secondaryColor ? { secondaryColor } : {}),
        ...(fontFamily ? { fontFamily } : {}),
        ...(layoutBlocks.length > 0 ? { layoutBlocks } : {}),
        isUserCustom: true,
        tags: [domain, docType, style, 'Mẫu của tôi'],
        sections: effectiveSectionTitles.map((secTitle, idx) => ({
          id: initialTemplate?.sections?.[idx]?.id || `${id}-sec-${idx + 1}`,
          order: idx + 1,
          title: secTitle,
          content: initialTemplate?.sections?.[idx]?.content || '',
          promptGuide: `Trình bày nội dung chi tiết cho mục "${secTitle}".`,
          isRequired: true,
          suggestedMaxLength: 1500,
        })),
        createdAt: initialTemplate?.createdAt || now,
        updatedAt: now,
      };
      const saved = await saveUserCustomTemplate(record);
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể lưu mẫu vào bộ nhớ trình duyệt (IndexedDB).'
      );
    } finally {
      setSaving(false);
    }
  };

  const hasLayoutBlocks = layoutBlocks.length > 0;
  const previewTemplate: UserCustomTemplate = {
    id: initialTemplate?.id || 'preview_custom',
    name: title.trim() || `${docType} nội bộ mới`,
    domain,
    docType,
    style,
    description:
      summary.trim() ||
      'Biểu mẫu nội bộ, học thuật hoặc doanh nghiệp do người dùng tự thiết lập cấu trúc.',
    accentColor: accentColor || getTemplateAccentHex(domain, style),
    ...(secondaryColor ? { secondaryColor } : {}),
    ...(fontFamily ? { fontFamily } : {}),
    ...(hasLayoutBlocks ? { layoutBlocks } : {}),
    isUserCustom: true,
    sections: (bulkMode
      ? bulkText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
      : sections.map((l) => l.trim()).filter(Boolean)
    ).map((t, i) => ({
      id: `prev-${i}`,
      order: i + 1,
      title: t,
      content: '',
    })),
    createdAt: '',
    updatedAt: '',
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-6xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-900/18 bg-white dark:border-white/20 dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-white/10">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold">
              {isEditing ? 'Chỉnh sửa mẫu của tôi' : 'Tạo mẫu riêng của tôi'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Chỉ dành cho biểu mẫu nội bộ, học thuật, doanh nghiệp hoặc trang trí cá nhân (không tạo sẵn mẫu giấy tờ tùy thân/hộ tịch nhà nước hay quốc huy).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Form left column */}
            <div className={`${hasLayoutBlocks ? 'lg:col-span-6' : 'lg:col-span-7'} space-y-4`}>
              {/* Auto-reconstruct panel from image or URL */}
              <div className="rounded-xl border border-sky-200 dark:border-sky-700/60 bg-sky-50/70 dark:bg-sky-950/25 p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-sky-100">
                      <Sparkles className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>Dựng mẫu tự động từ ảnh hoặc link</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                      Tải ảnh (.png, .jpg, .webp), dán ảnh chụp màn hình bằng <kbd className="px-1 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 font-mono text-[10px]">Ctrl+V</kbd>, hoặc dán đường dẫn ảnh.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={analyzeImgInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) loadSourceImageFile(file);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => analyzeImgInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Chọn tệp ảnh</span>
                  </button>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    <span>hoặc nhấn Ctrl+V</span>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Link2 className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="url"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleFetchImageFromUrl();
                        }
                      }}
                      placeholder="https://... (đường dẫn ảnh trực tiếp)"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={fetchingUrl || !imageUrlInput.trim()}
                    onClick={() => void handleFetchImageFromUrl()}
                    className="inline-flex items-center gap-1 rounded-lg border border-sky-300 dark:border-sky-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-900/40 disabled:opacity-50 shrink-0"
                  >
                    {fetchingUrl && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Tải ảnh</span>
                  </button>
                </div>

                {sourceImageDataUrl && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 p-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={sourceImageDataUrl}
                        alt="Ảnh mẫu nguồn"
                        className="h-14 w-11 rounded border border-slate-200 dark:border-slate-700 object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {sourceImageLabel || 'Ảnh mẫu đã nạp'}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSourceImageDataUrl(null);
                            setSourceImageBase64(null);
                            setSourceImageMime(null);
                            setSourceImageLabel('');
                            setBlockedReason('');
                          }}
                          className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline mt-0.5"
                        >
                          Gỡ ảnh
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={analyzingImage}
                      onClick={() => void handleAnalyzeSourceImage()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] dark:bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-[#163A5C] dark:hover:bg-sky-500 disabled:opacity-60 shrink-0"
                    >
                      {analyzingImage ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {analyzingImage ? 'Đang phân tích...' : 'Phân tích & dựng lại mẫu'}
                      </span>
                    </button>
                  </div>
                )}

                {blockedReason && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-400 bg-amber-50 dark:border-amber-600/60 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="leading-relaxed">
                      <span className="font-bold">Không thể dựng mẫu này: </span>
                      <span>{blockedReason}</span>
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <div className="rounded-lg border border-red-300 bg-red-50 dark:border-red-500/40 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300 font-medium">
                  {error}
                </div>
              )}
              {infoMsg && (
                <div className="rounded-lg border border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                  {infoMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Tên mẫu <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value.normalize('NFC'))}
                  placeholder="VD: Báo cáo tổng kết dự án nội bộ Q4"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Lĩnh vực
                  </label>
                  <select
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none"
                  >
                    {CATALOG_DOMAINS.map((d) => (
                      <option key={d} value={d} className="bg-white dark:bg-slate-900">
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Loại văn bản
                  </label>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none"
                  >
                    {CATALOG_DOC_TYPES.map((t) => (
                      <option key={t} value={t} className="bg-white dark:bg-slate-900">
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Phong cách bố cục A4
                  </label>
                  <select
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none"
                  >
                    {CATALOG_STYLES.map((s) => (
                      <option key={s} value={s} className="bg-white dark:bg-slate-900">
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Mô tả ngắn
                </label>
                <textarea
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value.normalize('NFC'))}
                  placeholder="Mô tả mục đích sử dụng mẫu tài liệu này..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none resize-none"
                />
              </div>

              {/* Sections list */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Danh sách các mục ({bulkMode ? bulkText.split('\n').filter((l) => l.trim()).length : sections.length} mục)
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      ref={docExtractInputRef}
                      type="file"
                      accept=".docx,.txt"
                      className="hidden"
                      onChange={(e) => void handleExtractSectionsFromFile(e)}
                    />
                    <button
                      type="button"
                      disabled={extractingFile}
                      onClick={() => docExtractInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-md border border-sky-300 dark:border-sky-600/60 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/30 disabled:opacity-50"
                    >
                      {extractingFile ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <FileUp className="h-3 w-3" />
                      )}
                      <span>Trích xuất từ .docx / .txt</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleBulkMode}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      <List className="h-3 w-3" />
                      <span>{bulkMode ? 'Sửa từng dòng' : 'Dán nhiều dòng'}</span>
                    </button>
                    {!bulkMode && (
                      <button
                        type="button"
                        onClick={() =>
                          setSections((prev) => [...prev, `${prev.length + 1}. Mục mới`])
                        }
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Thêm mục</span>
                      </button>
                    )}
                  </div>
                </div>

                {bulkMode ? (
                  <textarea
                    rows={6}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={'Mỗi dòng là 1 tiêu đề mục, ví dụ:\n1. Mở đầu và mục tiêu\n2. Thực trạng\n3. Giải pháp đề xuất'}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white leading-relaxed focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none"
                  />
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {sections.map((secTitle, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <div className="flex items-center shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveUp(idx)}
                            title="Lên trên"
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 disabled:opacity-30"
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sections.length - 1}
                            onClick={() => handleMoveDown(idx)}
                            title="Xuống dưới"
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 disabled:opacity-30"
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={secTitle}
                          onChange={(e) => {
                            const val = e.target.value.normalize('NFC');
                            setSections((prev) => prev.map((s, i) => (i === idx ? val : s)));
                          }}
                          placeholder={`Tiêu đề mục ${idx + 1}`}
                          className="flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={sections.length <= 1}
                          onClick={() =>
                            setSections((prev) => prev.filter((_, i) => i !== idx))
                          }
                          title="Xóa mục"
                          className="p-1.5 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-30 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Live A4 preview right column */}
            <div className={`${hasLayoutBlocks ? 'lg:col-span-6' : 'lg:col-span-5'} space-y-2`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Xem trước bố cục A4
                </div>
                {hasLayoutBlocks && (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] text-sky-700 dark:text-sky-300 font-medium">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full border border-white/60"
                        style={{ backgroundColor: accentColor || '#0f2942' }}
                      />
                      <span>{fontFamily === 'serif' ? 'Phông có chân' : 'Phông không chân'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleClearReconstructedLayout}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-600 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Về bố cục chuẩn</span>
                    </button>
                  </div>
                )}
              </div>

              {hasLayoutBlocks && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Nhấn trực tiếp vào bất kỳ tiêu đề hoặc đoạn văn nào trên tờ giấy A4 bên dưới để chỉnh sửa trước khi lưu.
                </p>
              )}

              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-slate-950/60 p-3 flex justify-center">
                <div className={hasLayoutBlocks ? 'w-full' : 'w-full max-w-[300px]'}>
                  <A4TemplatePreviewSheet
                    template={previewTemplate}
                    mode={hasLayoutBlocks ? 'modal' : 'thumb'}
                    editable={hasLayoutBlocks}
                    onUpdateLayoutBlock={handleUpdateLayoutBlock}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] dark:bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-[#163A5C] dark:hover:bg-emerald-500 disabled:opacity-50 shadow-sm"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{isEditing ? 'Lưu thay đổi' : 'Lưu mẫu của tôi'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
