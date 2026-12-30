import {
  AlertTriangle,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Pencil,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { CoverImageManager } from './CoverImageManager.tsx';
import {
  buildPreviewHighlightRegex,
  FIELD_CATEGORY_LABELS,
  normalizeFieldKey,
  type FieldCategory,
  type FieldEditEntry,
} from '../lib/batchFieldExtractor.ts';
import {
  getCoverObjectPositionClass,
  getDocumentCover,
  setDocumentCover,
  type ResolvedDocumentCover,
} from '../lib/coverStore.ts';
import { formatDateTime } from '../lib/format.ts';
import { detectDocumentStructureMismatch } from '../lib/vietnameseText.ts';

export interface PreviewSectionItem {
  id: string;
  order: number;
  title: string;
  content: string;
  status?: 'filled' | 'missing' | 'edited';
  isRequired?: boolean;
}

export interface PreviewLoadedData {
  kind: 'document' | 'template';
  id: string;
  title: string;
  code?: string;
  year: string | null;
  templateName: string;
  statusLabel: string;
  updatedAt?: unknown;
  updatedByName?: string;
  sourceExcerpt?: string;
  sections: PreviewSectionItem[];
}

interface BatchItemPreviewDrawerProps {
  open: boolean;
  loading: boolean;
  error: string;
  data: PreviewLoadedData | null;
  oldCycle: string;
  isSelected: boolean;
  fieldEdits: Record<string, FieldEditEntry>;
  voiceChangedValues?: string[];
  onSaveInlineEdit: (entry: FieldEditEntry) => void;
  onClearInlineEdit: (oldValue: string) => void;
  onClose: () => void;
  onToggleSelect: () => void;
  onOpenInEditor: () => void;
}

interface InlineEditDraft {
  sectionId: string;
  sectionOrder: number;
  oldValue: string;
  newValue: string;
  applyToAll: boolean;
  category: FieldCategory;
}

function getCategoryFromGroups(
  groups: Record<string, string | undefined> | undefined
): FieldCategory {
  if (!groups) return 'kpi';
  if (groups.custom) return 'custom';
  if (groups.budget) return 'budget';
  if (groups.date) return 'date';
  if (groups.person) return 'person';
  if (groups.unit) return 'unit';
  if (groups.cycle) return 'cycle';
  return 'kpi';
}

export function BatchItemPreviewDrawer({
  open,
  loading,
  error,
  data,
  oldCycle,
  isSelected,
  fieldEdits,
  voiceChangedValues = [],
  onSaveInlineEdit,
  onClearInlineEdit,
  onClose,
  onToggleSelect,
  onOpenInEditor,
}: BatchItemPreviewDrawerProps) {
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState<InlineEditDraft | null>(null);
  const [cover, setCover] = useState<ResolvedDocumentCover | null>(null);
  const [editingCover, setEditingCover] = useState(false);
  const [useOriginalStructure, setUseOriginalStructure] = useState(false);
  const draftInputRef = useRef<HTMLInputElement | null>(null);

  const currentDocKey = useMemo(() => {
    if (!data) return '';
    return data.kind === 'document' ? `doc:${data.id}` : `tmpl:${data.id}`;
  }, [data]);

  // Reset trạng thái thu gọn / sửa nhanh / cấu trúc gốc mỗi khi mở tài liệu khác
  useEffect(() => {
    setCollapsedIds({});
    setDraft(null);
    setEditingCover(false);
    setUseOriginalStructure(false);
  }, [data?.id, data?.kind, open]);

  // Nạp ảnh bìa riêng của hồ sơ từ bộ nhớ trình duyệt
  useEffect(() => {
    if (!open || !currentDocKey) {
      setCover(null);
      return;
    }
    let cancelled = false;
    void getDocumentCover(currentDocKey).then((res) => {
      if (!cancelled) setCover(res);
    });
    return () => {
      cancelled = true;
    };
  }, [open, currentDocKey]);

  const handleChangeCover = async (next: ResolvedDocumentCover | null) => {
    setCover(next);
    if (!currentDocKey) return;
    await setDocumentCover(
      currentDocKey,
      next
        ? {
            coverId: next.coverId,
            aspect: next.aspect,
            position: next.position,
            overlayOpacity: next.overlayOpacity,
            updatedAt: next.updatedAt,
          }
        : null
    );
  };

  const mismatchAnalysis = useMemo(() => {
    if (!data) return { isMismatch: false, reason: '', detectedSections: [], overlapScore: 1 };
    const sourceText =
      data.sourceExcerpt?.trim() ||
      data.sections.map((s) => `${s.title}\n${s.content}`).join('\n\n');
    return detectDocumentStructureMismatch({
      sourceText,
      templateName: data.templateName,
      templateSectionTitles: data.sections.map((s) => s.title),
    });
  }, [data]);

  const displayedSections = useMemo<PreviewSectionItem[]>(() => {
    if (!data) return [];
    if (useOriginalStructure && mismatchAnalysis.detectedSections.length > 0) {
      return mismatchAnalysis.detectedSections.map((s) => ({
        id: s.id,
        order: s.order,
        title: s.title,
        content: s.content,
        status: 'filled',
      }));
    }
    return data.sections;
  }, [data, useOriginalStructure, mismatchAnalysis.detectedSections]);

  useEffect(() => {
    if (draft && draftInputRef.current) {
      draftInputRef.current.focus();
      draftInputRef.current.select();
    }
  }, [draft?.sectionId, draft?.oldValue]);

  // Đóng nhanh bằng phím Escape (ưu tiên hủy sửa inline trước)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (draft) {
          setDraft(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, draft, onClose]);

  const highlightTargetCycle = useMemo(() => {
    const clean = oldCycle.trim();
    if (clean) return clean;
    return data?.year || '';
  }, [oldCycle, data?.year]);

  const extraOldValues = useMemo(() => {
    const merged = [
      ...Object.values(fieldEdits).map((e) => e.oldValue),
      ...voiceChangedValues,
    ];
    return merged.filter((v) => v.trim().length >= 2);
  }, [fieldEdits, voiceChangedValues]);

  const voiceChangedKeySet = useMemo(() => {
    return new Set(
      voiceChangedValues.map((v) => normalizeFieldKey(v)).filter((k) => k.length >= 2)
    );
  }, [voiceChangedValues]);

  const getApplicableEdit = (rawToken: string): FieldEditEntry | null => {
    const key = normalizeFieldKey(rawToken);
    const entry = fieldEdits[key];
    if (!entry || !entry.newValue.trim()) return null;
    if (entry.applyToAll) return entry;
    if (!entry.originDocKey || entry.originDocKey === currentDocKey) return entry;
    return null;
  };

  const openInlineDraft = (
    sec: PreviewSectionItem,
    token: string,
    category: FieldCategory
  ) => {
    const cleaned = token.trim();
    const key = normalizeFieldKey(cleaned);
    const existing = fieldEdits[key];
    setDraft({
      sectionId: sec.id,
      sectionOrder: sec.order,
      oldValue: cleaned,
      newValue: existing?.newValue || '',
      applyToAll: existing ? existing.applyToAll : true,
      category: existing?.category || category,
    });
  };

  const commitDraft = () => {
    if (!draft) return;
    const cleanNew = draft.newValue.trim();
    if (!cleanNew) {
      onClearInlineEdit(draft.oldValue);
      setDraft(null);
      return;
    }
    onSaveInlineEdit({
      oldValue: draft.oldValue,
      newValue: cleanNew,
      applyToAll: draft.applyToAll,
      originDocKey: draft.applyToAll ? undefined : currentDocKey,
      fieldLabel: `Mục ${draft.sectionOrder} - ${FIELD_CATEGORY_LABELS[draft.category]}`,
      category: draft.category,
    });
    setDraft(null);
  };

  const renderInteractiveText = (sec: PreviewSectionItem): ReactNode => {
    const text = sec.content;
    if (!text) return null;

    const regex = buildPreviewHighlightRegex(highlightTargetCycle, extraOldValues);
    const nodes: ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null = null;
    let keyCounter = 0;

    while ((match = regex.exec(text)) !== null) {
      if (match[0].length === 0) {
        regex.lastIndex += 1;
        continue;
      }

      if (match.index > lastIndex) {
        nodes.push(text.slice(lastIndex, match.index));
      }

      const token = match[0];
      const category = getCategoryFromGroups(match.groups);
      const pendingEdit = getApplicableEdit(token);
      const isVoiceChanged = voiceChangedKeySet.has(normalizeFieldKey(token));
      const isEditingThis =
        draft?.sectionId === sec.id &&
        normalizeFieldKey(draft.oldValue) === normalizeFieldKey(token);

      let colorClass =
        'bg-emerald-200/65 text-emerald-950 dark:bg-emerald-400/22 dark:text-emerald-100';
      if (isVoiceChanged) {
        colorClass =
          'bg-amber-300/85 font-semibold text-slate-950 ring-2 ring-amber-400/80 dark:bg-amber-400/35 dark:text-amber-50 dark:ring-amber-300/60';
      } else if (pendingEdit) {
        colorClass =
          'bg-emerald-300/75 text-emerald-950 ring-1 ring-emerald-600/50 dark:bg-emerald-500/32 dark:text-emerald-50 dark:ring-emerald-300/40';
      } else if (category === 'cycle') {
        colorClass =
          'bg-amber-300/60 font-semibold text-amber-950 dark:bg-amber-400/28 dark:text-amber-100';
      } else if (category === 'date') {
        colorClass =
          'bg-sky-200/70 font-medium text-sky-950 dark:bg-sky-400/22 dark:text-sky-100';
      } else if (category === 'person' || category === 'unit') {
        colorClass =
          'bg-indigo-200/65 font-medium text-indigo-950 dark:bg-indigo-400/24 dark:text-indigo-100';
      } else if (category === 'budget') {
        colorClass =
          'bg-amber-200/70 font-medium text-amber-950 dark:bg-amber-500/22 dark:text-amber-100';
      }

      nodes.push(
        <mark
          key={`hl-${sec.id}-${keyCounter++}`}
          role="button"
          tabIndex={0}
          onClick={() => openInlineDraft(sec, token, category)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openInlineDraft(sec, token, category);
            }
          }}
          title={
            pendingEdit
              ? `Đang đổi thành "${pendingEdit.newValue}". Bấm để sửa lại.`
              : `Bấm để sửa trực tiếp "${token}" (${FIELD_CATEGORY_LABELS[category]})`
          }
          className={`inline cursor-pointer rounded px-1 py-0.5 transition-all hover:ring-2 hover:ring-[#0F9D81]/70 ${colorClass} ${
            isEditingThis ? 'ring-2 ring-[#0F9D81]' : ''
          }`}
        >
          {pendingEdit ? (
            <>
              <span className="line-through opacity-70">{token}</span>
              <span className="mx-1 font-bold text-[#0F9D81] dark:text-emerald-200">→</span>
              <span className="font-semibold">{pendingEdit.newValue}</span>
            </>
          ) : (
            token
          )}
        </mark>
      );

      lastIndex = match.index + token.length;
    }

    if (lastIndex < text.length) {
      nodes.push(text.slice(lastIndex));
    }

    return nodes.length > 0 ? nodes : text;
  };

  const allCollapsed = useMemo(() => {
    if (displayedSections.length === 0) return false;
    return displayedSections.every((s) => Boolean(collapsedIds[s.id]));
  }, [displayedSections, collapsedIds]);

  const toggleSection = (secId: string) => {
    setCollapsedIds((prev) => ({ ...prev, [secId]: !prev[secId] }));
  };

  const toggleAllSections = () => {
    if (displayedSections.length === 0) return;
    if (allCollapsed) {
      setCollapsedIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const s of displayedSections) next[s.id] = true;
      setCollapsedIds(next);
    }
  };

  const editedForThisDocCount = useMemo(() => {
    if (!data) return 0;
    return Object.values(fieldEdits).filter((e) => {
      if (!e.newValue.trim()) return false;
      if (e.applyToAll) return true;
      return !e.originDocKey || e.originDocKey === currentDocKey;
    }).length;
  }, [fieldEdits, data, currentDocKey]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Xem trước nội dung bộ tài liệu"
    >
      {/* Overlay backdrop */}
      <div
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Right Slide-Over Drawer */}
      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-white/15 bg-white/94 text-slate-900 shadow-2xl backdrop-blur-2xl dark:border-white/14 dark:bg-slate-950/92 dark:text-slate-100">
        {/* Header */}
        <header className="flex items-start justify-between gap-3 border-b border-slate-900/10 px-6 py-4 dark:border-white/12">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#0F9D81] dark:text-emerald-300">
              {data?.kind === 'template' ? (
                <Layers className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <FileText className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {data?.kind === 'template'
                  ? 'Xem trước cấu trúc biểu mẫu'
                  : 'Xem trước nội dung bộ tài liệu'}
              </span>
              {editedForThisDocCount > 0 && (
                <span className="rounded bg-[#0F9D81]/15 px-1.5 py-0.5 text-[11px] font-semibold text-[#0F2942] dark:text-emerald-200">
                  {editedForThisDocCount} chỉnh sửa chờ áp dụng
                </span>
              )}
            </div>
            <h3 className="mt-1 text-base font-semibold leading-snug text-slate-900 dark:text-white">
              {data?.title || (loading ? 'Đang tải nội dung...' : 'Chi tiết tài liệu')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng khung xem trước"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-900/8 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/12 dark:hover:text-white shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-20 text-sm text-slate-600 dark:text-slate-300">
              <Loader2 className="h-6 w-6 animate-spin text-[#0F9D81]" />
              <span>Đang tải chi tiết các mục của tài liệu...</span>
            </div>
          ) : error ? (
            <div className="rounded-lg border border-red-300/70 bg-red-50/90 p-4 text-sm text-red-900 dark:border-rose-400/35 dark:bg-rose-950/60 dark:text-rose-100">
              {error}
            </div>
          ) : data ? (
            <>
              {/* Ảnh bìa tùy chỉnh ở đầu ngăn Xem trước */}
              <section className="space-y-2.5">
                {cover && !editingCover && (
                  <div className="relative overflow-hidden rounded-xl border border-slate-900/12 bg-slate-900 shadow-sm dark:border-white/14">
                    <div
                      className={
                        cover.aspect === 'a4'
                          ? 'mx-auto aspect-[210/297] w-48 relative'
                          : 'aspect-video w-full relative'
                      }
                    >
                      <img
                        src={cover.dataUrl}
                        alt={cover.name}
                        className={`h-full w-full object-cover ${getCoverObjectPositionClass(cover.position)}`}
                      />
                      <div
                        className="absolute inset-0 bg-slate-950"
                        style={{ opacity: Math.min(60, Math.max(0, cover.overlayOpacity)) / 100 }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingCover(true)}
                      className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-slate-950/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur hover:bg-slate-950/90"
                    >
                      <ImageIcon className="h-3 w-3" />
                      Đổi ảnh bìa
                    </button>
                  </div>
                )}

                {!cover && !editingCover && (
                  <button
                    type="button"
                    onClick={() => setEditingCover(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-900/20 bg-white/55 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#0F9D81] hover:text-[#0F9D81] dark:border-white/20 dark:bg-white/6 dark:text-slate-200 dark:hover:text-emerald-300"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Thêm / đổi ảnh bìa tùy chỉnh cho tài liệu này
                  </button>
                )}

                {editingCover && (
                  <div className="space-y-2">
                    <CoverImageManager
                      value={cover}
                      onChange={(next) => void handleChangeCover(next)}
                      title="Đổi nhanh ảnh bìa cho tài liệu này"
                      compact
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setEditingCover(false)}
                        className="text-xs font-medium text-[#0F9D81] hover:underline"
                      >
                        Đóng khung chỉnh ảnh bìa
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {/* Cảnh báo cấu trúc không khớp biểu mẫu */}
              {mismatchAnalysis.isMismatch && (
                <div className="rounded-xl border border-amber-400/60 bg-amber-50/92 p-3.5 text-xs text-amber-950 space-y-2 dark:border-amber-400/40 dark:bg-amber-950/55 dark:text-amber-100">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                    <div className="space-y-1">
                      <div className="font-semibold">
                        Cấu trúc nội dung không khớp biểu mẫu &ldquo;{data.templateName}&rdquo;
                      </div>
                      <p className="text-[11px] leading-relaxed opacity-90">
                        {mismatchAnalysis.reason}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setUseOriginalStructure((prev) => !prev)}
                      className="rounded-md bg-amber-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-700"
                    >
                      {useOriginalStructure
                        ? 'Quay lại xem theo biểu mẫu'
                        : 'Giữ cấu trúc gốc theo từng Phần / Bài / Câu'}
                    </button>
                  </div>
                </div>
              )}

              {/* Thông tin chung */}
              <section className="rounded-xl border border-slate-900/10 bg-slate-900/3 p-4 dark:border-white/12 dark:bg-white/5">
                <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Thông tin chung
                </h4>
                <dl className="grid grid-cols-1 gap-x-4 gap-y-2.5 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Mã hồ sơ</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white">
                      {data.code || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Năm / chu kỳ áp dụng</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                      {data.year ? `Năm ${data.year}` : 'Chưa gắn năm'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Biểu mẫu</dt>
                    <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-100">
                      {data.templateName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Trạng thái</dt>
                    <dd className="mt-0.5 font-medium text-[#0F9D81] dark:text-emerald-300">
                      {data.statusLabel}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500 dark:text-slate-400">Cập nhật gần nhất</dt>
                    <dd className="mt-0.5 font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                      {formatDateTime(data.updatedAt)}
                      {data.updatedByName ? ` · bởi ${data.updatedByName}` : ''}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Mẹo sửa trực tiếp */}
              <div className="flex items-start gap-2 rounded-lg border border-[#0F9D81]/30 bg-[#0F9D81]/8 px-3.5 py-2.5 text-xs text-slate-800 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-100">
                <Pencil className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F9D81] dark:text-emerald-300" />
                <span>
                  Bấm trực tiếp vào bất kỳ cụm từ được tô sáng nào bên dưới để nhập giá trị mới ngay tại chỗ — mọi thay đổi sẽ tự động đồng bộ sang tab <strong>Bảng trường cần sửa (tự bóc)</strong>.
                </span>
              </div>

              {/* Chú thích tô sáng + nút thu gọn/mở rộng toàn bộ */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                  {highlightTargetCycle && (
                    <span className="rounded bg-amber-300/60 px-1.5 py-0.5 font-medium text-amber-950 dark:bg-amber-400/28 dark:text-amber-100">
                      Năm cũ ({highlightTargetCycle})
                    </span>
                  )}
                  <span className="rounded bg-sky-200/70 px-1.5 py-0.5 text-sky-950 dark:bg-sky-400/22 dark:text-sky-100">
                    Mốc thời gian
                  </span>
                  <span className="rounded bg-indigo-200/65 px-1.5 py-0.5 text-indigo-950 dark:bg-indigo-400/24 dark:text-indigo-100">
                    Chủ trì / Đơn vị
                  </span>
                  <span className="rounded bg-emerald-200/65 px-1.5 py-0.5 text-emerald-950 dark:bg-emerald-400/22 dark:text-emerald-100">
                    Số liệu / KPI
                  </span>
                </div>

                {data.sections.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleAllSections}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-900/15 bg-white/70 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-white dark:border-white/18 dark:bg-white/8 dark:text-slate-200 dark:hover:bg-white/14 whitespace-nowrap"
                  >
                    {allCollapsed ? (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" /> Mở rộng tất cả
                      </>
                    ) : (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" /> Thu gọn tất cả
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Danh sách đầy đủ các mục */}
              <section className="space-y-3">
                {displayedSections.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-900/15 p-6 text-center text-xs text-slate-600 dark:border-white/16 dark:text-slate-400">
                    Tài liệu này chưa có nội dung mục nào.
                  </div>
                ) : (
                  displayedSections
                    .slice()
                    .sort((a, b) => a.order - b.order)
                    .map((sec) => {
                      const isCollapsed = Boolean(collapsedIds[sec.id]);
                      const hasOldCycle =
                        Boolean(highlightTargetCycle) &&
                        sec.content.toLowerCase().includes(highlightTargetCycle.toLowerCase());
                      const isEditingInThisSection = draft?.sectionId === sec.id;

                      return (
                        <article
                          key={sec.id}
                          className="overflow-hidden rounded-xl border border-slate-900/12 bg-white/70 dark:border-white/12 dark:bg-white/5"
                        >
                          <button
                            type="button"
                            onClick={() => toggleSection(sec.id)}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-900/4 dark:hover:bg-white/6"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                  {sec.order}. {sec.title}
                                </span>
                                {hasOldCycle && (
                                  <span className="rounded bg-amber-300/45 px-1.5 py-0.5 text-[10px] font-semibold text-amber-950 dark:bg-amber-400/25 dark:text-amber-100">
                                    Có nhắc {highlightTargetCycle}
                                  </span>
                                )}
                                {sec.status === 'missing' && (
                                  <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                    · Cần bổ sung
                                  </span>
                                )}
                                {data.kind === 'template' && (
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                    · {sec.isRequired ? 'Bắt buộc' : 'Tùy chọn'}
                                  </span>
                                )}
                              </div>
                            </div>
                            {isCollapsed ? (
                              <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                            ) : (
                              <ChevronUp className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                            )}
                          </button>

                          {!isCollapsed && (
                            <div className="border-t border-slate-900/8 px-4 py-3.5 space-y-3 dark:border-white/10">
                              <div className="text-xs leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                                {sec.content.trim() ? (
                                  renderInteractiveText(sec)
                                ) : (
                                  <span className="italic text-slate-500 dark:text-slate-400">
                                    (Mục này chưa có nội dung)
                                  </span>
                                )}
                              </div>

                              {/* Inline Editor Box right inside the section */}
                              {isEditingInThisSection && draft && (
                                <div className="rounded-lg border border-[#0F9D81]/50 bg-[#0F9D81]/8 p-3 text-xs space-y-2.5 dark:border-emerald-400/45 dark:bg-emerald-950/45">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="font-semibold text-[#0F2942] dark:text-emerald-200">
                                      Sửa trực tiếp ({FIELD_CATEGORY_LABELS[draft.category]})
                                    </div>
                                    <span className="rounded bg-white/75 px-1.5 py-0.5 font-mono text-[11px] text-slate-700 dark:bg-slate-900/70 dark:text-slate-200">
                                      Giá trị cũ: {draft.oldValue}
                                    </span>
                                  </div>

                                  <input
                                    ref={draftInputRef}
                                    type="text"
                                    maxLength={240}
                                    value={draft.newValue}
                                    onChange={(e) =>
                                      setDraft((prev) =>
                                        prev ? { ...prev, newValue: e.target.value } : null
                                      )
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        commitDraft();
                                      }
                                    }}
                                    placeholder="Nhập giá trị mới thay thế (để trống để giữ nguyên)..."
                                    className="w-full rounded-md border border-slate-900/20 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/22 dark:bg-slate-950/70 dark:text-white"
                                  />

                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-200 select-none">
                                      <input
                                        type="checkbox"
                                        checked={draft.applyToAll}
                                        onChange={(e) =>
                                          setDraft((prev) =>
                                            prev
                                              ? { ...prev, applyToAll: e.target.checked }
                                              : null
                                          )
                                        }
                                        className="h-3.5 w-3.5 accent-[#0F9D81]"
                                      />
                                      Áp dụng cho tất cả tài liệu có cùng giá trị cũ
                                    </label>

                                    <div className="flex items-center gap-1.5">
                                      {getApplicableEdit(draft.oldValue) && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onClearInlineEdit(draft.oldValue);
                                            setDraft(null);
                                          }}
                                          className="inline-flex items-center gap-1 rounded border border-red-300/70 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100 dark:border-rose-400/35 dark:bg-rose-950/50 dark:text-rose-200"
                                        >
                                          <Trash2 className="h-3 w-3" /> Bỏ sửa
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => setDraft(null)}
                                        className="rounded border border-slate-900/15 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-white dark:border-white/18 dark:bg-white/10 dark:text-slate-200"
                                      >
                                        Hủy
                                      </button>
                                      <button
                                        type="button"
                                        onClick={commitDraft}
                                        className="inline-flex items-center gap-1 rounded bg-[#0F9D81] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0D8A72]"
                                      >
                                        <Check className="h-3 w-3" /> Lưu thay đổi
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })
                )}
              </section>
            </>
          ) : null}
        </div>

        {/* Footer Actions */}
        <footer className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-900/10 bg-white/80 px-6 py-4 dark:border-white/12 dark:bg-slate-950/80">
          <button
            type="button"
            disabled={!data || loading}
            onClick={onToggleSelect}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap ${
              isSelected
                ? 'border border-amber-500/50 bg-amber-500/12 text-amber-800 hover:bg-amber-500/20 dark:border-amber-400/40 dark:text-amber-200'
                : 'bg-[#0F9D81] text-white hover:bg-[#0D8A72]'
            }`}
          >
            {isSelected ? (
              <>
                <CheckSquare className="h-3.5 w-3.5" />
                Bỏ chọn tài liệu này
              </>
            ) : (
              <>
                <Square className="h-3.5 w-3.5" />
                Tích chọn tài liệu này
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!data || loading}
            onClick={onOpenInEditor}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-900/18 bg-white/75 px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-white disabled:opacity-50 dark:border-white/20 dark:bg-white/10 dark:text-white dark:hover:bg-white/18 whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Mở trong Trình soạn thảo
          </button>
        </footer>
      </aside>
    </div>
  );
}
