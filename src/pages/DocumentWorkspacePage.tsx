import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FilePlus2,
  FileStack,
  FileText,
  FileUp,
  FlaskConical,
  History,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Save,
  Search,
  Sparkles,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { BatchCycleUpdatePanel } from '../components/BatchCycleUpdatePanel.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { CoverImageManager } from '../components/CoverImageManager.tsx';
import {
  InlineCloudOrbAssistant,
  type AutoFillApplyPayload,
} from '../components/InlineCloudOrbAssistant.tsx';
import { VersionDiffModal } from '../components/VersionDiffModal.tsx';
import {
  extractFieldsFromPreviews,
  normalizeFieldKey,
  replacePhraseFlexible,
  splitHighlightedSegments,
} from '../lib/batchFieldExtractor.ts';
import {
  getAllDocumentCovers,
  getCoverObjectPositionClass,
  getDocumentCover,
  prepareCoverDataUrlForExport,
  setDocumentCover,
  subscribeCoverChanges,
  type CoverLibraryItem,
  type ResolvedDocumentCover,
} from '../lib/coverStore.ts';
import {
  DOCUMENT_STATUS_LABELS,
  extractFriendlyError,
  formatDateTime,
  formatFileSize,
  normalizeCitation,
  SECTION_STATUS_LABELS,
} from '../lib/format.ts';
import {
  BATCH_2026_DEMO_DOCUMENTS,
  DEMO_DOCUMENTS_SEED,
  SAMPLE_MEETING_NOTES,
} from '../lib/seedData.ts';
import {
  buildCleanTitleFromFilename,
  detectDocumentStructureMismatch,
  normalizeVietnameseFilename,
  normalizeVietnameseText,
  type OriginalSectionItem,
} from '../lib/vietnameseText.ts';
import {
  downloadDocumentExport,
  extractUploadedFile,
  requestAutofill,
  requestRewriteSection,
} from '../services/apiClient.ts';
import {
  deleteDocumentByAdmin,
  getDocumentDetails,
  listTemplateSections,
  logAuditEvent,
  rollbackDocumentVersion,
  saveAutofillDocument,
  saveManualSectionEdit,
  updateDocumentStatus,
} from '../services/repository.ts';
import type {
  DocumentRecord,
  DocumentSectionRecord,
  DocumentStatus,
  DocumentVersionRecord,
  ExtractedSource,
  LlmProvider,
  ProviderStatus,
  RewriteStyle,
  SourceType,
  TemplateRecord,
  TemplateSectionRecord,
  UserProfile,
} from '../types.ts';

interface DocumentWorkspacePageProps {
  user: UserProfile;
  documents: DocumentRecord[];
  templates: TemplateRecord[];
  providerStatuses: ProviderStatus[];
  maxUploadMb: number;
  initialOpenDocId?: string | null;
  initialCreateMode?: boolean;
  initialStatusFilter?: string | null;
  initialListReset?: boolean;
  initialExtractedDraft?: {
    title: string;
    bodyText: string;
    coverItem: CoverLibraryItem | null;
  } | null;
  onClearExtractedDraft?: () => void;
  onRefreshDocuments: () => Promise<void>;
  onClearInitialIntent?: () => void;
}

interface ActiveCitationHighlight {
  sectionId: string;
  index: number;
  sentence: string;
  excerpt: string;
  location: string;
  sourceLabel: string;
}

type ProgressStep = 'idle' | 'reading' | 'calling_llm' | 'validating' | 'saving' | 'done';

const STEP_LABELS: Record<ProgressStep, string> = {
  idle: '',
  reading: 'Đang đọc và kiểm tra các nguồn tài liệu...',
  calling_llm: 'Đang gọi mô hình AI để điền các mục cố định...',
  validating: 'Đang kiểm tra cấu trúc JSON và trích dẫn từng câu...',
  saving: 'Đang lưu nội dung và tạo bản chụp phiên bản...',
  done: 'Hoàn tất điền tự động.',
};

function renderHighlightedSource(
  text: string,
  excerpt: string,
  markRef: React.RefObject<HTMLElement | null>
): ReactNode {
  if (!text) return null;
  const query = excerpt.trim();
  if (!query) return text;

  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  let matchIdx = lowerText.indexOf(lowerQuery);
  let matchLen = query.length;

  // Fallback: match the first 48 chars if LLM trimmed trailing punctuation or line breaks
  if (matchIdx === -1 && query.length > 48) {
    const shortQuery = lowerQuery.slice(0, 48).trim();
    matchIdx = lowerText.indexOf(shortQuery);
    matchLen = shortQuery.length;
  }

  // Fallback: match the first distinctive clause (>= 20 chars)
  if (matchIdx === -1) {
    const parts = query
      .split(/[.;,\n]/)
      .map((p) => p.trim())
      .filter((p) => p.length >= 20);
    for (const part of parts) {
      const idx = lowerText.indexOf(part.toLowerCase());
      if (idx !== -1) {
        matchIdx = idx;
        matchLen = part.length;
        break;
      }
    }
  }

  if (matchIdx === -1) {
    return text;
  }

  const before = text.slice(0, matchIdx);
  const hit = text.slice(matchIdx, matchIdx + matchLen);
  const after = text.slice(matchIdx + matchLen);

  return (
    <>
      {before}
      <mark
        ref={markRef}
        className="rounded bg-amber-200 px-1 py-0.5 font-medium text-slate-950 ring-2 ring-amber-400/70"
      >
        {hit}
      </mark>
      {after}
    </>
  );
}

