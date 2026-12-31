import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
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
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Table2,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Globe,
  ExternalLink,
  Factory,
  Filter,
  Plus,
  Building2,
  Calendar,
  UserCheck,
  FileDown,
  GraduationCap,
  HardHat,
  LayoutGrid,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  Stamp,
  Stethoscope,
  Truck,
  Users,
  Wallet,
  ZoomIn,
  Upload,
} from 'lucide-react';
import { Fragment, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { getTemplateAccentHex } from '../components/A4TemplatePreviewSheet.tsx';
import {
  buildRenderedTemplateSnapshot,
  DomainDocumentCanvas,
  type RenderedTemplateSnapshot,
} from '../components/DomainDocumentCanvas.tsx';
import { StandardFormSheet, stripDuplicateLabelPrefix } from '../components/StandardFormSheet.tsx';
import { StandardFormEditorModal } from '../components/StandardFormEditorModal.tsx';
import { isMedicalTemplate } from '../components/MedicalQuickEntryTools.tsx';
import { A4FullscreenZoomModal } from '../components/A4FullscreenZoomModal.tsx';
import { InteractiveA4Viewport } from '../components/InteractiveA4Viewport.tsx';
import {
  exportStandardFormElementToPdf,
  exportStandardFormToDocx,
} from '../utils/standardFormExport.ts';
import {
  createInitialFormValues,
  getStandardTemplateBadgeCode,
  isAutoFillableDateField,
  isPlaceholderDateText,
  matchStandardDomainFromPrompt,
  resolveAutoFilledDateForField,
  resolveAutoFilledLocationDate,
  STANDARD_DOMAINS_11,
  STANDARD_DOMAIN_SHORT_LABELS,
  STANDARD_TEMPLATES_135,
  type StandardFormTemplate,
  type StandardFormValues,
} from '../data/standardTemplates135.ts';
import {
  CERTIFICATE_CATEGORY_KEY,
  EDU_DOMAIN_ID,
  EDUCATION_LEVEL_TAGS,
  filterUnifiedTemplates,
  getUnifiedTemplateById,
  isCertificateTemplate,
  isStudentTemplate,
  matchRequestedAliasTitle,
  PRIORITIZED_STANDARD_DOMAINS,
  STUDENT_CATEGORY_KEY,
  UNIFIED_DEDUP_MERGED_COUNT,
  UNIFIED_REMOVED_BY_DOMAIN,
  UNIFIED_TEMPLATES,
} from '../data/unifiedTemplates.ts';
import {
  attachSchemaToTemplate,
  formatVnd,
  getDomainSchemaDef,
  parseNumericValue,
  type DomainEditorData,
  type ResolvedTemplateWithSchema,
} from '../utils/domainSchemas.ts';
import {
  DEFAULT_STAMP_CONFIG,
  renderStampToPngDataUrl,
  type StampAndSignatureConfig,
} from '../components/OfficialStampSvg.tsx';
import {
  CATALOG_DOMAINS,
  CATALOG_DOC_TYPES,
  CATALOG_STYLES,
  generateTemplateCatalog,
  isAllowedTemplateTitle,
  searchCatalog,
  cleanTechnicalPrefixes,
  stripDiacritics,
  type CatalogTemplate,
} from '../utils/templateCatalog.ts';
import { getTemplateLayoutIndex, parseUserDocumentBrief } from '../utils/uniqueA4Layout.ts';
import { BatchCycleUpdatePanel } from '../components/BatchCycleUpdatePanel.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { CoverImageManager } from '../components/CoverImageManager.tsx';
import { CustomTemplateModal } from '../components/CustomTemplateModal.tsx';
import {
  deleteUserCustomTemplate,
  listUserCustomTemplates,
  subscribeCustomTemplates,
  type UserCustomTemplate,
} from '../lib/customTemplateStore.ts';
import {
  InlineCloudOrbAssistant,
  type AutoFillApplyPayload,
  type ConsultationSyncPayload,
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
  draftPreExportTemplate,
  extractUploadedFile,
  fillStandardFormWithAI,
  requestAutofill,
  requestRewriteSection,
  requestSuggestTemplates,
  type ConsultTemplateCandidate,
  type SuggestedTemplate,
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

  // Two-step creation modals (Step 1: Export formats, Step 2: AI suggested templates)
  const [showExportFormatModal, setShowExportFormatModal] = useState(false);
  const [selectedExportFormats, setSelectedExportFormats] = useState<Set<'docx' | 'pdf'>>(
    new Set(['docx'])
  );
  const [showSuggestTemplateModal, setShowSuggestTemplateModal] = useState(false);
  const [webSuggestedTemplates, setWebSuggestedTemplates] = useState<SuggestedTemplate[]>([]);
  const [userCustomTemplates, setUserCustomTemplates] = useState<UserCustomTemplate[]>([]);
  const [showCustomTemplateModal, setShowCustomTemplateModal] = useState(false);
  const [editingCustomTemplate, setEditingCustomTemplate] = useState<UserCustomTemplate | null>(null);
  const [deletingCustomTemplate, setDeletingCustomTemplate] = useState<UserCustomTemplate | null>(null);
  const [loadingWebTemplates, setLoadingWebTemplates] = useState(false);
  const [suggestTemplateSearch, setSuggestTemplateSearch] = useState('');
  const [sourcePrompt, setSourcePrompt] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('ALL');
  const [selectedDocType, setSelectedDocType] = useState<string>('ALL');
  const [selectedStyle, setSelectedStyle] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageJumpInput, setPageJumpInput] = useState<string>('1');
  const pillBarRef = useRef<HTMLDivElement>(null);
  const a4ExportSheetRef = useRef<HTMLDivElement>(null);
  const [isApplyingTemplate, setIsApplyingTemplate] = useState(false);
  const [zoomA4Template, setZoomA4Template] = useState<SuggestedTemplate | null>(null);
  const [selectedStandardDomain, setSelectedStandardDomain] = useState<string>('ALL');
  const [standardEditorOpen, setStandardEditorOpen] = useState(false);
  const [activeStandardTemplate, setActiveStandardTemplate] = useState<StandardFormTemplate | null>(null);
  const [activeStandardValues, setActiveStandardValues] = useState<StandardFormValues | null>(null);
  const [fullscreenZoomTpl, setFullscreenZoomTpl] = useState<StandardFormTemplate | null>(null);
  const [consultationState, setConsultationState] = useState<ConsultationSyncPayload | null>(null);
  const [consultTurnCount, setConsultTurnCount] = useState(0);
  const [collectedFacts, setCollectedFacts] = useState<{
    purpose: string;
    organization: string;
    audience: string;
    timeframe: string;
    location: string;
    requirements: string;
  }>({
    purpose: '',
    organization: '',
    audience: '',
    timeframe: '',
    location: '',
    requirements: '',
  });
  const [consultHistoryPrompts, setConsultHistoryPrompts] = useState<string[]>([]);
  const [showDomainGridDuringChat, setShowDomainGridDuringChat] = useState(false);
  const [autofillingTemplateId, setAutofillingTemplateId] = useState<string | null>(null);
  const [quickDraftTemplate, setQuickDraftTemplate] = useState<StandardFormTemplate | null>(null);
  const [quickDraftValues, setQuickDraftValues] = useState<StandardFormValues | null>(null);
  const [isQuickDrafting, setIsQuickDrafting] = useState(false);
  const [quickDraftError, setQuickDraftError] = useState('');
  const [isQuickExporting, setIsQuickExporting] = useState<'docx' | 'pdf' | null>(null);
  const [quickExportMenuOpen, setQuickExportMenuOpen] = useState(false);
  const [quickDraftScale, setQuickDraftScale] = useState(0.76);
  const [orbPrefillIntent, setOrbPrefillIntent] = useState<{ id: number; text: string } | null>(null);
  const quickDraftSheetRef = useRef<HTMLDivElement | null>(null);
  const pendingManualDomainRef = useRef<string | null>(null);

  // Nạp và lắng nghe thay đổi kho mẫu riêng (userCustomTemplates) từ IndexedDB
  useEffect(() => {
    let active = true;
    const refresh = () => {
      void listUserCustomTemplates().then((items) => {
        if (active) setUserCustomTemplates(items);
      });
    };
    refresh();
    const unsub = subscribeCustomTemplates(refresh);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Màn hình phụ "Chỉnh sửa mẫu trước khi xuất" — lưu selectedTemplate vào sessionStorage để không mất khi re-render
  const [preExportSubScreenOpen, setPreExportSubScreenOpen] = useState(false);
  const [editingTemplatePreExport, setEditingTemplatePreExport] = useState<SuggestedTemplate | null>(() => {
    try {
      const saved = sessionStorage.getItem('docuflow_selected_template_v1');
      if (saved) return JSON.parse(saved) as SuggestedTemplate;
    } catch {
      // ignore storage errors
    }
    return null;
  });
  const [selectedTemplate, setSelectedTemplate] = useState<ResolvedTemplateWithSchema | null>(() => {
    try {
      const saved = sessionStorage.getItem('docuflow_selected_template_v1');
      if (saved) return attachSchemaToTemplate(JSON.parse(saved) as SuggestedTemplate);
    } catch {
      // ignore storage errors
    }
    return null;
  });
  const [selectedSnapshot, setSelectedSnapshot] = useState<RenderedTemplateSnapshot | null>(() => {
    try {
      const saved = sessionStorage.getItem('docuflow_selected_snapshot_v1');
      if (saved) return JSON.parse(saved) as RenderedTemplateSnapshot;
    } catch {
      // ignore storage errors
    }
    return null;
  });
  const [editorFieldValues, setEditorFieldValues] = useState<Record<string, string>>({});
  const [editorTableHeaders, setEditorTableHeaders] = useState<string[]>([]);
  const [editorTableRows, setEditorTableRows] = useState<string[][]>([]);
  const [preExportTitle, setPreExportTitle] = useState('');
  const [preExportOrgName, setPreExportOrgName] = useState('');
  const [preExportSuperiorOrg, setPreExportSuperiorOrg] = useState('');
  const [preExportDocNumber, setPreExportDocNumber] = useState('');
  const [preExportRecipient, setPreExportRecipient] = useState('');
  const [preExportPlaceDate, setPreExportPlaceDate] = useState('');
  const [preExportSigner, setPreExportSigner] = useState('');
  const [stampConfig, setStampConfig] = useState<StampAndSignatureConfig>(DEFAULT_STAMP_CONFIG);
  const [preExportSections, setPreExportSections] = useState<
    Array<{ id: string; order: number; title: string; content: string }>
  >([]);
  const [preExportFormats, setPreExportFormats] = useState<Set<'docx' | 'pdf'>>(new Set(['docx']));
  const [isSavingPreExport, setIsSavingPreExport] = useState(false);
  const [isExportingPreExport, setIsExportingPreExport] = useState(false);
  const [preExportDrafting, setPreExportDrafting] = useState(false);
  const [preExportDraftError, setPreExportDraftError] = useState('');
  const preExportDraftAbortRef = useRef<AbortController | null>(null);
  const preExportAutoDraftedKeyRef = useRef<string>('');
  const stampUploadInputRef = useRef<HTMLInputElement | null>(null);
  const signatureUploadInputRef = useRef<HTMLInputElement | null>(null);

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
    if (initialCreateMode) {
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

  const handleStartCreationFlow = () => {
    setError('');
    setNotice('');

    const { combinedText } = buildCombinedSourcePayload();
    if (combinedText.trim().length === 0 && !docTitle.trim()) {
      setError(
        'Vui lòng nhập mô tả yêu cầu soạn thảo hoặc dán nội dung văn bản (ví dụ: tạo 1 cái biên bản về việc hiến tạng của người dân VN).'
      );
      return;
    }

    setShowExportFormatModal(true);
  };

  // Khởi tạo kho 1.200 mẫu theo ma trận tổ hợp nhẹ
  const allCatalog = useMemo(() => generateTemplateCatalog(), []);

  // Mô tả đầy đủ nhiều dòng do người dùng nhập ở bước trước (ưu tiên sourcePrompt từ quả cầu AI nếu có)
  const userFullPrompt = useMemo(() => {
    const { combinedText } = buildCombinedSourcePayload();
    const cleaned = (combinedText || '').replace(/===[\s\S]*?===/g, '\n').trim();
    return sourcePrompt.trim() || cleaned || docTitle.trim();
  }, [sourcePrompt, rawText, attachedFiles, docTitle]);

  // Chủ đề hiện tại của người dùng (đã lọc sạch mọi tiền tố kỹ thuật === NGUỒN: ... ===)
  const activeTopic = useMemo(() => {
    const { combinedText } = buildCombinedSourcePayload();
    return cleanTechnicalPrefixes(combinedText.trim() || docTitle.trim());
  }, [rawText, attachedFiles, docTitle]);

  // Tìm kiếm và lọc trong kho 1.200 mẫu có sẵn
  const searchedCatalog = useMemo(() => {
    return searchCatalog(allCatalog, {
      domain: selectedDomain,
      docType: selectedDocType,
      style: selectedStyle,
      keyword: suggestTemplateSearch,
      topic: activeTopic,
    });
  }, [allCatalog, selectedDomain, selectedDocType, selectedStyle, suggestTemplateSearch, activeTopic]);

  // Lọc mẫu web theo các dropdown đang chọn (kết hợp VÀ unaccented tiếng Việt)
  const filteredWebTemplates = useMemo(() => {
    return webSuggestedTemplates.filter((w) => {
      if (selectedDomain !== 'ALL') {
        const normDom = stripDiacritics(selectedDomain);
        const matchDomain = w.domain ? stripDiacritics(w.domain).includes(normDom) : false;
        const matchTags = Array.isArray(w.tags) && w.tags.some((t: string) => stripDiacritics(t).includes(normDom));
        if (!matchDomain && !matchTags) return false;
      }
      if (selectedDocType !== 'ALL') {
        const normDocType = stripDiacritics(selectedDocType);
        const matchDocType = w.docType ? stripDiacritics(w.docType).includes(normDocType) : false;
        if (!matchDocType) return false;
      }
      if (selectedStyle !== 'ALL') {
        const normStyle = stripDiacritics(selectedStyle);
        const matchStyle = w.style ? stripDiacritics(w.style).includes(normStyle) : false;
        if (!matchStyle) return false;
      }
      if (suggestTemplateSearch.trim()) {
        const q = stripDiacritics(suggestTemplateSearch);
        const str = stripDiacritics(
          `${w.name} ${w.description || ''} ${w.domain || ''} ${w.style || ''} ${w.docType || ''} ${(w.tags || []).join(' ')}`
        );
        if (!str.includes(q)) return false;
      }
      return true;
    });
  }, [webSuggestedTemplates, selectedDomain, selectedDocType, selectedStyle, suggestTemplateSearch]);

  // Lọc mẫu riêng của người dùng theo các dropdown và ô tìm kiếm
  const filteredCustomTemplates = useMemo(() => {
    return userCustomTemplates.filter((c) => {
      if (selectedDomain !== 'ALL') {
        const normDom = stripDiacritics(selectedDomain);
        const matchDomain = c.domain ? stripDiacritics(c.domain).includes(normDom) : false;
        const matchTags = Array.isArray(c.tags) && c.tags.some((t: string) => stripDiacritics(t).includes(normDom));
        if (!matchDomain && !matchTags) return false;
      }
      if (selectedDocType !== 'ALL') {
        const normDocType = stripDiacritics(selectedDocType);
        const matchDocType = c.docType ? stripDiacritics(c.docType).includes(normDocType) : false;
        if (!matchDocType) return false;
      }
      if (selectedStyle !== 'ALL') {
        const normStyle = stripDiacritics(selectedStyle);
        const matchStyle = c.style ? stripDiacritics(c.style).includes(normStyle) : false;
        if (!matchStyle) return false;
      }
      if (suggestTemplateSearch.trim()) {
        const q = stripDiacritics(suggestTemplateSearch);
        const str = stripDiacritics(
          `${c.name} ${c.description || ''} ${c.domain || ''} ${c.style || ''} ${c.docType || ''} ${(c.sections || []).map((s) => s.title).join(' ')} ${(c.tags || []).join(' ')}`
        );
        if (!str.includes(q)) return false;
      }
      return true;
    });
  }, [userCustomTemplates, selectedDomain, selectedDocType, selectedStyle, suggestTemplateSearch]);

  // Kết hợp: Đưa "Mẫu của tôi" lên đầu, tiếp theo là mẫu nguồn web, cuối cùng là đủ 1.200 mẫu chuẩn đã lọc/sắp xếp
  // Chỉ giữ mẫu hợp lệ (lọc bỏ tiêu đề giấy tờ tùy thân/hộ tịch nhà nước) và đảm bảo id duy nhất.
  const displayedTemplates = useMemo(() => {
    const combined = [...filteredCustomTemplates, ...filteredWebTemplates, ...searchedCatalog];
    const seenIds = new Set<string>();
    const result: SuggestedTemplate[] = [];
    for (const item of combined) {
      if (!item || !item.id || seenIds.has(item.id)) continue;
      if (!isAllowedTemplateTitle(item.name)) continue;
      seenIds.add(item.id);
      result.push(item);
    }
    return result;
  }, [filteredCustomTemplates, filteredWebTemplates, searchedCatalog]);

  // Đếm số lượng mẫu khớp cho từng tab lĩnh vực trong thanh cuộn ngang
  const domainCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: 0 };
    for (const d of CATALOG_DOMAINS) {
      counts[d] = 0;
    }
    const baseCatalogForCounts = searchCatalog(allCatalog, {
      domain: 'ALL',
      docType: selectedDocType,
      style: selectedStyle,
      keyword: suggestTemplateSearch,
      topic: activeTopic,
    });
    for (const t of baseCatalogForCounts) {
      counts.ALL = (counts.ALL || 0) + 1;
      if (counts[t.domain] !== undefined) {
        counts[t.domain]++;
      }
    }
    for (const c of userCustomTemplates) {
      if (selectedDocType !== 'ALL' && (!c.docType || !stripDiacritics(c.docType).includes(stripDiacritics(selectedDocType)))) {
        continue;
      }
      if (selectedStyle !== 'ALL' && (!c.style || !stripDiacritics(c.style).includes(stripDiacritics(selectedStyle)))) {
        continue;
      }
      if (suggestTemplateSearch.trim()) {
        const q = stripDiacritics(suggestTemplateSearch);
        const str = stripDiacritics(
          `${c.name} ${c.description || ''} ${c.domain || ''} ${c.style || ''} ${c.docType || ''} ${(c.sections || []).map((s) => s.title).join(' ')}`
        );
        if (!str.includes(q)) continue;
      }
      counts.ALL = (counts.ALL || 0) + 1;
      if (c.domain && counts[c.domain] !== undefined) {
        counts[c.domain]++;
      }
    }
    for (const w of webSuggestedTemplates) {
      counts.ALL = (counts.ALL || 0) + 1;
      let matched = false;
      if (w.domain && counts[w.domain] !== undefined) {
        counts[w.domain]++;
        matched = true;
      }
      if (!matched && w.domain) {
        const wStripped = stripDiacritics(w.domain);
        for (const d of CATALOG_DOMAINS) {
          if (stripDiacritics(d).includes(wStripped) || wStripped.includes(stripDiacritics(d))) {
            counts[d] = (counts[d] || 0) + 1;
          }
        }
      }
    }
    return counts;
  }, [allCatalog, selectedDocType, selectedStyle, suggestTemplateSearch, activeTopic, webSuggestedTemplates, userCustomTemplates]);

  // Phân trang: 12 thẻ / trang — tính từ filteredTemplates.length thật, cắt sau khi lọc & sắp xếp
  const PAGE_SIZE = 12;
  const totalPages = Math.max(1, Math.ceil(displayedTemplates.length / PAGE_SIZE));
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);
  useEffect(() => {
    setPageJumpInput(String(currentPage));
  }, [currentPage]);
  const paginatedTemplates = useMemo(() => {
    const safePage = Math.min(Math.max(1, currentPage), totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return displayedTemplates.slice(start, start + PAGE_SIZE);
  }, [displayedTemplates, currentPage, totalPages]);

  const loadSuggestedTemplates = async (keyword?: string) => {
    setLoadingWebTemplates(true);
    setWebSuggestedTemplates([]);
    setCurrentPage(1);
    const { combinedText } = buildCombinedSourcePayload();
    const cleanSource = combinedText.replace(/===[^=\n]*?===/gi, ' ').trim();
    const topic = cleanSource || docTitle.trim() || 'Tài liệu nghiệp vụ hành chính';
    try {
      const res = await requestSuggestTemplates({
        topicDescription: topic,
        filterKeyword: keyword !== undefined ? keyword : suggestTemplateSearch,
        model: 'gemini-3.5-flash-lite',
      });
      if (res && Array.isArray(res.templates)) {
        setWebSuggestedTemplates(res.templates);
      }
    } catch (err) {
      console.warn('Lỗi gọi Google Search grounding suggest templates:', err);
    } finally {
      setLoadingWebTemplates(false);
    }
  };

  const handleProceedToStep2 = async () => {
    if (selectedExportFormats.size === 0) {
      setError('Vui lòng chọn ít nhất một định dạng xuất (.docx hoặc .pdf).');
      return;
    }
    const forcedDomain = pendingManualDomainRef.current;
    pendingManualDomainRef.current = null;
    const matchedDomain =
      forcedDomain && (forcedDomain === 'ALL' || STANDARD_DOMAINS_11.includes(forcedDomain as typeof STANDARD_DOMAINS_11[number]))
        ? forcedDomain
        : matchStandardDomainFromPrompt(sourcePrompt || rawText || docTitle);
    setSelectedStandardDomain(matchedDomain);
    setShowExportFormatModal(false);
    setShowSuggestTemplateModal(true);
    setCurrentPage(1);
  };

  const STANDARD_PAGE_SIZE = 12;
  const [selectedEducationLevel, setSelectedEducationLevel] = useState<string>('ALL');

  const standardDomainCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: 0,
      [STUDENT_CATEGORY_KEY]: 0,
      [CERTIFICATE_CATEGORY_KEY]: 0,
    };
    for (const d of STANDARD_DOMAINS_11) counts[d] = 0;
    const matched = filterUnifiedTemplates(UNIFIED_TEMPLATES, {
      domain: 'ALL',
      keyword: suggestTemplateSearch,
    });
    for (const t of matched) {
      counts.ALL++;
      if (counts[t.domain] !== undefined) counts[t.domain]++;
      if (isStudentTemplate(t)) counts[STUDENT_CATEGORY_KEY]++;
      if (isCertificateTemplate(t)) counts[CERTIFICATE_CATEGORY_KEY]++;
    }
    return counts;
  }, [suggestTemplateSearch]);

  const educationLevelCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: 0 };
    for (const lvl of EDUCATION_LEVEL_TAGS) counts[lvl] = 0;
    const matched = filterUnifiedTemplates(UNIFIED_TEMPLATES, {
      domain: EDU_DOMAIN_ID,
      educationLevel: 'ALL',
      keyword: suggestTemplateSearch,
    });
    for (const t of matched) {
      counts.ALL++;
      if (t.educationLevel && counts[t.educationLevel] !== undefined) {
        counts[t.educationLevel]++;
      }
    }
    return counts;
  }, [EDU_DOMAIN_ID, suggestTemplateSearch]);

  const displayedStandardTemplates = useMemo(() => {
    return filterUnifiedTemplates(UNIFIED_TEMPLATES, {
      domain: selectedStandardDomain,
      educationLevel: selectedStandardDomain === EDU_DOMAIN_ID ? selectedEducationLevel : 'ALL',
      keyword: suggestTemplateSearch,
    });
  }, [EDU_DOMAIN_ID, selectedEducationLevel, selectedStandardDomain, suggestTemplateSearch]);

  const totalStandardPages = Math.max(1, Math.ceil(displayedStandardTemplates.length / STANDARD_PAGE_SIZE));
  const safeStandardPage = Math.min(Math.max(1, currentPage), totalStandardPages);
  const paginatedStandardTemplates = useMemo(() => {
    const start = (safeStandardPage - 1) * STANDARD_PAGE_SIZE;
    return displayedStandardTemplates.slice(start, start + STANDARD_PAGE_SIZE);
  }, [displayedStandardTemplates, safeStandardPage]);

  const openStandardFormEditor = (tpl: StandardFormTemplate) => {
    const freshValues = createInitialFormValues(tpl);
    const matchedAliasTitle = matchRequestedAliasTitle(tpl, suggestTemplateSearch);
    if (matchedAliasTitle) {
      freshValues.titleOverride = matchedAliasTitle;
    }
    setActiveStandardTemplate(tpl);
    setActiveStandardValues(freshValues);
    setShowSuggestTemplateModal(false);
    setStandardEditorOpen(true);
  };

  const quickDomainCards = useMemo(
    () => [
      {
        label: 'Giáo dục - Đào tạo',
        domain: STANDARD_DOMAINS_11[2],
        desc: 'Đề cương học phần, giáo án, giấy xác nhận SV, đơn hoãn thi',
        prompt: 'Tôi cần lập biểu mẫu lĩnh vực Giáo dục - Đào tạo (ví dụ: đề cương học phần, đơn hoãn thi hoặc giấy xác nhận sinh viên)',
        icon: GraduationCap,
        accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12 border-emerald-500/20',
      },
      {
        label: 'Hành chính - Pháp lý',
        domain: STANDARD_DOMAINS_11[0],
        desc: 'Công văn, quyết định, biên bản họp, đơn đề nghị',
        prompt: 'Tôi cần soạn công văn đề nghị phối hợp công tác hoặc biên bản cuộc họp sắp tới',
        icon: Building2,
        accent: 'text-sky-600 dark:text-sky-400 bg-sky-500/12 border-sky-500/20',
      },
      {
        label: 'Y tế - Chăm sóc sức khỏe',
        domain: STANDARD_DOMAINS_11[1],
        desc: 'Đơn thuốc, phiếu khám bệnh, phiếu kết quả xét nghiệm',
        prompt: 'Tôi cần tư vấn chọn biểu mẫu Y tế - Chăm sóc sức khỏe (phiếu khám, theo dõi hoặc xét nghiệm)',
        icon: Stethoscope,
        accent: 'text-rose-600 dark:text-rose-400 bg-rose-500/12 border-rose-500/20',
      },
      {
        label: 'Tài chính - Kế toán',
        domain: STANDARD_DOMAINS_11[3],
        desc: 'Phiếu thu/chi, tạm ứng, thanh toán công tác phí',
        prompt: 'Tôi cần lập phiếu đề nghị thanh toán công tác phí kèm bảng kê chứng từ',
        icon: Wallet,
        accent: 'text-amber-600 dark:text-amber-400 bg-amber-500/12 border-amber-500/20',
      },
      {
        label: 'Nhân sự - Lao động',
        domain: STANDARD_DOMAINS_11[4],
        desc: 'Hợp đồng lao động, đơn nghỉ phép, đánh giá nhân sự',
        prompt: 'Tôi cần lập đơn xin nghỉ phép hoặc quyết định nhân sự cho phòng ban',
        icon: Users,
        accent: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/12 border-indigo-500/20',
      },
      {
        label: 'Logistics - Vận tải - Xuất nhập khẩu',
        domain: STANDARD_DOMAINS_11[5],
        desc: 'Phiếu xuất/nhập kho, biên bản giao nhận, lệnh điều xe, vận đơn',
        prompt: 'Tôi cần lập phiếu giao nhận hàng hóa hoặc hồ sơ vận chuyển xuất nhập khẩu',
        icon: Truck,
        accent: 'text-cyan-600 dark:text-cyan-400 bg-cyan-500/12 border-cyan-500/20',
      },
      {
        label: 'Xây dựng - Kiến trúc - Kỹ thuật',
        domain: STANDARD_DOMAINS_11[6],
        desc: 'Biên bản nghiệm thu, nhật ký thi công, đề xuất vật tư kỹ thuật',
        prompt: 'Tôi cần lập biên bản nghiệm thu công việc xây dựng hoặc nhật ký thi công công trình',
        icon: HardHat,
        accent: 'text-orange-600 dark:text-orange-400 bg-orange-500/12 border-orange-500/20',
      },
      {
        label: 'Bảo hiểm - Bồi thường',
        domain: STANDARD_DOMAINS_11[7],
        desc: 'Đơn yêu cầu bồi thường, biên bản giám định tổn thất',
        prompt: 'Tôi cần lập hồ sơ yêu cầu bồi thường bảo hiểm hoặc biên bản ghi nhận tổn thất',
        icon: ShieldCheck,
        accent: 'text-violet-600 dark:text-violet-400 bg-violet-500/12 border-violet-500/20',
      },
      {
        label: 'Nông nghiệp - Môi trường',
        domain: STANDARD_DOMAINS_11[8],
        desc: 'Nhật ký canh tác, biên bản quan trắc môi trường, kiểm dịch',
        prompt: 'Tôi cần lập nhật ký sản xuất nông nghiệp hoặc biên bản kiểm tra quan trắc môi trường',
        icon: Sprout,
        accent: 'text-lime-600 dark:text-lime-400 bg-lime-500/12 border-lime-500/20',
      },
      {
        label: 'Thương mại - Bán hàng - Bán lẻ',
        domain: STANDARD_DOMAINS_11[9],
        desc: 'Báo giá, đơn đặt hàng, hợp đồng mua bán hàng hóa',
        prompt: 'Tôi cần lập báo giá sản phẩm và hợp đồng mua bán hàng hóa cho khách hàng',
        icon: ShoppingBag,
        accent: 'text-teal-600 dark:text-teal-400 bg-teal-500/12 border-teal-500/20',
      },
      {
        label: 'Sản xuất - Công nghiệp - Kiểm soát chất lượng',
        domain: STANDARD_DOMAINS_11[10],
        desc: 'Lệnh sản xuất, phiếu kiểm tra QC/QA, báo cáo sự cố dây chuyền',
        prompt: 'Tôi cần lập lệnh sản xuất hoặc phiếu kiểm tra chất lượng QC cho lô hàng',
        icon: Factory,
        accent: 'text-slate-600 dark:text-slate-300 bg-slate-500/12 border-slate-500/25',
      },
    ],
    []
  );

  const COLLECTED_FACT_SLOTS = useMemo(
    () =>
      [
        { key: 'purpose', label: 'Mục đích', placeholder: 'Loại tài liệu / mục tiêu cần lập...' },
        { key: 'organization', label: 'Đơn vị', placeholder: 'Trường, cơ quan, công ty, phòng ban...' },
        { key: 'audience', label: 'Đối tượng', placeholder: 'Người gửi, người nhận, nhóm áp dụng...' },
        { key: 'timeframe', label: 'Thời gian', placeholder: 'Ngày thực hiện, học kỳ, hạn nộp...' },
        { key: 'location', label: 'Địa điểm', placeholder: 'Tỉnh/thành, cơ sở, phòng họp...' },
        { key: 'requirements', label: 'Yêu cầu riêng', placeholder: 'Lý do, hạng mục cần có, lưu ý riêng...' },
      ] as const,
    []
  );

  const buildConsultCandidates = (promptText: string): {
    suggestedDomain: string;
    candidates: ConsultTemplateCandidate[];
  } => {
    const matchedDomain = matchStandardDomainFromPrompt(promptText);
    const seen = new Set<string>();
    const list: StandardFormTemplate[] = [];
    const pushUnique = (tpl: StandardFormTemplate) => {
      if (seen.has(tpl.id) || list.length >= 30) return;
      seen.add(tpl.id);
      list.push(tpl);
    };

    const kwMatches = filterUnifiedTemplates(UNIFIED_TEMPLATES, {
      domain: 'ALL',
      keyword: promptText,
    });
    for (const t of kwMatches.slice(0, 10)) pushUnique(t);

    if (matchedDomain && matchedDomain !== 'ALL') {
      const domMatches = filterUnifiedTemplates(UNIFIED_TEMPLATES, {
        domain: matchedDomain,
        keyword: '',
      });
      for (const t of domMatches.slice(0, 14)) pushUnique(t);
    }

    for (const d of STANDARD_DOMAINS_11) {
      const first = UNIFIED_TEMPLATES.find((t) => t.domain === d);
      if (first) pushUnique(first);
    }

    return {
      suggestedDomain: matchedDomain,
      candidates: list.map((t) => ({
        id: t.id,
        code: getStandardTemplateBadgeCode(t),
        title: t.title,
        domain: t.domain,
        description: (t.description || '').slice(0, 140),
      })),
    };
  };

  const resolveStandardTemplateMeta = (id: string) => {
    const tpl = getUnifiedTemplateById(id) || UNIFIED_TEMPLATES.find((t) => t.id === id);
    if (!tpl) return undefined;
    return {
      id: tpl.id,
      code: getStandardTemplateBadgeCode(tpl),
      title: tpl.title,
      domain: tpl.domain,
    };
  };

  const handleOpenManualPicker = (suggestedDomain?: string, promptText?: string) => {
    const cleanPrompt = (promptText || consultationState?.prompt || sourcePrompt || rawText).normalize('NFC').trim();
    if (cleanPrompt) {
      setSourcePrompt(cleanPrompt);
      setRawText(cleanPrompt);
      setSuggestTemplateSearch('');
    }
    const targetDomain =
      suggestedDomain && suggestedDomain !== 'ALL'
        ? suggestedDomain
        : matchStandardDomainFromPrompt(cleanPrompt || docTitle);
    pendingManualDomainRef.current = targetDomain;
    setSelectedStandardDomain(targetDomain);
    setSelectedDomain('ALL');
    setSelectedDocType('ALL');
    setSelectedStyle('ALL');
    setCurrentPage(1);
    setShowExportFormatModal(true);
  };

  const buildCollectedContextPrompt = (basePrompt?: string) => {
    const factLines = COLLECTED_FACT_SLOTS.map(({ key, label }) => {
      const val = (collectedFacts[key] || '').trim();
      return val ? `- ${label}: ${val}` : '';
    }).filter(Boolean);
    const historyLines = consultHistoryPrompts
      .map((p) => p.trim())
      .filter(Boolean);
    const parts: string[] = [];
    if (factLines.length > 0) {
      parts.push(`HỒ SƠ THÔNG TIN NGƯỜI DÙNG ĐÃ XÁC NHẬN:\n${factLines.join('\n')}`);
    }
    if (historyLines.length > 0) {
      parts.push(`NỘI DUNG TRAO ĐỔI VỚI TRỢ LÝ AI:\n${historyLines.join('\n')}`);
    } else if (basePrompt?.trim()) {
      parts.push(basePrompt.trim());
    }
    return parts.join('\n\n').trim() || basePrompt?.trim() || '';
  };

  const handleAiAutoDraft = async (templateId?: string, promptOverride?: string) => {
    const compiledPrompt = buildCollectedContextPrompt(
      promptOverride || consultationState?.prompt || sourcePrompt || rawText || ''
    );
    const targetId = templateId || consultationState?.suggestedTemplateIds[0];
    let tpl = targetId
      ? getUnifiedTemplateById(targetId) || UNIFIED_TEMPLATES.find((t) => t.id === targetId)
      : undefined;
    if (!tpl) {
      const dom = matchStandardDomainFromPrompt(compiledPrompt);
      tpl =
        UNIFIED_TEMPLATES.find((t) => dom !== 'ALL' && t.domain === dom) ||
        UNIFIED_TEMPLATES[0];
    }
    if (!tpl) return;

    const initialValues = createInitialFormValues(tpl);

    // Nhóm Y tế - Chăm sóc sức khỏe: giữ nguyên khóa an toàn — KHÔNG gọi AI tự chẩn đoán hoặc tự điền bảng thuốc/chỉ số
    if (isMedicalTemplate(tpl)) {
      const safeMedicalValues: StandardFormValues = {
        ...initialValues,
        orgName: collectedFacts.organization.trim() || initialValues.orgName,
      };
      setActiveStandardTemplate(tpl);
      setActiveStandardValues(safeMedicalValues);
      setShowSuggestTemplateModal(false);
      setStandardEditorOpen(true);
      setNotice(
        'Nhóm biểu mẫu Y tế giữ trống phần chẩn đoán, bảng thuốc và chỉ số để đảm bảo an toàn — vui lòng nhập trực tiếp hoặc dùng giọng nói nội bộ.'
      );
      return;
    }

    setQuickDraftTemplate(tpl);
    setQuickDraftValues(initialValues);
    setQuickDraftError('');
    setQuickExportMenuOpen(false);
    setIsQuickDrafting(true);
    setAutofillingTemplateId(tpl.id);
    setSourcePrompt(compiledPrompt);
    setRawText(compiledPrompt);

    if (!consultationState) {
      setConsultationState({
        prompt: compiledPrompt || tpl.title,
        reply: `Đã chọn mẫu ${getStandardTemplateBadgeCode(tpl)} — ${tpl.title} để AI soạn sẵn bản nháp cho bạn duyệt.`,
        bullets: [
          'Kiểm tra các mục có nhãn [Cần bổ sung] và điền thông tin thực tế trước khi xuất file.',
          'Bạn có thể bấm Chỉnh sửa chi tiết để sửa từng dòng, bảng biểu hoặc con dấu.',
        ],
        suggestedTemplateIds: [tpl.id],
        suggestedDomain: tpl.domain,
        isHealthQuery: false,
        language: 'vi-VN',
      });
    }

    try {
      const result = await fillStandardFormWithAI({
        userRequest: compiledPrompt || tpl.title,
        templateId: tpl.id,
        templateTitle: tpl.title,
        domain: tpl.domain,
        fields: tpl.fields.map((f) => ({ key: f.key, label: f.label })),
        checkboxes: tpl.checkboxes.map((cb) => ({
          key: cb.key,
          label: cb.label,
          options: cb.options,
        })),
        sections: (tpl.sections || []).map((s) => ({
          key: s.key,
          heading: s.heading,
          hasTextArea: s.hasTextArea,
        })),
        tables: tpl.tables.map((t) => ({
          key: t.key,
          title: t.title,
          columns: t.columns,
          rowCount: Math.max(1, (initialValues.tables[t.key] || []).length || t.defaultRowCount),
        })),
      });

      const nextFields = { ...initialValues.fields };
      for (const f of tpl.fields) {
        const v = result.fields?.[f.key];
        if (typeof v === 'string' && v.trim() && !isPlaceholderDateText(v)) {
          nextFields[f.key] = stripDuplicateLabelPrefix(f.label, v.normalize('NFC').trim());
        } else if (
          isAutoFillableDateField(f.label, f.key) &&
          isPlaceholderDateText(nextFields[f.key])
        ) {
          nextFields[f.key] = resolveAutoFilledDateForField(nextFields[f.key]);
        }
      }

      const nextCheckboxes = { ...initialValues.checkboxes };
      for (const cb of tpl.checkboxes) {
        const arr = result.checkboxes?.[cb.key];
        if (Array.isArray(arr)) {
          const valid = arr.filter((opt) => typeof opt === 'string' && cb.options.includes(opt));
          if (valid.length > 0) nextCheckboxes[cb.key] = valid;
        }
      }

      const nextSections = { ...initialValues.sections };
      for (const sec of tpl.sections || []) {
        const v = result.sections?.[sec.key];
        if (typeof v === 'string' && v.trim() && sec.hasTextArea !== false) {
          nextSections[sec.key] = v.normalize('NFC').trim();
        }
      }

      const nextTables = { ...initialValues.tables };
      for (const tbl of tpl.tables) {
        const rows = result.tables?.[tbl.key];
        if (Array.isArray(rows) && rows.length > 0) {
          nextTables[tbl.key] = rows.map((r) =>
            tbl.columns.map((_, ci) =>
              typeof r?.[ci] === 'string' || typeof r?.[ci] === 'number'
                ? String(r[ci]).normalize('NFC').trim()
                : ''
            )
          );
        }
      }

      const cleanedRecipient = result.recipient
        ? stripDuplicateLabelPrefix(
            tpl.recipientLabel || 'Kính gửi',
            result.recipient.normalize('NFC').trim()
          )
        : initialValues.recipient;

      const aiLocDate =
        typeof result.locationDate === 'string' ? result.locationDate.normalize('NFC').trim() : '';
      const nextLocationDate =
        aiLocDate && !isPlaceholderDateText(aiLocDate)
          ? aiLocDate
          : tpl.showLocationDate && isPlaceholderDateText(initialValues.locationDate)
          ? resolveAutoFilledLocationDate(initialValues.locationDate || tpl.locationDateDefault)
          : initialValues.locationDate;

      const filledValues: StandardFormValues = {
        ...initialValues,
        superiorOrg: result.superiorOrg || initialValues.superiorOrg,
        orgName: result.orgName || collectedFacts.organization.trim() || initialValues.orgName,
        docNumber: result.docNumber || initialValues.docNumber,
        locationDate: nextLocationDate,
        recipient: cleanedRecipient,
        fields: nextFields,
        checkboxes: nextCheckboxes,
        sections: nextSections,
        tables: nextTables,
      };

      setQuickDraftValues(filledValues);
      setActiveStandardTemplate(tpl);
      setActiveStandardValues(filledValues);
      setShowSuggestTemplateModal(false);
      setStandardEditorOpen(true);
      setNotice(`Đã tự điền dữ kiện vào mẫu "${tpl.title}" và mở màn hình Chỉnh sửa mẫu trước khi xuất.`);
    } catch (err) {
      setQuickDraftError(
        extractFriendlyError(err) || 'Không thể tự động điền lúc này — đã mở mẫu để bạn chỉnh sửa trực tiếp.'
      );
      setActiveStandardTemplate(tpl);
      setActiveStandardValues(initialValues);
      setShowSuggestTemplateModal(false);
      setStandardEditorOpen(true);
    } finally {
      setIsQuickDrafting(false);
      setAutofillingTemplateId(null);
    }
  };

  const handleOpenQuickDraftEditor = () => {
    if (!quickDraftTemplate || !quickDraftValues) return;
    setActiveStandardTemplate(quickDraftTemplate);
    setActiveStandardValues(quickDraftValues);
    setShowSuggestTemplateModal(false);
    setStandardEditorOpen(true);
  };

  const handleQuickExportDocx = async () => {
    if (!quickDraftTemplate || !quickDraftValues) return;
    setIsQuickExporting('docx');
    setQuickExportMenuOpen(false);
    try {
      await exportStandardFormToDocx(quickDraftTemplate, quickDraftValues);
      setNotice(`Đã xuất file Word (.docx): "${quickDraftTemplate.title}".`);
    } catch (err) {
      setError(`Lỗi xuất file .docx: ${extractFriendlyError(err)}`);
    } finally {
      setIsQuickExporting(null);
    }
  };

  const handleQuickExportPdf = async () => {
    if (!quickDraftTemplate || !quickDraftValues || !quickDraftSheetRef.current) return;
    setIsQuickExporting('pdf');
    setQuickExportMenuOpen(false);
    try {
      await exportStandardFormElementToPdf(
        quickDraftSheetRef.current,
        quickDraftValues.titleOverride || quickDraftTemplate.title,
        quickDraftValues.stamp
      );
      setNotice(`Đã xuất file PDF (.pdf): "${quickDraftTemplate.title}".`);
    } catch (err) {
      setError(`Lỗi xuất file .pdf: ${extractFriendlyError(err)}`);
    } finally {
      setIsQuickExporting(null);
    }
  };

  const handleSaveStandardFormToWorkspace = async (
    tpl: StandardFormTemplate,
    vals: StandardFormValues
  ) => {
    const { labels, sourceType, sourceFileName } = buildCombinedSourcePayload();
    const effectiveTitle = (vals.titleOverride || tpl.title).trim();
    const serializedSections: Array<{
      sectionId: string;
      order: number;
      title: string;
      content: string;
      status: 'filled';
      missingHint: string;
      citations: never[];
    }> = [];
    let order = 1;

    const fieldLines = tpl.fields
      .map((f) => {
        const v = (vals.fields[f.key] || '').trim();
        return v ? `- ${f.label}: ${v}` : '';
      })
      .filter(Boolean);
    if (fieldLines.length > 0) {
      serializedSections.push({
        sectionId: `${tpl.id}-fields`,
        order: order++,
        title: 'Thông tin biểu mẫu',
        content: fieldLines.join('\n'),
        status: 'filled',
        missingHint: '',
        citations: [],
      });
    }

    for (const cb of tpl.checkboxes) {
      const sel = vals.checkboxes[cb.key] || [];
      if (sel.length > 0) {
        serializedSections.push({
          sectionId: `${tpl.id}-cb-${cb.key}`,
          order: order++,
          title: cb.label || 'Tùy chọn đánh dấu',
          content: cb.options.map((o) => `${sel.includes(o) ? '☑' : '□'} ${o}`).join('   '),
          status: 'filled',
          missingHint: '',
          citations: [],
        });
      }
    }

    for (const sec of tpl.sections || []) {
      const content = (vals.sections[sec.key] || '').trim();
      if (sec.hasTextArea === false) continue;
      serializedSections.push({
        sectionId: `${tpl.id}-sec-${sec.key}`,
        order: order++,
        title: sec.heading,
        content: content || '(Để trống dòng chấm điền tay)',
        status: 'filled',
        missingHint: '',
        citations: [],
      });
    }

    for (const tbl of tpl.tables) {
      const rows = vals.tables[tbl.key] || [];
      const tableText = [
        tbl.columns.join(' | '),
        ...rows.map((r) => tbl.columns.map((_, ci) => r[ci] ?? '').join(' | ')),
      ].join('\n');
      serializedSections.push({
        sectionId: `${tpl.id}-tbl-${tbl.key}`,
        order: order++,
        title: tbl.title || `Bảng dữ liệu (${tbl.columns.length} cột)`,
        content: tableText,
        status: 'filled',
        missingHint: '',
        citations: [],
      });
    }

    if (serializedSections.length === 0) {
      serializedSections.push({
        sectionId: `${tpl.id}-base`,
        order: 1,
        title: tpl.title,
        content: tpl.description,
        status: 'filled',
        missingHint: '',
        citations: [],
      });
    }

    await saveAutofillDocument({
      actor: user,
      title: effectiveTitle,
      templateId: tpl.id,
      templateName: tpl.title,
      sourceType,
      sourceFileName,
      sourceFiles: labels,
      sourceExcerpt: userFullPrompt || tpl.description,
      modelUsed: selectedModel || 'gemini-3.5-flash-lite',
      processingMs: 120,
      tokenCount: 380,
      sections: serializedSections,
    });
    await onRefreshDocuments();
    setNotice(`Đã lưu biểu mẫu "${effectiveTitle}" vào Quản lý Đề cương!`);
  };

  const handleApplySuggestedTemplate = async (tmpl: SuggestedTemplate) => {
    setIsApplyingTemplate(true);
    setError('');
    setNotice('');
    const { combinedText, labels, sourceType, sourceFileName } = buildCombinedSourcePayload();
    const cleanDoc = cleanTechnicalPrefixes(docTitle.trim());
    const cleanTmpl = cleanTechnicalPrefixes(tmpl.name);
    const effectiveTitle = normalizeVietnameseText(cleanDoc || cleanTmpl);

    try {
      setProgressStep('reading');
      setProgressStep('calling_llm');
      const result = await requestAutofill({
        provider: selectedProvider,
        model: selectedModel,
        templateName: tmpl.name,
        sections: tmpl.sections.map((s) => ({
          id: s.id,
          order: s.order,
          title: s.title,
          promptGuide: s.promptGuide || '',
          isRequired: s.isRequired ?? true,
          suggestedMaxLength: s.suggestedMaxLength ?? 1000,
        })),
        sourceText: combinedText || tmpl.name,
      });

      setProgressStep('saving');
      const saved = await saveAutofillDocument({
        actor: user,
        title: effectiveTitle,
        templateId: tmpl.id,
        templateName: tmpl.name,
        sourceType,
        sourceFileName,
        sourceFiles: labels,
        sourceExcerpt: combinedText || tmpl.name,
        modelUsed: result.modelUsed,
        processingMs: result.processingMs,
        tokenCount: result.tokenCount,
        sections: result.sections,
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

      const coverExportDataUrl = docCover
        ? await prepareCoverDataUrlForExport(docCover)
        : undefined;
      // Tự động tải xuống đúng định dạng .docx hoặc .pdf đã chọn ở Bước 1
      const exportPayload = {
        title: effectiveTitle,
        templateName: tmpl.name,
        statusLabel: 'Bản nháp AI',
        versionLabel: `v${saved.versionNumber}`,
        style: tmpl.style,
        docType: tmpl.docType,
        domain: tmpl.domain,
        accentColor: tmpl.accentColor || getTemplateAccentHex(tmpl.domain, tmpl.style),
        organization: tmpl.issuingAgency || tmpl.domain,
        location: tmpl.placeDate?.includes(',') ? tmpl.placeDate.split(',')[0].trim() : 'TP. Hồ Chí Minh',
        dateLabel: tmpl.placeDate?.includes(',')
          ? tmpl.placeDate.split(',').slice(1).join(',').trim()
          : tmpl.placeDate || formatDateTime(new Date().toISOString()),
        signer: tmpl.signer || 'THỦ TRƯỞNG ĐƠN VỊ',
        updatedAtFormatted: formatDateTime(new Date().toISOString()),
        sourceFileName,
        sourceFiles: labels,
        coverImage: coverExportDataUrl
          ? {
              dataUrl: coverExportDataUrl,
              aspect: docCover?.aspect || 'a4',
              overlayOpacity: docCover?.overlayOpacity,
            }
          : undefined,
        sections: result.sections.map((s) => ({
          order: s.order,
          title: s.title,
          content: s.content,
          status: s.status,
          citations: s.citations,
        })),
      };

      if (selectedExportFormats.has('docx')) {
        try {
          await downloadDocumentExport('docx', exportPayload);
        } catch (exportErr) {
          console.error('Lỗi tải Word:', exportErr);
        }
      }

      if (selectedExportFormats.has('pdf')) {
        try {
          await downloadDocumentExport('pdf', exportPayload);
        } catch (exportErr) {
          console.error('Lỗi tải PDF:', exportErr);
        }
      }

      setShowSuggestTemplateModal(false);
      setZoomA4Template(null);
      setProgressStep('done');
      const formatsList = Array.from(selectedExportFormats).join(' & ');
      setNotice(
        `Đã tạo tài liệu thành công theo mẫu "${tmpl.name}" và tự động tải xuống (${formatsList.toUpperCase()})!`
      );
    } catch (err) {
      setProgressStep('idle');
      setError(extractFriendlyError(err));
    } finally {
      setIsApplyingTemplate(false);
      setProgressStep('idle');
    }
  };

  const openPreExportSubScreen = (
    tmpl: SuggestedTemplate,
    incomingSnapshot?: RenderedTemplateSnapshot
  ) => {
    const resolved = attachSchemaToTemplate(tmpl);
    const variantIdx = getTemplateLayoutIndex(resolved);
    const snap =
      incomingSnapshot ??
      buildRenderedTemplateSnapshot(resolved, {
        domain: resolved.domain,
        docType: resolved.docType,
        styleName: resolved.style,
        variantIndex: variantIdx,
        archetype: resolved.archetype,
        layoutVariant: resolved.layoutVariant,
        userPrompt: userFullPrompt,
      });

    setSelectedTemplate(resolved);
    setSelectedSnapshot(snap);
    setEditingTemplatePreExport(resolved);
    try {
      sessionStorage.setItem('docuflow_selected_template_v1', JSON.stringify(resolved));
      sessionStorage.setItem('docuflow_selected_snapshot_v1', JSON.stringify(snap));
    } catch {
      // ignore storage quota errors
    }

    // Khởi tạo 1:1 trực tiếp từ snapshot đang hiển thị trên thẻ Bước 2 — KHÔNG ghi đè bằng mẫu mặc định khác
    setPreExportTitle(snap.title);
    setPreExportSuperiorOrg(snap.superiorOrg);
    setPreExportDocNumber(snap.docNumber);
    setPreExportRecipient(snap.recipient);
    setPreExportOrgName(snap.orgName);
    setPreExportPlaceDate(snap.placeDate);
    setPreExportSigner(snap.signerTitle);

    const initialFields: Record<string, string> = {};
    for (const f of resolved.fields) {
      if (f.key === 'organization' || f.key === 'facility') {
        initialFields[f.key] = snap.orgName;
      } else if (
        f.key === 'docNumber' ||
        f.key === 'courseCode' ||
        f.key === 'patientCode' ||
        f.key === 'ticketCode' ||
        f.key === 'campaignCode' ||
        f.key === 'bookingCode' ||
        f.key === 'eventCode' ||
        f.key === 'programCode' ||
        f.key === 'employeeCode' ||
        f.key === 'zoneCode'
      ) {
        initialFields[f.key] = snap.docNumber;
      } else if (f.key === 'placeDate' || f.key === 'eventDate') {
        initialFields[f.key] = snap.placeDate;
      } else if (f.key === 'signerTitle') {
        initialFields[f.key] = snap.signerTitle;
      } else if (f.key === 'superiorOrg') {
        initialFields[f.key] = snap.superiorOrg;
      } else if (f.key === 'recipient') {
        initialFields[f.key] = snap.recipient;
      } else if (f.defaultValue !== undefined) {
        initialFields[f.key] = f.defaultValue;
      } else {
        initialFields[f.key] = '';
      }
    }
    for (const mr of snap.metaRows) {
      if (mr.key && !(mr.value || '').includes('...')) {
        initialFields[mr.key] = mr.value;
      }
    }
    setEditorFieldValues(initialFields);
    setEditorTableHeaders([...snap.tableHeaders]);
    setEditorTableRows(snap.tableRows.map((row) => [...row]));

    const placePart = snap.placeDate.includes(',')
      ? snap.placeDate.split(',')[0].trim()
      : 'TP. HỒ CHÍ MINH';
    setStampConfig({
      ...DEFAULT_STAMP_CONFIG,
      enabled: true,
      opacity: 0.85,
      inkColor: '#c81e1e',
      rotationDeg: -8,
      outerTopText: snap.superiorOrg || 'CƠ QUAN CHỦ QUẢN',
      outerBottomText: placePart.toUpperCase(),
      centerText: snap.orgName,
      signerFullName: '',
    });

    setPreExportFormats(new Set(selectedExportFormats.size > 0 ? selectedExportFormats : ['docx']));
    setPreExportSections(snap.sections.map((s, idx) => ({ ...s, order: idx + 1 })));
    setPreExportDraftError('');

    // TUYỆT ĐỐI KHÔNG tự chạy AI ghi đè bố cục lúc mới mở màn hình chỉnh sửa!
    // Chỉ chạy khi người dùng chủ động bấm nút "AI viết lại theo yêu cầu".
    setShowSuggestTemplateModal(false);
    setPreExportSubScreenOpen(true);
  };

  const runPreExportAiDraft = async (
    targetTmpl?: SuggestedTemplate | null,
    targetSections?: Array<{ id: string; order: number; title: string; content: string }>,
    explicitUserReq?: string
  ) => {
    const tmpl = targetTmpl ?? editingTemplatePreExport;
    const secs = targetSections ?? preExportSections;
    if (!tmpl || secs.length === 0) return;

    const { combinedText } = buildCombinedSourcePayload();
    const userReq =
      explicitUserReq?.trim() ||
      cleanTechnicalPrefixes(combinedText.trim() || docTitle.trim() || preExportTitle.trim());
    if (userReq.length < 3) {
      setPreExportDraftError('Chưa có mô tả yêu cầu từ bước trước để AI biên soạn.');
      return;
    }

    if (preExportDraftAbortRef.current) {
      preExportDraftAbortRef.current.abort();
    }
    const controller = new AbortController();
    preExportDraftAbortRef.current = controller;

    setPreExportDrafting(true);
    setPreExportDraftError('');
    try {
      const result = await draftPreExportTemplate(
        {
          userRequest: userReq,
          templateName: cleanTechnicalPrefixes(tmpl.name),
          templateStyle: tmpl.style || '',
          templateDomain: tmpl.domain || '',
          templateDocType: tmpl.docType || '',
          sections: secs.map((s) => ({ id: s.id, heading: s.title })),
        },
        20000,
        controller.signal
      );

      if (controller.signal.aborted) return;

      if (result.title) setPreExportTitle(result.title.normalize('NFC'));
      if (result.organization) {
        setPreExportOrgName(result.organization.normalize('NFC'));
        setStampConfig((prev) => ({
          ...prev,
          centerText: result.organization.normalize('NFC'),
        }));
      }
      if (result.parentOrg !== undefined) {
        setPreExportSuperiorOrg(result.parentOrg.normalize('NFC'));
        if (result.parentOrg.trim()) {
          setStampConfig((prev) => ({
            ...prev,
            outerTopText: result.parentOrg.normalize('NFC'),
          }));
        }
      }
      if (result.locationDate) {
        setPreExportPlaceDate(result.locationDate.normalize('NFC'));
        const placePart = result.locationDate.includes(',')
          ? result.locationDate.split(',')[0].trim()
          : '';
        if (placePart && !placePart.includes('[')) {
          setStampConfig((prev) => ({
            ...prev,
            outerBottomText: placePart.toUpperCase(),
          }));
        }
      }
      if (result.recipient !== undefined) {
        setPreExportRecipient(result.recipient.normalize('NFC'));
      }
      if (result.signerTitle) {
        setPreExportSigner(result.signerTitle.normalize('NFC'));
      }
      setEditorFieldValues((prev) => ({
        ...prev,
        ...(result.organization
          ? { organization: result.organization.normalize('NFC'), facility: result.organization.normalize('NFC') }
          : {}),
        ...(result.parentOrg !== undefined ? { superiorOrg: result.parentOrg.normalize('NFC') } : {}),
        ...(result.locationDate ? { placeDate: result.locationDate.normalize('NFC'), eventDate: result.locationDate.normalize('NFC') } : {}),
        ...(result.recipient !== undefined ? { recipient: result.recipient.normalize('NFC') } : {}),
        ...(result.signerTitle ? { signerTitle: result.signerTitle.normalize('NFC') } : {}),
      }));

      if (Array.isArray(result.sections) && result.sections.length > 0) {
        // Giữ nguyên số mục, id, tiêu đề mục, tên cột bảng và layoutVariant — chỉ cập nhật chữ bên trong từng ô
        setPreExportSections(
          secs.map((existingSec, idx) => ({
            id: existingSec.id,
            order: idx + 1,
            title: existingSec.title,
            content: (result.sections[idx]?.body || existingSec.content).normalize('NFC'),
          }))
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể biên soạn nội dung tự động lúc này.';
      setPreExportDraftError(msg);
    } finally {
      if (preExportDraftAbortRef.current === controller) {
        preExportDraftAbortRef.current = null;
        setPreExportDrafting(false);
      }
    }
  };

  const handleBackToStep2 = () => {
    if (preExportDraftAbortRef.current) {
      preExportDraftAbortRef.current.abort();
      preExportDraftAbortRef.current = null;
    }
    setPreExportDrafting(false);
    setPreExportDraftError('');
    preExportAutoDraftedKeyRef.current = '';
    setPreExportSubScreenOpen(false);
    setShowSuggestTemplateModal(true);
  };

  const handleMoveSectionUp = (idx: number) => {
    if (idx <= 0) return;
    setPreExportSections((prev) => {
      const next = [...prev];
      const temp = next[idx - 1];
      next[idx - 1] = next[idx];
      next[idx] = temp;
      return next.map((s, i) => ({ ...s, order: i + 1 }));
    });
  };

  const handleMoveSectionDown = (idx: number) => {
    setPreExportSections((prev) => {
      if (idx >= prev.length - 1) return prev;
      const next = [...prev];
      const temp = next[idx + 1];
      next[idx + 1] = next[idx];
      next[idx] = temp;
      return next.map((s, i) => ({ ...s, order: i + 1 }));
    });
  };

  const handleDeleteSection = (idx: number) => {
    setPreExportSections((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((_, i) => i !== idx);
      return next.map((s, i) => ({ ...s, order: i + 1 }));
    });
  };

  const handleAddSection = () => {
    setPreExportSections((prev) => [
      ...prev,
      {
        id: `sec-${Date.now()}`,
        order: prev.length + 1,
        title: `Mục ${prev.length + 1}. Nội dung bổ sung`,
        content: 'Nội dung chi tiết cho mục bổ sung mới.',
      },
    ]);
  };

  const handleUpdateSectionTitle = (idx: number, title: string) => {
    setPreExportSections((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], title: title.normalize('NFC') };
      return next;
    });
  };

  const handleUpdateSectionContent = (idx: number, content: string) => {
    setPreExportSections((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], content: content.normalize('NFC') };
      return next;
    });
  };

  const handleSavePreExportToWorkspace = async () => {
    if (!editingTemplatePreExport) return;
    setIsSavingPreExport(true);
    setError('');
    try {
      const { labels, sourceType, sourceFileName } = buildCombinedSourcePayload();
      const effectiveTitle = preExportTitle.trim() || editingTemplatePreExport.name;
      const saved = await saveAutofillDocument({
        actor: user,
        title: effectiveTitle,
        templateId: editingTemplatePreExport.id,
        templateName: editingTemplatePreExport.name,
        sourceType,
        sourceFileName,
        sourceFiles: labels,
        sourceExcerpt:
          rawText.trim() || preExportSections.map((s) => `${s.title}: ${s.content}`).join('\n'),
        modelUsed: selectedModel || 'gemini-3.5-flash-lite',
        processingMs: 120,
        tokenCount: 450,
        sections: preExportSections.map((s, idx) => ({
          sectionId: s.id || `sec-${idx + 1}`,
          order: idx + 1,
          title: s.title,
          content: s.content,
          status: 'filled' as const,
          missingHint: '',
          citations: [],
        })),
      });

      if (docCover) {
        await setDocumentCover(
          `doc:${saved.documentId}`,
          {
            coverId: docCover.coverId,
            aspect: docCover.aspect,
            position: docCover.position,
            overlayOpacity: docCover.overlayOpacity,
            updatedAt: new Date().toISOString(),
          },
          saved.versionNumber
        );
      }

      await onRefreshDocuments();
      setNotice(`Đã lưu thành công đề cương "${effectiveTitle}" vào Quản lý Đề cương!`);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setIsSavingPreExport(false);
    }
  };

  const handleExportMainDocumentFromPreExport = async () => {
    if (!editingTemplatePreExport) return;
    setIsExportingPreExport(true);
    setError('');
    try {
      const effectiveTitle = preExportTitle.trim() || editingTemplatePreExport.name;
      const { labels, sourceFileName } = buildCombinedSourcePayload();
      const resolvedAccent =
        editingTemplatePreExport.accentColor ||
        getTemplateAccentHex(editingTemplatePreExport.domain, editingTemplatePreExport.style);
      const coverExportDataUrl = docCover
        ? await prepareCoverDataUrlForExport(docCover)
        : undefined;
      const stampImageDataUrl =
        stampConfig.enabled ? await renderStampToPngDataUrl(stampConfig) : undefined;

      const activeTmpl = selectedTemplate || attachSchemaToTemplate(editingTemplatePreExport);
      const docxSections: Array<{ order: number; title: string; content: string; status: 'filled' }> = [];
      let nextOrder = 1;

      const fieldSummaryLines = activeTmpl.fields
        .map((f) => {
          const val = (editorFieldValues[f.key] || '').trim();
          return val ? `- ${f.label}: ${val}` : '';
        })
        .filter(Boolean);
      if (fieldSummaryLines.length > 0) {
        docxSections.push({
          order: nextOrder++,
          title: `Thông tin biểu mẫu (${activeTmpl.domain || activeTmpl.schemaType})`,
          content: fieldSummaryLines.join('\n'),
          status: 'filled',
        });
      }

      const exportCols = editorTableHeaders.length > 0 ? editorTableHeaders : activeTmpl.tableColumns;
      if (editorTableRows.length > 0 && exportCols.length > 0) {
        const headerLine = exportCols.join(' | ');
        const rowLines = editorTableRows.map((row) =>
          exportCols.map((_, idx) => (row[idx] ?? '').trim()).join(' | ')
        );
        const totalLines: string[] = [];
        if (activeTmpl.hasTotalCalc) {
          const vatRate = Number.parseFloat(editorFieldValues.vatRate || '8') || 8;
          const subtotal = editorTableRows.reduce((acc, r) => {
            const qty = parseNumericValue(r[3]);
            const price = parseNumericValue(r[4]);
            const explicit = parseNumericValue(r[5]);
            return acc + (qty > 0 && price > 0 ? qty * price : explicit);
          }, 0);
          const vat = (subtotal * vatRate) / 100;
          totalLines.push(
            `Cộng tiền hàng: ${formatVnd(subtotal)} đ | VAT (${vatRate}%): ${formatVnd(vat)} đ | Tổng cộng: ${formatVnd(subtotal + vat)} đ`
          );
        }
        docxSections.push({
          order: nextOrder++,
          title: activeTmpl.tableTitle || 'Bảng dữ liệu nghiệp vụ',
          content: [headerLine, ...rowLines, ...totalLines].join('\n'),
          status: 'filled',
        });
      }

      for (const s of preExportSections) {
        docxSections.push({
          order: nextOrder++,
          title: s.title,
          content: s.content,
          status: 'filled',
        });
      }

      const exportPayload = {
        title: effectiveTitle,
        templateName: activeTmpl.name,
        statusLabel: 'Bản chính thức',
        versionLabel: 'v1.0',
        style: activeTmpl.style,
        docType: activeTmpl.docType,
        domain: activeTmpl.domain,
        accentColor: resolvedAccent,
        organization: editorFieldValues.organization || editorFieldValues.facility || preExportOrgName,
        superiorOrg: (editorFieldValues.superiorOrg ?? preExportSuperiorOrg).trim() || undefined,
        docNumber: (editorFieldValues.docNumber ?? preExportDocNumber).trim() || undefined,
        recipientLine: (editorFieldValues.recipient ?? preExportRecipient).trim() || undefined,
        location: preExportPlaceDate.includes(',')
          ? preExportPlaceDate.split(',')[0].trim()
          : 'TP. Hồ Chí Minh',
        dateLabel: preExportPlaceDate.includes(',')
          ? preExportPlaceDate.split(',').slice(1).join(',').trim()
          : preExportPlaceDate,
        signer: editorFieldValues.signerTitle || preExportSigner,
        signerFullName: stampConfig.signerFullName.trim() || undefined,
        stampImageDataUrl,
        stampOffsetX: stampConfig.offsetX,
        signatureImageDataUrl: stampConfig.customSignatureDataUrl || undefined,
        updatedAtFormatted: formatDateTime(new Date().toISOString()),
        sourceFileName,
        sourceFiles: labels,
        coverImage: coverExportDataUrl
          ? {
              dataUrl: coverExportDataUrl,
              aspect: docCover?.aspect || 'a4',
              overlayOpacity: docCover?.overlayOpacity,
            }
          : undefined,
        sections: docxSections,
      };

      if (preExportFormats.has('docx')) {
        await downloadDocumentExport('docx', exportPayload);
      }

      if (preExportFormats.has('pdf')) {
        let pdfHandled = false;
        let pdfCloneHost: HTMLDivElement | null = null;
        if (a4ExportSheetRef.current) {
          try {
            const normalizeCssColor = (() => {
              const c = document.createElement('canvas');
              c.width = 1;
              c.height = 1;
              const ctx = c.getContext('2d');
              return (val: string): string => {
                if (!val || (!val.includes('oklch') && !val.includes('oklab') && !val.includes('color-mix'))) {
                  return val;
                }
                if (!ctx) return val;
                try {
                  ctx.clearRect(0, 0, 1, 1);
                  ctx.fillStyle = '#000000';
                  ctx.fillStyle = val;
                  const resolved = ctx.fillStyle;
                  if (typeof resolved === 'string' && !resolved.includes('oklch') && !resolved.includes('oklab')) {
                    return resolved;
                  }
                  ctx.fillRect(0, 0, 1, 1);
                  const d = ctx.getImageData(0, 0, 1, 1).data;
                  return `rgba(${d[0]}, ${d[1]}, ${d[2]}, ${(d[3] / 255).toFixed(3)})`;
                } catch {
                  return 'rgb(15, 23, 42)';
                }
              };
            })();

            const colorProps = [
              'color',
              'background-color',
              'border-top-color',
              'border-right-color',
              'border-bottom-color',
              'border-left-color',
              'outline-color',
              'text-decoration-color',
              'fill',
              'stroke',
            ];

            // 1. Create a clean off-screen A4 DOM clone (794px x 1123px, padding 48px 56px)
            const A4_WIDTH_PX = 794;
            const A4_HEIGHT_PX = 1123;
            pdfCloneHost = document.createElement('div');
            pdfCloneHost.setAttribute('data-pdf-clone-host', 'true');
            pdfCloneHost.style.cssText = [
              'position: fixed',
              'left: -10000px',
              'top: 0',
              `width: ${A4_WIDTH_PX}px`,
              `min-height: ${A4_HEIGHT_PX}px`,
              'padding: 48px 56px',
              'box-sizing: border-box',
              'overflow: visible',
              'background-color: #ffffff',
              'color: #111111',
              'transform: none',
              'box-shadow: none',
              'border: none',
              'border-radius: 0',
              'z-index: -1',
            ].join(';');

            const clonedSheet = a4ExportSheetRef.current.cloneNode(true) as HTMLElement;
            clonedSheet.style.width = '100%';
            clonedSheet.style.maxWidth = 'none';
            clonedSheet.style.minHeight = `${A4_HEIGHT_PX - 96}px`;
            clonedSheet.style.margin = '0';
            clonedSheet.style.padding = '0';
            clonedSheet.style.boxSizing = 'border-box';
            clonedSheet.style.overflow = 'visible';
            clonedSheet.style.transform = 'none';
            clonedSheet.style.boxShadow = 'none';
            clonedSheet.style.borderRadius = '0';
            clonedSheet.style.backgroundColor = '#ffffff';
            clonedSheet.classList.remove('max-w-[420px]', 'shadow-2xl', 'rounded-sm', 'overflow-hidden');

            // Remove inner root wrapper double-padding & min-height constraints while preserving outer 48px 56px padding
            const rootCanvasWrap = clonedSheet.firstElementChild as HTMLElement | null;
            if (rootCanvasWrap) {
              rootCanvasWrap.style.width = '100%';
              rootCanvasWrap.style.maxWidth = 'none';
              rootCanvasWrap.style.height = 'auto';
              rootCanvasWrap.style.minHeight = `${A4_HEIGHT_PX - 96}px`;
              rootCanvasWrap.style.aspectRatio = 'auto';
              rootCanvasWrap.style.overflow = 'visible';
              rootCanvasWrap.style.transform = 'none';
              rootCanvasWrap.style.boxShadow = 'none';
              rootCanvasWrap.style.borderRadius = '0';
              const innerSheet = rootCanvasWrap.firstElementChild as HTMLElement | null;
              if (innerSheet) {
                innerSheet.style.width = '100%';
                innerSheet.style.minHeight = `${A4_HEIGHT_PX - 96}px`;
                innerSheet.style.padding = '0';
                innerSheet.style.overflow = 'visible';
                innerSheet.style.transform = 'none';
              }
            }

            // Record original inline font sizes before scaling for clean single-page auto-fit
            const allNodes = [clonedSheet, ...Array.from(clonedSheet.querySelectorAll<HTMLElement>('*'))];
            const originalFontSizes = new Map<HTMLElement, number>();
            for (const el of allNodes) {
              const tagLower = el.tagName.toLowerCase();
              const isInsideSvg = tagLower === 'svg' || Boolean(el.closest('svg'));
              // Strip scale transforms on layout wrappers while preserving SVG stamp rotation
              if (!isInsideSvg && (el.style.transform || el.className?.toString().includes('scale'))) {
                el.style.transform = 'none';
              }
              if (!isInsideSvg) {
                el.style.textDecoration = 'none';
              }
              if (el.classList.contains('truncate') || el.classList.contains('line-clamp-1') || el.classList.contains('line-clamp-2')) {
                el.classList.remove('truncate', 'line-clamp-1', 'line-clamp-2');
                el.style.whiteSpace = 'normal';
                el.style.overflow = 'visible';
                el.style.textOverflow = 'clip';
                el.style.setProperty('-webkit-line-clamp', 'unset');
              }
              if (!isInsideSvg && el.style.overflow === 'hidden') {
                el.style.overflow = 'visible';
              }
              const inlineFs = parseFloat(el.style.fontSize);
              if (!Number.isNaN(inlineFs) && inlineFs > 0 && el.style.fontSize.endsWith('px')) {
                originalFontSizes.set(el, inlineFs);
              }
            }

            // Normalize header lines (line-height: 1.5, padding 4px 0, italic right padding 6px)
            clonedSheet.querySelectorAll<HTMLElement>('[data-pdf-header-line="true"]').forEach((el) => {
              el.style.lineHeight = '1.5';
              el.style.paddingTop = '4px';
              el.style.paddingBottom = '4px';
              el.style.overflow = 'visible';
              el.style.textDecoration = 'none';
            });
            clonedSheet.querySelectorAll<HTMLElement>('[data-pdf-italic-right="true"]').forEach((el) => {
              el.style.paddingRight = '6px';
              el.style.lineHeight = '1.5';
              el.style.paddingTop = '4px';
              el.style.paddingBottom = '4px';
              el.style.overflow = 'visible';
            });

            // Normalize tables: border-collapse: separate with explicit cell borders & vertical-align middle
            clonedSheet.querySelectorAll<HTMLTableElement>('table').forEach((table) => {
              table.style.setProperty('border-collapse', 'separate', 'important');
              table.style.setProperty('border-spacing', '0', 'important');
              table.style.setProperty('width', '100%', 'important');
              table.style.setProperty('border', 'none', 'important');
              table.style.setProperty('table-layout', 'auto', 'important');

              const rows = Array.from(table.querySelectorAll<HTMLTableRowElement>('tr'));
              rows.forEach((tr, rowIdx) => {
                const cells = Array.from(tr.querySelectorAll<HTMLTableCellElement>('th, td'));
                cells.forEach((cell, colIdx) => {
                  const isFirstRow = rowIdx === 0;
                  const isFirstCol = colIdx === 0;
                  cell.style.setProperty('border-top', isFirstRow ? '1px solid #222222' : 'none', 'important');
                  cell.style.setProperty('border-right', '1px solid #222222', 'important');
                  cell.style.setProperty('border-bottom', '1px solid #222222', 'important');
                  cell.style.setProperty('border-left', isFirstCol ? '1px solid #222222' : 'none', 'important');
                  cell.style.setProperty('vertical-align', 'middle', 'important');
                  cell.style.setProperty('line-height', '1.45', 'important');
                  cell.style.setProperty('padding', '8px 10px', 'important');
                  cell.style.setProperty('height', 'auto', 'important');
                  cell.style.setProperty('max-width', 'none', 'important');
                  cell.style.setProperty('overflow', 'visible', 'important');
                  cell.style.setProperty('white-space', 'normal', 'important');
                });
              });
            });

            // Protect footer block (Nơi nhận + Thủ trưởng đơn vị + red circular seal + signer name)
            clonedSheet.querySelectorAll<HTMLElement>('[data-pdf-footer="true"]').forEach((footer) => {
              footer.style.setProperty('break-inside', 'avoid', 'important');
              footer.style.setProperty('page-break-inside', 'avoid', 'important');
              footer.style.setProperty('padding-bottom', '24px', 'important');
              footer.style.setProperty('overflow', 'visible', 'important');
            });

            pdfCloneHost.appendChild(clonedSheet);
            document.body.appendChild(pdfCloneHost);

            // Wait for fonts to settle before measuring & stepping font sizes
            if (document.fonts && document.fonts.ready) {
              await document.fonts.ready;
            }

            // Gently scale base font size from 13.5px -> 12px -> 11.5px and tighten spacing to fit strictly on 1 A4 page
            const applyFontScale = (targetBodyPx: number, tightenFactor: number) => {
              const scaleRatio = targetBodyPx / 9.3;
              originalFontSizes.forEach((basePx, el) => {
                el.style.fontSize = `${(basePx * scaleRatio).toFixed(2)}px`;
              });
              if (tightenFactor < 1) {
                clonedSheet.querySelectorAll<HTMLTableCellElement>('th, td').forEach((cell) => {
                  const padY = Math.max(4, Math.round(8 * tightenFactor));
                  const padX = Math.max(6, Math.round(10 * tightenFactor));
                  cell.style.setProperty('padding', `${padY}px ${padX}px`, 'important');
                  cell.style.setProperty('line-height', String(Math.max(1.3, 1.45 * tightenFactor)), 'important');
                });
                clonedSheet.querySelectorAll<HTMLElement>('p').forEach((p) => {
                  p.style.marginBottom = `${Math.max(2, Math.round(5 * tightenFactor))}px`;
                  p.style.lineHeight = String(Math.max(1.32, 1.45 * tightenFactor));
                });
                clonedSheet.querySelectorAll<HTMLElement>('[data-pdf-footer="true"]').forEach((footer) => {
                  footer.style.marginTop = `${Math.max(8, Math.round(16 * tightenFactor))}px`;
                });
              }
            };

            const fitCandidates: Array<[number, number]> = [
              [13.5, 1.0],
              [12.75, 0.92],
              [12.0, 0.85],
              [11.5, 0.78],
              [11.0, 0.7],
              [10.4, 0.62],
            ];
            for (const [bodyPx, tighten] of fitCandidates) {
              applyFontScale(bodyPx, tighten);
              if (pdfCloneHost.scrollHeight <= A4_HEIGHT_PX) {
                break;
              }
            }

            // Capture exact clean A4 height (at least 1123px)
            const captureHeight = Math.max(A4_HEIGHT_PX, Math.ceil(pdfCloneHost.scrollHeight));
            pdfCloneHost.style.height = `${captureHeight}px`;

            const canvas = await html2canvas(pdfCloneHost, {
              width: A4_WIDTH_PX,
              height: captureHeight,
              windowWidth: A4_WIDTH_PX,
              scrollX: 0,
              scrollY: 0,
              scale: 2,
              useCORS: true,
              logging: false,
              backgroundColor: '#ffffff',
              onclone: (clonedDoc, clonedEl) => {
                // Convert Tailwind v4 oklch/oklab/color-mix styles to standard rgb/rgba so html2canvas renders cleanly
                const win = clonedDoc.defaultView;
                if (!win) return;
                const all = [clonedEl, ...Array.from(clonedEl.querySelectorAll<HTMLElement>('*'))];
                for (const node of all) {
                  const cs = win.getComputedStyle(node);
                  for (const prop of colorProps) {
                    const v = cs.getPropertyValue(prop);
                    if (v && (v.includes('oklch') || v.includes('oklab') || v.includes('color-mix'))) {
                      node.style.setProperty(prop, normalizeCssColor(v), 'important');
                    }
                  }
                  const bgImg = cs.getPropertyValue('background-image');
                  if (bgImg && (bgImg.includes('oklch') || bgImg.includes('oklab') || bgImg.includes('color-mix'))) {
                    node.style.setProperty('background-image', 'none', 'important');
                    if (!cs.getPropertyValue('background-color') || cs.getPropertyValue('background-color') === 'rgba(0, 0, 0, 0)') {
                      node.style.setProperty('background-color', resolvedAccent, 'important');
                    }
                  }
                  const boxShadow = cs.getPropertyValue('box-shadow');
                  if (boxShadow && (boxShadow.includes('oklch') || boxShadow.includes('oklab') || boxShadow.includes('color-mix'))) {
                    node.style.setProperty('box-shadow', 'none', 'important');
                  }
                }
                // Strip oklch rules inside cloned stylesheets so html2canvas parser never throws
                Array.from(clonedDoc.querySelectorAll('style')).forEach((styleTag) => {
                  const text = styleTag.textContent || '';
                  if (text.includes('oklch(') || text.includes('oklab(')) {
                    styleTag.textContent = text
                      .replace(/oklch\([^)]*\)/g, 'rgb(15, 23, 42)')
                      .replace(/oklab\([^)]*\)/g, 'rgb(15, 23, 42)');
                  }
                });
              },
            });

            // 2. Fit strictly onto 1 single A4 page (never slice the red circular seal onto page 2)
            const imgData = canvas.toDataURL('image/jpeg', 0.96);
            const pdf = new jsPDF({
              orientation: 'portrait',
              unit: 'mm',
              format: 'a4',
            });
            const pageW = pdf.internal.pageSize.getWidth();
            const pageH = pdf.internal.pageSize.getHeight();
            let drawW = pageW;
            let drawH = (canvas.height * drawW) / canvas.width;
            if (drawH > pageH) {
              drawH = pageH;
              drawW = (canvas.width * drawH) / canvas.height;
            }
            const posX = (pageW - drawW) / 2;
            const posY = 0;
            pdf.addImage(imgData, 'JPEG', posX, posY, drawW, drawH);

            const cleanFilename = (effectiveTitle || 'SyllabusAI_VanBan')
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .replace(/[^a-zA-Z0-9_\-\s]/g, '')
              .trim()
              .replace(/\s+/g, '_');
            pdf.save(`${cleanFilename || 'SyllabusAI_VanBan'}.pdf`);
            pdfHandled = true;
          } catch (canvasErr) {
            console.warn('html2canvas client export fallback to server PDF:', canvasErr);
          } finally {
            if (pdfCloneHost && pdfCloneHost.parentNode) {
              pdfCloneHost.parentNode.removeChild(pdfCloneHost);
            }
          }
        }
        if (!pdfHandled) {
          await downloadDocumentExport('pdf', exportPayload);
        }
      }

      await handleSavePreExportToWorkspace();

      const formatsText = Array.from(preExportFormats).join(' & ').toUpperCase();
      setNotice(
        `Đã xuất bản chính thành công định dạng ${formatsText} cho tài liệu "${effectiveTitle}"!`
      );
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setIsExportingPreExport(false);
    }
  };

  const handleAutofill = async () => {
    if (!activeDoc && !selectedTemplateId) {
      handleStartCreationFlow();
      return;
    }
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

    // Không tự động chạy handleAutofill() 6 mục cũ hay nhảy sang v1 khi người dùng tạo tài liệu mới.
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
          <button
            type="button"
            onClick={startNewDocument}
            className="inline-flex items-center gap-2 rounded-md bg-[#0F2942] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A5C] whitespace-nowrap"
          >
            <FilePlus2 className="h-4 w-4" />
            Tạo đề cương mới
          </button>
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
                  disabled={Boolean(activeDoc) && !canEdit}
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
          <button
            type="button"
            onClick={() => {
              setMode('list');
              setActiveDoc(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40 whitespace-nowrap"
            title="Hủy bản nháp và quay về danh sách"
          >
            <X className="h-3.5 w-3.5" />
            Hủy bản nháp
          </button>
          {activeDoc && canEdit && (
            <button
              type="button"
              onClick={() => setDeleteTarget(activeDoc)}
              className="inline-flex items-center gap-1.5 rounded-md border border-rose-400/40 bg-rose-500/12 px-3 py-1.5 text-xs font-semibold text-rose-900 dark:text-rose-200 hover:bg-rose-500/20 whitespace-nowrap"
              title="Xóa đề cương này khỏi hệ thống"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa đề cương
            </button>
          )}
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
            setNotice('Đã mở biểu mẫu để bạn xem hoặc tạo mới.');
          }}
        />
      ) : loadingDoc ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 h-96 animate-pulse rounded-lg bg-slate-200/70" />
          <div className="lg:col-span-7 h-96 animate-pulse rounded-lg bg-slate-200/70" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(440px,48%)_52%] items-start">
          {/* LEFT COLUMN: Multi-source Input OR Interactive Citation Grounding Viewer */}
          <div className="min-w-0 lg:sticky lg:top-20 space-y-4 rounded-xl border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 p-5">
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
                  modeLabel={activeDoc ? `Đề cương đang mở · ${activeDoc.title}` : 'Tạo mới từ đầu'}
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
                  hasOpenDocument={Boolean(activeDoc && sections.length > 0)}
                  externalDraftPrompt={orbPrefillIntent}
                  catalogCandidatesProvider={buildConsultCandidates}
                  resolveTemplateMeta={resolveStandardTemplateMeta}
                  onConsultationResult={(payload) => {
                    setConsultationState(payload);
                    setConsultTurnCount((c) => c + 1);
                    setConsultHistoryPrompts((prev) => [...prev.slice(-7), payload.prompt]);
                    setCollectedFacts((prev) => {
                      const next = { ...prev };
                      const incoming = payload.collectedFacts;
                      if (incoming?.purpose?.trim()) next.purpose = incoming.purpose.trim();
                      else if (!next.purpose.trim() && payload.prompt.trim()) {
                        next.purpose = payload.prompt.trim();
                      }
                      if (incoming?.organization?.trim()) {
                        next.organization = incoming.organization.trim();
                      }
                      if (incoming?.audience?.trim()) next.audience = incoming.audience.trim();
                      if (incoming?.timeframe?.trim()) next.timeframe = incoming.timeframe.trim();
                      if (incoming?.location?.trim()) next.location = incoming.location.trim();
                      if (incoming?.requirements?.trim()) {
                        next.requirements = incoming.requirements.trim();
                      }
                      return next;
                    });
                    setSourcePrompt(payload.prompt);
                    setRawText((prev) =>
                      prev.trim() ? `${prev.trim()}\n${payload.prompt}` : payload.prompt
                    );
                    setQuickDraftTemplate(null);
                    setQuickDraftValues(null);
                    setQuickDraftError('');
                    setQuickExportMenuOpen(false);
                  }}
                  onAiAutoDraft={(tplId, promptText) => {
                    void handleAiAutoDraft(tplId, promptText);
                  }}
                  onOpenManualPicker={(suggestedDomain, promptText) => {
                    handleOpenManualPicker(suggestedDomain, promptText);
                  }}
                  onRequestCreateDocument={(promptText) => {
                    handleOpenManualPicker(undefined, promptText);
                  }}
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

                    if (payload.autoRunUpdate && activeDoc && sections.length > 0 && incomingReplacements.length > 0) {
                      setPendingScratchAutoRun(true);
                      setNotice('Đã áp dụng thay đổi trên tài liệu đang mở và đang lưu phiên bản mới...');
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

                {!activeProviderMeta.configured && (
                  <div className="rounded-md border border-amber-300/70 dark:border-amber-400/35 bg-amber-50/88 dark:bg-amber-950/55 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                    {activeProviderMeta.note}
                  </div>
                )}

                {/* Combined Pasted Text */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Nội dung mô tả yêu cầu / Văn bản nguồn
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Nhập tự do mô tả yêu cầu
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
                    placeholder="Ví dụ: tạo 1 cái biên bản về việc hiến tạng của người dân VN, gồm thông tin người hiến, người làm chứng, nguyện vọng tự nguyện và cam kết y tế..."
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
                    onClick={() => {
                      if (activeDoc) {
                        void handleAutofill();
                      } else {
                        handleStartCreationFlow();
                      }
                    }}
                    disabled={isProcessing || uploading || isApplyingTemplate}
                    className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0F2942] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#163A5C] disabled:opacity-60 shadow"
                  >
                    {isProcessing || isApplyingTemplate ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {isProcessing || isApplyingTemplate
                      ? 'Đang xử lý...'
                      : activeDoc
                        ? 'Chạy lại Điền tự động (tạo phiên bản mới)'
                        : 'Tạo tài liệu theo mẫu đề xuất AI'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Structure Mismatch Alert + Cover Preview + Fixed/Original Sections */}
          <div className="min-w-0 space-y-4">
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
              (() => {
                const hasChatted = consultTurnCount > 0 && Boolean(consultationState);
                const recommendedTemplates: StandardFormTemplate[] = hasChatted
                  ? (consultationState?.suggestedTemplateIds || [])
                      .map((id) => getUnifiedTemplateById(id) || UNIFIED_TEMPLATES.find((t) => t.id === id))
                      .filter((t): t is StandardFormTemplate => Boolean(t))
                      .slice(0, 3)
                  : [];

                const renderDomainQuickGrid = (compactToggle = false) => (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                        Gợi ý nhanh theo lĩnh vực (bấm để nạp vào trợ lý AI)
                      </h3>
                      {compactToggle && (
                        <button
                          type="button"
                          onClick={() => setShowDomainGridDuringChat((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-900/12 dark:border-white/15 bg-white/75 dark:bg-slate-900/60 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                        >
                          <span>{showDomainGridDuringChat ? 'Thu gọn 11 lĩnh vực' : 'Mở 11 lĩnh vực'}</span>
                          {showDomainGridDuringChat ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>
                      )}
                    </div>
                    {(!compactToggle || showDomainGridDuringChat) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {quickDomainCards.map((card) => {
                          const Icon = card.icon;
                          return (
                            <button
                              key={card.domain}
                              type="button"
                              onClick={() => {
                                setScratchOrbOpen(true);
                                setOrbPrefillIntent({ id: Date.now(), text: card.prompt });
                              }}
                              className="group text-left rounded-xl border border-slate-900/12 dark:border-white/14 bg-white/78 backdrop-blur-xl dark:bg-slate-950/50 p-3.5 transition-all hover:border-[#0F9D81]/60 hover:bg-white/95 dark:hover:bg-slate-900/75 flex flex-col justify-between gap-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${card.accent}`}>
                                  <Icon className="h-4 w-4" />
                                </div>
                                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#0F9D81] group-hover:translate-x-0.5 transition-all" />
                              </div>
                              <div>
                                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                                  {card.label}
                                </div>
                                <div className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400 line-clamp-1">
                                  {card.desc}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );

                const activeFactsCount = COLLECTED_FACT_SLOTS.filter(
                  (s) => Boolean((collectedFacts[s.key] || '').trim())
                ).length;

                const renderProfileWorkflowCard = () => (
                  <div className="rounded-xl border border-slate-900/12 dark:border-white/16 bg-white/82 backdrop-blur-xl dark:bg-slate-950/58 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/10 dark:border-white/12 pb-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="rounded-lg bg-[#0F9D81]/14 p-2 shrink-0">
                          <Sparkles className="h-4 w-4 text-[#0F9D81]" />
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                            Hồ sơ thông tin AI đang thu thập
                          </h2>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {hasChatted
                              ? `Đã trao đổi ${consultTurnCount} lượt · ${activeFactsCount}/${COLLECTED_FACT_SLOTS.length} nhóm dữ kiện`
                              : 'Luồng 3 bước: Trao đổi & tư vấn → Đề xuất mẫu phù hợp → Tự điền & mở chỉnh sửa'}
                          </p>
                        </div>
                      </div>
                      {hasChatted && (
                        <button
                          type="button"
                          onClick={() => {
                            setConsultationState(null);
                            setConsultTurnCount(0);
                            setConsultHistoryPrompts([]);
                            setCollectedFacts({
                              purpose: '',
                              organization: '',
                              audience: '',
                              timeframe: '',
                              location: '',
                              requirements: '',
                            });
                            setQuickDraftTemplate(null);
                            setQuickDraftValues(null);
                            setQuickDraftError('');
                            setQuickExportMenuOpen(false);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-900/12 dark:border-white/16 bg-white/70 dark:bg-slate-900/60 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Làm mới phiên</span>
                        </button>
                      )}
                    </div>

                    {/* Bước 1: Trao đổi & tư vấn + dữ kiện AI thu thập (sửa / xóa nhanh) */}
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#0F9D81] text-[11px] font-bold text-white shrink-0">
                          1
                        </span>
                        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100">
                          Bước 1 · Trao đổi &amp; tư vấn
                        </h3>
                      </div>

                      {!hasChatted ? (
                        <div className="rounded-lg border border-dashed border-slate-300 dark:border-white/15 bg-slate-50/75 dark:bg-slate-900/45 px-3.5 py-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          Chọn nhanh 1 trong 11 lĩnh vực phía trên hoặc nhắn/nói trực tiếp vào khung <strong>Trợ lý AI giọng nói &amp; soạn thảo</strong> bên trái. AI sẽ tư vấn, hỏi bổ sung thông tin và tự trích xuất dữ kiện vào đây.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {consultationState?.isHealthQuery && (
                            <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-50 dark:bg-amber-500/12 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                              <span>
                                <strong>An toàn Y tế:</strong> Tư vấn chỉ mang tính tham khảo chung — hệ thống tuyệt đối không tự chẩn đoán hay tự điền bảng thuốc/chỉ số.
                              </span>
                            </div>
                          )}

                          <div className="rounded-lg border border-slate-900/10 dark:border-white/10 bg-slate-50/85 dark:bg-slate-900/55 p-3 space-y-1.5">
                            <p className="text-xs font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                              {consultationState?.reply}
                            </p>
                            {consultationState && consultationState.bullets.length > 0 && (
                              <ul className="space-y-1 pl-4 list-disc text-[11.5px] leading-relaxed text-slate-700 dark:text-slate-300">
                                {consultationState.bullets.map((b, i) => (
                                  <li key={i}>{b}</li>
                                ))}
                              </ul>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {COLLECTED_FACT_SLOTS.map((slot) => {
                              const val = collectedFacts[slot.key];
                              return (
                                <div
                                  key={slot.key}
                                  className="rounded-lg border border-slate-900/10 dark:border-white/12 bg-white/85 dark:bg-slate-900/70 px-2.5 py-2 space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-1.5">
                                    <label
                                      htmlFor={`consult-fact-${slot.key}`}
                                      className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                                    >
                                      {slot.label}
                                    </label>
                                    {val.trim() && (
                                      <button
                                        type="button"
                                        title={`Xóa ${slot.label}`}
                                        onClick={() =>
                                          setCollectedFacts((prev) => ({ ...prev, [slot.key]: '' }))
                                        }
                                        className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-rose-600 dark:hover:bg-white/10 dark:hover:text-rose-300 transition-colors"
                                      >
                                        <X className="h-3 w-3" />
                                      </button>
                                    )}
                                  </div>
                                  <input
                                    id={`consult-fact-${slot.key}`}
                                    type="text"
                                    value={val}
                                    onChange={(e) =>
                                      setCollectedFacts((prev) => ({
                                        ...prev,
                                        [slot.key]: e.target.value.normalize('NFC'),
                                      }))
                                    }
                                    placeholder={slot.placeholder}
                                    className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Bước 2: Đề xuất mẫu phù hợp (chỉ hiện sau >= 1 lượt trao đổi với AI) */}
                    <div className="space-y-2.5 border-t border-slate-900/10 dark:border-white/12 pt-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold shrink-0 ${
                              hasChatted
                                ? 'bg-[#0F9D81] text-white'
                                : 'bg-slate-200 dark:bg-white/12 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            2
                          </span>
                          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100">
                            Bước 2 · Đề xuất mẫu phù hợp
                          </h3>
                        </div>
                        {hasChatted && (
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenManualPicker(
                                consultationState?.suggestedDomain,
                                consultationState?.prompt
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-slate-900/14 dark:border-white/18 bg-white/80 dark:bg-slate-900/60 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#0F9D81]/60 hover:text-[#0F9D81] transition-colors"
                          >
                            <LayoutGrid className="h-3 w-3" />
                            <span>Xem thêm mẫu khác trong kho</span>
                          </button>
                        )}
                      </div>

                      {!hasChatted ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400 pl-7">
                          Sau khi bạn trao đổi ít nhất 1 lượt với trợ lý AI, 2–3 biểu mẫu khớp nhất từ kho mẫu sẽ tự động xuất hiện tại đây.
                        </p>
                      ) : recommendedTemplates.length > 0 ? (
                        <div className="space-y-2">
                          {quickDraftError && (
                            <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-50 dark:bg-rose-500/12 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
                              <AlertTriangle className="h-4 w-4 shrink-0" />
                              <span>{quickDraftError}</span>
                            </div>
                          )}
                          <div className="grid grid-cols-1 gap-2">
                            {recommendedTemplates.map((tpl) => {
                              const isMedical = isMedicalTemplate(tpl);
                              const isBusy = autofillingTemplateId === tpl.id;
                              return (
                                <button
                                  key={tpl.id}
                                  type="button"
                                  disabled={isQuickDrafting}
                                  onClick={() => void handleAiAutoDraft(tpl.id, consultationState?.prompt)}
                                  className="group text-left rounded-xl border border-slate-900/12 dark:border-white/15 bg-white/90 dark:bg-slate-900/65 p-3 transition-all hover:border-[#0F9D81] hover:bg-[#0F9D81]/[0.05] dark:hover:bg-emerald-500/10 disabled:opacity-60 flex items-center justify-between gap-3"
                                >
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-[11px] font-bold text-[#0F9D81] dark:text-emerald-400">
                                        {getStandardTemplateBadgeCode(tpl)}
                                      </span>
                                      <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                                        {STANDARD_DOMAIN_SHORT_LABELS[tpl.domain] || tpl.domain}
                                      </span>
                                    </div>
                                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                                      {tpl.title}
                                    </div>
                                    {tpl.description && (
                                      <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                                        {tpl.description}
                                      </div>
                                    )}
                                  </div>
                                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0F9D81] px-3 py-1.5 text-[11px] font-semibold text-white group-hover:bg-[#0D8A72] transition-colors">
                                    {isBusy ? (
                                      <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        <span>Đang điền...</span>
                                      </>
                                    ) : isMedical ? (
                                      <>
                                        <Pencil className="h-3 w-3" />
                                        <span>Mở chỉnh sửa</span>
                                      </>
                                    ) : (
                                      <>
                                        <Sparkles className="h-3 w-3" />
                                        <span>Tự điền &amp; mở</span>
                                      </>
                                    )}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500 dark:text-slate-400 pl-7">
                          Chưa có mẫu gợi ý cụ thể. Bạn có thể mô tả rõ hơn với trợ lý AI hoặc bấm &ldquo;Xem thêm mẫu khác trong kho&rdquo;.
                        </div>
                      )}
                    </div>

                    {/* Bước 3: Tự điền & mở chỉnh sửa */}
                    <div className="space-y-1 border-t border-slate-900/10 dark:border-white/12 pt-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold shrink-0 ${
                            isQuickDrafting
                              ? 'bg-[#0F9D81] text-white'
                              : 'bg-slate-200 dark:bg-white/12 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          3
                        </span>
                        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100">
                          Bước 3 · Tự điền &amp; mở chỉnh sửa
                        </h3>
                      </div>
                      <p className="text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400 pl-7">
                        {isQuickDrafting
                          ? 'Đang tự động đổ toàn bộ dữ kiện đã thu thập vào biểu mẫu và mở màn hình Chỉnh sửa mẫu trước khi xuất...'
                          : 'Bấm chọn 1 mẫu ở Bước 2 để đổ toàn bộ dữ kiện đã thu thập vào đúng các trường tương ứng và mở thẳng màn hình "Chỉnh sửa mẫu trước khi xuất" (nhóm Y tế vẫn giữ trống bảng thuốc/chỉ số và không tự chẩn đoán).'}
                      </p>
                    </div>
                  </div>
                );

                return (
                  <div className="space-y-4">
                    {hasChatted ? (
                      <>
                        {renderProfileWorkflowCard()}
                        {renderDomainQuickGrid(true)}
                      </>
                    ) : (
                      <>
                        {renderDomainQuickGrid(false)}
                        {renderProfileWorkflowCard()}
                      </>
                    )}
                  </div>
                );
              })()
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

      {/* BƯỚC 1: Hộp thoại "Chọn định dạng tệp xuất" */}
      {showExportFormatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-xl rounded-xl border border-slate-900/18 bg-white p-6 shadow-2xl dark:border-white/20 dark:bg-slate-900 text-slate-900 dark:text-slate-100 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <span className="inline-block rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-bold text-sky-700 dark:text-sky-300 mb-1.5">
                  Bước 1 / 2
                </span>
                <h2 className="text-lg font-bold">Chọn định dạng tệp xuất</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Chọn định dạng tệp để hệ thống tự động xuất và tải xuống máy tính sau khi hoàn tất tạo tài liệu.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExportFormatModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* Card Word */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSelectedExportFormats((prev) => {
                    const next = new Set(prev);
                    if (next.has('docx')) {
                      if (next.size > 1) next.delete('docx');
                    } else {
                      next.add('docx');
                    }
                    return next;
                  });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedExportFormats((prev) => {
                      const next = new Set(prev);
                      if (next.has('docx')) {
                        if (next.size > 1) next.delete('docx');
                      } else {
                        next.add('docx');
                      }
                      return next;
                    });
                  }
                }}
                className={`cursor-pointer rounded-xl border-2 p-4 transition-all ${
                  selectedExportFormats.has('docx')
                    ? 'border-sky-500 bg-sky-500/10 shadow-md ring-2 ring-sky-400/40'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-600 text-white font-bold text-xs shadow">
                      DOCX
                    </div>
                    <span className="font-bold text-sm text-sky-900 dark:text-sky-200">
                      File Word (.docx)
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={selectedExportFormats.has('docx')}
                    readOnly
                    className="h-4 w-4 rounded text-sky-600 accent-sky-600"
                  />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Văn bản định dạng Microsoft Word chuẩn, giữ nguyên các bảng biểu, cho phép tiếp tục chỉnh sửa tự do.
                </p>
              </div>

              {/* Card PDF */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSelectedExportFormats((prev) => {
                    const next = new Set(prev);
                    if (next.has('pdf')) {
                      if (next.size > 1) next.delete('pdf');
                    } else {
                      next.add('pdf');
                    }
                    return next;
                  });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedExportFormats((prev) => {
                      const next = new Set(prev);
                      if (next.has('pdf')) {
                        if (next.size > 1) next.delete('pdf');
                      } else {
                        next.add('pdf');
                      }
                      return next;
                    });
                  }
                }}
                className={`cursor-pointer rounded-xl border-2 p-4 transition-all ${
                  selectedExportFormats.has('pdf')
                    ? 'border-rose-500 bg-rose-500/10 shadow-md ring-2 ring-rose-400/40'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-600 text-white font-bold text-xs shadow">
                      PDF
                    </div>
                    <span className="font-bold text-sm text-rose-900 dark:text-rose-200">
                      File PDF (.pdf)
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={selectedExportFormats.has('pdf')}
                    readOnly
                    className="h-4 w-4 rounded text-rose-600 accent-rose-600"
                  />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Tài liệu Adobe PDF chuẩn, cố định trang và căn lề thẩm mỹ, sẵn sàng in ấn, trình ký hoặc lưu trữ.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-white/10">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Đã chọn: <strong>{Array.from(selectedExportFormats).join(' & ').toUpperCase()}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowExportFormatModal(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => void handleProceedToStep2()}
                  disabled={selectedExportFormats.size === 0}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] dark:bg-sky-600 px-5 py-2 text-xs font-semibold text-white hover:bg-[#163A5C] dark:hover:bg-sky-500 disabled:opacity-50 shadow"
                >
                  <span>Tiếp tục sang bước 2</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BƯỚC 2: Hộp thoại "Chọn mẫu tài liệu đề xuất" — 11 lĩnh vực & 35 biểu mẫu chuẩn Việt Nam */}
      {showSuggestTemplateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
          <div className="relative w-full max-w-6xl max-h-[94vh] flex flex-col rounded-2xl border border-slate-900/18 bg-white p-5 sm:p-6 shadow-2xl dark:border-white/20 dark:bg-slate-900 text-slate-900 dark:text-slate-100">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-200 dark:border-white/10 gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-block rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    Bước 2 / 2
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-3 py-0.5 text-xs font-bold text-sky-700 dark:text-sky-300">
                    {displayedStandardTemplates.length} / {UNIFIED_TEMPLATES.length} biểu mẫu
                  </span>
                  <span
                    title={
                      Object.keys(UNIFIED_REMOVED_BY_DOMAIN).length > 0
                        ? Object.entries(UNIFIED_REMOVED_BY_DOMAIN)
                            .map(([dom, c]) => `${STANDARD_DOMAIN_SHORT_LABELS[dom] || dom}: -${c}`)
                            .join(' · ')
                        : 'Không phát hiện mẫu trùng cấu trúc trong cùng đơn vị'
                    }
                    className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[10.5px] font-medium text-slate-600 dark:text-slate-300 cursor-help"
                  >
                    Đã lọc trùng theo từng đơn vị: {UNIFIED_DEDUP_MERGED_COUNT} mẫu
                  </span>
                </div>
                <h2 className="text-lg font-bold">Chọn mẫu tài liệu đề xuất</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  11 lĩnh vực · {UNIFIED_TEMPLATES.length} biểu mẫu hợp nhất duy nhất (gồm bộ 01–335, BM-GV-01..10, GV-001..100, sinh viên và CC-NN-01..02) · Dùng dữ liệu giả lập, không thay thế mẫu pháp quy.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSuggestTemplateModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Thanh tìm kiếm */}
            <div className="pt-3 pb-2 flex flex-wrap sm:flex-nowrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={suggestTemplateSearch}
                  onChange={(e) => {
                    setSuggestTemplateSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Tìm không dấu theo mã (045, 200, BM-GV-01, GV-015), tên mẫu, tên gọi tương đương, cột bảng hoặc lĩnh vực..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingCustomTemplate(null);
                  setShowCustomTemplateModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 text-white px-3.5 py-2 text-xs font-semibold hover:bg-emerald-700 shrink-0 shadow-sm transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tự tạo mẫu mới</span>
              </button>
            </div>

            {/* Dải 11 thẻ Tag lĩnh vực + #Tất cả */}
            <div className="relative flex items-center py-1 border-y border-slate-200/80 dark:border-white/5 my-1">
              <button
                type="button"
                onClick={() => pillBarRef.current?.scrollBy({ left: -240, behavior: 'smooth' })}
                aria-label="Cuộn trái"
                className="shrink-0 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-white mr-1"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div
                ref={pillBarRef}
                className="flex items-center gap-1.5 overflow-x-auto scroll-smooth py-1 px-0.5"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStandardDomain('ALL');
                    setSelectedEducationLevel('ALL');
                    setCurrentPage(1);
                  }}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                    selectedStandardDomain === 'ALL'
                      ? 'bg-[#0F2942] text-white shadow-sm dark:bg-sky-600 font-semibold'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  #Tất cả ({standardDomainCounts.ALL || UNIFIED_TEMPLATES.length})
                </button>

                {PRIORITIZED_STANDARD_DOMAINS.map((d, idx) => {
                  const isSelected = selectedStandardDomain === d;
                  const count = standardDomainCounts[d] || 0;
                  const shortLabel = STANDARD_DOMAIN_SHORT_LABELS[d] || d;
                  return (
                    <Fragment key={d}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStandardDomain(isSelected ? 'ALL' : d);
                          setSelectedEducationLevel('ALL');
                          setCurrentPage(1);
                        }}
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                          isSelected
                            ? 'bg-[#0F2942] text-white shadow-sm dark:bg-sky-600 font-semibold'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                        }`}
                      >
                        #{shortLabel} ({count})
                      </button>

                      {/* Dành cho sinh viên & #Chứng chỉ ngay cạnh #Giáo dục - Đào tạo */}
                      {idx === 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStandardDomain(
                                selectedStandardDomain === STUDENT_CATEGORY_KEY ? 'ALL' : STUDENT_CATEGORY_KEY
                              );
                              setSelectedEducationLevel('ALL');
                              setCurrentPage(1);
                            }}
                            className={`shrink-0 rounded-full px-3 py-1 text-xs transition-all border ${
                              selectedStandardDomain === STUDENT_CATEGORY_KEY
                                ? 'bg-teal-600 border-teal-600 text-white font-semibold shadow-sm dark:bg-teal-500 dark:border-teal-300 dark:text-slate-950'
                                : 'bg-slate-100 border-transparent text-slate-700 font-medium hover:bg-slate-200 dark:bg-slate-800 dark:border-transparent dark:text-slate-300 dark:hover:bg-slate-700'
                            }`}
                          >
                            Dành cho sinh viên ({standardDomainCounts[STUDENT_CATEGORY_KEY] || 0})
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStandardDomain(
                                selectedStandardDomain === CERTIFICATE_CATEGORY_KEY ? 'ALL' : CERTIFICATE_CATEGORY_KEY
                              );
                              setSelectedEducationLevel('ALL');
                              setCurrentPage(1);
                            }}
                            className={`shrink-0 rounded-full px-3 py-1 text-xs transition-all border ${
                              selectedStandardDomain === CERTIFICATE_CATEGORY_KEY
                                ? 'bg-teal-600 border-teal-600 text-white font-semibold shadow-sm dark:bg-teal-500 dark:border-teal-300 dark:text-slate-950'
                                : 'bg-slate-100 border-transparent text-slate-700 font-medium hover:bg-slate-200 dark:bg-slate-800 dark:border-transparent dark:text-slate-300 dark:hover:bg-slate-700'
                            }`}
                          >
                            #Chứng chỉ ({standardDomainCounts[CERTIFICATE_CATEGORY_KEY] || 0})
                          </button>
                        </>
                      )}
                    </Fragment>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => pillBarRef.current?.scrollBy({ left: 240, behavior: 'smooth' })}
                aria-label="Cuộn phải"
                className="shrink-0 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-white ml-1"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Tag con cấp học khi lọc trong #Giáo dục - Đào tạo */}
            {selectedStandardDomain === EDU_DOMAIN_ID && (
              <div className="flex flex-wrap items-center gap-1.5 py-1.5 px-1 border-b border-slate-200/70 dark:border-white/5 bg-slate-50/70 dark:bg-slate-800/35 rounded-md">
                <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                  Cấp học:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEducationLevel('ALL');
                    setCurrentPage(1);
                  }}
                  className={`rounded-md px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                    selectedEducationLevel === 'ALL'
                      ? 'bg-teal-600 text-white font-semibold'
                      : 'bg-white dark:bg-slate-800 border border-slate-300/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-slate-700'
                  }`}
                >
                  #Tất cả cấp học ({educationLevelCounts.ALL || 0})
                </button>
                {EDUCATION_LEVEL_TAGS.map((lvl) => {
                  const isActive = selectedEducationLevel === lvl;
                  const count = educationLevelCounts[lvl] || 0;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        setSelectedEducationLevel(isActive ? 'ALL' : lvl);
                        setCurrentPage(1);
                      }}
                      className={`rounded-md px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                        isActive
                          ? 'bg-teal-600 text-white font-semibold'
                          : 'bg-white dark:bg-slate-800 border border-slate-300/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      #{lvl} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            {/* Lưới biểu mẫu hợp nhất — phân trang 12 thẻ / trang */}
            <div className="flex-1 overflow-y-auto py-3 pr-1 min-h-[340px]">
              {paginatedStandardTemplates.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Không tìm thấy biểu mẫu phù hợp với từ khóa hiện tại.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStandardDomain('ALL');
                      setSuggestTemplateSearch('');
                      setCurrentPage(1);
                    }}
                    className="mt-2 rounded-lg bg-slate-200 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold hover:bg-slate-300 dark:hover:bg-slate-700"
                  >
                    Hiện tất cả {UNIFIED_TEMPLATES.length} biểu mẫu
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {paginatedStandardTemplates.map((tpl) => {
                    const badgeCode = getStandardTemplateBadgeCode(tpl);
                    return (
                      <div
                        key={tpl.id}
                        onClick={() => openStandardFormEditor(tpl)}
                        className="group relative cursor-pointer flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-3.5 transition-all hover:shadow-xl hover:-translate-y-0.5 hover:border-[#0F2942] dark:hover:border-sky-400"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-slate-200/70 dark:border-white/5">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="rounded-full bg-slate-900 dark:bg-slate-700 text-white px-2 py-0.5 text-[9.5px] font-bold">
                                {badgeCode}
                              </span>
                              <span className="rounded-full bg-slate-200/90 dark:bg-slate-700 px-2 py-0.5 text-[9.5px] font-medium text-slate-700 dark:text-slate-200 truncate max-w-[120px]">
                                {tpl.domainTag}
                              </span>
                              {isStudentTemplate(tpl) && (
                                <span className="rounded-full border bg-teal-50 border-teal-300 text-teal-800 dark:bg-teal-500/15 dark:border-teal-400/40 dark:text-teal-200 px-2 py-0.5 text-[9.5px] font-semibold">
                                  Sinh viên
                                </span>
                              )}
                              {isCertificateTemplate(tpl) && (
                                <span className="rounded-full border bg-teal-50 border-teal-300 text-teal-800 dark:bg-teal-500/15 dark:border-teal-400/40 dark:text-teal-200 px-2 py-0.5 text-[9.5px] font-semibold">
                                  Chứng chỉ
                                </span>
                              )}
                              {tpl.educationLevel && (
                                <span className="rounded-full bg-teal-500/15 text-teal-800 dark:text-teal-200 px-2 py-0.5 text-[9.5px] font-semibold truncate max-w-[110px]">
                                  {tpl.educationLevel}
                                </span>
                              )}
                              {tpl.aliases && tpl.aliases.length > 0 && (
                                <span
                                  title={`Tên gọi đã gộp: ${tpl.aliases.join(' · ')}`}
                                  className="rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 text-[9px] font-semibold"
                                >
                                  +{tpl.aliases.length}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              title="Phóng to xem tờ A4"
                              aria-label={`Phóng to xem tờ A4 ${tpl.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setFullscreenZoomTpl(tpl);
                              }}
                              className="shrink-0 inline-flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 p-1 text-slate-600 dark:text-slate-300 hover:bg-[#0F2942] hover:text-white hover:border-[#0F2942] dark:hover:bg-sky-600 dark:hover:border-sky-600 transition-colors"
                            >
                              <ZoomIn className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {/* Tờ A4 chuẩn duy nhất */}
                          <div className="py-0.5">
                            <StandardFormSheet template={tpl} values={createInitialFormValues(tpl)} />
                          </div>

                          <div>
                            <h3 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                              {tpl.title}
                            </h3>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2 mt-0.5">
                              {tpl.description}
                            </p>
                          </div>
                        </div>

                        <div className="pt-2.5 mt-2 border-t border-slate-200/80 dark:border-white/10">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openStandardFormEditor(tpl);
                            }}
                            className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-[#0F2942] dark:bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-[#163A5C] dark:hover:bg-emerald-500 transition-colors shadow-xs"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Chọn mẫu này &amp; Chỉnh sửa / Xuất</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Giữ lại các mẫu riêng do người dùng tự tạo nếu có */}
              {userCustomTemplates.length > 0 && (
                <div className="mt-6 pt-4 border-t border-slate-200 dark:border-white/10 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    Mẫu riêng của tôi ({userCustomTemplates.length})
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {userCustomTemplates.map((t) => {
                      const n = getTemplateLayoutIndex(t);
                      const cardSnap = buildRenderedTemplateSnapshot(t, {
                        domain: t.domain || 'Hành chính – Pháp lý',
                        docType: t.docType || 'Biên bản',
                        styleName: t.style || 'Hành chính chuẩn',
                        variantIndex: n,
                        archetype: t.archetype,
                        layoutVariant: t.layoutVariant,
                        userPrompt: userFullPrompt,
                      });
                      return (
                        <div
                          key={t.id}
                          onClick={() => openPreExportSubScreen(t, cardSnap)}
                          className="cursor-pointer rounded-xl border border-amber-300 bg-amber-50/35 dark:border-amber-500/50 dark:bg-amber-950/20 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="rounded-full bg-amber-500 text-white px-2 py-0.5 text-[9.5px] font-bold">
                              Mẫu của tôi
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingCustomTemplate(t);
                                  setShowCustomTemplateModal(true);
                                }}
                                className="p-1 text-slate-500 hover:text-amber-700"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingCustomTemplate(t);
                                }}
                                className="p-1 text-red-500 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <DomainDocumentCanvas
                            template={t}
                            domain={cardSnap.domain}
                            docType={cardSnap.docType}
                            styleName={cardSnap.style}
                            variantIndex={n}
                            snapshot={cardSnap}
                            mode="thumb"
                            userPrompt={userFullPrompt}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer với phân trang 12 thẻ / trang */}
            <div className="pt-3 mt-1 border-t border-slate-200 dark:border-white/10 flex flex-col lg:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  Xuất:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {Array.from(selectedExportFormats).join(' & ').toUpperCase()}
                  </strong>
                </span>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-600">|</span>
                <span>
                  Trang <strong>{safeStandardPage}</strong>/{totalStandardPages} ({displayedStandardTemplates.length} / {UNIFIED_TEMPLATES.length} biểu mẫu)
                </span>
              </div>

              {totalStandardPages > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safeStandardPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    Trước
                  </button>
                  {Array.from({ length: totalStandardPages }, (_, i) => i + 1)
                    .filter(
                      (p) =>
                        p === 1 ||
                        p === totalStandardPages ||
                        Math.abs(p - safeStandardPage) <= 1
                    )
                    .reduce<Array<number | 'ellipsis'>>((acc, p, idx, arr) => {
                      if (idx > 0 && p - arr[idx - 1] > 1) acc.push('ellipsis');
                      acc.push(p);
                      return acc;
                    }, [])
                    .map((item, idx) =>
                      item === 'ellipsis' ? (
                        <span key={`e-${idx}`} className="px-1">
                          …
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setCurrentPage(item)}
                          className={`min-w-[28px] rounded-md px-2 py-1 font-semibold transition-colors ${
                            item === safeStandardPage
                              ? 'bg-[#0F2942] text-white dark:bg-sky-600'
                              : 'border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {item}
                        </button>
                      )
                    )}
                  <button
                    type="button"
                    disabled={safeStandardPage >= totalStandardPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalStandardPages, p + 1))}
                    className="rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    Sau
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowSuggestTemplateModal(false);
                    setShowExportFormatModal(true);
                  }}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Quay lại Bước 1
                </button>
                <button
                  type="button"
                  onClick={() => setShowSuggestTemplateModal(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* HỘP THOẠI PHÓNG TO BẢN XEM TRƯỚC TRANG IN A4 */}
      {zoomA4Template && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-5 overflow-y-auto">
          <div className="relative w-full max-w-xl max-h-[96vh] flex flex-col rounded-2xl border border-slate-900/20 bg-slate-100 p-4 sm:p-5 shadow-2xl dark:border-white/20 dark:bg-slate-900 text-slate-900 dark:text-slate-100">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-300 dark:border-white/10 gap-3">
              <div className="space-y-0.5">
                <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">
                  Bản xem trước trang in A4 chuẩn Việt Nam
                </span>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white line-clamp-1">
                  {cleanTechnicalPrefixes(zoomA4Template.name)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setZoomA4Template(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* A4 Sheet Body */}
            <div className="flex-1 overflow-y-auto py-3 flex justify-center">
              <DomainDocumentCanvas
                template={zoomA4Template}
                domain={zoomA4Template.domain || 'Hành chính – Pháp lý'}
                docType={zoomA4Template.docType || 'Biên bản'}
                styleName={zoomA4Template.style || 'Hành chính chuẩn'}
                variantIndex={getTemplateLayoutIndex(zoomA4Template)}
                archetype={zoomA4Template.archetype}
                layoutVariant={zoomA4Template.layoutVariant}
                mode="full"
                userPrompt={userFullPrompt}
              />
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-slate-300 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                Định dạng xuất: <strong>{Array.from(selectedExportFormats).join(' & ').toUpperCase()}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomA4Template(null)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 font-semibold hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = zoomA4Template;
                    setZoomA4Template(null);
                    openPreExportSubScreen(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] dark:bg-emerald-600 px-5 py-2 font-semibold text-white hover:bg-[#163A5C] dark:hover:bg-emerald-500 shadow-sm"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Chọn mẫu này &amp; Chỉnh sửa / Xuất</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MÀN HÌNH PHỤ: CHỈNH SỬA MẪU TRƯỚC KHI XUẤT */}
      {preExportSubScreenOpen && editingTemplatePreExport && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/90 backdrop-blur-md text-slate-900 dark:text-slate-100 overflow-hidden">
          {/* Top navigation & action bar */}
          <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-slate-200/20 bg-white/95 dark:bg-slate-900/95 shadow-sm">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={handleBackToStep2}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/8 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/16 transition-colors shadow-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Quay lại chọn mẫu</span>
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                    Chỉnh sửa mẫu trước khi xuất
                  </h2>
                  <span className="shrink-0 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 px-2 py-0.5 text-[10px] font-semibold">
                    {editingTemplatePreExport.style}
                  </span>
                  {editingTemplatePreExport.domain && (
                    <span className="hidden sm:inline shrink-0 rounded-full bg-slate-200/80 dark:bg-slate-700 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:text-slate-300">
                      {editingTemplatePreExport.domain}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Tùy chỉnh thông tin hành chính, cơ quan, các mục và ảnh bìa trực tiếp trước khi xuất bản
                </p>
              </div>
            </div>

            {/* Right actions: Export formats + Save button + Export button */}
            <div className="flex items-center gap-2.5">
              {/* Formats toggle */}
              <div className="flex items-center rounded-lg border border-slate-300 dark:border-white/15 bg-slate-100/80 dark:bg-slate-800/80 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    const next = new Set(preExportFormats);
                    if (next.has('docx')) {
                      if (next.size > 1) next.delete('docx');
                    } else {
                      next.add('docx');
                    }
                    setPreExportFormats(next);
                  }}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition-colors ${
                    preExportFormats.has('docx')
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Word (.docx)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = new Set(preExportFormats);
                    if (next.has('pdf')) {
                      if (next.size > 1) next.delete('pdf');
                    } else {
                      next.add('pdf');
                    }
                    setPreExportFormats(next);
                  }}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition-colors ${
                    preExportFormats.has('pdf')
                      ? 'bg-red-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <span>PDF (.pdf)</span>
                </button>
              </div>

              {/* Save to Workspace button */}
              <button
                type="button"
                disabled={isSavingPreExport || isExportingPreExport}
                onClick={() => void handleSavePreExportToWorkspace()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/20 bg-white/90 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs disabled:opacity-50"
              >
                {isSavingPreExport ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                )}
                <span>Lưu vào Quản lý Đề cương</span>
              </button>

              {/* Export Main Document button */}
              <button
                type="button"
                disabled={isExportingPreExport || isSavingPreExport}
                onClick={() => void handleExportMainDocumentFromPreExport()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] dark:bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-[#163A5C] dark:hover:bg-emerald-500 transition-colors shadow-md disabled:opacity-50"
              >
                {isExportingPreExport ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                )}
                <span>Xuất bản chính</span>
              </button>
            </div>
          </header>

          {/* Main 2-column workspace */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start max-w-7xl mx-auto">
              {/* LEFT COLUMN: Input form fields */}
              <div className="lg:col-span-7 space-y-4">
                {preExportDrafting && (
                  <div className="rounded-xl border border-sky-300 dark:border-sky-600/60 bg-sky-50/95 dark:bg-sky-950/50 px-4 py-3 shadow-xs space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-sky-900 dark:text-sky-200">
                      <Loader2 className="h-4 w-4 animate-spin text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>AI đang biên soạn nội dung theo yêu cầu của bạn...</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-sky-200/80 dark:bg-sky-900">
                      <div className="h-full w-2/3 animate-pulse rounded-full bg-sky-600 dark:bg-sky-400" />
                    </div>
                  </div>
                )}

                {preExportDraftError && !preExportDrafting && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 dark:border-amber-600/60 bg-amber-50/95 dark:bg-amber-950/40 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 shadow-xs">
                    <span className="font-medium">{preExportDraftError}</span>
                    <button
                      type="button"
                      onClick={() => void runPreExportAiDraft()}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1 text-[11px] font-semibold shrink-0"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Thử biên soạn lại</span>
                    </button>
                  </div>
                )}

                {/* 1. Dynamic fields generated strictly from selectedTemplate.fields */}
                {(() => {
                  const activeTmpl =
                    selectedTemplate ||
                    (editingTemplatePreExport ? attachSchemaToTemplate(editingTemplatePreExport) : null);
                  if (!activeTmpl) return null;
                  const schemaDef = getDomainSchemaDef(activeTmpl.domain, activeTmpl.schemaType);

                  const handleDynamicFieldChange = (fieldKey: string, nextVal: string) => {
                    const normalized = nextVal.normalize('NFC');
                    setEditorFieldValues((prev) => ({ ...prev, [fieldKey]: normalized }));
                    if (fieldKey === 'organization' || fieldKey === 'facility') setPreExportOrgName(normalized);
                    if (fieldKey === 'superiorOrg') setPreExportSuperiorOrg(normalized);
                    if (fieldKey === 'docNumber') setPreExportDocNumber(normalized);
                    if (fieldKey === 'placeDate' || fieldKey === 'eventDate') setPreExportPlaceDate(normalized);
                    if (fieldKey === 'recipient') setPreExportRecipient(normalized);
                    if (fieldKey === 'signerTitle') setPreExportSigner(normalized);
                  };

                  return (
                    <>
                      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-slate-900/90 p-4 sm:p-5 shadow-sm space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-white/10">
                          <div className="flex items-center gap-2">
                            <Building2 className="h-4 w-4 text-[#0F9D81]" />
                            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                              1. {schemaDef.label} ({activeTmpl.domain || activeTmpl.schemaType})
                            </h3>
                          </div>
                          <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                            {schemaDef.subtitle}
                          </span>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Tiêu đề tài liệu (Cập nhật trực tiếp lên trang A4)
                          </label>
                          <input
                            type="text"
                            value={preExportTitle}
                            onChange={(e) => setPreExportTitle(e.target.value.normalize('NFC'))}
                            placeholder="Nhập tiêu đề tài liệu..."
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {activeTmpl.fields.map((field) => (
                            <div
                              key={field.key}
                              className={field.halfWidth ? 'col-span-1' : 'sm:col-span-2'}
                            >
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                {field.label}
                              </label>
                              {field.type === 'textarea' ? (
                                <textarea
                                  rows={2}
                                  value={editorFieldValues[field.key] ?? ''}
                                  onChange={(e) => handleDynamicFieldChange(field.key, e.target.value)}
                                  placeholder={field.placeholder}
                                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none resize-y"
                                />
                              ) : (
                                <input
                                  type={field.type === 'number' ? 'number' : 'text'}
                                  value={editorFieldValues[field.key] ?? ''}
                                  onChange={(e) => handleDynamicFieldChange(field.key, e.target.value)}
                                  placeholder={field.placeholder}
                                  className={`w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none ${
                                    field.uppercase ? 'uppercase font-semibold' : ''
                                  }`}
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 1b. Editable Business Table matching selectedTemplate.tableColumns */}
                      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-slate-900/90 p-4 sm:p-5 shadow-sm space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-white/10">
                          <div className="flex items-center gap-2">
                            <Table2 className="h-4 w-4 text-[#0F9D81]" />
                            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                              Bảng nghiệp vụ: {activeTmpl.tableTitle}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const cols = editorTableHeaders.length > 0 ? editorTableHeaders : activeTmpl.tableColumns;
                              setEditorTableRows((prev) => [
                                ...prev,
                                cols.map((_, cIdx) => (cIdx === 0 ? String(prev.length + 1) : '')),
                              ]);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 dark:bg-emerald-600 hover:bg-slate-700 dark:hover:bg-emerald-500 text-white px-2.5 py-1 text-xs font-semibold"
                          >
                            <Plus className="h-3 w-3" />
                            <span>Thêm dòng</span>
                          </button>
                        </div>

                        {editorTableRows.length === 0 ? (
                          <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                            Chưa có dòng dữ liệu phụ lục. Bấm &quot;+ Thêm dòng&quot; nếu muốn chèn bảng vào văn bản.
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs">
                              <thead>
                                <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                                  {(editorTableHeaders.length > 0 ? editorTableHeaders : activeTmpl.tableColumns).map((col, cIdx) => (
                                    <th key={cIdx} className="border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-left font-semibold whitespace-nowrap">
                                      {col}
                                    </th>
                                  ))}
                                  <th className="border border-slate-200 dark:border-slate-700 px-1.5 py-1.5 w-8" />
                                </tr>
                              </thead>
                              <tbody>
                                {editorTableRows.map((row, rIdx) => (
                                  <tr key={rIdx}>
                                    {(editorTableHeaders.length > 0 ? editorTableHeaders : activeTmpl.tableColumns).map((_, cIdx) => (
                                      <td key={cIdx} className="border border-slate-200 dark:border-slate-700 p-1">
                                        {activeTmpl.schemaType === 'technical' && cIdx === 3 ? (
                                          <select
                                            value={row[cIdx] || 'Đạt'}
                                            onChange={(e) =>
                                              setEditorTableRows((prev) =>
                                                prev.map((rr, ri) =>
                                                  ri === rIdx ? rr.map((cc, ci) => (ci === cIdx ? e.target.value : cc)) : rr
                                                )
                                              )
                                            }
                                            className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-1.5 py-1 text-xs"
                                          >
                                            <option value="Đạt">Đạt</option>
                                            <option value="Chưa đạt">Chưa đạt</option>
                                            <option value="N/A">N/A</option>
                                          </select>
                                        ) : activeTmpl.hasTotalCalc && cIdx === 5 ? (
                                          <div className="px-1.5 py-1 text-right font-mono text-slate-700 dark:text-slate-200">
                                            {formatVnd(parseNumericValue(row[3]) * parseNumericValue(row[4]))}
                                          </div>
                                        ) : (
                                          <input
                                            type="text"
                                            value={row[cIdx] ?? ''}
                                            onChange={(e) => {
                                              const nextVal = e.target.value.normalize('NFC');
                                              setEditorTableRows((prev) =>
                                                prev.map((rr, ri) =>
                                                  ri === rIdx ? rr.map((cc, ci) => (ci === cIdx ? nextVal : cc)) : rr
                                                )
                                              );
                                            }}
                                            className="w-full min-w-[60px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-1 text-xs text-slate-900 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
                                          />
                                        )}
                                      </td>
                                    ))}
                                    <td className="border border-slate-200 dark:border-slate-700 p-1 text-center">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setEditorTableRows((prev) => prev.filter((_, ri) => ri !== rIdx))
                                        }
                                        className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
                                        title="Xóa dòng"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}

                {/* 2. Sections Editor */}
                <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-slate-900/90 p-4 sm:p-5 shadow-sm space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-white/10">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-[#0F9D81]" />
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                        2. Cấu trúc nội dung ({preExportSections.length} mục)
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={preExportDrafting}
                        onClick={() => void runPreExportAiDraft()}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0F2942] dark:bg-sky-600 hover:bg-[#163A5C] dark:hover:bg-sky-500 text-white px-2.5 py-1 text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
                      >
                        {preExportDrafting ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Sparkles className="h-3 w-3 text-amber-300" />
                        )}
                        <span>AI viết lại theo yêu cầu</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleAddSection}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-xs font-semibold shadow-xs transition-colors"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Thêm mục</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {preExportSections.map((sec, idx) => (
                      <div
                        key={sec.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-3 space-y-2 transition-all hover:border-slate-300 dark:hover:border-slate-700"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            {/* Reorder up/down buttons */}
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveSectionUp(idx)}
                                title="Di chuyển lên trên"
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 disabled:opacity-30"
                              >
                                <ChevronUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === preExportSections.length - 1}
                                onClick={() => handleMoveSectionDown(idx)}
                                title="Di chuyển xuống dưới"
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 disabled:opacity-30"
                              >
                                <ChevronDown className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <span className="shrink-0 rounded bg-slate-200 dark:bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                              {idx + 1}
                            </span>

                            <input
                              type="text"
                              value={sec.title}
                              onChange={(e) => handleUpdateSectionTitle(idx, e.target.value)}
                              placeholder={`Tiêu đề mục ${idx + 1}...`}
                              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none"
                            />
                          </div>

                          <button
                            type="button"
                            disabled={preExportSections.length <= 1}
                            onClick={() => handleDeleteSection(idx)}
                            title="Xóa mục này"
                            className="p-1.5 rounded hover:bg-red-50 text-red-500 hover:text-red-700 dark:hover:bg-red-950/40 disabled:opacity-30 shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <textarea
                          rows={3}
                          value={sec.content}
                          onChange={(e) => handleUpdateSectionContent(idx, e.target.value)}
                          placeholder={`Nội dung chi tiết của mục ${idx + 1}...`}
                          className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs leading-relaxed text-slate-800 dark:text-slate-100 focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none resize-y"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Đóng dấu & Chữ ký */}
                <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-slate-900/90 p-4 sm:p-5 shadow-sm space-y-3.5">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/10">
                    <div className="flex items-center gap-2">
                      <Stamp className="h-4 w-4 text-red-600 dark:text-red-400" />
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                        3. Đóng dấu &amp; Chữ ký
                      </h3>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={stampConfig.enabled}
                        onChange={(e) =>
                          setStampConfig((prev) => ({ ...prev, enabled: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
                      />
                      <span>Hiện con dấu</span>
                    </label>
                  </div>

                  {/* Upload PNG stamp & signature image */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 space-y-2">
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        Ảnh con dấu PNG trong suốt
                      </div>
                      <input
                        ref={stampUploadInputRef}
                        type="file"
                        accept="image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              setStampConfig((prev) => ({
                                ...prev,
                                enabled: true,
                                customStampDataUrl: reader.result as string,
                              }));
                            }
                          };
                          reader.readAsDataURL(file);
                          e.target.value = '';
                        }}
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => stampUploadInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                        >
                          <Upload className="h-3 w-3" />
                          <span>{stampConfig.customStampDataUrl ? 'Đổi ảnh dấu' : 'Tải ảnh dấu'}</span>
                        </button>
                        {stampConfig.customStampDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setStampConfig((prev) => ({ ...prev, customStampDataUrl: undefined }))
                            }
                            className="text-[11px] font-medium text-red-600 hover:text-red-700"
                          >
                            Dùng dấu SVG
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 space-y-2">
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        Ảnh chữ ký tay (PNG / JPG)
                      </div>
                      <input
                        ref={signatureUploadInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              setStampConfig((prev) => ({
                                ...prev,
                                customSignatureDataUrl: reader.result as string,
                              }));
                            }
                          };
                          reader.readAsDataURL(file);
                          e.target.value = '';
                        }}
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => signatureUploadInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                        >
                          <Upload className="h-3 w-3" />
                          <span>{stampConfig.customSignatureDataUrl ? 'Đổi chữ ký' : 'Tải chữ ký'}</span>
                        </button>
                        {stampConfig.customSignatureDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setStampConfig((prev) => ({ ...prev, customSignatureDataUrl: undefined }))
                            }
                            className="text-[11px] font-medium text-red-600 hover:text-red-700"
                          >
                            Xóa
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Ring text lines + Center unit text */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Dòng 1 trên vòng dấu (Cơ quan chủ quản)
                      </label>
                      <input
                        type="text"
                        value={stampConfig.outerTopText}
                        onChange={(e) =>
                          setStampConfig((prev) => ({
                            ...prev,
                            outerTopText: e.target.value.normalize('NFC'),
                          }))
                        }
                        placeholder="VD: ỦY BAN NHÂN DÂN TP. HỒ CHÍ MINH"
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-1.5 text-xs uppercase text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Dòng 2 vòng dấu (Địa phương / Tổ chức)
                      </label>
                      <input
                        type="text"
                        value={stampConfig.outerBottomText}
                        onChange={(e) =>
                          setStampConfig((prev) => ({
                            ...prev,
                            outerBottomText: e.target.value.normalize('NFC'),
                          }))
                        }
                        placeholder="VD: TP. HỒ CHÍ MINH"
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-1.5 text-xs uppercase text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Tên đơn vị giữa dấu (dùng Enter để xuống dòng)
                      </label>
                      <textarea
                        rows={2}
                        value={stampConfig.centerText}
                        onChange={(e) =>
                          setStampConfig((prev) => ({
                            ...prev,
                            centerText: e.target.value.normalize('NFC'),
                          }))
                        }
                        placeholder={'VĂN PHÒNG\nĐIỀU PHỐI'}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-1.5 text-xs uppercase text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none resize-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Họ tên đầy đủ người ký
                      </label>
                      <input
                        type="text"
                        value={stampConfig.signerFullName}
                        onChange={(e) =>
                          setStampConfig((prev) => ({
                            ...prev,
                            signerFullName: e.target.value.normalize('NFC'),
                          }))
                        }
                        placeholder="VD: Nguyễn Văn A"
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white focus:border-[#0F2942] dark:focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Ink color & Horizontal position */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-1">
                    <div>
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Màu mực con dấu
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setStampConfig((prev) => ({ ...prev, inkColor: '#c81e1e' }))
                          }
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                            stampConfig.inkColor === '#c81e1e'
                              ? 'border-red-600 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                              : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span className="h-2.5 w-2.5 rounded-full bg-[#c81e1e]" />
                          Đỏ
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setStampConfig((prev) => ({ ...prev, inkColor: '#1d4ed8' }))
                          }
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                            stampConfig.inkColor === '#1d4ed8'
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                              : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span className="h-2.5 w-2.5 rounded-full bg-[#1d4ed8]" />
                          Xanh dương
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        <span>Vị trí ngang (trái / phải)</span>
                        <span className="font-mono text-slate-500">{stampConfig.offsetX}px</span>
                      </div>
                      <input
                        type="range"
                        min={-70}
                        max={40}
                        step={1}
                        value={stampConfig.offsetX}
                        onChange={(e) =>
                          setStampConfig((prev) => ({ ...prev, offsetX: Number(e.target.value) }))
                        }
                        className="w-full accent-red-600 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. Cover Manager */}
                <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-slate-900/90 p-4 sm:p-5 shadow-sm space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-white/10">
                    <ImageIcon className="h-4 w-4 text-[#0F9D81]" />
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                      4. Ảnh bìa văn bản (Từ Quản lý Ảnh bìa)
                    </h3>
                  </div>

                  <CoverImageManager
                    value={docCover}
                    onChange={(next) => void handleDocCoverChange(next)}
                    compact
                    disabled={!canEdit}
                  />
                </div>
              </div>

              {/* RIGHT COLUMN: Real-time Live A4 Preview Sheet */}
              <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Bản xem trước A4 trực tiếp
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Cập nhật tức thì theo phím gõ
                  </span>
                </div>

                {/* Container scaling the miniature sheet */}
                <div className="bg-slate-200/70 dark:bg-slate-950/70 rounded-xl p-3 sm:p-4 border border-slate-300/80 dark:border-white/10 shadow-inner flex justify-center">
                  <div
                    ref={a4ExportSheetRef}
                    className={`w-full max-w-[420px] shadow-2xl rounded-sm bg-white ${
                      editingTemplatePreExport.style === 'Hành chính chuẩn'
                        ? 'overflow-visible'
                        : 'overflow-hidden'
                    }`}
                  >
                    {(() => {
                      const activeTmpl = selectedTemplate || attachSchemaToTemplate(editingTemplatePreExport);
                      const activeSnap =
                        selectedSnapshot && selectedSnapshot.id === activeTmpl.id
                          ? selectedSnapshot
                          : buildRenderedTemplateSnapshot(activeTmpl, {
                              domain: activeTmpl.domain || 'Hành chính – Pháp lý',
                              docType: activeTmpl.docType || 'Biên bản',
                              styleName: activeTmpl.style || 'Hành chính chuẩn',
                              variantIndex: getTemplateLayoutIndex(activeTmpl),
                              archetype: activeTmpl.archetype,
                              layoutVariant: activeTmpl.layoutVariant,
                              userPrompt: userFullPrompt,
                            });
                      const editorData: DomainEditorData = {
                        title: preExportTitle,
                        subtitle: activeSnap.subtitle,
                        englishTitle: activeSnap.englishTitle,
                        metaRows: activeSnap.metaRows,
                        fieldValues: {
                          ...editorFieldValues,
                          organization: editorFieldValues.organization || preExportOrgName,
                          superiorOrg: editorFieldValues.superiorOrg ?? preExportSuperiorOrg,
                          docNumber: editorFieldValues.docNumber ?? preExportDocNumber,
                          recipient: editorFieldValues.recipient ?? preExportRecipient,
                          placeDate: editorFieldValues.placeDate ?? preExportPlaceDate,
                          signerTitle: editorFieldValues.signerTitle || preExportSigner,
                        },
                        tableHeaders: editorTableHeaders.length > 0 ? editorTableHeaders : activeSnap.tableHeaders,
                        tableRows: editorTableRows,
                        sections: preExportSections.map((s, idx) => ({
                          id: s.id,
                          order: idx + 1,
                          title: s.title,
                          content: s.content,
                        })),
                        footerLeft: activeSnap.footerLeft,
                        footerRight: activeSnap.footerRight,
                        stampConfig,
                        coverDataUrl: docCover?.dataUrl,
                      };
                      return (
                        <DomainDocumentCanvas
                          template={activeTmpl}
                          domain={activeSnap.domain}
                          docType={activeSnap.docType}
                          styleName={activeSnap.style}
                          variantIndex={getTemplateLayoutIndex(activeTmpl)}
                          archetype={activeTmpl.archetype}
                          layoutVariant={activeSnap.layoutVariant}
                          snapshot={activeSnap}
                          data={editorData}
                          mode="full"
                        />
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MÀN HÌNH CHỈNH SỬA BIỂU MẪU HỢP NHẤT */}
      {standardEditorOpen && activeStandardTemplate && activeStandardValues && (
        <StandardFormEditorModal
          open={standardEditorOpen}
          template={activeStandardTemplate}
          values={activeStandardValues}
          onChangeValues={(updater) =>
            setActiveStandardValues((prev) =>
              prev ? (typeof updater === 'function' ? updater(prev) : updater) : prev
            )
          }
          initialFormats={selectedExportFormats}
          userPrompt={userFullPrompt}
          userId={user.uid}
          editorName={user.displayName || user.email || 'Người dùng'}
          isAdmin={isAdmin}
          coverDataUrl={docCover?.dataUrl}
          onBack={() => {
            setStandardEditorOpen(false);
            setShowSuggestTemplateModal(true);
          }}
          onApplyStudentTemplate={(tplId) => {
            const target = getUnifiedTemplateById(tplId);
            if (target) openStandardFormEditor(target);
          }}
          onSaveToWorkspace={handleSaveStandardFormToWorkspace}
          onNotify={(msg) => setNotice(msg)}
          onError={(msg) => setError(msg)}
        />
      )}

      {/* MODAL PHÓNG TO TOÀN MÀN HÌNH TỜ A4 TỪ THẺ BƯỚC 2 */}
      <A4FullscreenZoomModal
        open={Boolean(fullscreenZoomTpl)}
        template={fullscreenZoomTpl}
        values={fullscreenZoomTpl ? createInitialFormValues(fullscreenZoomTpl) : null}
        coverDataUrl={docCover?.dataUrl}
        onClose={() => setFullscreenZoomTpl(null)}
      />

      {/* Hộp thoại "Tạo mẫu riêng của tôi" / Chỉnh sửa nhanh mẫu của tôi */}
      <CustomTemplateModal
        open={showCustomTemplateModal}
        initialTemplate={editingCustomTemplate}
        onClose={() => {
          setShowCustomTemplateModal(false);
          setEditingCustomTemplate(null);
        }}
        onSaved={(saved) => {
          setNotice(
            editingCustomTemplate
              ? `Đã cập nhật mẫu "${saved.name}".`
              : `Đã lưu mẫu riêng "${saved.name}" vào danh sách chọn mẫu.`
          );
          setCurrentPage(1);
        }}
      />

      {/* Xác nhận xóa mẫu riêng */}
      <ConfirmDialog
        open={Boolean(deletingCustomTemplate)}
        title="Xóa mẫu của tôi"
        description={
          deletingCustomTemplate
            ? `Bạn chắc chắn muốn xóa mẫu "${deletingCustomTemplate.name}" khỏi danh sách?`
            : ''
        }
        confirmLabel="Xóa mẫu"
        cancelLabel="Hủy"
        destructive
        onCancel={() => setDeletingCustomTemplate(null)}
        onConfirm={() => {
          if (!deletingCustomTemplate) return;
          const target = deletingCustomTemplate;
          setDeletingCustomTemplate(null);
          void deleteUserCustomTemplate(target.id).then(() => {
            setNotice(`Đã xóa mẫu "${target.name}".`);
          });
        }}
      />

    </div>
  );
}
