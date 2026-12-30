import { FileText, Loader2, Lock, Pencil, Plus, Trash2, Unlock, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import {
  extractFriendlyError,
  formatDateTime,
  TEMPLATE_STATUS_LABELS,
} from '../lib/format.ts';
import {
  parseTemplateFromFile,
  type ParsedTemplateResponse,
} from '../services/apiClient.ts';
import {
  createTemplate,
  deleteTemplateSection,
  listTemplateSections,
  updateTemplateMeta,
  upsertTemplateSection,
} from '../services/repository.ts';
import type {
  TemplateRecord,
  TemplateSectionRecord,
  TemplateStatus,
  UserProfile,
} from '../types.ts';

interface TemplatesPageProps {
  user: UserProfile;
  templates: TemplateRecord[];
  seeding: boolean;
  onRefresh: () => Promise<void>;
  onSeedDefaults: () => void;
}

export function TemplatesPage({
  user,
  templates,
  seeding,
  onRefresh,
  onSeedDefaults,
}: TemplatesPageProps) {
  const canEdit = user.role === 'admin' || user.role === 'editor';
  const isAdmin = user.role === 'admin';

  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id || '');
  const [sections, setSections] = useState<TemplateSectionRecord[]>([]);
  const [loadingSec, setLoadingSec] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // Create new template form
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Dự án CNTT');
  const [newDesc, setNewDesc] = useState('');

  // Import template from .docx / .pdf
  const [showImport, setShowImport] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [importParsing, setImportParsing] = useState(false);
  const [importError, setImportError] = useState('');
  const [importDraft, setImportDraft] = useState<ParsedTemplateResponse | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Section modal/editor
  const [editingSection, setEditingSection] = useState<Partial<TemplateSectionRecord> | null>(null);
  const [confirmDeleteSec, setConfirmDeleteSec] = useState<TemplateSectionRecord | null>(null);

  const selectedTemplate = templates.find((t) => t.id === selectedId) || templates[0] || null;
  const isLocked = selectedTemplate?.status === 'active' && !isAdmin;
  const isVisuallyLocked = selectedTemplate?.status === 'active';

  useEffect(() => {
    if (!selectedId && templates[0]) {
      setSelectedId(templates[0].id);
    }
  }, [templates, selectedId]);

  useEffect(() => {
    if (!selectedTemplate) {
      setSections([]);
      return;
    }
    let cancelled = false;
    setLoadingSec(true);
    setError('');
    listTemplateSections(selectedTemplate.id)
      .then((rows) => {
        if (!cancelled) setSections(rows);
      })
      .catch((err) => {
        if (!cancelled) setError(extractFriendlyError(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingSec(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTemplate?.id]);

  const reloadSections = async (tmplId: string) => {
    const rows = await listTemplateSections(tmplId);
    setSections(rows);
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const id = await createTemplate({
        actor: user,
        name: newName.trim(),
        category: newCategory.trim(),
        description: newDesc.trim() || 'Đề cương mẫu nội bộ.',
        status: 'draft',
        sections: [
          {
            title: 'Tổng quan & Bối cảnh',
            order: 1,
            promptGuide: 'Tóm tắt bối cảnh, lý do và vấn đề chính từ tài liệu nguồn.',
            isRequired: true,
            suggestedMaxLength: 700,
          },
          {
            title: 'Mục tiêu & Kết quả mong đợi',
            order: 2,
            promptGuide: 'Liệt kê các mục tiêu cụ thể và KPI định lượng có trong nguồn.',
            isRequired: true,
            suggestedMaxLength: 700,
          },
        ],
      });
      await onRefresh();
      setSelectedId(id);
      setNewName('');
      setNewDesc('');
      setShowCreate(false);
      setNotice('Đã tạo đề cương mẫu mới ở trạng thái Bản nháp.');
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const resetImportState = () => {
    setImportDraft(null);
    setImportError('');
    setDragActive(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImportFile = async (file: File | null | undefined) => {
    if (!file) return;
    setImportError('');
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.docx') && !lower.endsWith('.pdf')) {
      setImportError('Chỉ hỗ trợ tệp mẫu định dạng Microsoft Word (.docx) hoặc PDF (.pdf).');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setImportError('Kích thước tệp vượt quá giới hạn 15 MB.');
      return;
    }
    setImportParsing(true);
    try {
      const parsed = await parseTemplateFromFile(file);
      const normalizedSections = (parsed.sections || []).map((s, idx) => ({
        order: idx + 1,
        title: s.title || `Mục ${idx + 1}`,
        promptGuide: s.promptGuide || '',
        isRequired: Boolean(s.isRequired),
        suggestedMaxLength: Number(s.suggestedMaxLength || 600),
      }));
      if (normalizedSections.length === 0) {
        setImportError('Không trích xuất được mục nào từ tệp. Vui lòng kiểm tra lại cấu trúc tiêu đề trong tệp mẫu.');
        return;
      }
      setImportDraft({
        ...parsed,
        name: parsed.name || file.name.replace(/\.(docx|pdf)$/i, ''),
        category: parsed.category || 'Đề cương khách hàng',
        description: parsed.description || 'Biểu mẫu được nhập từ tệp mẫu có sẵn.',
        sections: normalizedSections,
      });
    } catch (err) {
      setImportError(extractFriendlyError(err));
    } finally {
      setImportParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleUpdateDraftSection = (
    idx: number,
    patch: Partial<ParsedTemplateResponse['sections'][number]>
  ) => {
    setImportDraft((prev) => {
      if (!prev) return prev;
      const next = prev.sections.map((sec, i) => (i === idx ? { ...sec, ...patch } : sec));
      return { ...prev, sections: next };
    });
  };

  const handleAddDraftSection = () => {
    setImportDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        sections: [
          ...prev.sections,
          {
            order: prev.sections.length + 1,
            title: '',
            promptGuide: 'Trích xuất thông tin liên quan chính xác từ tài liệu nguồn.',
            isRequired: true,
            suggestedMaxLength: 600,
          },
        ],
      };
    });
  };

  const handleRemoveDraftSection = (idx: number) => {
    setImportDraft((prev) => {
      if (!prev) return prev;
      const filtered = prev.sections
        .filter((_, i) => i !== idx)
        .map((sec, i) => ({ ...sec, order: i + 1 }));
      return { ...prev, sections: filtered };
    });
  };

  const handleSaveImportedTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importDraft || !importDraft.name.trim()) return;
    const validSections = importDraft.sections
      .filter((s) => s.title.trim().length > 0)
      .map((s, idx) => ({
        title: s.title.trim(),
        order: Number(s.order) || idx + 1,
        promptGuide: s.promptGuide.trim() || `Trích xuất nội dung cho mục "${s.title.trim()}" từ tài liệu nguồn.`,
        isRequired: Boolean(s.isRequired),
        suggestedMaxLength: Math.min(10000, Math.max(50, Number(s.suggestedMaxLength) || 600)),
      }))
      .sort((a, b) => a.order - b.order);

    if (validSections.length === 0) {
      setImportError('Cần ít nhất 1 mục cố định có tên hợp lệ trước khi lưu biểu mẫu.');
      return;
    }

    setBusy(true);
    setImportError('');
    setError('');
    setNotice('');
    try {
      const id = await createTemplate({
        actor: user,
        name: importDraft.name.trim(),
        category: importDraft.category.trim() || 'Đề cương khách hàng',
        description:
          importDraft.description.trim() ||
          `Biểu mẫu nhập từ tệp "${importDraft.sourceFileName}".`,
        status: 'draft',
        sections: validSections,
      });
      await onRefresh();
      setSelectedId(id);
      const savedName = importDraft.name.trim();
      resetImportState();
      setShowImport(false);
      setNotice(
        `Đã nhập biểu mẫu "${savedName}" với ${validSections.length} mục cố định ở trạng thái Bản nháp. Kiểm tra lại cấu trúc và bấm "Áp dụng & Khóa" khi sẵn sàng sử dụng cho khách hàng.`
      );
    } catch (err) {
      setImportError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (status: TemplateStatus) => {
    if (!selectedTemplate) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await updateTemplateMeta({
        actor: user,
        templateId: selectedTemplate.id,
        templateName: selectedTemplate.name,
        updates: { status },
      });
      await onRefresh();
      setNotice(
        status === 'active'
          ? 'Đã chuyển sang Đang áp dụng và khóa cấu trúc các mục cố định.'
          : `Đã cập nhật trạng thái sang ${TEMPLATE_STATUS_LABELS[status]}.`
      );
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplate || !editingSection?.title?.trim()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const isNew = !editingSection.id;
      await upsertTemplateSection({
        actor: user,
        templateId: selectedTemplate.id,
        templateName: selectedTemplate.name,
        sectionId: editingSection.id,
        section: {
          title: editingSection.title.trim(),
          order: Number(editingSection.order || sections.length + 1),
          promptGuide: editingSection.promptGuide || '',
          isRequired: Boolean(editingSection.isRequired),
          suggestedMaxLength: Number(editingSection.suggestedMaxLength || 600),
        },
        newTotalCount: isNew ? sections.length + 1 : sections.length,
      });
      await reloadSections(selectedTemplate.id);
      await onRefresh();
      setEditingSection(null);
      setNotice(isNew ? 'Đã thêm mục cố định mới.' : 'Đã cập nhật mục cố định.');
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteSection = async () => {
    if (!selectedTemplate || !confirmDeleteSec) return;
    setBusy(true);
    setError('');
    try {
      await deleteTemplateSection({
        actor: user,
        templateId: selectedTemplate.id,
        templateName: selectedTemplate.name,
        sectionId: confirmDeleteSec.id,
        sectionTitle: confirmDeleteSec.title,
        newTotalCount: sections.length - 1,
      });
      await reloadSections(selectedTemplate.id);
      await onRefresh();
      setConfirmDeleteSec(null);
      setNotice(`Đã xóa mục "${confirmDeleteSec.title}".`);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-900/12 dark:border-white/16 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Đề cương mẫu</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Thiết lập cấu trúc các mục cố định và hướng dẫn trích xuất cho LLM. Cấu trúc tự động khóa khi mẫu ở trạng thái Đang áp dụng.
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2.5">
            {templates.length === 0 && (
              <button
                type="button"
                onClick={onSeedDefaults}
                disabled={seeding}
                className="rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-white/10 whitespace-nowrap"
              >
                {seeding ? 'Đang tạo...' : 'Nạp mẫu chuẩn 6 mục'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setShowImport((prev) => {
                  const next = !prev;
                  if (!next) resetImportState();
                  return next;
                });
              }}
              className="inline-flex items-center gap-2 rounded-md border border-[#0F2942]/30 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-4 py-2 text-sm font-medium text-[#0F2942] dark:text-emerald-300 hover:bg-white/75 dark:hover:bg-white/10 whitespace-nowrap"
            >
              <Upload className="h-4 w-4" />
              Nhập mẫu từ file .docx / .pdf
            </button>
            <button
              type="button"
              onClick={() => {
                setShowImport(false);
                resetImportState();
                setShowCreate(true);
              }}
              className="inline-flex items-center gap-2 rounded-md bg-[#0F2942] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A5C] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Tạo mẫu mới
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-md border border-red-300/70 dark:border-rose-400/35 bg-red-50/88 dark:bg-rose-950/65 px-4 py-3 text-sm text-red-900 dark:text-rose-100">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-emerald-300/70 dark:border-emerald-400/35 bg-emerald-50/88 dark:bg-emerald-950/60 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-100">
          {notice}
        </div>
      )}

      {showImport && canEdit && (
        <div className="rounded-lg border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Nhập đề cương mẫu từ file Microsoft Word (.docx) hoặc PDF (.pdf)
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Tải lên tệp mẫu có sẵn dùng cho khách hàng. Hệ thống sẽ trích xuất văn bản, tự động nhận diện các mục cố định để bạn kiểm tra, chỉnh sửa và lưu thành biểu mẫu tái sử dụng.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowImport(false);
                resetImportState();
              }}
              className="rounded p-1 text-slate-500 dark:text-slate-400 hover:bg-slate-900/10 dark:hover:bg-white/14 hover:text-slate-700"
              aria-label="Đóng khung nhập mẫu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {importError && (
            <div className="rounded-md border border-red-300/70 dark:border-rose-400/35 bg-red-50/88 dark:bg-rose-950/65 px-4 py-2.5 text-xs text-red-900 dark:text-rose-100">
              {importError}
            </div>
          )}

          {!importDraft ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const dropped = e.dataTransfer.files?.[0];
                void handleImportFile(dropped);
              }}
              onClick={() => {
                if (!importParsing) fileInputRef.current?.click();
              }}
              className={`cursor-pointer rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors ${
                dragActive
                  ? 'border-[#0F9D81] bg-[#0F9D81]/5'
                  : 'border-slate-900/18 dark:border-white/22 bg-white/40 dark:bg-slate-950/32 hover:border-[#0F2942]/50 hover:bg-white/75 dark:hover:bg-white/10'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".docx,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf"
                className="hidden"
                onChange={(e) => void handleImportFile(e.target.files?.[0])}
                disabled={importParsing}
              />
              {importParsing ? (
                <div className="flex flex-col items-center gap-2 text-sm text-[#0F2942] dark:text-emerald-300">
                  <Loader2 className="h-7 w-7 animate-spin text-[#0F9D81]" />
                  <p className="font-medium">
                    Đang kiểm tra tệp và AI phân tích cấu trúc các mục cố định...
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Quá trình thường mất vài giây tùy độ dài tệp mẫu.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Upload className="h-7 w-7 text-slate-600 dark:text-slate-400" />
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                    Kéo thả file Word mẫu (.docx) hoặc PDF (.pdf) vào đây, hoặc bấm để chọn tệp
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Dung lượng tối đa 15 MB. Hỗ trợ kiểm tra định dạng tệp an toàn trên máy chủ.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSaveImportedTemplate} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-300/70 dark:border-emerald-400/35 bg-emerald-50/60 px-4 py-2.5 text-xs text-emerald-900">
                <div className="flex flex-wrap items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                  <span className="font-medium">{importDraft.sourceFileName}</span>
                  <span className="text-emerald-700 dark:text-emerald-300">
                    · {importDraft.sourceUnits} {importDraft.unitLabel} · Phát hiện {importDraft.sections.length} mục cố định
                  </span>
                </div>
                <button
                  type="button"
                  onClick={resetImportState}
                  className="font-medium text-emerald-900 dark:text-emerald-100 underline hover:text-emerald-950"
                >
                  Chọn file khác
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                    Tên đề cương mẫu *
                  </label>
                  <input
                    type="text"
                    required
                    value={importDraft.name}
                    onChange={(e) => setImportDraft({ ...importDraft, name: e.target.value })}
                    className="w-full rounded-md border border-slate-900/18 dark:border-white/22 px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                    Nhóm nghiệp vụ
                  </label>
                  <input
                    type="text"
                    value={importDraft.category}
                    onChange={(e) => setImportDraft({ ...importDraft, category: e.target.value })}
                    className="w-full rounded-md border border-slate-900/18 dark:border-white/22 px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Mô tả ngắn
                </label>
                <textarea
                  rows={2}
                  value={importDraft.description}
                  onChange={(e) => setImportDraft({ ...importDraft, description: e.target.value })}
                  className="w-full rounded-md border border-slate-900/18 dark:border-white/22 px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Cấu trúc các mục cố định trích xuất được ({importDraft.sections.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddDraftSection}
                    className="inline-flex items-center gap-1 rounded border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-white/10"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Thêm mục
                  </button>
                </div>

                <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                  {importDraft.sections.map((sec, idx) => (
                    <div
                      key={idx}
                      className="rounded-md border border-slate-900/12 dark:border-white/16 bg-white/40 dark:bg-slate-950/32 p-3 space-y-2"
                    >
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-12 md:items-center">
                        <div className="md:col-span-1">
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={sec.order}
                            onChange={(e) =>
                              handleUpdateDraftSection(idx, { order: Number(e.target.value) })
                            }
                            aria-label="Thứ tự"
                            className="w-full rounded border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-2 py-1.5 text-xs font-mono tabular-nums"
                          />
                        </div>
                        <div className="md:col-span-6">
                          <input
                            type="text"
                            required
                            value={sec.title}
                            onChange={(e) =>
                              handleUpdateDraftSection(idx, { title: e.target.value })
                            }
                            placeholder="Tên mục cố định"
                            className="w-full rounded border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-white"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <input
                            type="number"
                            min={50}
                            max={10000}
                            value={sec.suggestedMaxLength}
                            onChange={(e) =>
                              handleUpdateDraftSection(idx, {
                                suggestedMaxLength: Number(e.target.value),
                              })
                            }
                            aria-label="Độ dài gợi ý"
                            title="Độ dài gợi ý (ký tự)"
                            className="w-full rounded border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-2 py-1.5 text-xs font-mono tabular-nums"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 md:col-span-3 md:justify-end">
                          <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200">
                            <input
                              type="checkbox"
                              checked={sec.isRequired}
                              onChange={(e) =>
                                handleUpdateDraftSection(idx, { isRequired: e.target.checked })
                              }
                              className="rounded border-slate-900/18 dark:border-white/22"
                            />
                            Bắt buộc
                          </label>
                          <button
                            type="button"
                            onClick={() => handleRemoveDraftSection(idx)}
                            className="rounded p-1 text-slate-500 dark:text-slate-400 hover:bg-red-50 hover:text-red-700"
                            title="Xóa mục này"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={sec.promptGuide}
                        onChange={(e) =>
                          handleUpdateDraftSection(idx, { promptGuide: e.target.value })
                        }
                        placeholder="Hướng dẫn trích xuất cho LLM..."
                        className="w-full rounded border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-900/10 dark:border-white/12 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowImport(false);
                    resetImportState();
                  }}
                  className="rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-white/10"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-md bg-[#0F9D81] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B836B] disabled:opacity-60"
                >
                  {busy ? 'Đang lưu biểu mẫu...' : 'Lưu thành Biểu mẫu mới'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreateTemplate}
          className="rounded-lg border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Tạo đề cương mẫu mới</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Tên đề cương mẫu *</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="VD: Đề xuất mua sắm thiết bị CNTT"
                className="w-full rounded-md border border-slate-900/18 dark:border-white/22 px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Nhóm nghiệp vụ</label>
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full rounded-md border border-slate-900/18 dark:border-white/22 px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Mô tả ngắn</label>
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full rounded-md border border-slate-900/18 dark:border-white/22 px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-white/10"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-md bg-[#0F2942] px-4 py-2 text-xs font-medium text-white hover:bg-[#163A5C] disabled:opacity-60"
            >
              {busy ? 'Đang lưu...' : 'Tạo bản nháp'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left template list */}
        <div className="lg:col-span-4 rounded-lg border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42">
          <div className="border-b border-slate-900/12 dark:border-white/16 px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
            Danh sách mẫu ({templates.length})
          </div>
          {templates.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-600 dark:text-slate-400">
              Chưa có đề cương mẫu nào.
            </div>
          ) : (
            <ul className="divide-y divide-slate-900/10 dark:divide-white/12">
              {templates.map((t) => {
                const active = selectedTemplate?.id === t.id;
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      className={`w-full px-4 py-3.5 text-left transition-colors ${
                        active ? 'bg-[#0F2942]/6' : 'hover:bg-white/75 dark:hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-sm font-medium ${active ? 'text-[#0F2942] dark:text-emerald-300' : 'text-slate-900 dark:text-white'}`}>
                          {t.name}
                        </span>
                        {t.status === 'active' && (
                          <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300" aria-label="Đã khóa cấu trúc" />
                        )}
                      </div>
                      <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        {t.category} · {t.sectionCount} mục · {TEMPLATE_STATUS_LABELS[t.status]}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right section editor */}
        <div className="lg:col-span-8 rounded-lg border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42">
          {selectedTemplate ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-900/12 dark:border-white/16 p-5">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{selectedTemplate.name}</h2>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{selectedTemplate.description}</p>
                  <div className="mt-2 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                    Phiên bản mẫu v{selectedTemplate.version} · Cập nhật: {formatDateTime(selectedTemplate.updatedAt)} ·{' '}
                    <span className={selectedTemplate.status === 'active' ? 'text-emerald-700 dark:text-emerald-300 font-sans font-medium' : 'font-sans'}>
                      {TEMPLATE_STATUS_LABELS[selectedTemplate.status]}
                    </span>
                  </div>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-2">
                    {selectedTemplate.status !== 'active' ? (
                      <button
                        type="button"
                        onClick={() => handleStatusChange('active')}
                        disabled={busy || sections.length === 0}
                        className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap disabled:opacity-50"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Áp dụng & Khóa
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleStatusChange('draft')}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-white/10 whitespace-nowrap"
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        Mở về Bản nháp
                      </button>
                    )}
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingSection({
                            order: sections.length + 1,
                            title: '',
                            promptGuide: '',
                            isRequired: true,
                            suggestedMaxLength: 600,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2942] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163A5C] whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Thêm mục
                      </button>
                    )}
                  </div>
                )}
              </div>

              {isVisuallyLocked && (
                <div className="border-b border-amber-300/70 dark:border-amber-400/35 bg-amber-50/70 px-5 py-2.5 text-xs text-amber-950 dark:text-amber-100">
                  Cấu trúc các mục cố định đang được khóa vì mẫu ở trạng thái <strong>Đang áp dụng</strong> nhằm bảo vệ dữ liệu đề cương cũ.
                  {isAdmin
                    ? ' (Tài khoản Admin vẫn có quyền điều chỉnh ngoại lệ).'
                    : ' Chuyển về Bản nháp để chỉnh sửa cấu trúc.'}
                </div>
              )}

              {editingSection && (
                <form
                  onSubmit={handleSaveSection}
                  className="border-b border-slate-900/12 dark:border-white/16 bg-white/42 dark:bg-slate-950/34 p-5 space-y-3"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {editingSection.id ? 'Chỉnh sửa mục cố định' : 'Thêm mục cố định mới'}
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Thứ tự</label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        required
                        value={editingSection.order ?? 1}
                        onChange={(e) => setEditingSection({ ...editingSection, order: Number(e.target.value) })}
                        className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-1.5 text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div className="md:col-span-7">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Tên mục *</label>
                      <input
                        type="text"
                        required
                        value={editingSection.title ?? ''}
                        onChange={(e) => setEditingSection({ ...editingSection, title: e.target.value })}
                        placeholder="VD: Ngân sách dự kiến"
                        className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Độ dài gợi ý (ký tự)</label>
                      <input
                        type="number"
                        min={50}
                        max={10000}
                        value={editingSection.suggestedMaxLength ?? 600}
                        onChange={(e) =>
                          setEditingSection({ ...editingSection, suggestedMaxLength: Number(e.target.value) })
                        }
                        className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-1.5 text-sm font-mono tabular-nums"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                      Hướng dẫn trích xuất cho LLM *
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={editingSection.promptGuide ?? ''}
                      onChange={(e) => setEditingSection({ ...editingSection, promptGuide: e.target.value })}
                      className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(editingSection.isRequired)}
                        onChange={(e) => setEditingSection({ ...editingSection, isRequired: e.target.checked })}
                        className="rounded border-slate-900/18 dark:border-white/22"
                      />
                      Bắt buộc phải có dữ liệu
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingSection(null)}
                        className="rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-md bg-[#0F2942] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#163A5C]"
                      >
                        {busy ? 'Đang lưu...' : 'Lưu mục'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {loadingSec ? (
                <div className="p-5 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-14 animate-pulse rounded bg-slate-900/6 dark:bg-white/10" />
                  ))}
                </div>
              ) : sections.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-600 dark:text-slate-400">
                  Mẫu này chưa có mục cố định nào.
                </div>
              ) : (
                <ul className="divide-y divide-slate-900/10 dark:divide-white/12">
                  {sections.map((sec) => (
                    <li key={sec.id} className="px-5 py-4 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#0F2942] dark:text-emerald-300 tabular-nums">
                            {String(sec.order).padStart(2, '0')}.
                          </span>
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">{sec.title}</span>
                          <span className="text-xs text-slate-600 dark:text-slate-400">
                            · {sec.isRequired ? 'Bắt buộc' : 'Tùy chọn'} · Tối đa ~{sec.suggestedMaxLength} ký tự
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{sec.promptGuide}</p>
                        <div className="mt-1 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          Cập nhật: {formatDateTime(sec.updatedAt)}
                        </div>
                      </div>
                      {canEdit && !isLocked && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingSection(sec)}
                            className="rounded p-1.5 text-slate-600 dark:text-slate-400 hover:bg-slate-900/10 dark:hover:bg-white/14 hover:text-slate-900"
                            title="Sửa mục"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSec(sec)}
                            className="rounded p-1.5 text-slate-500 dark:text-slate-400 hover:bg-red-50 hover:text-red-700"
                            title="Xóa mục"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <div className="p-10 text-center text-sm text-slate-600 dark:text-slate-400">
              Chọn một đề cương mẫu để xem và thiết kế các mục cố định.
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDeleteSec)}
        title="Xác nhận xóa mục cố định"
        description={`Bạn có chắc muốn xóa mục "${confirmDeleteSec?.title || ''}" khỏi đề cương mẫu này?`}
        confirmLabel="Xóa mục"
        destructive
        busy={busy}
        onConfirm={handleConfirmDeleteSection}
        onCancel={() => setConfirmDeleteSec(null)}
      />
    </div>
  );
}