export function DocumentWorkspacePage({
  user,
  documents,
  templates,
  providerStatuses,
  maxUploadMb,
  initialOpenDocId,
  initialCreateMode,
  initialStatusFilter,
  initialListReset,
  initialExtractedDraft,
  onClearExtractedDraft,
  onRefreshDocuments,
  onClearInitialIntent,
}: DocumentWorkspacePageProps) {
  const canEdit = user.role === 'admin' || user.role === 'editor';
  const isAdmin = user.role === 'admin';

  // List vs Workspace mode
  const [mode, setMode] = useState<'list' | 'editor'>('list');
  const [createSubMode, setCreateSubMode] = useState<'scratch' | 'batch'>('scratch');
  const SCRATCH_ORB_KEY = 'docuflow_scratch_orb_open_v1';
  const [scratchOrbOpen, setScratchOrbOpen] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(SCRATCH_ORB_KEY);
      if (saved === '0') return false;
      if (saved === '1') return true;
    } catch {
      // ignore
    }
    return true;
  });
  const [scratchOrbUndo, setScratchOrbUndo] = useState<{
    rawText: string;
    docTitle: string;
    editingContent: string;
    sections: DocumentSectionRecord[];
    originalSections: OriginalSectionItem[];
    voiceChangedTerms: string[];
  } | null>(null);
  const [voiceChangedTerms, setVoiceChangedTerms] = useState<string[]>([]);
  const [pendingScratchAutoRun, setPendingScratchAutoRun] = useState(false);

  // List filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [templateFilter, setTemplateFilter] = useState<string>('all');

  // Editor state
  const [activeDoc, setActiveDoc] = useState<DocumentRecord | null>(null);
  const [sections, setSections] = useState<DocumentSectionRecord[]>([]);
  const [versions, setVersions] = useState<DocumentVersionRecord[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [templateSections, setTemplateSections] = useState<TemplateSectionRecord[]>([]);
  const [docTitle, setDocTitle] = useState('');
  const [editingHeaderTitle, setEditingHeaderTitle] = useState(false);

  // Original structure preservation mode (when uploaded file doesn't match 6-section template)
  const [preserveOriginalMode, setPreserveOriginalMode] = useState(false);
  const [originalSections, setOriginalSections] = useState<OriginalSectionItem[]>([]);
  const [originalViewTab, setOriginalViewTab] = useState<'sections' | 'fields'>('sections');
  const [origFieldDrafts, setOrigFieldDrafts] = useState<Record<string, string>>({});

  // Custom Cover Image state (persisted in IndexedDB, never auto-generated)
  const [docCover, setDocCover] = useState<ResolvedDocumentCover | null>(null);
  const [coverMap, setCoverMap] = useState<Record<string, ResolvedDocumentCover>>({});

  // Unified Demo Mode state
  const [demoActive, setDemoActive] = useState<boolean>(() => {
    try {
      return localStorage.getItem('docuflow_demo_active_v1') === '1';
    } catch {
      return false;
    }
  });
  const [batchDemoTrigger, setBatchDemoTrigger] = useState(0);
  const [batchClearDemoTrigger, setBatchClearDemoTrigger] = useState(0);
  const [batchStep, setBatchStep] = useState<1 | 2 | 3>(1);

  // Multi-source input & highlight viewer state
  const [leftTab, setLeftTab] = useState<'input' | 'grounding'>('input');
  const [rawText, setRawText] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<ExtractedSource[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const highlightMarkRef = useRef<HTMLElement | null>(null);
  const [activeCitation, setActiveCitation] = useState<ActiveCitationHighlight | null>(null);

  // LLM selection
  const defaultProvider = useMemo<ProviderStatus>(() => {
    return (
      providerStatuses.find((p) => p.provider === 'gemini' && p.configured) ||
      providerStatuses.find((p) => p.configured) ||
      providerStatuses[0] || {
        provider: 'gemini',
        label: 'Google Gemini',
        configured: true,
        defaultModel: 'gemini-3.5-flash-lite',
        models: ['gemini-3.5-flash-lite', 'gemini-helium'],
        note: '',
      }
    );
  }, [providerStatuses]);

  const [selectedProvider, setSelectedProvider] = useState<LlmProvider>('gemini');
  const [selectedModel, setSelectedModel] = useState<string>('gemini-3.5-flash-lite');

  useEffect(() => {
    setSelectedProvider(defaultProvider.provider);
    setSelectedModel(defaultProvider.defaultModel);
  }, [defaultProvider.provider, defaultProvider.defaultModel]);

  const activeProviderMeta = useMemo(() => {
    return providerStatuses.find((p) => p.provider === selectedProvider) || defaultProvider;
  }, [providerStatuses, selectedProvider, defaultProvider]);

  // Workflow states
  const [progressStep, setProgressStep] = useState<ProgressStep>('idle');
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [exportingFormat, setExportingFormat] = useState<'docx' | 'pdf' | null>(null);

  // Section inline editing & citations
  const [editingSecId, setEditingSecId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [savingSecId, setSavingSecId] = useState<string | null>(null);
  const [rewritingSecId, setRewritingSecId] = useState<string | null>(null);
  const [expandedCitations, setExpandedCitations] = useState<Record<string, boolean>>({});

  // Modals
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [rollbackTarget, setRollbackTarget] = useState<DocumentVersionRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null);
  const [modalBusy, setModalBusy] = useState(false);

  // Scroll smoothly to highlighted citation excerpt when selected
  useEffect(() => {
    if (leftTab === 'grounding' && activeCitation && highlightMarkRef.current) {
      highlightMarkRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [leftTab, activeCitation]);

  // Đồng bộ ảnh thu nhỏ ảnh bìa từ IndexedDB
  useEffect(() => {
    let active = true;
    const loadCovers = () => {
      void getAllDocumentCovers().then((map) => {
        if (active) setCoverMap(map);
      });
    };
    loadCovers();
    const unsub = subscribeCoverChanges(loadCovers);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const persistDemoFlag = (next: boolean) => {
    setDemoActive(next);
    try {
      if (next) {
        localStorage.setItem('docuflow_demo_active_v1', '1');
      } else {
        localStorage.removeItem('docuflow_demo_active_v1');
      }
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  };

  // Handle initial route intent from Sidebar / Overview page
  useEffect(() => {
    if (initialCreateMode && canEdit) {
      startNewDocument();
      onClearInitialIntent?.();
    } else if (initialOpenDocId) {
      const target = documents.find((d) => d.id === initialOpenDocId);
      if (target) {
        void openDocument(target.id);
      } else {
        setMode('list');
      }
      onClearInitialIntent?.();
    } else if (initialStatusFilter) {
      setMode('list');
      setStatusFilter(initialStatusFilter);
      onClearInitialIntent?.();
    } else if (initialListReset) {
      setMode('list');
      setStatusFilter('all');
      onClearInitialIntent?.();
    }
  }, [initialCreateMode, initialOpenDocId, initialStatusFilter, initialListReset]);

  // Nạp dữ liệu trang 2+ và ảnh bìa tách từ trang Quản lý Ảnh bìa
  useEffect(() => {
    if (!initialExtractedDraft || !canEdit) return;
    startNewDocument();
    if (initialExtractedDraft.title) {
      setDocTitle(normalizeVietnameseText(initialExtractedDraft.title));
    }
    if (initialExtractedDraft.bodyText) {
      setRawText(normalizeVietnameseText(initialExtractedDraft.bodyText));
    }
    if (initialExtractedDraft.coverItem) {
      const c = initialExtractedDraft.coverItem;
      setDocCover({
        coverId: c.id,
        name: c.name,
        dataUrl: c.dataUrl,
        mimeType: c.mimeType,
        aspect: c.aspect || 'a4',
        position: 'center',
        overlayOpacity: 0,
        updatedAt: new Date().toISOString(),
      });
    }
    setNotice('Đã nạp ảnh bìa trang 1 và phần nội dung từ trang 2 trở đi vào khung tạo đề cương mới.');
    onClearExtractedDraft?.();
  }, [initialExtractedDraft]);

  // Load template sections when selecting template in editor
  useEffect(() => {
    if (mode !== 'editor' || !selectedTemplateId) {
      setTemplateSections([]);
      return;
    }
    let cancelled = false;
    listTemplateSections(selectedTemplateId)
      .then((rows) => {
        if (!cancelled) setTemplateSections(rows);
      })
      .catch((err) => {
        if (!cancelled) setError(extractFriendlyError(err));
      });
    return () => {
      cancelled = true;
    };
  }, [mode, selectedTemplateId]);

  const startNewDocument = () => {
    const preferredTmpl = templates.find((t) => t.status === 'active') || templates[0];
    setActiveDoc(null);
    setSections([]);
    setVersions([]);
    setSelectedTemplateId(preferredTmpl?.id || '');
    setDocTitle('');
    setEditingHeaderTitle(false);
    setPreserveOriginalMode(false);
    setOriginalSections([]);
    setOriginalViewTab('sections');
    setOrigFieldDrafts({});
    setDocCover(null);
    setLeftTab('input');
    setRawText('');
    setAttachedFiles([]);
    setActiveCitation(null);
    setEditingSecId(null);
    setError('');
    setNotice('');
    setProgressStep('idle');
    setCreateSubMode('scratch');
    setMode('editor');
  };

  const openDocument = async (documentId: string) => {
    setLoadingDoc(true);
    setError('');
    setNotice('');
    setProgressStep('idle');
    setActiveCitation(null);
    setPreserveOriginalMode(false);
    setOriginalSections([]);
    setEditingHeaderTitle(false);
    setMode('editor');
    try {
      const details = await getDocumentDetails(documentId);
      if (!details) {
        setError('Không tìm thấy đề cương này.');
        setMode('list');
        return;
      }
      setActiveDoc(details.document);
      setSections(details.sections);
      setVersions(details.versions);
      setSelectedTemplateId(details.document.templateId);
      setDocTitle(details.document.title);
      setRawText(details.document.sourceExcerpt || '');
      setAttachedFiles([]);
      setLeftTab(details.document.sourceExcerpt ? 'grounding' : 'input');
      setEditingSecId(null);
      const savedCover = await getDocumentCover(`doc:${details.document.id}`);
      setDocCover(savedCover);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setLoadingDoc(false);
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError('');
    setNotice('');

    const files = Array.from(fileList);
    const extractedList: ExtractedSource[] = [];
    setUploading(true);
    try {
      for (const file of files) {
        const lower = file.name.toLowerCase();
        if (!lower.endsWith('.docx') && !lower.endsWith('.pdf') && !lower.endsWith('.txt')) {
          throw new Error(`Tệp "${file.name}" không hợp lệ. Chỉ chấp nhận .docx, .pdf hoặc .txt.`);
        }
        if (file.size > maxUploadMb * 1024 * 1024) {
          throw new Error(`Tệp "${file.name}" vượt quá giới hạn tối đa (${maxUploadMb} MB).`);
        }
        const extracted = await extractUploadedFile(file);
        extractedList.push({
          ...extracted,
          fileName: normalizeVietnameseFilename(extracted.fileName),
          text: normalizeVietnameseText(extracted.text),
        });
      }

      setAttachedFiles((prev) => [...prev, ...extractedList]);
      if (!docTitle.trim() && extractedList[0]) {
        const cleanTitle = buildCleanTitleFromFilename(extractedList[0].fileName);
        setDocTitle(cleanTitle);
        setEditingHeaderTitle(true);
      }
      setNotice(
        `Đã trích xuất và chuẩn hóa dấu tiếng Việt từ ${extractedList.length} tệp (${extractedList
          .map((f) => f.fileName)
          .join(', ')}). Bạn có thể sửa trực tiếp tiêu đề hồ sơ ở đầu trang.`
      );
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const buildCombinedSourcePayload = () => {
    const chunks: string[] = [];
    const labels: string[] = [];
    const trimmedRaw = rawText.trim();

    if (trimmedRaw.length > 0 && attachedFiles.length > 0) {
      // Avoid duplicating if rawText already contains === NGUỒN: headers from a reopened doc
      chunks.push(
        trimmedRaw.startsWith('=== NGUỒN:')
          ? trimmedRaw
          : `=== NGUỒN: Văn bản dán tay ===\n${trimmedRaw}`
      );
      if (!trimmedRaw.startsWith('=== NGUỒN:')) {
        labels.push('Văn bản dán tay');
      }
    } else if (trimmedRaw.length > 0) {
      chunks.push(
        trimmedRaw.startsWith('=== NGUỒN:')
          ? trimmedRaw
          : `=== NGUỒN: Văn bản dán tay ===\n${trimmedRaw}`
      );
      labels.push('Văn bản dán tay');
    }

    for (const f of attachedFiles) {
      chunks.push(`=== NGUỒN: ${f.fileName} ===\n${f.text}`);
      labels.push(f.fileName);
    }

    let sourceType: SourceType = 'text';
    if (attachedFiles.length > 1 || (attachedFiles.length >= 1 && trimmedRaw.length > 0)) {
      sourceType = 'multi';
    } else if (attachedFiles.length === 1) {
      sourceType = attachedFiles[0].sourceType;
    }

    const fileNamesOnly = attachedFiles.map((f) => f.fileName);
    const sourceFileName =
      fileNamesOnly.length > 0
        ? fileNamesOnly.join(', ')
        : activeDoc?.sourceFileName || '';

    return {
      combinedText: chunks.join('\n\n'),
      labels,
      sourceType,
      sourceFileName,
    };
  };

  const handleAutofill = async () => {
    setError('');
    setNotice('');

    const tmpl = templates.find((t) => t.id === selectedTemplateId);
    if (!tmpl) {
      setError('Vui lòng chọn một Biểu mẫu hợp lệ.');
      return;
    }
    if (templateSections.length === 0) {
      setError('Biểu mẫu này chưa có mục cố định nào.');
      return;
    }

    const { combinedText, labels, sourceType, sourceFileName } = buildCombinedSourcePayload();

    if (combinedText.trim().length < 15) {
      setError(
        'Vui lòng dán văn bản nguồn hoặc đính kèm ít nhất 1 tệp (.docx, .pdf, .txt) trước khi chạy Điền tự động.'
      );
      return;
    }

    const effectiveTitle = docTitle.trim() || `${tmpl.name} — Bản thảo mới`;

    try {
      setProgressStep('reading');
      await new Promise((r) => setTimeout(r, 180));

      setProgressStep('calling_llm');
      const result = await requestAutofill({
        provider: selectedProvider,
        model: selectedModel,
        templateName: tmpl.name,
        sections: templateSections.map((s) => ({
          id: s.id,
          order: s.order,
          title: s.title,
          promptGuide: s.promptGuide,
          isRequired: s.isRequired,
          suggestedMaxLength: s.suggestedMaxLength,
        })),
        sourceText: combinedText,
      });

      setProgressStep('validating');
      const sectionMetaMap = new Map(templateSections.map((s) => [s.id, s]));
      const enrichedSections = result.sections.map((s) => ({
        ...s,
        isRequired: sectionMetaMap.get(s.sectionId)?.isRequired ?? false,
        suggestedMaxLength: sectionMetaMap.get(s.sectionId)?.suggestedMaxLength ?? 600,
      }));

      setProgressStep('saving');
      const saved = await saveAutofillDocument({
        actor: user,
        existingDocumentId: activeDoc?.id,
        currentVersion: activeDoc?.currentVersion,
        title: effectiveTitle,
        templateId: tmpl.id,
        templateName: tmpl.name,
        sourceType,
        sourceFileName,
        sourceFiles: labels,
        sourceExcerpt: combinedText,
        modelUsed: result.modelUsed,
        processingMs: result.processingMs,
        tokenCount: result.tokenCount,
        sections: enrichedSections,
      });

      await setDocumentCover(
        `doc:${saved.documentId}`,
        docCover
          ? {
              coverId: docCover.coverId,
              aspect: docCover.aspect,
              position: docCover.position,
              overlayOpacity: docCover.overlayOpacity,
              updatedAt: new Date().toISOString(),
            }
          : null,
        saved.versionNumber
      );

      await onRefreshDocuments();
      const refreshed = await getDocumentDetails(saved.documentId);
      if (refreshed) {
        setActiveDoc(refreshed.document);
        setSections(refreshed.sections);
        setVersions(refreshed.versions);
        setDocTitle(refreshed.document.title);
        setRawText(refreshed.document.sourceExcerpt || combinedText);
        setAttachedFiles([]);
        setLeftTab('grounding');
      }

      setProgressStep('done');
      const filled = enrichedSections.filter((s) => s.status === 'filled').length;
      const missing = enrichedSections.filter((s) => s.status === 'missing').length;
      setNotice(
        `Đã điền tự động phiên bản v${saved.versionNumber} (${filled} mục đã điền, ${missing} mục cần bổ sung · ${(
          result.processingMs / 1000
        ).toFixed(2)}s).`
      );
    } catch (err) {
      setProgressStep('idle');
      setError(extractFriendlyError(err));
    }
  };

  // Lưu trực tiếp hồ sơ theo đúng cấu trúc gốc (Phần / Bài / Câu)
  const handleSavePreservedStructure = async () => {
    setError('');
    setNotice('');
    const tmpl = templates.find((t) => t.id === selectedTemplateId);
    if (!tmpl) {
      setError('Vui lòng chọn một Biểu mẫu tham chiếu hợp lệ.');
      return;
    }
    if (originalSections.length === 0) {
      setError('Chưa có phần nào được tách từ tài liệu gốc.');
      return;
    }
    const { combinedText, labels, sourceType, sourceFileName } = buildCombinedSourcePayload();
    const effectiveTitle = normalizeVietnameseText(
      docTitle.trim() ||
        (attachedFiles[0] ? buildCleanTitleFromFilename(attachedFiles[0].fileName) : 'Tài liệu theo cấu trúc gốc')
    );

    try {
      setProgressStep('saving');
      const saved = await saveAutofillDocument({
        actor: user,
        existingDocumentId: activeDoc?.id,
        currentVersion: activeDoc?.currentVersion,
        title: effectiveTitle,
        templateId: tmpl.id,
        templateName: tmpl.name,
        sourceType,
        sourceFileName,
        sourceFiles: labels,
        sourceExcerpt: combinedText,
        modelUsed: 'Giữ nguyên cấu trúc gốc',
        processingMs: 0,
        tokenCount: 0,
        sections: originalSections.map((sec, idx) => ({
          sectionId: sec.id || `orig-sec-${idx + 1}`,
          order: idx + 1,
          title: sec.title.trim().slice(0, 160) || `Phần ${idx + 1}`,
          status: 'filled',
          content: sec.content.trim().slice(0, 20000),
          missingHint: '',
          missingQuestions: [],
          citations: [],
          isRequired: false,
          suggestedMaxLength: 2000,
        })),
      });

      await setDocumentCover(
        `doc:${saved.documentId}`,
        docCover
          ? {
              coverId: docCover.coverId,
              aspect: docCover.aspect,
              position: docCover.position,
              overlayOpacity: docCover.overlayOpacity,
              updatedAt: new Date().toISOString(),
            }
          : null,
        saved.versionNumber
      );

      await onRefreshDocuments();
      const refreshed = await getDocumentDetails(saved.documentId);
      if (refreshed) {
        setActiveDoc(refreshed.document);
        setSections(refreshed.sections);
        setVersions(refreshed.versions);
        setDocTitle(refreshed.document.title);
        setPreserveOriginalMode(false);
        setLeftTab('grounding');
      }
      setProgressStep('done');
      setNotice(`Đã lưu hồ sơ theo đúng cấu trúc gốc gồm ${originalSections.length} Phần / Bài / Câu (phiên bản v${saved.versionNumber}).`);
    } catch (err) {
      setProgressStep('idle');
      setError(extractFriendlyError(err));
    }
  };

  // Xử lý nút duy nhất "Dùng thử dữ liệu mẫu"
  const handleActivateDemo = () => {
    persistDemoFlag(true);
    setError('');
    if (createSubMode === 'batch') {
      setBatchDemoTrigger((n) => n + 1);
      setNotice('Đã bật chế độ Demo: đang nạp 4 bộ đề cương mẫu năm 2026 và thông báo cập nhật năm 2027.');
    } else {
      setRawText(SAMPLE_MEETING_NOTES);
      if (!docTitle.trim()) {
        setDocTitle('Đề cương số hóa quy trình phê duyệt hợp đồng');
      }
      setNotice('Đã bật chế độ Demo và dán biên bản họp mẫu vào khung nguồn.');
    }
  };

  // Xử lý nút "Xóa dữ liệu Demo"
  const handleClearDemo = async () => {
    persistDemoFlag(false);
    setError('');
    setNotice('');
    setBatchClearDemoTrigger((n) => n + 1);
    if (rawText.trim() === SAMPLE_MEETING_NOTES.trim()) {
      setRawText('');
    }
    const demoIds = new Set([
      ...DEMO_DOCUMENTS_SEED.map((d) => d.id),
      ...BATCH_2026_DEMO_DOCUMENTS.map((d) => d.id),
    ]);
    const existingDemoDocs = documents.filter((d) => demoIds.has(d.id));
    if (isAdmin && existingDemoDocs.length > 0) {
      let deleted = 0;
      for (const dd of existingDemoDocs) {
        try {
          await deleteDocumentByAdmin({
            actor: user,
            documentId: dd.id,
            documentTitle: dd.title,
          });
          deleted += 1;
        } catch {
          // Bỏ qua lỗi xóa từng bản ghi
        }
      }
      await onRefreshDocuments();
      setNotice(`Đã xóa chế độ Demo và gỡ ${deleted} hồ sơ mẫu khỏi danh sách.`);
    } else {
      setNotice('Đã tắt chế độ Demo và dọn nội dung mẫu trên màn hình.');
    }
  };

  // Đổi ảnh bìa cho hồ sơ (tự lưu ngay vào IndexedDB nếu đang mở hồ sơ)
  const handleDocCoverChange = async (next: ResolvedDocumentCover | null) => {
    setDocCover(next);
    if (activeDoc) {
      await setDocumentCover(
        `doc:${activeDoc.id}`,
        next
          ? {
              coverId: next.coverId,
              aspect: next.aspect,
              position: next.position,
              overlayOpacity: next.overlayOpacity,
              updatedAt: new Date().toISOString(),
            }
          : null,
        activeDoc.currentVersion
      );
    }
  };

  const handleSaveSectionEdit = async (sec: DocumentSectionRecord) => {
    if (!activeDoc) return;
    setSavingSecId(sec.id);
    setError('');
    setNotice('');
    try {
      const nextVer = await saveManualSectionEdit({
        actor: user,
        documentId: activeDoc.id,
        documentTitle: activeDoc.title,
        currentVersion: activeDoc.currentVersion,
        allSections: sections,
        editedSectionId: sec.id,
        newContent: editingContent,
        sourceAction: 'manual_save',
        changeNote: `Chỉnh sửa thủ công mục "${sec.title}".`,
      });
      await onRefreshDocuments();
      const refreshed = await getDocumentDetails(activeDoc.id);
      if (refreshed) {
        setActiveDoc(refreshed.document);
        setSections(refreshed.sections);
        setVersions(refreshed.versions);
      }
      setEditingSecId(null);
      setNotice(`Đã lưu thay đổi mục "${sec.title}" và tạo phiên bản v${nextVer}.`);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setSavingSecId(null);
    }
  };

  const handleRewriteSection = async (sec: DocumentSectionRecord, style: RewriteStyle) => {
    if (!activeDoc) return;
    const styleLabels: Record<RewriteStyle, string> = {
      concise: 'Ngắn gọn hơn',
      formal: 'Trang trọng hơn',
      bullets: 'Dạng gạch đầu dòng',
      expand: 'Chi tiết hơn',
    };
    setRewritingSecId(sec.id);
    setError('');
    setNotice('');
    try {
      const res = await requestRewriteSection({
        provider: selectedProvider,
        model: selectedModel,
        sectionTitle: sec.title,
        currentContent: sec.content,
        style,
        sourceExcerpt: activeDoc.sourceExcerpt || rawText,
      });

      const nextVer = await saveManualSectionEdit({
        actor: user,
        documentId: activeDoc.id,
        documentTitle: activeDoc.title,
        currentVersion: activeDoc.currentVersion,
        allSections: sections,
        editedSectionId: sec.id,
        newContent: res.content,
        sourceAction: 'ai_rewrite',
        changeNote: `AI viết lại mục "${sec.title}" theo phong cách "${styleLabels[style]}".`,
        modelUsed: res.modelUsed,
        processingMs: res.processingMs,
        tokenCount: res.tokenCount,
      });

      await onRefreshDocuments();
      const refreshed = await getDocumentDetails(activeDoc.id);
      if (refreshed) {
        setActiveDoc(refreshed.document);
        setSections(refreshed.sections);
        setVersions(refreshed.versions);
      }
      setNotice(`Đã viết lại mục "${sec.title}" (${styleLabels[style]}) → phiên bản v${nextVer}.`);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setRewritingSecId(null);
    }
  };

  const handleStatusChange = async (newStatus: DocumentStatus) => {
    if (!activeDoc) return;
    setError('');
    setNotice('');
    try {
      await updateDocumentStatus({
        actor: user,
        documentId: activeDoc.id,
        documentTitle: activeDoc.title,
        newStatus,
        newTitle: docTitle.trim() || activeDoc.title,
      });
      await onRefreshDocuments();
      const refreshed = await getDocumentDetails(activeDoc.id);
      if (refreshed) {
        setActiveDoc(refreshed.document);
        setSections(refreshed.sections);
        setVersions(refreshed.versions);
      }
      setNotice(`Đã chuyển trạng thái đề cương sang "${DOCUMENT_STATUS_LABELS[newStatus]}".`);
    } catch (err) {
      setError(extractFriendlyError(err));
    }
  };

  const handleConfirmRollback = async () => {
    if (!activeDoc || !rollbackTarget) return;
    setModalBusy(true);
    setError('');
    try {
      const nextVer = await rollbackDocumentVersion({
        actor: user,
        documentId: activeDoc.id,
        documentTitle: activeDoc.title,
        currentVersion: activeDoc.currentVersion,
        targetVersion: rollbackTarget,
      });
      await onRefreshDocuments();
      const refreshed = await getDocumentDetails(activeDoc.id);
      if (refreshed) {
        setActiveDoc(refreshed.document);
        setSections(refreshed.sections);
        setVersions(refreshed.versions);
      }
      setNotice(`Đã khôi phục nội dung từ ${rollbackTarget.label} sang bản chụp mới v${nextVer}.`);
      setRollbackTarget(null);
      setShowVersionModal(false);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setModalBusy(false);
    }
  };

  const handleConfirmDeleteDoc = async () => {
    if (!deleteTarget) return;
    setModalBusy(true);
    setError('');
    try {
      await deleteDocumentByAdmin({
        actor: user,
        documentId: deleteTarget.id,
        documentTitle: deleteTarget.title,
      });
      await onRefreshDocuments();
      setDeleteTarget(null);
      if (activeDoc?.id === deleteTarget.id) {
        setMode('list');
        setActiveDoc(null);
      }
      setNotice(`Đã xóa đề cương "${deleteTarget.title}".`);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setModalBusy(false);
    }
  };

  const handleExport = async (format: 'docx' | 'pdf') => {
    if (!activeDoc || sections.length === 0) return;
    setExportingFormat(format);
    setError('');
    try {
      const exportCover = docCover
        ? {
            dataUrl: (await prepareCoverDataUrlForExport(docCover)) || '',
            aspect: docCover.aspect,
            overlayOpacity: docCover.overlayOpacity,
          }
        : undefined;

      await downloadDocumentExport(format, {
        docCode: activeDoc.docCode,
        title: activeDoc.title,
        templateName: activeDoc.templateName,
        statusLabel: DOCUMENT_STATUS_LABELS[activeDoc.status],
        versionLabel: `v${activeDoc.currentVersion}`,
        modelUsed: activeDoc.modelUsed,
        createdByName: activeDoc.createdByName,
        approvedByName: activeDoc.approvedByName,
        updatedByName: activeDoc.updatedByName,
        updatedAtFormatted: formatDateTime(activeDoc.updatedAt),
        sourceFileName: activeDoc.sourceFileName,
        sourceFiles: activeDoc.sourceFiles,
        coverImage: exportCover && exportCover.dataUrl ? exportCover : undefined,
        sections: sections.map((s) => ({
          order: s.order,
          title: s.title,
          content: s.content,
          status: s.status,
          missingHint: s.missingHint,
          missingQuestions: s.missingQuestions,
          citations: s.citations,
        })),
      });
      await logAuditEvent({
        actor: user,
        action: 'DOCUMENT_EXPORTED',
        entityType: 'document',
        entityId: activeDoc.id,
        entityName: activeDoc.title,
        details: `Xuất đề cương phiên bản v${activeDoc.currentVersion} ra định dạng .${format}.`,
      });
      setNotice(`Đã tải xuống tệp .${format} chuẩn doanh nghiệp của đề cương "${activeDoc.title}".`);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setExportingFormat(null);
    }
  };

  const filteredDocuments = useMemo(() => {
    return documents.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (templateFilter !== 'all' && d.templateId !== templateFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        (d.docCode || '').toLowerCase().includes(q) ||
        (d.createdByName || '').toLowerCase().includes(q) ||
        d.templateName.toLowerCase().includes(q)
      );
    });
  }, [documents, search, statusFilter, templateFilter]);

  const isProcessing =
    progressStep === 'reading' ||
    progressStep === 'calling_llm' ||
    progressStep === 'validating' ||
    progressStep === 'saving';

  useEffect(() => {
    if (!pendingScratchAutoRun || isProcessing) return;
    setPendingScratchAutoRun(false);

    if (preserveOriginalMode && originalSections.length > 0) {
      void handleSavePreservedStructure();
      return;
    }

    if (activeDoc && sections.length > 0) {
      void (async () => {
        try {
          setError('');
          setProgressStep('saving');
          const { combinedText, labels, sourceType, sourceFileName } = buildCombinedSourcePayload();
          const saved = await saveAutofillDocument({
            actor: user,
            existingDocumentId: activeDoc.id,
            currentVersion: activeDoc.currentVersion,
            title: docTitle.trim() || activeDoc.title,
            templateId: activeDoc.templateId || selectedTemplateId,
            templateName: activeDoc.templateName || currentTemplateMeta?.name || 'Biểu mẫu',
            sourceType,
            sourceFileName,
            sourceFiles: labels,
            sourceExcerpt: combinedText || activeDoc.sourceExcerpt || '',
            modelUsed: activeDoc.modelUsed || 'Trợ lý AI giọng nói',
            processingMs: 0,
            tokenCount: 0,
            sections: sections.map((sec, idx) => ({
              sectionId: sec.id,
              order: sec.order || idx + 1,
              title: sec.title,
              status: sec.status === 'missing' && !sec.content.trim() ? ('missing' as const) : ('filled' as const),
              content: sec.content,
              missingHint: sec.missingHint || '',
              missingQuestions: sec.missingQuestions || [],
              citations: sec.citations || [],
              isRequired: sec.isRequired ?? false,
              suggestedMaxLength: sec.suggestedMaxLength ?? 600,
            })),
          });
          await onRefreshDocuments();
          const refreshed = await getDocumentDetails(saved.documentId);
          if (refreshed) {
            setActiveDoc(refreshed.document);
            setSections(refreshed.sections);
            setVersions(refreshed.versions);
            setDocTitle(refreshed.document.title);
          }
          setProgressStep('done');
          setNotice(`Đã lưu các chi tiết vừa chỉnh sửa thành phiên bản v${saved.versionNumber}.`);
        } catch (err) {
          setProgressStep('idle');
          setError(extractFriendlyError(err));
        }
      })();
      return;
    }

    if (templates.length > 0 && (rawText.trim().length >= 15 || attachedFiles.length > 0)) {
      void handleAutofill();
    }
  }, [
    pendingScratchAutoRun,
    isProcessing,
    preserveOriginalMode,
    originalSections.length,
    activeDoc,
    sections,
    docTitle,
    selectedTemplateId,
    templates.length,
    rawText,
    attachedFiles.length,
  ]);

  const groundingSourceText = activeDoc?.sourceExcerpt || rawText;

  // Phát hiện cấu trúc gốc khi người dùng chọn tệp/dán văn bản không khớp biểu mẫu
  const currentTemplateMeta = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) || null,
    [templates, selectedTemplateId]
  );

  const structureAnalysis = useMemo(() => {
    const combined = [
      rawText.trim(),
      ...attachedFiles.map((f) => f.text),
    ]
      .filter(Boolean)
      .join('\n\n');
    return detectDocumentStructureMismatch({
      sourceText: combined,
      templateName: currentTemplateMeta?.name || '',
      templateSectionTitles: templateSections.map((s) => s.title),
    });
  }, [rawText, attachedFiles, currentTemplateMeta?.name, templateSections]);

  // Phát hiện tiêu đề hồ sơ tạo mới trùng với hồ sơ đã lưu
  const duplicateTitleDoc = useMemo(() => {
    if (activeDoc) return null;
    const clean = normalizeVietnameseText(docTitle).trim().toLowerCase();
    if (clean.length < 4) return null;
    return (
      documents.find(
        (d) => normalizeVietnameseText(d.title).trim().toLowerCase() === clean
      ) || null
    );
  }, [activeDoc, docTitle, documents]);

  // Tự bóc trường động từ các Phần gốc khi đang ở chế độ Giữ cấu trúc gốc
  const originalExtractedFields = useMemo(() => {
    if (!preserveOriginalMode || originalSections.length === 0) return [];
    return extractFieldsFromPreviews(
      [
        {
          kind: 'document',
          id: 'orig-draft',
          title: docTitle || 'Tài liệu gốc',
          year: null,
          templateName: 'Cấu trúc gốc',
          statusLabel: 'Bản nháp',
          sections: originalSections.map((s) => ({
            id: s.id,
            order: s.order,
            title: s.title,
            content: s.content,
          })),
        },
      ],
      '2026'
    );
  }, [preserveOriginalMode, originalSections, docTitle]);

  const applyOriginalFieldReplace = (oldValue: string, newValue: string) => {
    const cleanOld = oldValue.trim();
    const cleanNew = newValue.trim();
    if (!cleanOld || !cleanNew) return;
    setOriginalSections((prev) =>
      prev.map((sec) => ({
        ...sec,
        content: sec.content.split(cleanOld).join(cleanNew),
      }))
    );
    setNotice(`Đã thay "${cleanOld}" → "${cleanNew}" trên các Phần gốc.`);
  };

  // Tính bước hiện tại cho thanh chỉ dẫn 3 bước
  const currentStepNumber: 1 | 2 | 3 = useMemo(() => {
    if (createSubMode === 'batch') return batchStep;
    if (activeDoc) return 3;
    if (preserveOriginalMode || progressStep === 'done') return 2;
    if (attachedFiles.length > 0 || rawText.trim().length >= 15) return 2;
    return 1;
  }, [createSubMode, batchStep, activeDoc, preserveOriginalMode, progressStep, attachedFiles.length, rawText]);

  const stepLabels =
    createSubMode === 'batch'
      ? [
          { num: 1, label: 'Chọn bộ tài liệu' },
          { num: 2, label: 'Sửa trường / nạp nguồn mới' },
          { num: 3, label: 'Đối chiếu Diff & lưu' },
        ]
      : [
          { num: 1, label: 'Nạp nguồn & chọn biểu mẫu' },
          { num: 2, label: 'Kiểm tra cấu trúc & ảnh bìa' },
          { num: 3, label: 'Lưu hồ sơ & xuất .docx/.pdf' },
        ];

  // --- LIST VIEW ---
  if (mode === 'list') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-900/12 dark:border-white/16 pb-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Quản lý đề cương</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Tra cứu, lọc theo biểu mẫu hoặc trạng thái và mở trình soạn thảo đối chiếu nguồn trực tiếp.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={startNewDocument}
              className="inline-flex items-center gap-2 rounded-md bg-[#0F2942] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A5C] whitespace-nowrap"
            >
              <FilePlus2 className="h-4 w-4" />
              Tạo đề cương mới
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã, tiêu đề hoặc người tạo..."
              className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 pl-9 pr-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
            />
          </div>

          <select
            value={templateFilter}
            onChange={(e) => setTemplateFilter(e.target.value)}
            className="rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-2 text-sm text-slate-700 dark:text-slate-200"
          >
            <option value="all">Tất cả biểu mẫu</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-900/12 dark:border-white/16 bg-slate-900/6 dark:bg-white/10 p-1">
            {(
              [
                ['all', 'Tất cả'],
                ['draft', 'Bản nháp AI'],
                ['review', 'Đang kiểm duyệt'],
                ['approved', 'Đã phê duyệt'],
                ['archived', 'Đã lưu trữ'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  statusFilter === val
                    ? 'bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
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

        <div className="rounded-xl border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-900/12 dark:border-white/16 bg-white/42 dark:bg-slate-950/34 text-xs font-medium text-slate-600 dark:text-slate-300">
                <th className="px-5 py-3">Đề cương</th>
                <th className="px-4 py-3">Biểu mẫu</th>
                <th className="px-4 py-3">Tiến độ mục</th>
                <th className="px-4 py-3">Phiên bản</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Cập nhật cuối</th>
                {isAdmin && <th className="px-4 py-3 text-right">Xóa</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/10 dark:divide-white/12">
              {filteredDocuments.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="px-5 py-10 text-center">
                    <FileText className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-100">
                      Không có đề cương phù hợp
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {canEdit
                        ? 'Nhấn "Tạo đề cương mới" để kết hợp văn bản dán tay và nhiều tệp nguồn.'
                        : 'Chỉ những đề cương đã phê duyệt mới hiển thị cho vai trò Người xem.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredDocuments.map((doc) => {
                  const sourceCount =
                    doc.sourceFiles && doc.sourceFiles.length > 0
                      ? doc.sourceFiles.length
                      : 1;
                  return (
                    <tr
                      key={doc.id}
                      onClick={() => void openDocument(doc.id)}
                      className="cursor-pointer transition-colors hover:bg-white/75 dark:hover:bg-white/10"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          {coverMap[`doc:${doc.id}`] && (
                            <div className="h-10 w-14 shrink-0 overflow-hidden rounded border border-slate-900/12 bg-slate-900 dark:border-white/15">
                              <img
                                src={coverMap[`doc:${doc.id}`].dataUrl}
                                alt=""
                                className={`h-full w-full object-cover ${getCoverObjectPositionClass(coverMap[`doc:${doc.id}`].position)}`}
                              />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 dark:text-white">{doc.title}</div>
                            <div className="text-xs text-slate-600 dark:text-slate-400">
                              {doc.docCode ? <span className="font-mono">{doc.docCode} · </span> : null}
                              Tạo bởi {doc.createdByName || '—'} ·{' '}
                              {sourceCount > 1
                                ? `${sourceCount} nguồn đính kèm`
                                : doc.sourceFileName || 'Văn bản dán tay'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">{doc.templateName}</td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums">
                        <span className="text-emerald-700 dark:text-emerald-300 font-medium">{doc.filledCount}</span>
                        <span className="text-slate-500 dark:text-slate-400">/{doc.totalSections}</span>
                        {doc.missingCount > 0 && (
                          <span className="ml-2 font-sans text-[#DC2626]">
                            ({doc.missingCount} thiếu)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700 dark:text-slate-200 tabular-nums">
                        v{doc.currentVersion}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            doc.status === 'approved'
                              ? 'text-[#0F9D81]'
                              : doc.status === 'review'
                                ? 'text-[#D97706]'
                                : 'text-slate-600 dark:text-slate-300'
                          }
                        >
                          {DOCUMENT_STATUS_LABELS[doc.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {formatDateTime(doc.updatedAt)}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget(doc);
                            }}
                            className="rounded p-1.5 text-slate-500 dark:text-slate-400 hover:bg-red-50 hover:text-red-700"
                            title="Xóa đề cương"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Xác nhận xóa đề cương"
          description={`Bạn có chắc muốn xóa đề cương "${deleteTarget?.title || ''}"? Thao tác này sẽ được ghi vào Nhật ký hoạt động.`}
          confirmLabel="Xóa đề cương"
          destructive
          busy={modalBusy}
          onConfirm={handleConfirmDeleteDoc}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    );
  }

  // --- 2-COLUMN EDITOR & GROUNDING WORKSPACE ---
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/12 dark:border-white/16 pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              setMode('list');
              setError('');
              setNotice('');
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-white/10 whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Danh sách
          </button>
          <div className="min-w-0 flex-1">
            {editingHeaderTitle || !activeDoc ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={docTitle}
                  disabled={!canEdit}
                  onChange={(e) => setDocTitle(e.target.value)}
                  onBlur={() => {
                    if (docTitle) setDocTitle(normalizeVietnameseText(docTitle));
                  }}
                  placeholder={
                    activeDoc ? 'Nhập tiêu đề hồ sơ...' : 'Tạo đề cương mới — nhập tiêu đề hồ sơ...'
                  }
                  className="w-full max-w-xl rounded-md border border-slate-900/18 bg-white/75 px-3 py-1 text-base font-semibold text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/22 dark:bg-slate-950/50 dark:text-white"
                />
                {activeDoc && (
                  <button
                    type="button"
                    onClick={async () => {
                      await handleStatusChange(activeDoc.status);
                      setEditingHeaderTitle(false);
                    }}
                    className="rounded-md bg-[#0F9D81] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#0D8A72]"
                  >
                    Lưu tiêu đề
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="truncate text-lg font-semibold text-slate-900 dark:text-white">
                  {activeDoc.title}
                </h1>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setEditingHeaderTitle(true)}
                    title="Sửa tiêu đề hồ sơ"
                    className="rounded p-1 text-slate-500 hover:bg-slate-900/8 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/12 dark:hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
            {activeDoc && (
              <div className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                {activeDoc.docCode ? `${activeDoc.docCode} · ` : ''}v{activeDoc.currentVersion} ·{' '}
                {DOCUMENT_STATUS_LABELS[activeDoc.status]} · Cập nhật: {formatDateTime(activeDoc.updatedAt)}{' '}
                ({activeDoc.updatedByName || '—'})
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!activeDoc && canEdit && (
            <button
              type="button"
              onClick={handleActivateDemo}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/55 bg-amber-500/12 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-500/20 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-200 whitespace-nowrap"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Dùng thử dữ liệu mẫu
              <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                Demo
              </span>
            </button>
          )}

          {activeDoc && (
            <>
              {canEdit && (
                <select
                  value={activeDoc.status}
                  onChange={(e) => void handleStatusChange(e.target.value as DocumentStatus)}
                  aria-label="Trạng thái đề cương"
                  className="rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100"
                >
                  <option value="draft">Bản nháp AI</option>
                  <option value="review">Đang kiểm duyệt</option>
                  <option value="approved">Đã phê duyệt</option>
                  <option value="archived">Đã lưu trữ</option>
                </select>
              )}
              <button
                type="button"
                onClick={() => setShowVersionModal(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-white/10 whitespace-nowrap"
              >
                <History className="h-3.5 w-3.5" />
                Lịch sử ({versions.length})
              </button>
              <button
                type="button"
                onClick={() => void handleExport('docx')}
                disabled={exportingFormat !== null || sections.length === 0}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-white/10 whitespace-nowrap disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                {exportingFormat === 'docx' ? 'Đang xuất...' : 'Xuất .docx'}
              </button>
              <button
                type="button"
                onClick={() => void handleExport('pdf')}
                disabled={exportingFormat !== null || sections.length === 0}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2942] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163A5C] whitespace-nowrap disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                {exportingFormat === 'pdf' ? 'Đang xuất...' : 'Xuất .pdf'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Dải nhắc màu vàng khi đang bật chế độ dữ liệu Demo */}
      {demoActive && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-400/60 bg-amber-50/92 px-4 py-2.5 text-xs text-amber-950 dark:border-amber-400/40 dark:bg-amber-950/55 dark:text-amber-100">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
            <span>
              Bạn đang xem <strong>dữ liệu mẫu (Demo)</strong>. Dữ liệu này được tách riêng để bạn chạy thử nhanh trước khi dùng tài liệu thật.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleClearDemo()}
            className="rounded-md border border-amber-600/40 bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-950 hover:bg-amber-500/35 dark:text-amber-100 whitespace-nowrap"
          >
            Xóa dữ liệu Demo
          </button>
        </div>
      )}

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

      {!activeDoc && (
        <div className="space-y-3">
          {/* 2 Mode Cards — Solid high-contrast opaque cards separated cleanly from 3D backdrop */}
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setCreateSubMode('scratch');
                setError('');
                setNotice('');
              }}
              aria-pressed={createSubMode === 'scratch'}
              className={`relative flex cursor-pointer items-start gap-3.5 rounded-2xl border-2 p-5 text-left transition-all duration-150 ${
                createSubMode === 'scratch'
                  ? 'border-emerald-400 bg-[#072c29] text-white shadow-[0_14px_34px_rgba(16,185,129,0.28)]'
                  : 'border-slate-300 bg-white text-slate-900 shadow-lg hover:border-emerald-400/80 hover:bg-slate-50 dark:border-slate-600/90 dark:bg-[#0d1522] dark:text-slate-100 dark:hover:border-emerald-400/75 dark:hover:bg-[#132033]'
              }`}
            >
              {createSubMode === 'scratch' && (
                <span className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-950 shadow-sm">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Đang chọn
                </span>
              )}
              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  createSubMode === 'scratch'
                    ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/45'
                    : 'bg-slate-100 text-[#0F9D81] dark:bg-slate-800 dark:text-emerald-300'
                }`}
              >
                <FilePlus2 className="h-5 w-5" />
              </div>
              <div className="min-w-0 pr-20">
                <div className="text-[15px] font-bold tracking-tight">Tạo mới từ đầu</div>
                <p
                  className={`mt-1.5 text-xs leading-relaxed ${
                    createSubMode === 'scratch'
                      ? 'text-emerald-50/90'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Dùng khi chưa từng có bản cũ. Điền theo biểu mẫu hoặc giữ cấu trúc gốc của tệp nạp vào.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setCreateSubMode('batch');
                setError('');
                setNotice('');
              }}
              aria-pressed={createSubMode === 'batch'}
              className={`relative flex cursor-pointer items-start gap-3.5 rounded-2xl border-2 p-5 text-left transition-all duration-150 ${
                createSubMode === 'batch'
                  ? 'border-emerald-400 bg-[#072c29] text-white shadow-[0_14px_34px_rgba(16,185,129,0.28)]'
                  : 'border-slate-300 bg-white text-slate-900 shadow-lg hover:border-emerald-400/80 hover:bg-slate-50 dark:border-slate-600/90 dark:bg-[#0d1522] dark:text-slate-100 dark:hover:border-emerald-400/75 dark:hover:bg-[#132033]'
              }`}
            >
              {createSubMode === 'batch' && (
                <span className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-950 shadow-sm">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Đang chọn
                </span>
              )}
              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  createSubMode === 'batch'
                    ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/45'
                    : 'bg-slate-100 text-[#0F9D81] dark:bg-slate-800 dark:text-emerald-300'
                }`}
              >
                <FileStack className="h-5 w-5" />
              </div>
              <div className="min-w-0 pr-20">
                <div className="text-[15px] font-bold tracking-tight">Cập nhật từ bộ tài liệu có sẵn</div>
                <p
                  className={`mt-1.5 text-xs leading-relaxed ${
                    createSubMode === 'batch'
                      ? 'text-emerald-50/90'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Chọn 1 hoặc nhiều tài liệu sẵn có. Giữ nguyên nền cũ, chỉ thay thông tin thay đổi.
                </p>
              </div>
            </button>
          </div>

          {/* 3-Step Indicator Bar */}
          <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-900/10 bg-white/50 p-2.5 sm:grid-cols-3 dark:border-white/12 dark:bg-slate-950/32">
            {stepLabels.map((st) => {
              const isActive = currentStepNumber === st.num;
              const isDone = currentStepNumber > st.num;
              return (
                <div
                  key={st.num}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs transition-colors ${
                    isActive
                      ? 'bg-[#0F9D81]/15 font-semibold text-[#0F2942] dark:bg-emerald-500/20 dark:text-emerald-200'
                      : isDone
                        ? 'text-[#0F9D81] dark:text-emerald-300'
                        : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      isActive || isDone
                        ? 'bg-[#0F9D81] text-white'
                        : 'bg-slate-900/10 text-slate-600 dark:bg-white/14 dark:text-slate-300'
                    }`}
                  >
                    {isDone ? '✓' : st.num}
                  </span>
                  <span className="truncate">{st.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!activeDoc && createSubMode === 'batch' ? (
        <BatchCycleUpdatePanel
          user={user}
          documents={documents}
          templates={templates}
          providerStatuses={providerStatuses}
          maxUploadMb={maxUploadMb}
          selectedProvider={selectedProvider}
          selectedModel={selectedModel}
          demoTriggerCount={batchDemoTrigger}
          clearDemoTriggerCount={batchClearDemoTrigger}
          onProgressChange={setBatchStep}
          onChangeProviderModel={(prov, mod) => {
            setSelectedProvider(prov);
            setSelectedModel(mod);
          }}
          onRefreshDocuments={onRefreshDocuments}
          onGoToDocumentsList={() => {
            setMode('list');
            setStatusFilter('all');
            setError('');
            setNotice('');
          }}
          onOpenDocumentInEditor={(documentId) => {
            void openDocument(documentId);
          }}
          onOpenTemplateInEditor={(templateId) => {
            setSelectedTemplateId(templateId);
            setCreateSubMode('scratch');
            setError('');
            setNotice('Đã mở biểu mẫu trong Trình soạn thảo để bạn xem hoặc tạo mới.');
          }}
        />
      ) : loadingDoc ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 h-96 animate-pulse rounded-lg bg-slate-200/70" />
          <div className="lg:col-span-7 h-96 animate-pulse rounded-lg bg-slate-200/70" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* LEFT COLUMN: Multi-source Input OR Interactive Citation Grounding Viewer */}
          <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4 rounded-xl border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 p-5">
            <div className="flex items-center gap-1 rounded-md border border-slate-900/12 dark:border-white/16 bg-slate-900/6 dark:bg-white/10 p-1">
              <button
                type="button"
                onClick={() => setLeftTab('input')}
                className={`flex-1 rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  leftTab === 'input'
                    ? 'bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 text-[#0F2942] dark:text-emerald-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                Nguồn đầu vào ({attachedFiles.length + (rawText.trim() ? 1 : 0)})
              </button>
              <button
                type="button"
                onClick={() => setLeftTab('grounding')}
                disabled={!groundingSourceText}
                className={`flex-1 rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                  leftTab === 'grounding'
                    ? 'bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 text-[#0F2942] dark:text-emerald-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                Đối chiếu nguồn
              </button>
            </div>

            {leftTab === 'grounding' ? (
              <div className="space-y-3">
                {activeCitation ? (
                  <div className="rounded-md border border-amber-300 bg-amber-50/88 dark:bg-amber-950/55 p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-amber-950 dark:text-amber-100">
                        Đang tô sáng [Nguồn {activeCitation.index + 1}] ·{' '}
                        {activeCitation.sourceLabel || 'Nguồn'} ({activeCitation.location})
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveCitation(null)}
                        className="rounded p-0.5 text-amber-900 dark:text-amber-200 hover:bg-amber-200/70"
                        aria-label="Bỏ tô sáng"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {activeCitation.sentence && (
                      <div className="text-amber-950 dark:text-amber-100">
                        <strong>Câu trong đề cương:</strong> {activeCitation.sentence}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-md border border-slate-900/12 dark:border-white/16 bg-white/42 dark:bg-slate-950/34 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
                    Bấm vào bất kỳ nhãn <strong>[Nguồn #]</strong> nào ở cột bên phải để mở và tô sáng đúng đoạn trích nguyên văn trong tài liệu gốc.
                  </div>
                )}

                {activeDoc?.sourceFiles && activeDoc.sourceFiles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {activeDoc.sourceFiles.map((sf, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 rounded border border-slate-900/12 dark:border-white/16 bg-white/42 dark:bg-slate-950/34 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                      >
                        <FileText className="h-3 w-3 text-[#0F9D81]" />
                        {sf}
                      </span>
                    ))}
                  </div>
                )}

                <div className="max-h-[540px] overflow-y-auto whitespace-pre-wrap rounded-md border border-slate-900/12 dark:border-white/16 bg-white/38 dark:bg-slate-950/30 p-3.5 text-xs leading-relaxed text-slate-800 dark:text-slate-100 font-sans">
                  {renderHighlightedSource(
                    groundingSourceText,
                    activeCitation?.excerpt || '',
                    highlightMarkRef
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Inline Luminous Cloud Orb Voice Assistant (default open) */}
                <InlineCloudOrbAssistant
                  title="Trợ lý AI giọng nói & soạn thảo"
                  modeLabel={activeDoc ? `Trình soạn thảo · ${activeDoc.title}` : 'Tạo mới từ đầu'}
                  selectedModel={selectedModel}
                  isOpen={scratchOrbOpen}
                  onToggleOpen={() => {
                    setScratchOrbOpen((prev) => {
                      const next = !prev;
                      try {
                        window.localStorage.setItem(SCRATCH_ORB_KEY, next ? '1' : '0');
                      } catch {
                        // ignore
                      }
                      return next;
                    });
                  }}
                  contextSummary={[
                    `Tiêu đề hồ sơ: ${docTitle || '(Chưa đặt tên)'}`,
                    currentTemplateMeta ? `Biểu mẫu áp dụng: ${currentTemplateMeta.name}` : '',
                    attachedFiles.length > 0
                      ? `Tệp nguồn đã đính kèm: ${attachedFiles.map((f) => f.fileName).join(', ')}`
                      : '',
                    rawText.trim()
                      ? `Trích đoạn nội dung nguồn:\n${rawText.trim().slice(0, 1600)}`
                      : '',
                    sections.length > 0
                      ? `Các mục ở cột phải:\n${sections
                          .map((s) => `${s.order}. ${s.title}: ${s.content.slice(0, 260)}`)
                          .join('\n')}`
                      : '',
                    preserveOriginalMode && originalSections.length > 0
                      ? `Các phần giữ nguyên cấu trúc gốc:\n${originalSections
                          .slice(0, 8)
                          .map((s) => `${s.order}. ${s.title}: ${s.content.slice(0, 220)}`)
                          .join('\n')}`
                      : '',
                    editingSecId
                      ? `Đang chỉnh sửa mục: ${sections.find((s) => s.id === editingSecId)?.title || ''}`
                      : '',
                  ]
                    .filter(Boolean)
                    .join('\n')}
                  onAutoFill={(payload: AutoFillApplyPayload) => {
                    setScratchOrbUndo({
                      rawText,
                      docTitle,
                      editingContent,
                      sections: sections.map((s) => ({ ...s })),
                      originalSections: originalSections.map((s) => ({ ...s })),
                      voiceChangedTerms: [...voiceChangedTerms],
                    });

                    if (payload.suggestedTitle) {
                      setDocTitle(normalizeVietnameseText(payload.suggestedTitle));
                    }

                    const incomingReplacements = [
                      ...(payload.replacements ?? []),
                      ...(payload.fieldUpdates ?? []),
                    ].filter((r) => r.oldValue.trim() && r.newValue.trim());

                    if (
                      payload.oldCycle &&
                      payload.newCycle &&
                      payload.oldCycle.trim() !== payload.newCycle.trim() &&
                      !incomingReplacements.some(
                        (r) =>
                          normalizeFieldKey(r.oldValue) === normalizeFieldKey(payload.oldCycle!)
                      )
                    ) {
                      incomingReplacements.push({
                        oldValue: payload.oldCycle.trim(),
                        newValue: payload.newCycle.trim(),
                      });
                    }

                    const newlyHighlighted: string[] = [];

                    // 1. Thay thế trực tiếp từng chi tiết trong văn bản nguồn, mục đang sửa & cột bên phải
                    if (incomingReplacements.length > 0) {
                      setRawText((prev) => {
                        let next = prev;
                        for (const rep of incomingReplacements) {
                          const res = replacePhraseFlexible(next, rep.oldValue, rep.newValue);
                          next = res.nextText;
                        }
                        return next;
                      });

                      if (editingSecId) {
                        setEditingContent((prev) => {
                          let next = prev;
                          for (const rep of incomingReplacements) {
                            next = replacePhraseFlexible(next, rep.oldValue, rep.newValue).nextText;
                          }
                          return next;
                        });
                      }

                      if (sections.length > 0) {
                        setSections((prev) =>
                          prev.map((sec) => {
                            let nextContent = sec.content;
                            for (const rep of incomingReplacements) {
                              const res = replacePhraseFlexible(
                                nextContent,
                                rep.oldValue,
                                rep.newValue
                              );
                              if (res.count > 0) {
                                nextContent = res.nextText;
                                newlyHighlighted.push(rep.newValue.trim());
                              }
                            }
                            return nextContent !== sec.content
                              ? { ...sec, content: nextContent, status: 'edited' as const }
                              : sec;
                          })
                        );
                      }

                      if (preserveOriginalMode && originalSections.length > 0) {
                        setOriginalSections((prev) =>
                          prev.map((sec) => {
                            let nextTitle = sec.title;
                            let nextContent = sec.content;
                            for (const rep of incomingReplacements) {
                              nextTitle = replacePhraseFlexible(
                                nextTitle,
                                rep.oldValue,
                                rep.newValue
                              ).nextText;
                              const res = replacePhraseFlexible(
                                nextContent,
                                rep.oldValue,
                                rep.newValue
                              );
                              if (res.count > 0) {
                                nextContent = res.nextText;
                                newlyHighlighted.push(rep.newValue.trim());
                              }
                            }
                            return { ...sec, title: nextTitle, content: nextContent };
                          })
                        );
                      }

                      for (const rep of incomingReplacements) {
                        newlyHighlighted.push(rep.newValue.trim());
                      }
                    }

                    // 2. Cập nhật các mục cột phải (hoặc đổ vào ô Văn bản dán tay nếu chưa chạy Điền tự động)
                    const sectionMap = payload.sections;
                    if (sectionMap && Object.keys(sectionMap).length > 0) {
                      if (sections.length > 0) {
                        setSections((prev) =>
                          prev.map((sec) => {
                            const secNorm = normalizeFieldKey(sec.title);
                            for (const [heading, body] of Object.entries(sectionMap)) {
                              const headingNorm = normalizeFieldKey(heading);
                              if (!headingNorm || !body.trim()) continue;
                              if (
                                secNorm === headingNorm ||
                                secNorm.includes(headingNorm) ||
                                headingNorm.includes(secNorm)
                              ) {
                                const cleanBody = normalizeVietnameseText(body.trim());
                                newlyHighlighted.push(cleanBody.slice(0, 80));
                                return { ...sec, content: cleanBody, status: 'edited' as const };
                              }
                            }
                            return sec;
                          })
                        );
                      } else if (preserveOriginalMode && originalSections.length > 0) {
                        setOriginalSections((prev) =>
                          prev.map((sec) => {
                            const secNorm = normalizeFieldKey(sec.title);
                            for (const [heading, body] of Object.entries(sectionMap)) {
                              const headingNorm = normalizeFieldKey(heading);
                              if (!headingNorm || !body.trim()) continue;
                              if (
                                secNorm === headingNorm ||
                                secNorm.includes(headingNorm) ||
                                headingNorm.includes(secNorm)
                              ) {
                                const cleanBody = normalizeVietnameseText(body.trim());
                                newlyHighlighted.push(cleanBody.slice(0, 80));
                                return { ...sec, content: cleanBody };
                              }
                            }
                            return sec;
                          })
                        );
                      } else if (payload.insertText && payload.insertText.trim()) {
                        const clean = normalizeVietnameseText(payload.insertText.trim());
                        setRawText((prev) => (prev.trim() ? `${prev.trim()}\n\n${clean}` : clean));
                        setLeftTab('input');
                      }
                    } else if (
                      payload.insertText &&
                      payload.insertText.trim() &&
                      incomingReplacements.length === 0
                    ) {
                      const clean = normalizeVietnameseText(payload.insertText.trim());
                      if (editingSecId) {
                        setEditingContent((prev) =>
                          prev.trim() ? `${prev.trim()}\n\n${clean}` : clean
                        );
                      } else {
                        setRawText((prev) => (prev.trim() ? `${prev.trim()}\n\n${clean}` : clean));
                      }
                      setLeftTab('input');
                    }

                    if (newlyHighlighted.length > 0) {
                      setVoiceChangedTerms((prev) => [...new Set([...prev, ...newlyHighlighted])]);
                    }

                    if (payload.autoRunUpdate) {
                      setPendingScratchAutoRun(true);
                      setNotice('Đã áp dụng lệnh và đang tự động chạy cập nhật / lưu đề cương...');
                    } else {
                      setNotice(
                        incomingReplacements.length > 0
                          ? `Đã tự động cập nhật ${incomingReplacements.length} chi tiết (bấm Hoàn tác nếu cần khôi phục).`
                          : editingSecId
                            ? 'Đã tự động điền nội dung vừa nói vào mục đang sửa.'
                            : 'Đã tự động điền nội dung vừa nói vào ô Văn bản dán tay.'
                      );
                    }
                  }}
                  canUndo={Boolean(scratchOrbUndo)}
                  onUndo={() => {
                    if (!scratchOrbUndo) return;
                    setPendingScratchAutoRun(false);
                    setRawText(scratchOrbUndo.rawText);
                    setDocTitle(scratchOrbUndo.docTitle);
                    setEditingContent(scratchOrbUndo.editingContent);
                    setSections(scratchOrbUndo.sections);
                    setOriginalSections(scratchOrbUndo.originalSections);
                    setVoiceChangedTerms(scratchOrbUndo.voiceChangedTerms);
                    setScratchOrbUndo(null);
                    setNotice('Đã hoàn tác toàn bộ thay đổi vừa thực hiện.');
                  }}
                />

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Tiêu đề hồ sơ (có thể sửa trực tiếp sau khi tải tệp)
                  </label>
                  <input
                    type="text"
                    value={docTitle}
                    disabled={!canEdit}
                    onChange={(e) => setDocTitle(e.target.value)}
                    onBlur={() => {
                      if (docTitle) setDocTitle(normalizeVietnameseText(docTitle));
                    }}
                    placeholder="VD: Đề cương số hóa quy trình phê duyệt hợp đồng"
                    className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none disabled:bg-slate-900/5 dark:disabled:bg-white/6"
                  />
                  {duplicateTitleDoc && (
                    <div className="mt-2 rounded-lg border border-amber-400/55 bg-amber-50/92 p-2.5 text-[11px] text-amber-950 space-y-2 dark:border-amber-400/40 dark:bg-amber-950/55 dark:text-amber-100">
                      <div className="flex items-start gap-1.5">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
                        <span>
                          Tiêu đề này trùng với hồ sơ đã lưu (<strong>{duplicateTitleDoc.docCode || duplicateTitleDoc.title}</strong>).
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setDocTitle(`${docTitle.trim().replace(/\s*-\s*20\d{2}$/, '')} - 2027`)
                          }
                          className="rounded border border-amber-600/40 bg-amber-500/20 px-2 py-1 font-semibold hover:bg-amber-500/35"
                        >
                          Gắn thêm &ldquo;- 2027&rdquo;
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreateSubMode('batch')}
                          className="rounded bg-[#0F2942] px-2 py-1 font-semibold text-white hover:bg-[#163A5C] dark:bg-emerald-600"
                        >
                          Chuyển sang Cập nhật từ bộ tài liệu có sẵn
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                      Biểu mẫu áp dụng
                    </label>
                    <select
                      value={selectedTemplateId}
                      disabled={Boolean(activeDoc) || !canEdit}
                      onChange={(e) => setSelectedTemplateId(e.target.value)}
                      className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-2.5 py-2 text-xs text-slate-800 dark:text-slate-100 disabled:bg-slate-900/5 dark:disabled:bg-white/6"
                    >
                      {templates.length === 0 && <option value="">Chưa có biểu mẫu</option>}
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.sectionCount} mục)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                      Mô hình AI
                    </label>
                    <select
                      value={`${selectedProvider}::${selectedModel}`}
                      disabled={!canEdit}
                      onChange={(e) => {
                        const [prov, mod] = e.target.value.split('::');
                        setSelectedProvider(prov as LlmProvider);
                        setSelectedModel(mod);
                      }}
                      className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-2.5 py-2 text-xs text-slate-800 dark:text-slate-100 disabled:bg-slate-900/5 dark:disabled:bg-white/6"
                    >
                      {providerStatuses.length > 0 ? (
                        providerStatuses.map((p) =>
                          p.models.map((m) => (
                            <option key={`${p.provider}::${m}`} value={`${p.provider}::${m}`}>
                              {p.label} — {m}
                              {!p.configured ? ' (Chưa cấu hình)' : ''}
                            </option>
                          ))
                        )
                      ) : (
                        <>
                          <option value="gemini::gemini-3.5-flash-lite">
                            Google Gemini — gemini-3.5-flash-lite
                          </option>
                          <option value="gemini::gemini-helium">Google Gemini — gemini-helium</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                {!activeProviderMeta.configured && (
                  <div className="rounded-md border border-amber-300/70 dark:border-amber-400/35 bg-amber-50/88 dark:bg-amber-950/55 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                    {activeProviderMeta.note}
                  </div>
                )}

                {/* Combined Pasted Text */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      1. Văn bản dán tay (tùy chọn)
                    </span>
                  </div>
                  <textarea
                    rows={6}
                    disabled={!canEdit}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    onBlur={() => {
                      if (rawText.trim()) setRawText(normalizeVietnameseText(rawText));
                    }}
                    placeholder="Dán nội dung email, biên bản họp hoặc ghi chú bổ sung..."
                    className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 p-3 text-xs leading-relaxed text-slate-800 dark:text-slate-100 focus:border-[#0F2942] focus:outline-none disabled:bg-slate-900/5 dark:disabled:bg-white/6"
                  />
                </div>

                {/* Multi-file Attachment Zone */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      2. Đính kèm nhiều tệp nguồn (.docx, .pdf, .txt)
                    </span>
                    <span className="text-[11px] text-slate-600 dark:text-slate-400">Tối đa {maxUploadMb} MB/tệp</span>
                  </div>

                  {canEdit && (
                    <div
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        void handleFilesSelected(e.dataTransfer.files);
                      }}
                      className="flex flex-col items-center justify-center rounded-md border border-dashed border-slate-900/18 dark:border-white/22 bg-white/42 dark:bg-slate-950/34 px-4 py-5 text-center"
                    >
                      {uploading ? (
                        <Loader2 className="h-5 w-5 animate-spin text-[#0F2942] dark:text-emerald-300" />
                      ) : (
                        <FileUp className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                      )}
                      <p className="mt-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                        {uploading
                          ? 'Đang kiểm tra và tách văn bản...'
                          : 'Kéo thả một hoặc nhiều tệp .docx, .pdf, .txt vào đây'}
                      </p>
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept=".docx,.pdf,.txt,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        className="hidden"
                        onChange={(e) => void handleFilesSelected(e.target.files)}
                      />
                      <button
                        type="button"
                        disabled={uploading}
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-2.5 rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-white/10"
                      >
                        + Chọn thêm tệp
                      </button>
                    </div>
                  )}

                  {attachedFiles.length > 0 && (
                    <ul className="space-y-1.5">
                      {attachedFiles.map((f, idx) => (
                        <li
                          key={`${f.fileName}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-md border border-slate-900/12 dark:border-white/16 bg-white/42 dark:bg-slate-950/34 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium text-slate-900 dark:text-white">{f.fileName}</div>
                            <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                              {formatFileSize(f.fileSizeBytes)} · {f.totalUnits} {f.unitLabel} ·{' '}
                              {f.charCount.toLocaleString('vi-VN')} ký tự
                            </div>
                          </div>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() =>
                                setAttachedFiles((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="rounded p-1 text-slate-500 dark:text-slate-400 hover:bg-red-50 hover:text-red-700"
                              title="Gỡ tệp này"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Ảnh bìa tùy chỉnh */}
                <CoverImageManager
                  value={docCover}
                  onChange={(next) => void handleDocCoverChange(next)}
                  compact
                  disabled={!canEdit}
                />

                {progressStep !== 'idle' && (
                  <div className="rounded-md border border-slate-900/12 dark:border-white/16 bg-white/42 dark:bg-slate-950/34 p-3 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#0F2942] dark:text-emerald-300">
                      {isProcessing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300 shrink-0" />
                      )}
                      <span>{STEP_LABELS[progressStep]}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['reading', 'calling_llm', 'validating', 'saving'] as const).map(
                        (step, idx) => {
                          const order = ['reading', 'calling_llm', 'validating', 'saving', 'done'];
                          const currIdx = order.indexOf(progressStep);
                          const done = currIdx > idx;
                          const active = currIdx === idx;
                          return (
                            <div
                              key={step}
                              className={`h-1.5 rounded-full transition-colors ${
                                done ? 'bg-[#0F9D81]' : active ? 'bg-[#0F2942]' : 'bg-slate-900/12 dark:bg-white/16'
                              }`}
                            />
                          );
                        }
                      )}
                    </div>
                  </div>
                )}

                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void handleAutofill()}
                    disabled={isProcessing || uploading || templates.length === 0}
                    className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0F2942] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#163A5C] disabled:opacity-60"
                  >
                    {isProcessing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {isProcessing
                      ? 'Đang xử lý...'
                      : activeDoc
                        ? 'Chạy lại Điền tự động (tạo phiên bản mới)'
                        : 'Điền tự động từ các nguồn đã chọn'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Structure Mismatch Alert + Cover Preview + Fixed/Original Sections */}
          <div className="lg:col-span-7 space-y-3">
            {/* Ảnh bìa hiện hành ở đầu hồ sơ */}
            {docCover && (
              <div className="overflow-hidden rounded-xl border border-slate-900/12 bg-slate-900 shadow-sm dark:border-white/14">
                <div
                  className={
                    docCover.aspect === 'a4'
                      ? 'mx-auto aspect-[210/297] w-48 relative'
                      : 'aspect-[16/6] w-full relative'
                  }
                >
                  <img
                    src={docCover.dataUrl}
                    alt={docCover.name}
                    className={`h-full w-full object-cover ${getCoverObjectPositionClass(docCover.position)}`}
                  />
                  <div
                    className="absolute inset-0 bg-slate-950"
                    style={{ opacity: Math.min(60, Math.max(0, docCover.overlayOpacity)) / 100 }}
                  />
                  <div className="absolute bottom-2 left-3 inline-flex items-center gap-1.5 rounded bg-black/50 px-2 py-0.5 text-[11px] font-medium text-white">
                    <ImageIcon className="h-3 w-3" />
                    Ảnh bìa tùy chỉnh ({docCover.aspect === 'a4' ? 'A4 dọc' : '16:9 ngang'})
                  </div>
                </div>
              </div>
            )}

            {/* Cảnh báo tệp nguồn không khớp biểu mẫu 6 mục */}
            {!activeDoc && structureAnalysis.isMismatch && (
              <div className="rounded-xl border border-amber-400/65 bg-amber-50/92 p-4 text-xs text-amber-950 space-y-2.5 dark:border-amber-400/40 dark:bg-amber-950/55 dark:text-amber-100">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                  <div className="space-y-1">
                    <div className="text-sm font-semibold">
                      Cấu trúc tệp nguồn không khớp với biểu mẫu &ldquo;{currentTemplateMeta?.name}&rdquo;
                    </div>
                    <p className="leading-relaxed opacity-90">{structureAnalysis.reason}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!preserveOriginalMode) {
                        setOriginalSections(structureAnalysis.detectedSections);
                        setOriginalViewTab('sections');
                        setPreserveOriginalMode(true);
                      } else {
                        setPreserveOriginalMode(false);
                      }
                    }}
                    className="rounded-md bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    {preserveOriginalMode
                      ? 'Quay lại biểu mẫu đang chọn'
                      : 'Giữ cấu trúc gốc theo từng Phần / Bài / Câu'}
                  </button>
                </div>
              </div>
            )}

            {preserveOriginalMode && originalSections.length > 0 ? (
              <div className="rounded-xl border border-[#0F9D81]/45 bg-white/72 backdrop-blur-xl dark:border-emerald-400/35 dark:bg-slate-950/46 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/10 pb-3 dark:border-white/12">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Cấu trúc gốc đã giữ nguyên ({originalSections.length} Phần / Bài / Câu)
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      Sửa trực tiếp tiêu đề / nội dung từng phần hoặc chuyển sang tab Bảng trường cần sửa (tự bóc).
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white/55 p-1 dark:border-white/14 dark:bg-slate-950/45">
                    <button
                      type="button"
                      onClick={() => setOriginalViewTab('sections')}
                      className={`rounded px-2.5 py-1 text-xs font-semibold ${
                        originalViewTab === 'sections'
                          ? 'bg-[#0F2942] text-white dark:bg-emerald-600'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Từng Phần / Bài / Câu
                    </button>
                    <button
                      type="button"
                      onClick={() => setOriginalViewTab('fields')}
                      className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold ${
                        originalViewTab === 'fields'
                          ? 'bg-[#0F2942] text-white dark:bg-emerald-600'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Table2 className="h-3 w-3" />
                      Bảng trường cần sửa (tự bóc)
                    </button>
                  </div>
                </div>

                {originalViewTab === 'fields' ? (
                  originalExtractedFields.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-900/15 py-6 text-center text-xs text-slate-600 dark:border-white/14 dark:text-slate-400">
                      Chưa phát hiện số liệu, ngày tháng hoặc đơn vị nổi bật. Bạn có thể sửa trực tiếp ở tab Từng Phần / Bài / Câu.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                      {originalExtractedFields.map((row) => {
                        const key = normalizeFieldKey(row.oldValue);
                        const val = origFieldDrafts[key] || '';
                        return (
                          <div
                            key={row.rowId}
                            className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-900/10 bg-white/55 p-2.5 text-xs dark:border-white/12 dark:bg-slate-900/45"
                          >
                            <div className="w-full text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                              {row.fieldLabel}
                            </div>
                            <span className="rounded bg-slate-900/8 px-2 py-1 font-medium text-slate-800 dark:bg-white/10 dark:text-slate-100">
                              {row.oldValue}
                            </span>
                            <input
                              type="text"
                              value={val}
                              onChange={(e) =>
                                setOrigFieldDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                              }
                              placeholder="Nhập nội dung"
                              className="flex-1 min-w-[140px] rounded border border-slate-900/18 bg-white px-2.5 py-1 text-xs dark:border-white/20 dark:bg-slate-950/60 dark:text-white"
                            />
                            <button
                              type="button"
                              disabled={!val.trim()}
                              onClick={() => {
                                applyOriginalFieldReplace(row.oldValue, val);
                                setOrigFieldDrafts((prev) => ({ ...prev, [key]: '' }));
                              }}
                              className="rounded bg-[#0F9D81] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0D8A72] disabled:opacity-45"
                            >
                              Áp dụng
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : (
                  <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                    {originalSections.map((sec, idx) => (
                      <div
                        key={sec.id}
                        className="rounded-lg border border-slate-900/12 bg-white/60 p-3 space-y-2 dark:border-white/12 dark:bg-slate-900/45"
                      >
                        <input
                          type="text"
                          value={sec.title}
                          onChange={(e) =>
                            setOriginalSections((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, title: e.target.value } : item
                              )
                            )
                          }
                          className="w-full rounded border border-slate-900/14 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:border-white/18 dark:bg-slate-950/65 dark:text-white"
                        />
                        <textarea
                          rows={4}
                          value={sec.content}
                          onChange={(e) =>
                            setOriginalSections((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, content: e.target.value } : item
                              )
                            )
                          }
                          className="w-full rounded border border-slate-900/14 bg-white px-2.5 py-1.5 text-xs leading-relaxed text-slate-800 dark:border-white/18 dark:bg-slate-950/65 dark:text-slate-100"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {canEdit && (
                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => void handleSavePreservedStructure()}
                      className="inline-flex items-center gap-2 rounded-md bg-[#0F9D81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D8A72] disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Lưu hồ sơ theo đúng cấu trúc gốc
                    </button>
                  </div>
                )}
              </div>
            ) : sections.length === 0 ? (
              <div className="rounded-xl border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 p-8">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Cấu trúc mục cố định sẽ được điền ({templateSections.length} mục)
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Kết hợp dán văn bản và đính kèm nhiều tệp nguồn ở cột trái rồi bấm{' '}
                  <strong>Điền tự động</strong>. Mọi câu viết ra đều gắn trích dẫn nguồn có thể bấm đối chiếu trực tiếp.
                </p>
                <ul className="mt-4 divide-y divide-slate-900/10 dark:divide-white/12 border-t border-slate-900/10 dark:border-white/12">
                  {templateSections.map((ts) => (
                    <li key={ts.id} className="py-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-900 dark:text-white">
                          {ts.order}. {ts.title}
                        </span>
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                          {ts.isRequired ? 'Bắt buộc' : 'Tùy chọn'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{ts.promptGuide}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              sections.map((sec) => {
                const isEditing = editingSecId === sec.id;
                const isRewriting = rewritingSecId === sec.id;
                const citationsOpen = Boolean(expandedCitations[sec.id]);
                const normalizedCitations = (sec.citations || []).map(normalizeCitation);
                const statusClass =
                  sec.status === 'filled'
                    ? 'text-[#0F9D81]'
                    : sec.status === 'missing'
                      ? 'text-[#DC2626]'
                      : 'text-[#0F2942] dark:text-emerald-300';

                return (
                  <article
                    key={sec.id}
                    className="rounded-xl border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-900/10 dark:border-white/12 pb-3">
                      <div>
                        <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                          {sec.order}. {sec.title}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-slate-400">
                          <span className={`font-medium ${statusClass}`}>
                            {SECTION_STATUS_LABELS[sec.status]}
                          </span>
                          <span>·</span>
                          <span>Sửa cuối: {sec.updatedByName || '—'}</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            {formatDateTime(sec.updatedAt)}
                          </span>
                        </div>
                      </div>

                      {canEdit && !isEditing && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSecId(sec.id);
                              setEditingContent(sec.content);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-white/10 whitespace-nowrap"
                          >
                            <Pencil className="h-3 w-3" /> Sửa tay
                          </button>
                          <select
                            disabled={isRewriting}
                            defaultValue=""
                            aria-label={`Viết lại mục ${sec.title}`}
                            onChange={(e) => {
                              const style = e.target.value as RewriteStyle;
                              if (style) {
                                e.target.value = '';
                                void handleRewriteSection(sec, style);
                              }
                            }}
                            className="rounded border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-2 py-1 text-xs font-medium text-[#0F2942] dark:text-emerald-300 disabled:opacity-50"
                          >
                            <option value="" disabled>
                              {isRewriting ? 'Đang viết lại...' : 'AI viết lại...'}
                            </option>
                            <option value="concise">Ngắn gọn hơn</option>
                            <option value="formal">Trang trọng hơn</option>
                            <option value="bullets">Dạng gạch đầu dòng</option>
                            <option value="expand">Chi tiết hơn</option>
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="mt-3.5">
                      {isEditing ? (
                        <div className="space-y-3">
                          <textarea
                            rows={7}
                            value={editingContent}
                            onChange={(e) => setEditingContent(e.target.value)}
                            className="w-full rounded-md border border-[#0F2942] bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 p-3 text-sm leading-relaxed text-slate-900 dark:text-white focus:outline-none"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingSecId(null)}
                              className="rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={savingSecId === sec.id}
                              onClick={() => void handleSaveSectionEdit(sec)}
                              className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2942] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#163A5C] disabled:opacity-60"
                            >
                              <Save className="h-3.5 w-3.5" />
                              {savingSecId === sec.id ? 'Đang lưu...' : 'Lưu phiên bản mới'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`whitespace-pre-wrap text-sm leading-relaxed ${
                            sec.status === 'missing' ? 'text-amber-950 dark:text-amber-100' : 'text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {voiceChangedTerms.length > 0
                            ? splitHighlightedSegments(sec.content, voiceChangedTerms).map(
                                (seg, si) =>
                                  seg.highlighted ? (
                                    <mark
                                      key={si}
                                      className="rounded bg-amber-300/85 px-1 py-0.5 font-semibold text-slate-950 ring-1 ring-amber-400/70"
                                    >
                                      {seg.text}
                                    </mark>
                                  ) : (
                                    <span key={si}>{seg.text}</span>
                                  )
                              )
                            : sec.content}
                        </div>
                      )}

                      {sec.status === 'missing' &&
                        !isEditing &&
                        (sec.missingHint || (sec.missingQuestions && sec.missingQuestions.length > 0)) && (
                          <div className="mt-3 rounded-md border border-amber-300/70 dark:border-amber-400/35 bg-amber-50/88 dark:bg-amber-950/55 p-3 text-xs text-amber-950 dark:text-amber-100 space-y-2">
                            {sec.missingHint && (
                              <div>
                                <strong>Đầu mối cần xác nhận:</strong> {sec.missingHint}
                              </div>
                            )}
                            {sec.missingQuestions && sec.missingQuestions.length > 0 && (
                              <div>
                                <div className="font-semibold">
                                  Câu hỏi cụ thể cần hỏi phòng ban liên quan:
                                </div>
                                <ul className="mt-1 list-disc space-y-1 pl-4 text-amber-950 dark:text-amber-100">
                                  {sec.missingQuestions.map((q, qi) => (
                                    <li key={qi}>{q}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}

                      {normalizedCitations.length > 0 && !isEditing && (
                        <div className="mt-3 border-t border-slate-900/10 dark:border-white/12 pt-2.5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {normalizedCitations.map((c, idx) => {
                                const isSelected =
                                  activeCitation?.sectionId === sec.id &&
                                  activeCitation?.index === idx;
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => {
                                      setActiveCitation({
                                        sectionId: sec.id,
                                        index: idx,
                                        sentence: c.sentence,
                                        excerpt: c.excerpt,
                                        location: c.location,
                                        sourceLabel: c.sourceLabel,
                                      });
                                      setLeftTab('grounding');
                                    }}
                                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                                      isSelected
                                        ? 'border-amber-400 bg-amber-100 text-amber-950 dark:text-amber-100'
                                        : 'border-slate-900/12 dark:border-white/16 bg-white/42 dark:bg-slate-950/34 text-[#0F2942] dark:text-emerald-300 hover:border-[#0F9D81] hover:bg-[#0F9D81]/8'
                                    }`}
                                    title="Bấm để mở và tô sáng đoạn trích trong tài liệu nguồn"
                                  >
                                    [Nguồn {idx + 1}]
                                    {c.sourceLabel ? (
                                      <span className="font-normal text-slate-600 dark:text-slate-400">
                                        {c.location}
                                      </span>
                                    ) : null}
                                  </button>
                                );
                              })}
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCitations((prev) => ({
                                  ...prev,
                                  [sec.id]: !prev[sec.id],
                                }))
                              }
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#0F2942]"
                            >
                              {citationsOpen ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                              Chi tiết ({normalizedCitations.length})
                            </button>
                          </div>

                          {citationsOpen && (
                            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                              {normalizedCitations.map((c, idx) => (
                                <li
                                  key={idx}
                                  onClick={() => {
                                    setActiveCitation({
                                      sectionId: sec.id,
                                      index: idx,
                                      sentence: c.sentence,
                                      excerpt: c.excerpt,
                                      location: c.location,
                                      sourceLabel: c.sourceLabel,
                                    });
                                    setLeftTab('grounding');
                                  }}
                                  className="cursor-pointer rounded border border-slate-200/80 bg-white/42 dark:bg-slate-950/34 px-3 py-2 transition-colors hover:border-amber-300 hover:bg-amber-50/40 space-y-1"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono font-semibold text-[#0F2942] dark:text-emerald-300">
                                      [Nguồn {idx + 1}]
                                    </span>
                                    <span className="font-medium text-slate-700 dark:text-slate-200">
                                      {c.sourceLabel ? `${c.sourceLabel} · ` : ''}
                                      {c.location}
                                    </span>
                                  </div>
                                  {c.sentence && (
                                    <div className="text-slate-800 dark:text-slate-100">
                                      <strong>Câu đã viết:</strong> {c.sentence}
                                    </div>
                                  )}
                                  <div className="italic text-slate-600 dark:text-slate-300">
                                    “{c.excerpt}”
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      <VersionDiffModal
        open={showVersionModal}
        versions={versions}
        currentSections={sections}
        canEdit={canEdit}
        onClose={() => setShowVersionModal(false)}
        onRequestRollback={(ver) => setRollbackTarget(ver)}
      />

      <ConfirmDialog
        open={Boolean(rollbackTarget)}
        title={`Khôi phục phiên bản ${rollbackTarget?.label || ''}`}
        description={`Hệ thống sẽ sao chép toàn bộ nội dung các mục từ phiên bản ${rollbackTarget?.label || ''} thành một bản chụp mới (giữ nguyên toàn bộ lịch sử cũ để đối chiếu).`}
        confirmLabel="Xác nhận khôi phục"
        busy={modalBusy}
        onConfirm={handleConfirmRollback}
        onCancel={() => setRollbackTarget(null)}
      />

    </div>
  );
}
