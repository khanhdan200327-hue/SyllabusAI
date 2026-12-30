import { diffWords } from 'diff';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Eye,
  FileCheck2,
  FileStack,
  FileText,
  FileUp,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { BatchFieldTableTab, type CustomFieldRow } from './BatchFieldTableTab.tsx';
import {
  BatchItemPreviewDrawer,
  type PreviewLoadedData,
} from './BatchItemPreviewDrawer.tsx';
import { CoverImageManager } from './CoverImageManager.tsx';
import {
  InlineCloudOrbAssistant,
  type AutoFillApplyPayload,
} from './InlineCloudOrbAssistant.tsx';
import {
  buildPrioritizedSourceForItem,
  extractFieldsFromPreviews,
  findBestExtractedFieldMatch,
  normalizeFieldKey,
  replacePhraseFlexible,
  splitHighlightedSegments,
  type ExtractedFieldRow,
  type FieldEditEntry,
} from '../lib/batchFieldExtractor.ts';
import {
  getAllDocumentCovers,
  getCoverObjectPositionClass,
  getDocumentCover,
  setDocumentCover,
  subscribeCoverChanges,
  type ResolvedDocumentCover,
} from '../lib/coverStore.ts';
import {
  DOCUMENT_STATUS_LABELS,
  extractFriendlyError,
  formatFileSize,
  normalizeCitation,
} from '../lib/format.ts';
import { BATCH_2026_DEMO_DOCUMENTS, SAMPLE_CYCLE_2027_UPDATE_NOTES } from '../lib/seedData.ts';
import {
  normalizeVietnameseFilename,
  normalizeVietnameseText,
} from '../lib/vietnameseText.ts';
import { extractUploadedFile, requestBatchCycleUpdate } from '../services/apiClient.ts';
import {
  ensureBatch2026DemoDocuments,
  getDocumentDetails,
  listTemplateSections,
  saveBatchCycleUpdateDocument,
} from '../services/repository.ts';
import type {
  BatchSaveMode,
  BatchUpdateSectionInput,
  BatchUpdateSectionResult,
  DocumentRecord,
  ExtractedSource,
  LlmProvider,
  ProviderStatus,
  SourceType,
  TemplateRecord,
  UserProfile,
  VersionSectionSnapshot,
} from '../types.ts';

interface BatchCycleUpdatePanelProps {
  user: UserProfile;
  documents: DocumentRecord[];
  templates: TemplateRecord[];
  providerStatuses: ProviderStatus[];
  maxUploadMb: number;
  selectedProvider: LlmProvider;
  selectedModel: string;
  onChangeProviderModel: (provider: LlmProvider, model: string) => void;
  onRefreshDocuments: () => Promise<void>;
  onGoToDocumentsList: () => void;
  onOpenDocumentInEditor?: (documentId: string) => void;
  onOpenTemplateInEditor?: (templateId: string) => void;
  demoTriggerCount?: number;
  clearDemoTriggerCount?: number;
  onProgressChange?: (step: 1 | 2 | 3) => void;
}

interface SelectableItem {
  key: string; // 'doc:<id>' | 'tmpl:<id>'
  kind: 'document' | 'template';
  id: string;
  title: string;
  code?: string;
  templateId: string;
  templateName: string;
  year: string | null;
  sectionCount: number;
  statusLabel: string;
  rawDoc?: DocumentRecord;
  rawTemplate?: TemplateRecord;
}

interface ReviewSectionState {
  sectionId: string;
  order: number;
  title: string;
  oldContent: string;
  newContent: string;
  changed: boolean;
  needsReview: boolean;
  changeSummary: string;
  status: 'filled' | 'missing';
  missingHint: string;
  missingQuestions: string[];
  citations: BatchUpdateSectionResult['citations'];
  isRequired: boolean;
  suggestedMaxLength: number;
  accepted: boolean;
}

interface ProcessedBatchItem {
  key: string;
  kind: 'document' | 'template';
  id: string;
  originalTitle: string;
  proposedTitle: string;
  templateId: string;
  templateName: string;
  currentVersion: number;
  runStatus: 'pending' | 'processing' | 'done' | 'error';
  errorMessage?: string;
  modelUsed?: string;
  processingMs: number;
  tokenCount: number;
  documentSummary: string;
  oldSectionsSnapshot: VersionSectionSnapshot[];
  sections: ReviewSectionState[];
  includeInSave: boolean;
  savedResult?: {
    documentId: string;
    versionNumber: number;
    backupVersionNumber?: number;
  };
}

interface ActiveSourceHighlight {
  sectionId: string;
  citationIndex: number;
  sentence: string;
  excerpt: string;
  location: string;
  sourceLabel: string;
}

function detectYear(text: string): string | null {
  const matches = text.match(/\b(202[0-9]|203[0-5])\b/g);
  if (!matches || matches.length === 0) return null;
  return matches[matches.length - 1];
}

function buildUpdatedTitle(originalTitle: string, oldCycle: string, newCycle: string): string {
  const trimmed = originalTitle.trim();
  if (oldCycle && newCycle && trimmed.includes(oldCycle)) {
    return trimmed.replaceAll(oldCycle, newCycle);
  }
  if (newCycle && !trimmed.includes(newCycle)) {
    return `${trimmed} (${newCycle})`;
  }
  return trimmed;
}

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

  if (matchIdx === -1 && query.length > 48) {
    const shortQuery = lowerQuery.slice(0, 48).trim();
    matchIdx = lowerText.indexOf(shortQuery);
    matchLen = shortQuery.length;
  }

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

  if (matchIdx === -1) return text;

  return (
    <>
      {text.slice(0, matchIdx)}
      <mark
        ref={markRef}
        className="rounded bg-amber-200 px-1 py-0.5 font-medium text-slate-950 ring-2 ring-amber-400/70"
      >
        {text.slice(matchIdx, matchIdx + matchLen)}
      </mark>
      {text.slice(matchIdx + matchLen)}
    </>
  );
}

export function BatchCycleUpdatePanel({
  user,
  documents,
  templates,
  providerStatuses,
  maxUploadMb,
  selectedProvider,
  selectedModel,
  onChangeProviderModel,
  onRefreshDocuments,
  onGoToDocumentsList,
  onOpenDocumentInEditor,
  onOpenTemplateInEditor,
  demoTriggerCount = 0,
  clearDemoTriggerCount = 0,
  onProgressChange,
}: BatchCycleUpdatePanelProps) {
  const canEdit = user.role === 'admin' || user.role === 'editor';

  // --- Selection state ---
  const [sourceScope, setSourceScope] = useState<'all' | 'document' | 'template'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [yearFilter, setYearFilter] = useState('all');
  const [templateFilter, setTemplateFilter] = useState('all');
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [seedingDemo, setSeedingDemo] = useState(false);

  // --- Preview drawer & inline summary cache (tránh đọc lặp Firestore) ---
  const [previewCache, setPreviewCache] = useState<Record<string, PreviewLoadedData>>({});
  const [expandedSummaryKeys, setExpandedSummaryKeys] = useState<Record<string, boolean>>({});
  const [summaryLoadingKeys, setSummaryLoadingKeys] = useState<Record<string, boolean>>({});
  const [summaryErrors, setSummaryErrors] = useState<Record<string, string>>({});
  const [previewDrawerKey, setPreviewDrawerKey] = useState<string | null>(null);
  const [previewDrawerLoading, setPreviewDrawerLoading] = useState(false);
  const [previewDrawerError, setPreviewDrawerError] = useState('');

  // --- Shared new-cycle input state ---
  const [inputTab, setInputTab] = useState<'fields' | 'source'>('fields');
  const [fieldEdits, setFieldEdits] = useState<Record<string, FieldEditEntry>>({});
  const [customRows, setCustomRows] = useState<CustomFieldRow[]>([]);
  const [scanningFields, setScanningFields] = useState(false);
  const [scanFieldsError, setScanFieldsError] = useState('');
  const [isTextFullscreen, setIsTextFullscreen] = useState(false);
  const [rawText, setRawText] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<ExtractedSource[]>([]);
  const [uploading, setUploading] = useState(false);
  const [oldCycle, setOldCycle] = useState('2026');
  const [newCycle, setNewCycle] = useState('2027');
  const [saveMode, setSaveMode] = useState<BatchSaveMode>('new_copy');
  const [batchCover, setBatchCover] = useState<ResolvedDocumentCover | null>(null);
  const [keepExistingCovers, setKeepExistingCovers] = useState(true);
  const [applyCoverToAll, setApplyCoverToAll] = useState(false);
  const [coverMap, setCoverMap] = useState<Record<string, ResolvedDocumentCover>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [orbUndoSnapshot, setOrbUndoSnapshot] = useState<{
    rawText: string;
    oldCycle: string;
    newCycle: string;
    fieldEdits: Record<string, FieldEditEntry>;
    customRows: CustomFieldRow[];
    previewCache: Record<string, PreviewLoadedData>;
    expandedSummaryKeys: Record<string, boolean>;
    voiceChangedTerms: string[];
    voiceUpdatedDocKeys: Record<string, boolean>;
  } | null>(null);
  const [voiceChangedTerms, setVoiceChangedTerms] = useState<string[]>([]);
  const [voiceUpdatedDocKeys, setVoiceUpdatedDocKeys] = useState<Record<string, boolean>>({});
  const [pendingVoiceAutoRun, setPendingVoiceAutoRun] = useState<null | 'run' | 'save'>(null);

  // --- Persistent accordion state for Column 2 ---
  type Col2AccordionKey =
    | 'voice_orb'
    | 'cycle_model'
    | 'source_fields'
    | 'cover_image'
    | 'save_mode';
  const ACCORDION_STORAGE_KEY = 'docuflow_batch_col2_accordions_v1';
  const [openAccordions, setOpenAccordions] = useState<Record<Col2AccordionKey, boolean>>(() => {
    const defaults: Record<Col2AccordionKey, boolean> = {
      voice_orb: true,
      cycle_model: true,
      source_fields: true,
      cover_image: false,
      save_mode: false,
    };
    try {
      const saved = window.localStorage.getItem(ACCORDION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Record<Col2AccordionKey, boolean>>;
        return { ...defaults, ...parsed, voice_orb: parsed.voice_orb ?? true };
      }
    } catch {
      // ignore
    }
    return defaults;
  });

  const toggleAccordion = (key: Col2AccordionKey) => {
    setOpenAccordions((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(ACCORDION_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // --- Execution & Review state ---
  const [isRunning, setIsRunning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [processedItems, setProcessedItems] = useState<ProcessedBatchItem[]>([]);
  const [activeReviewKey, setActiveReviewKey] = useState<string | null>(null);
  const [reviewSideTab, setReviewSideTab] = useState<'diff' | 'grounding'>('diff');
  const [activeHighlight, setActiveHighlight] = useState<ActiveSourceHighlight | null>(null);
  const [runCombinedSourceText, setRunCombinedSourceText] = useState('');
  const highlightMarkRef = useRef<HTMLElement | null>(null);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saveSummary, setSaveSummary] = useState<{
    savedCount: number;
    failedCount: number;
    saveMode: BatchSaveMode;
  } | null>(null);

  useEffect(() => {
    if (reviewSideTab === 'grounding' && activeHighlight && highlightMarkRef.current) {
      highlightMarkRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [reviewSideTab, activeHighlight]);

  // Combine saved documents & templates into unified selectable list
  const allItems = useMemo<SelectableItem[]>(() => {
    const docItems: SelectableItem[] = documents.map((d) => ({
      key: `doc:${d.id}`,
      kind: 'document',
      id: d.id,
      title: d.title,
      code: d.docCode,
      templateId: d.templateId,
      templateName: d.templateName,
      year: detectYear(`${d.title} ${d.docCode || ''}`),
      sectionCount: d.totalSections,
      statusLabel: DOCUMENT_STATUS_LABELS[d.status],
      rawDoc: d,
    }));

    const tmplItems: SelectableItem[] = templates.map((t) => ({
      key: `tmpl:${t.id}`,
      kind: 'template',
      id: t.id,
      title: t.name,
      code: `BM-v${t.version}`,
      templateId: t.id,
      templateName: t.name,
      year: detectYear(`${t.name} ${t.description}`),
      sectionCount: t.sectionCount,
      statusLabel: t.status === 'active' ? 'Biểu mẫu đang dùng' : 'Biểu mẫu nháp',
      rawTemplate: t,
    }));

    return [...docItems, ...tmplItems];
  }, [documents, templates]);

  const missing2026DemoCount = useMemo(() => {
    const existingIds = new Set(documents.map((d) => d.id));
    return BATCH_2026_DEMO_DOCUMENTS.filter((d) => !existingIds.has(d.id)).length;
  }, [documents]);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const item of allItems) {
      if (item.year) years.add(item.year);
    }
    return [...years].sort((a, b) => b.localeCompare(a));
  }, [allItems]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allItems.filter((item) => {
      if (sourceScope !== 'all' && item.kind !== sourceScope) return false;
      if (yearFilter !== 'all' && item.year !== yearFilter) return false;
      if (templateFilter !== 'all' && item.templateId !== templateFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.code || ''} ${item.templateName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allItems, sourceScope, yearFilter, templateFilter, searchTerm]);

  const selectedItems = useMemo(() => {
    const set = new Set(selectedKeys);
    return allItems.filter((item) => set.has(item.key));
  }, [allItems, selectedKeys]);

  const activeProviderMeta = useMemo(() => {
    return (
      providerStatuses.find((p) => p.provider === selectedProvider) ||
      providerStatuses[0] || {
        provider: 'gemini' as LlmProvider,
        label: 'Google Gemini',
        configured: true,
        defaultModel: 'gemini-3.5-flash-lite',
        models: ['gemini-3.5-flash-lite', 'gemini-helium'],
        note: '',
      }
    );
  }, [providerStatuses, selectedProvider]);

  const allFilteredSelected =
    filteredItems.length > 0 && filteredItems.every((item) => selectedKeys.includes(item.key));

  const toggleItem = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredItems.map((i) => i.key));
      setSelectedKeys((prev) => prev.filter((k) => !filteredSet.has(k)));
    } else {
      setSelectedKeys((prev) => {
        const merged = new Set([...prev, ...filteredItems.map((i) => i.key)]);
        return [...merged];
      });
    }
  };

  const fetchItemPreviewData = async (item: SelectableItem): Promise<PreviewLoadedData> => {
    const cached = previewCache[item.key];
    if (cached) return cached;

    let loaded: PreviewLoadedData;
    if (item.kind === 'document') {
      const details = await getDocumentDetails(item.id);
      if (!details) {
        throw new Error('Không tìm thấy dữ liệu đề cương này (có thể đã bị xóa).');
      }
      loaded = {
        kind: 'document',
        id: item.id,
        title: details.document.title,
        code: details.document.docCode,
        year: detectYear(`${details.document.title} ${details.document.docCode || ''}`),
        templateName: details.document.templateName,
        statusLabel: DOCUMENT_STATUS_LABELS[details.document.status],
        updatedAt: details.document.updatedAt,
        updatedByName: details.document.updatedByName,
        sourceExcerpt: details.document.sourceExcerpt || '',
        sections: [...details.sections]
          .sort((a, b) => a.order - b.order)
          .map((sec) => ({
            id: sec.id,
            order: sec.order,
            title: sec.title,
            content: sec.content || '',
            status: sec.status,
            isRequired: sec.isRequired,
          })),
      };
    } else {
      const tmplSecs = await listTemplateSections(item.id);
      loaded = {
        kind: 'template',
        id: item.id,
        title: item.title,
        code: item.code,
        year: item.year,
        templateName: item.templateName,
        statusLabel: item.statusLabel,
        updatedAt: item.rawTemplate?.updatedAt,
        updatedByName: item.rawTemplate?.updatedByName,
        sections: [...tmplSecs]
          .sort((a, b) => a.order - b.order)
          .map((ts) => ({
            id: ts.id,
            order: ts.order,
            title: ts.title,
            content: ts.promptGuide || '',
            isRequired: ts.isRequired,
          })),
      };
    }

    setPreviewCache((prev) => ({ ...prev, [item.key]: loaded }));
    return loaded;
  };

  const handleOpenPreview = async (item: SelectableItem) => {
    setPreviewDrawerKey(item.key);
    setPreviewDrawerError('');
    if (previewCache[item.key]) {
      setPreviewDrawerLoading(false);
      return;
    }
    setPreviewDrawerLoading(true);
    try {
      await fetchItemPreviewData(item);
    } catch (err) {
      setPreviewDrawerError(extractFriendlyError(err));
    } finally {
      setPreviewDrawerLoading(false);
    }
  };

  const handleToggleSummary = async (item: SelectableItem) => {
    const currentlyOpen = Boolean(expandedSummaryKeys[item.key]);
    if (currentlyOpen) {
      setExpandedSummaryKeys((prev) => ({ ...prev, [item.key]: false }));
      return;
    }

    setExpandedSummaryKeys((prev) => ({ ...prev, [item.key]: true }));
    setSummaryErrors((prev) => ({ ...prev, [item.key]: '' }));

    if (previewCache[item.key] || summaryLoadingKeys[item.key]) return;

    setSummaryLoadingKeys((prev) => ({ ...prev, [item.key]: true }));
    try {
      await fetchItemPreviewData(item);
    } catch (err) {
      setSummaryErrors((prev) => ({ ...prev, [item.key]: extractFriendlyError(err) }));
    } finally {
      setSummaryLoadingKeys((prev) => ({ ...prev, [item.key]: false }));
    }
  };

  const getFirstLineExcerpt = (content: string): string => {
    const cleaned = content.replace(/\s+/g, ' ').trim();
    if (!cleaned) return '(Chưa có nội dung)';
    const firstSentence = cleaned.split(/(?<=[.!?])\s+/)[0] || cleaned;
    return firstSentence.length > 96 ? `${firstSentence.slice(0, 96).trim()}…` : firstSentence;
  };

  // Tự động quét nội dung các tài liệu đang tích chọn (tái sử dụng previewCache, không đọc lặp)
  useEffect(() => {
    const missing = selectedItems.filter((item) => !previewCache[item.key]);
    if (missing.length === 0) {
      setScanningFields(false);
      setScanFieldsError('');
      return;
    }

    let cancelled = false;
    setScanningFields(true);
    setScanFieldsError('');

    void (async () => {
      try {
        for (const item of missing) {
          if (cancelled) return;
          await fetchItemPreviewData(item);
        }
      } catch (err) {
        if (!cancelled) {
          setScanFieldsError(extractFriendlyError(err));
        }
      } finally {
        if (!cancelled) {
          setScanningFields(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedItems, previewCache]);

  // Đóng hộp thoại phóng to văn bản bằng phím Escape
  useEffect(() => {
    if (!isTextFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsTextFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTextFullscreen]);

  const selectedPreviews = useMemo(() => {
    return selectedItems
      .map((item) => previewCache[item.key])
      .filter((p): p is PreviewLoadedData => Boolean(p));
  }, [selectedItems, previewCache]);

  const extractedRows = useMemo(() => {
    return extractFieldsFromPreviews(selectedPreviews, oldCycle);
  }, [selectedPreviews, oldCycle]);

  const mergedFieldEdits = useMemo(() => {
    const merged: Record<string, FieldEditEntry> = { ...fieldEdits };
    for (const row of customRows) {
      const oldV = row.oldValue.trim();
      const newV = row.newValue.trim();
      if (!oldV || !newV) continue;
      merged[normalizeFieldKey(oldV)] = {
        oldValue: oldV,
        newValue: newV,
        applyToAll: row.applyToAll,
        fieldLabel: 'Thay đổi tùy chỉnh',
        category: 'custom',
      };
    }
    return merged;
  }, [fieldEdits, customRows]);

  const activeEditCount = useMemo(() => {
    return Object.values(mergedFieldEdits).filter(
      (e) => e.oldValue.trim() && e.newValue.trim()
    ).length;
  }, [mergedFieldEdits]);

  const handleUpdateFieldEdit = (
    row: ExtractedFieldRow,
    patch: Partial<{ newValue: string; applyToAll: boolean }>
  ) => {
    const key = normalizeFieldKey(row.oldValue);
    setFieldEdits((prev) => {
      const existing = prev[key];
      const nextNew = patch.newValue !== undefined ? patch.newValue : existing?.newValue || '';
      const nextApply =
        patch.applyToAll !== undefined
          ? patch.applyToAll
          : existing
            ? existing.applyToAll
            : true;

      if (!nextNew.trim()) {
        if (patch.applyToAll !== undefined) {
          return {
            ...prev,
            [key]: {
              oldValue: row.oldValue,
              newValue: '',
              applyToAll: nextApply,
              originDocKey: existing?.originDocKey || row.docKeys[0],
              fieldLabel: row.fieldLabel,
              category: row.category,
            },
          };
        }
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }

      return {
        ...prev,
        [key]: {
          oldValue: row.oldValue,
          newValue: nextNew,
          applyToAll: nextApply,
          originDocKey: existing?.originDocKey || row.docKeys[0],
          fieldLabel: row.fieldLabel,
          category: row.category,
        },
      };
    });
  };

  const handleSaveInlineEdit = (entry: FieldEditEntry) => {
    const key = normalizeFieldKey(entry.oldValue);
    setFieldEdits((prev) => ({
      ...prev,
      [key]: entry,
    }));
    // Nếu trùng với dòng tùy chỉnh thì đồng bộ luôn
    setCustomRows((prev) =>
      prev.map((row) =>
        normalizeFieldKey(row.oldValue) === key
          ? { ...row, newValue: entry.newValue, applyToAll: entry.applyToAll }
          : row
      )
    );
  };

  const handleClearInlineEdit = (oldValue: string) => {
    const key = normalizeFieldKey(oldValue);
    setFieldEdits((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    setCustomRows((prev) =>
      prev.map((row) =>
        normalizeFieldKey(row.oldValue) === key ? { ...row, newValue: '' } : row
      )
    );
  };

  const handleAddCustomRow = () => {
    setCustomRows((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        oldValue: '',
        newValue: '',
        applyToAll: true,
      },
    ]);
  };

  const handleUpdateCustomRow = (
    id: string,
    patch: Partial<{ oldValue: string; newValue: string; applyToAll: boolean }>
  ) => {
    setCustomRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleRemoveCustomRow = (id: string) => {
    setCustomRows((prev) => prev.filter((r) => r.id !== id));
  };

  // Nạp ảnh bìa đã lưu trong IndexedDB để hiển thị ảnh thu nhỏ trên thẻ tài liệu
  useEffect(() => {
    let active = true;
    const refreshCovers = () => {
      void getAllDocumentCovers().then((map) => {
        if (active) setCoverMap(map);
      });
    };
    refreshCovers();
    const unsub = subscribeCoverChanges(refreshCovers);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Lắng nghe nút "Dùng thử dữ liệu mẫu" hợp nhất ở đầu trang
  useEffect(() => {
    if (demoTriggerCount <= 0) return;
    setRawText(SAMPLE_CYCLE_2027_UPDATE_NOTES);
    if (!oldCycle.trim()) setOldCycle('2026');
    if (!newCycle.trim()) setNewCycle('2027');
    if (canEdit) {
      void handleLoadDemo2026();
    }
  }, [demoTriggerCount]);

  // Lắng nghe nút "Xóa dữ liệu Demo"
  useEffect(() => {
    if (clearDemoTriggerCount <= 0) return;
    setRawText('');
    setFieldEdits({});
    setCustomRows([]);
    setSelectedKeys([]);
    setNotice('Đã dọn sạch nội dung mẫu 2027 khỏi biểu mẫu cập nhật hàng loạt.');
  }, [clearDemoTriggerCount]);

  // Báo tiến độ 3 bước lên thanh chỉ dẫn ở đầu trang
  useEffect(() => {
    if (!onProgressChange) return;
    if (processedItems.length > 0) {
      onProgressChange(3);
    } else if (selectedItems.length > 0) {
      onProgressChange(2);
    } else {
      onProgressChange(1);
    }
  }, [selectedItems.length, processedItems.length, onProgressChange]);

  const handleLoadDemo2026 = async () => {
    if (!canEdit) return;
    setSeedingDemo(true);
    setError('');
    setNotice('');
    try {
      const written = await ensureBatch2026DemoDocuments(user);
      await onRefreshDocuments();
      if (written > 0) {
        setNotice(`Đã nạp bổ sung ${written} bộ đề cương mẫu năm 2026 để bạn chạy thử ngay.`);
        setYearFilter('2026');
        setSourceScope('document');
      } else {
        setNotice('Các bộ đề cương mẫu năm 2026 đã có sẵn trong danh sách.');
      }
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setError('');
    setNotice('');

    const added: ExtractedSource[] = [];
    const failures: string[] = [];

    for (const file of Array.from(fileList)) {
      if (file.size > maxUploadMb * 1024 * 1024) {
        failures.push(`${file.name} vượt quá ${maxUploadMb} MB`);
        continue;
      }
      try {
        const extracted = await extractUploadedFile(file);
        added.push({
          ...extracted,
          fileName: normalizeVietnameseFilename(extracted.fileName),
          text: normalizeVietnameseText(extracted.text),
        });
      } catch (err) {
        failures.push(`${file.name}: ${extractFriendlyError(err)}`);
      }
    }

    if (added.length > 0) {
      setAttachedFiles((prev) => [...prev, ...added]);
      setNotice(`Đã đính kèm thành công ${added.length} tệp nguồn mới.`);
    }
    if (failures.length > 0) {
      setError(`Một số tệp không nạp được: ${failures.join(' | ')}`);
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const buildCombinedSource = (): {
    combinedText: string;
    sourceType: SourceType;
    sourceFileName: string;
    sourceFiles: string[];
  } => {
    const blocks: string[] = [];
    const fileLabels: string[] = [];

    if (rawText.trim()) {
      blocks.push(`=== NGUỒN: Văn bản dán tay ===\n${rawText.trim()}`);
      fileLabels.push('Văn bản dán tay');
    }
    for (const f of attachedFiles) {
      blocks.push(`=== NGUỒN: ${f.fileName} ===\n${f.text.trim()}`);
      fileLabels.push(f.fileName);
    }

    const totalSources = (rawText.trim() ? 1 : 0) + attachedFiles.length;
    const sourceType: SourceType =
      totalSources > 1 ? 'multi' : attachedFiles.length === 1 ? attachedFiles[0].sourceType : 'text';

    return {
      combinedText: blocks.join('\n\n'),
      sourceType,
      sourceFileName: fileLabels.join(', '),
      sourceFiles: fileLabels,
    };
  };

  const handleRunBatchUpdate = async () => {
    if (!canEdit || isRunning) return;
    setError('');
    setNotice('');
    setSaveSummary(null);

    if (selectedItems.length === 0) {
      setError('Vui lòng tích chọn ít nhất 1 bộ tài liệu hoặc biểu mẫu để cập nhật.');
      return;
    }

    const hasDirectEdits = activeEditCount > 0;
    const hasFiles = attachedFiles.length > 0;
    const hasPastedText = rawText.trim().length >= 10;

    if (!hasDirectEdits && !hasFiles && !hasPastedText) {
      setError(
        'Vui lòng điền ít nhất 1 giá trị mới trong Bảng trường / ngăn Xem trước, đính kèm tệp nguồn (.docx, .pdf, .txt), hoặc dán văn bản mới.'
      );
      return;
    }

    if (!activeProviderMeta.configured) {
      setError(activeProviderMeta.note || 'Mô hình AI đã chọn chưa được cấu hình trên máy chủ.');
      return;
    }

    const cleanOld = oldCycle.trim();
    const cleanNew = newCycle.trim();
    const previewCombinedSource = buildPrioritizedSourceForItem({
      itemKey: selectedItems[0].key,
      fieldEdits: mergedFieldEdits,
      attachedFiles,
      rawText,
    }).combinedText;
    setRunCombinedSourceText(previewCombinedSource);
    setActiveHighlight(null);
    setReviewSideTab('diff');

    // Initialize progress queue
    const initialQueue: ProcessedBatchItem[] = selectedItems.map((item) => ({
      key: item.key,
      kind: item.kind,
      id: item.id,
      originalTitle: item.title,
      proposedTitle: buildUpdatedTitle(item.title, cleanOld, cleanNew),
      templateId: item.templateId,
      templateName: item.templateName,
      currentVersion: item.rawDoc?.currentVersion || 1,
      runStatus: 'pending',
      processingMs: 0,
      tokenCount: 0,
      documentSummary: '',
      oldSectionsSnapshot: [],
      sections: [],
      includeInSave: true,
    }));

    setProcessedItems(initialQueue);
    setActiveReviewKey(initialQueue[0]?.key || null);
    setIsRunning(true);

    let successCount = 0;
    let failCount = 0;

    for (const item of selectedItems) {
      setProcessedItems((prev) =>
        prev.map((row) => (row.key === item.key ? { ...row, runStatus: 'processing' } : row))
      );

      try {
        let inputSections: BatchUpdateSectionInput[] = [];
        let oldSnapshot: VersionSectionSnapshot[] = [];
        let currentVersion = 1;

        if (item.kind === 'document') {
          const details = await getDocumentDetails(item.id);
          if (!details) {
            throw new Error('Không tìm thấy dữ liệu đề cương này (có thể đã bị xóa).');
          }
          currentVersion = details.document.currentVersion || 1;
          let tmplGuideMap = new Map<string, string>();
          try {
            const tSecs = await listTemplateSections(details.document.templateId);
            tmplGuideMap = new Map(tSecs.map((ts) => [ts.id, ts.promptGuide]));
          } catch {
            // Template might have been archived; continue safely
          }

          const sortedSecs = [...details.sections].sort((a, b) => a.order - b.order);
          inputSections = sortedSecs.map((sec) => ({
            id: sec.id,
            order: sec.order,
            title: sec.title,
            promptGuide: tmplGuideMap.get(sec.id) || `Cập nhật nội dung mục "${sec.title}".`,
            isRequired: Boolean(sec.isRequired),
            suggestedMaxLength: sec.suggestedMaxLength || 700,
            currentContent: sec.content || '',
          }));
          oldSnapshot = sortedSecs.map((sec) => ({
            id: sec.id,
            order: sec.order,
            title: sec.title,
            content: sec.content || '',
            status: sec.status,
            missingHint: sec.missingHint || '',
            missingQuestions: sec.missingQuestions || [],
            citations: sec.citations || [],
          }));
        } else {
          const tmplSecs = await listTemplateSections(item.id);
          const sortedSecs = [...tmplSecs].sort((a, b) => a.order - b.order);
          inputSections = sortedSecs.map((ts) => ({
            id: ts.id,
            order: ts.order,
            title: ts.title,
            promptGuide: ts.promptGuide,
            isRequired: ts.isRequired,
            suggestedMaxLength: ts.suggestedMaxLength,
            currentContent: '',
          }));
          oldSnapshot = sortedSecs.map((ts) => ({
            id: ts.id,
            order: ts.order,
            title: ts.title,
            content: '',
            status: 'missing',
            missingHint: '',
            missingQuestions: [],
            citations: [],
          }));
        }

        if (inputSections.length === 0) {
          throw new Error('Tài liệu này chưa có cấu trúc mục để cập nhật.');
        }

        const { combinedText: itemCombinedText } = buildPrioritizedSourceForItem({
          itemKey: item.key,
          fieldEdits: mergedFieldEdits,
          attachedFiles,
          rawText,
        });

        const aiResult = await requestBatchCycleUpdate({
          provider: selectedProvider,
          model: selectedModel,
          documentTitle: item.title,
          templateName: item.templateName,
          isTemplateOnly: item.kind === 'template',
          oldCycle: cleanOld,
          newCycle: cleanNew,
          sections: inputSections,
          sourceText: itemCombinedText.slice(0, 118000),
        });

        const inputById = new Map(inputSections.map((s) => [s.id, s]));
        const reviewSections: ReviewSectionState[] = aiResult.sections.map((resSec) => {
          const orig = inputById.get(resSec.sectionId);
          return {
            sectionId: resSec.sectionId,
            order: resSec.order,
            title: resSec.title,
            oldContent: orig?.currentContent || '',
            newContent: resSec.content,
            changed: resSec.changed,
            needsReview: resSec.needsReview,
            changeSummary: resSec.changeSummary,
            status: resSec.status,
            missingHint: resSec.missingHint,
            missingQuestions: resSec.missingQuestions,
            citations: resSec.citations || [],
            isRequired: Boolean(orig?.isRequired),
            suggestedMaxLength: orig?.suggestedMaxLength || 700,
            accepted: true,
          };
        });

        setProcessedItems((prev) =>
          prev.map((row) =>
            row.key === item.key
              ? {
                  ...row,
                  runStatus: 'done',
                  currentVersion,
                  modelUsed: aiResult.modelUsed,
                  processingMs: aiResult.processingMs,
                  tokenCount: aiResult.tokenCount,
                  documentSummary: aiResult.documentSummary,
                  oldSectionsSnapshot: oldSnapshot,
                  sections: reviewSections,
                  includeInSave: true,
                }
              : row
          )
        );
        successCount += 1;
      } catch (err) {
        failCount += 1;
        setProcessedItems((prev) =>
          prev.map((row) =>
            row.key === item.key
              ? {
                  ...row,
                  runStatus: 'error',
                  includeInSave: false,
                  errorMessage: extractFriendlyError(err),
                }
              : row
          )
        );
      }
    }

    setIsRunning(false);
    if (successCount > 0) {
      setNotice(
        `Đã xử lý xong ${successCount}/${selectedItems.length} bộ tài liệu${
          failCount > 0 ? ` (${failCount} lỗi)` : ''
        }. Vui lòng đối chiếu thay đổi (Diff) và duyệt từng mục trước khi bấm lưu.`
      );
    } else if (failCount > 0) {
      setError('Không xử lý được bộ tài liệu nào. Vui lòng kiểm tra thông báo lỗi trên từng mục.');
    }
  };

  const activeReviewItem = useMemo(() => {
    return processedItems.find((p) => p.key === activeReviewKey) || processedItems[0] || null;
  }, [processedItems, activeReviewKey]);

  const toggleSectionAccepted = (itemKey: string, sectionId: string) => {
    setProcessedItems((prev) =>
      prev.map((item) =>
        item.key !== itemKey
          ? item
          : {
              ...item,
              sections: item.sections.map((sec) =>
                sec.sectionId === sectionId ? { ...sec, accepted: !sec.accepted } : sec
              ),
            }
      )
    );
  };

  const toggleAllSectionsForItem = (itemKey: string, accept: boolean) => {
    setProcessedItems((prev) =>
      prev.map((item) =>
        item.key !== itemKey
          ? item
          : {
              ...item,
              sections: item.sections.map((sec) => ({ ...sec, accepted: accept })),
            }
      )
    );
  };

  const toggleIncludeItemInSave = (itemKey: string) => {
    setProcessedItems((prev) =>
      prev.map((item) =>
        item.key === itemKey && item.runStatus === 'done' && !item.savedResult
          ? { ...item, includeInSave: !item.includeInSave }
          : item
      )
    );
  };

  const updateProposedTitle = (itemKey: string, nextTitle: string) => {
    setProcessedItems((prev) =>
      prev.map((item) => (item.key === itemKey ? { ...item, proposedTitle: nextTitle } : item))
    );
  };

  const readyToSaveItems = useMemo(() => {
    return processedItems.filter(
      (item) => item.runStatus === 'done' && item.includeInSave && !item.savedResult
    );
  }, [processedItems]);

  const handleSaveAllApproved = async () => {
    if (!canEdit || isSaving || readyToSaveItems.length === 0) return;
    setIsSaving(true);
    setError('');
    setNotice('');

    const { sourceType, sourceFileName, sourceFiles } = buildCombinedSource();
    let savedCount = 0;
    let failedCount = 0;

    for (const item of readyToSaveItems) {
      try {
        const finalSections = item.sections.map((sec) => {
          if (sec.accepted) {
            return {
              sectionId: sec.sectionId,
              order: sec.order,
              title: sec.title,
              status: sec.status,
              content: sec.newContent,
              missingHint: sec.missingHint,
              missingQuestions: sec.missingQuestions,
              citations: sec.citations,
              isRequired: sec.isRequired,
              suggestedMaxLength: sec.suggestedMaxLength,
            };
          }
          // Hoàn tác về nội dung cũ của mục
          const oldSnap = item.oldSectionsSnapshot.find((o) => o.id === sec.sectionId);
          return {
            sectionId: sec.sectionId,
            order: sec.order,
            title: sec.title,
            status: (oldSnap?.status || (sec.oldContent.trim() ? 'edited' : 'missing')) as
              | 'filled'
              | 'missing'
              | 'edited',
            content: sec.oldContent || '',
            missingHint: oldSnap?.missingHint || '',
            missingQuestions: oldSnap?.missingQuestions || [],
            citations: oldSnap?.citations || [],
            isRequired: sec.isRequired,
            suggestedMaxLength: sec.suggestedMaxLength,
          };
        });

        const res = await saveBatchCycleUpdateDocument({
          actor: user,
          saveMode,
          sourceKind: item.kind,
          sourceDocumentId: item.kind === 'document' ? item.id : undefined,
          currentVersion: item.currentVersion,
          title: item.proposedTitle.trim() || item.originalTitle,
          originalTitle: item.originalTitle,
          templateId: item.templateId,
          templateName: item.templateName,
          oldCycle: oldCycle.trim(),
          newCycle: newCycle.trim(),
          sourceType,
          sourceFileName,
          sourceFiles,
          sourceExcerpt: runCombinedSourceText,
          modelUsed: item.modelUsed || selectedModel,
          processingMs: item.processingMs,
          tokenCount: item.tokenCount,
          oldSections: item.oldSectionsSnapshot,
          updatedSections: finalSections,
        });

        // Lưu ảnh bìa kèm theo hồ sơ và phiên bản mới (nếu chọn áp dụng ảnh bìa mới hoặc giữ ảnh cũ)
        if (applyCoverToAll && batchCover && !keepExistingCovers) {
          await setDocumentCover(
            `doc:${res.documentId}`,
            {
              coverId: batchCover.coverId,
              aspect: batchCover.aspect,
              position: batchCover.position,
              overlayOpacity: batchCover.overlayOpacity,
              updatedAt: new Date().toISOString(),
            },
            res.versionNumber
          );
        } else if (item.kind === 'document') {
          const oldCover = await getDocumentCover(`doc:${item.id}`);
          if (oldCover) {
            await setDocumentCover(
              `doc:${res.documentId}`,
              {
                coverId: oldCover.coverId,
                aspect: oldCover.aspect,
                position: oldCover.position,
                overlayOpacity: oldCover.overlayOpacity,
                updatedAt: new Date().toISOString(),
              },
              res.versionNumber
            );
          }
        }

        setProcessedItems((prev) =>
          prev.map((row) => (row.key === item.key ? { ...row, savedResult: res } : row))
        );
        savedCount += 1;
      } catch (err) {
        failedCount += 1;
        setProcessedItems((prev) =>
          prev.map((row) =>
            row.key === item.key
              ? { ...row, errorMessage: `Lỗi khi lưu: ${extractFriendlyError(err)}` }
              : row
          )
        );
      }
    }

    if (saveMode === 'overwrite' && savedCount > 0) {
      const savedDocKeys = readyToSaveItems
        .filter((item) => item.kind === 'document')
        .map((item) => item.key);
      if (savedDocKeys.length > 0) {
        setPreviewCache((prev) => {
          const next = { ...prev };
          for (const k of savedDocKeys) delete next[k];
          return next;
        });
      }
    }

    await onRefreshDocuments();
    setIsSaving(false);
    setSaveSummary({ savedCount, failedCount, saveMode });

    if (savedCount > 0) {
      setNotice(
        saveMode === 'overwrite'
          ? `Đã lưu ghi đè ${savedCount} bộ tài liệu (kèm bản sao lưu tự động trong Lịch sử Phiên bản).`
          : `Đã tạo bản sao phiên bản mới cho ${savedCount} bộ tài liệu vào Quản lý Đề cương và Lịch sử Phiên bản.`
      );
    }
    if (failedCount > 0) {
      setError(`Có ${failedCount} bộ tài liệu chưa lưu được. Vui lòng thử lưu lại.`);
    }
  };

  useEffect(() => {
    if (!pendingVoiceAutoRun || isRunning || isSaving) return;
    const action = pendingVoiceAutoRun;
    setPendingVoiceAutoRun(null);
    if (action === 'save' && readyToSaveItems.length > 0) {
      void handleSaveAllApproved();
    } else if (selectedItems.length > 0) {
      void handleRunBatchUpdate();
    }
  }, [
    pendingVoiceAutoRun,
    isRunning,
    isSaving,
    readyToSaveItems.length,
    selectedItems.length,
    oldCycle,
    newCycle,
    mergedFieldEdits,
    rawText,
  ]);

  const openCitationInSource = (
    sectionId: string,
    citationIndex: number,
    rawCitation: BatchUpdateSectionResult['citations'][number]
  ) => {
    const norm = normalizeCitation(rawCitation);
    setActiveHighlight({
      sectionId,
      citationIndex,
      sentence: norm.sentence,
      excerpt: norm.excerpt,
      location: norm.location,
      sourceLabel: norm.sourceLabel,
    });
    setReviewSideTab('grounding');
  };

  const processedDoneCount = processedItems.filter((p) => p.runStatus === 'done').length;

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-red-300/70 dark:border-rose-400/35 bg-red-50/88 dark:bg-rose-950/65 px-4 py-3 text-sm text-red-900 dark:text-rose-100">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-300/70 dark:border-emerald-400/35 bg-emerald-50/88 dark:bg-emerald-950/60 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-100">
          {notice}
        </div>
      )}

      {/* TOP 2-COLUMN CONFIGURATION: SELECTION + SHARED SOURCE INPUT */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* LEFT: Select saved documents & templates */}
        <section className="lg:col-span-6 rounded-xl border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <FileStack className="h-4 w-4 text-[#0F9D81] dark:text-emerald-300" />
                1. Chọn bộ tài liệu &amp; biểu mẫu cần cập nhật
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                Tích chọn 1, nhiều hoặc tất cả đề cương / biểu mẫu từ Quản lý Đề cương và Quản lý Biểu mẫu.
              </p>
            </div>
            <span className="inline-flex items-center rounded-md border border-[#0F9D81]/35 bg-[#0F9D81]/10 px-2.5 py-1 text-xs font-semibold text-[#0F2942] dark:text-emerald-200 tabular-nums whitespace-nowrap">
              Đã chọn {selectedItems.length} bộ tài liệu
            </span>
          </div>

          {/* Search + filters */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm theo tên bộ tài liệu, mã hồ sơ hoặc biểu mẫu..."
                className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 dark:bg-slate-950/42 pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={sourceScope}
                onChange={(e) => setSourceScope(e.target.value as 'all' | 'document' | 'template')}
                aria-label="Lọc loại nguồn"
                className="rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 dark:bg-slate-950/42 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100"
              >
                <option value="all">Tất cả ({allItems.length})</option>
                <option value="document">Đề cương đã lưu ({documents.length})</option>
                <option value="template">Biểu mẫu ({templates.length})</option>
              </select>

              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                aria-label="Lọc theo năm"
                className="rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 dark:bg-slate-950/42 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100"
              >
                <option value="all">Tất cả các năm</option>
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    Năm {y}
                  </option>
                ))}
              </select>

              <select
                value={templateFilter}
                onChange={(e) => setTemplateFilter(e.target.value)}
                aria-label="Lọc theo biểu mẫu"
                className="rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 dark:bg-slate-950/42 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100"
              >
                <option value="all">Mọi biểu mẫu</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Select all & Demo seed bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-y border-slate-900/10 dark:border-white/12 py-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 select-none">
              <input
                type="checkbox"
                checked={allFilteredSelected}
                onChange={toggleSelectAllFiltered}
                disabled={filteredItems.length === 0}
                className="h-3.5 w-3.5 rounded border-slate-400 accent-[#0F9D81]"
              />
              <span>
                {allFilteredSelected
                  ? `Bỏ chọn tất cả (${filteredItems.length})`
                  : `Chọn tất cả đang hiển thị (${filteredItems.length})`}
              </span>
            </label>

            <div className="flex items-center gap-2">
              {selectedKeys.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedKeys([])}
                  className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline"
                >
                  Xóa chọn
                </button>
              )}
              {missing2026DemoCount > 0 && seedingDemo && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#0F9D81]">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Đang nạp bộ mẫu...
                </span>
              )}
            </div>
          </div>

          {/* List of selectable items */}
          <div className="max-h-[380px] overflow-y-auto space-y-1.5 pr-1">
            {filteredItems.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-900/15 dark:border-white/16 py-8 text-center text-xs text-slate-600 dark:text-slate-400">
                Không tìm thấy bộ tài liệu hoặc biểu mẫu nào khớp bộ lọc.
              </div>
            ) : (
              filteredItems.map((item) => {
                const checked = selectedKeys.includes(item.key);
                const summaryOpen = Boolean(expandedSummaryKeys[item.key]);
                const summaryLoading = Boolean(summaryLoadingKeys[item.key]);
                const summaryError = summaryErrors[item.key];
                const cachedPreview = previewCache[item.key];

                return (
                  <div
                    key={item.key}
                    className={`rounded-lg border px-3 py-2.5 transition-colors ${
                      checked
                        ? 'border-[#0F9D81]/60 bg-[#0F9D81]/8 dark:border-emerald-400/45 dark:bg-emerald-500/12'
                        : 'border-slate-900/10 bg-white/40 hover:bg-white/68 dark:border-white/10 dark:bg-slate-950/30 dark:hover:bg-white/8'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <label className="mt-0.5 flex cursor-pointer items-center shrink-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItem(item.key)}
                          aria-label={`Chọn ${item.title}`}
                          className="h-4 w-4 rounded border-slate-400 accent-[#0F9D81]"
                        />
                      </label>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            {coverMap[item.key] && (
                              <div className="mt-0.5 h-10 w-14 shrink-0 overflow-hidden rounded border border-slate-900/12 bg-slate-900 dark:border-white/15">
                                <img
                                  src={coverMap[item.key].dataUrl}
                                  alt=""
                                  className={`h-full w-full object-cover ${getCoverObjectPositionClass(coverMap[item.key].position)}`}
                                />
                              </div>
                            )}
                            <label
                              onClick={() => toggleItem(item.key)}
                              className="cursor-pointer text-xs font-semibold text-slate-900 dark:text-white leading-snug"
                            >
                              {item.title}
                            </label>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleOpenPreview(item);
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-900/15 bg-white/75 px-2 py-1 text-[11px] font-medium text-[#0F2942] transition-colors hover:border-[#0F9D81]/60 hover:bg-white dark:border-white/18 dark:bg-white/10 dark:text-emerald-200 dark:hover:bg-white/18 whitespace-nowrap"
                          >
                            <Eye className="h-3 w-3" />
                            Xem trước
                          </button>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                          <span
                            className={`font-medium ${
                              item.kind === 'template'
                                ? 'text-indigo-700 dark:text-indigo-300'
                                : 'text-[#0F9D81] dark:text-emerald-300'
                            }`}
                          >
                            {item.kind === 'template' ? 'Biểu mẫu' : 'Đề cương'}
                          </span>
                          {item.code && <span className="font-mono">{item.code}</span>}
                          {item.year && <span className="font-medium">· Năm {item.year}</span>}
                          <span>· {item.sectionCount} mục</span>
                          <span>· {item.statusLabel}</span>
                          {voiceUpdatedDocKeys[item.key] && (
                            <span className="rounded bg-amber-300/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-950">
                              Vừa sửa chi tiết
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleSummary(item);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F9D81] hover:underline dark:text-emerald-300"
                          >
                            {summaryOpen ? (
                              <>
                                <ChevronUp className="h-3 w-3" /> Ẩn tóm tắt
                              </>
                            ) : (
                              <>
                                <ChevronDown className="h-3 w-3" /> Mở tóm tắt
                              </>
                            )}
                          </button>
                        </div>

                        {summaryOpen && (
                          <div className="mt-2 rounded-md border border-slate-900/10 bg-white/60 p-2.5 text-[11px] dark:border-white/12 dark:bg-slate-950/48">
                            {summaryLoading ? (
                              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                                <Loader2 className="h-3 w-3 animate-spin text-[#0F9D81]" />
                                Đang tải tóm tắt các mục...
                              </div>
                            ) : summaryError ? (
                              <p className="text-red-700 dark:text-rose-300">{summaryError}</p>
                            ) : cachedPreview && cachedPreview.sections.length > 0 ? (
                              <ul className="space-y-1.5">
                                {cachedPreview.sections.map((sec) => {
                                  const excerpt = getFirstLineExcerpt(sec.content);
                                  const segs = splitHighlightedSegments(excerpt, voiceChangedTerms);
                                  return (
                                    <li key={sec.id} className="leading-snug">
                                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                                        {sec.order}. {sec.title}
                                      </div>
                                      <div className="truncate text-slate-600 dark:text-slate-300">
                                        {segs.map((seg, si) =>
                                          seg.highlighted ? (
                                            <mark
                                              key={si}
                                              className="rounded bg-amber-300/85 px-0.5 font-semibold text-slate-950"
                                            >
                                              {seg.text}
                                            </mark>
                                          ) : (
                                            <span key={si}>{seg.text}</span>
                                          )
                                        )}
                                      </div>
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : (
                              <span className="italic text-slate-500 dark:text-slate-400">
                                Chưa có mục nào để tóm tắt.
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* RIGHT: Shared new-cycle input & options (Accordion sections with localStorage persistence) */}
        <section className="lg:col-span-6 rounded-xl border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 p-5 space-y-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <FileUp className="h-4 w-4 text-[#0F9D81] dark:text-emerald-300" />
              2. Nguồn nội dung mới &amp; thiết lập chu kỳ
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              Nội dung này sẽ được dùng chung để đối chiếu và cập nhật cho mọi tài liệu đã tích chọn.
            </p>
          </div>

          {/* Accordion 0: Quả cầu tròn mây AI giọng nói & soạn thảo (mặc định mở sẵn) */}
          <InlineCloudOrbAssistant
            title="Trợ lý AI giọng nói & soạn thảo"
            modeLabel={`Cập nhật từ bộ tài liệu có sẵn (${selectedItems.length} tài liệu)`}
            selectedModel={selectedModel}
            isOpen={openAccordions.voice_orb}
            onToggleOpen={() => toggleAccordion('voice_orb')}
            contextSummary={[
              `Chu kỳ hiện tại: ${oldCycle || '—'} → ${newCycle || '—'}`,
              selectedItems.length > 0
                ? `Bộ tài liệu đang chọn (${selectedItems.length}):\n- ${selectedItems
                    .map((i) => i.title)
                    .join('\n- ')}`
                : 'Chưa chọn bộ tài liệu nào.',
              extractedRows.length > 0
                ? `Các trường biến động đã bóc trong "Bảng trường cần sửa":\n- ${extractedRows
                    .slice(0, 32)
                    .map((r) => `${r.fieldLabel}: "${r.oldValue}"`)
                    .join('\n- ')}`
                : '',
              selectedPreviews.length > 0
                ? `Trích đoạn các mục tài liệu đang chọn:\n${selectedPreviews
                    .slice(0, 3)
                    .map(
                      (p) =>
                        `[${p.title}]\n${p.sections
                          .slice(0, 6)
                          .map((s) => `${s.order}. ${s.title}: ${s.content.slice(0, 220)}`)
                          .join('\n')}`
                    )
                    .join('\n\n')}`
                : '',
              rawText.trim() ? `Nội dung nguồn hiện có:\n${rawText.trim().slice(0, 1200)}` : '',
            ]
              .filter(Boolean)
              .join('\n')}
            onAutoFill={(payload: AutoFillApplyPayload) => {
              const clonedCache: Record<string, PreviewLoadedData> = {};
              for (const [k, val] of Object.entries(previewCache)) {
                clonedCache[k] = {
                  ...val,
                  sections: val.sections.map((s) => ({ ...s })),
                };
              }
              setOrbUndoSnapshot({
                rawText,
                oldCycle,
                newCycle,
                fieldEdits: { ...fieldEdits },
                customRows: customRows.map((r) => ({ ...r })),
                previewCache: clonedCache,
                expandedSummaryKeys: { ...expandedSummaryKeys },
                voiceChangedTerms: [...voiceChangedTerms],
                voiceUpdatedDocKeys: { ...voiceUpdatedDocKeys },
              });

              const nextAccordions = { ...openAccordions };
              let shouldPersistAcc = false;

              if (payload.oldCycle) {
                setOldCycle(payload.oldCycle);
                nextAccordions.cycle_model = true;
                shouldPersistAcc = true;
              }
              if (payload.newCycle) {
                setNewCycle(payload.newCycle);
                nextAccordions.cycle_model = true;
                shouldPersistAcc = true;
              }

              const incomingReplacements = [
                ...(payload.replacements ?? []),
                ...(payload.fieldUpdates ?? []).map((u) => ({
                  oldValue: u.oldValue,
                  newValue: u.newValue,
                  scope: u.scope ?? ('selected' as const),
                })),
              ].filter((r) => r.oldValue.trim() && r.newValue.trim());

              if (
                payload.oldCycle &&
                payload.newCycle &&
                payload.oldCycle.trim() !== payload.newCycle.trim() &&
                !incomingReplacements.some(
                  (r) => normalizeFieldKey(r.oldValue) === normalizeFieldKey(payload.oldCycle!)
                )
              ) {
                incomingReplacements.push({
                  oldValue: payload.oldCycle.trim(),
                  newValue: payload.newCycle.trim(),
                  scope: 'all',
                });
              }

              const newlyChangedTerms: string[] = [];

              if (incomingReplacements.length > 0) {
                nextAccordions.source_fields = true;
                shouldPersistAcc = true;
                setInputTab('fields');

                setFieldEdits((prevEdits) => {
                  const updated = { ...prevEdits };
                  const newCustomRows: CustomFieldRow[] = [];
                  const updatedCustomByKey = new Map<string, string>();

                  for (const rep of incomingReplacements) {
                    const cleanOld = rep.oldValue.trim();
                    const cleanNew = rep.newValue.trim();
                    newlyChangedTerms.push(cleanNew);

                    const matchedRow = findBestExtractedFieldMatch(extractedRows, cleanOld);
                    if (matchedRow) {
                      const rk = normalizeFieldKey(matchedRow.oldValue);
                      updated[rk] = {
                        oldValue: matchedRow.oldValue,
                        newValue: cleanNew,
                        applyToAll: true,
                        originDocKey: matchedRow.docKeys[0],
                        fieldLabel: matchedRow.fieldLabel,
                        category: matchedRow.category,
                      };
                    } else {
                      const normOld = normalizeFieldKey(cleanOld);
                      const existingCustom = customRows.find(
                        (cr) => normalizeFieldKey(cr.oldValue) === normOld
                      );
                      if (existingCustom) {
                        updatedCustomByKey.set(normOld, cleanNew);
                      } else {
                        newCustomRows.push({
                          id: `voice-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                          oldValue: cleanOld,
                          newValue: cleanNew,
                          applyToAll: true,
                        });
                      }
                      updated[normOld] = {
                        oldValue: cleanOld,
                        newValue: cleanNew,
                        applyToAll: true,
                        fieldLabel: 'Thay đổi bằng trợ lý AI',
                        category: 'custom',
                      };
                    }
                  }

                  if (updatedCustomByKey.size > 0 || newCustomRows.length > 0) {
                    setCustomRows((prevCustom) => [
                      ...prevCustom.map((cr) => {
                        const hit = updatedCustomByKey.get(normalizeFieldKey(cr.oldValue));
                        return hit !== undefined ? { ...cr, newValue: hit } : cr;
                      }),
                      ...newCustomRows,
                    ]);
                  }

                  return updated;
                });
              }

              const hasSectionUpdates = Boolean(
                payload.sections && Object.keys(payload.sections).length > 0
              );

              if (incomingReplacements.length > 0 || hasSectionUpdates) {
                const selectedSet = new Set(selectedKeys);
                const touchedDocKeys: Record<string, boolean> = {};
                const nextExpandedSummaries: Record<string, boolean> = {};

                setPreviewCache((prevCache) => {
                  const nextCache = { ...prevCache };
                  for (const [docKey, itemData] of Object.entries(prevCache)) {
                    const isSelectedDoc = selectedSet.has(docKey);
                    const hasAllScopeRep = incomingReplacements.some((r) => r.scope === 'all');
                    if (!isSelectedDoc && !hasAllScopeRep) continue;

                    let docChanged = false;
                    let nextTitle = itemData.title;
                    const nextSections = itemData.sections.map((sec) => {
                      let nextContent = sec.content;

                      for (const rep of incomingReplacements) {
                        if (!isSelectedDoc && rep.scope !== 'all') continue;
                        const { nextText, count } = replacePhraseFlexible(
                          nextContent,
                          rep.oldValue,
                          rep.newValue
                        );
                        if (count > 0) {
                          nextContent = nextText;
                          docChanged = true;
                        }
                      }

                      if (payload.sections && isSelectedDoc) {
                        const secNormTitle = normalizeFieldKey(sec.title);
                        for (const [targetHeading, newBody] of Object.entries(payload.sections)) {
                          const headingNorm = normalizeFieldKey(targetHeading);
                          if (!headingNorm || !newBody.trim()) continue;
                          if (
                            secNormTitle === headingNorm ||
                            secNormTitle.includes(headingNorm) ||
                            headingNorm.includes(secNormTitle)
                          ) {
                            nextContent = normalizeVietnameseText(newBody.trim());
                            newlyChangedTerms.push(nextContent.slice(0, 80));
                            docChanged = true;
                          }
                        }
                      }

                      return nextContent !== sec.content ? { ...sec, content: nextContent } : sec;
                    });

                    for (const rep of incomingReplacements) {
                      if (!isSelectedDoc && rep.scope !== 'all') continue;
                      const titleRes = replacePhraseFlexible(nextTitle, rep.oldValue, rep.newValue);
                      if (titleRes.count > 0) {
                        nextTitle = titleRes.nextText;
                        docChanged = true;
                      }
                    }

                    if (docChanged) {
                      touchedDocKeys[docKey] = true;
                      nextExpandedSummaries[docKey] = true;
                      nextCache[docKey] = {
                        ...itemData,
                        title: nextTitle,
                        sections: nextSections,
                      };
                    }
                  }
                  return nextCache;
                });

                if (Object.keys(touchedDocKeys).length > 0) {
                  setVoiceUpdatedDocKeys((prev) => ({ ...prev, ...touchedDocKeys }));
                  setExpandedSummaryKeys((prev) => ({ ...prev, ...nextExpandedSummaries }));
                }
              }

              if (newlyChangedTerms.length > 0) {
                setVoiceChangedTerms((prev) => [...new Set([...prev, ...newlyChangedTerms])]);
              }

              if (payload.insertText && payload.insertText.trim() && incomingReplacements.length === 0) {
                const clean = normalizeVietnameseText(payload.insertText.trim());
                setRawText((prev) => (prev.trim() ? `${prev.trim()}\n\n${clean}` : clean));
                setInputTab('source');
                nextAccordions.source_fields = true;
                shouldPersistAcc = true;
              }

              if (shouldPersistAcc) {
                setOpenAccordions(nextAccordions);
                try {
                  window.localStorage.setItem(
                    ACCORDION_STORAGE_KEY,
                    JSON.stringify(nextAccordions)
                  );
                } catch {
                  // ignore
                }
              }

              if (payload.autoRunUpdate) {
                const wantsSaveOnly =
                  /(?:lưu giúp|lưu ngay)/i.test(payload.spokenTranscript) &&
                  readyToSaveItems.length > 0 &&
                  incomingReplacements.length === 0;
                setPendingVoiceAutoRun(wantsSaveOnly ? 'save' : 'run');
                setNotice('Đã áp dụng lệnh và đang tự động chạy cập nhật...');
              } else {
                setNotice(
                  incomingReplacements.length > 0
                    ? `Đã tự động điền ${incomingReplacements.length} thay đổi vào Bảng trường và các tài liệu đang chọn.`
                    : 'Đã tự động điền nội dung từ Trợ lý AI giọng nói.'
                );
              }
            }}
            canUndo={Boolean(orbUndoSnapshot)}
            onUndo={() => {
              if (!orbUndoSnapshot) return;
              setPendingVoiceAutoRun(null);
              setRawText(orbUndoSnapshot.rawText);
              setOldCycle(orbUndoSnapshot.oldCycle);
              setNewCycle(orbUndoSnapshot.newCycle);
              setFieldEdits(orbUndoSnapshot.fieldEdits);
              setCustomRows(orbUndoSnapshot.customRows);
              setPreviewCache(orbUndoSnapshot.previewCache);
              setExpandedSummaryKeys(orbUndoSnapshot.expandedSummaryKeys);
              setVoiceChangedTerms(orbUndoSnapshot.voiceChangedTerms);
              setVoiceUpdatedDocKeys(orbUndoSnapshot.voiceUpdatedDocKeys);
              setOrbUndoSnapshot(null);
              setNotice('Đã hoàn tác toàn bộ thay đổi vừa thực hiện.');
            }}
          />

          {/* Accordion 1: Thiết lập năm / chu kỳ & Mô hình AI */}
          <div className="rounded-lg border border-slate-900/12 bg-white/55 dark:border-white/14 dark:bg-slate-900/55 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleAccordion('cycle_model')}
              aria-expanded={openAccordions.cycle_model}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-white/60 dark:hover:bg-white/6 transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="truncate text-xs font-semibold text-slate-800 dark:text-white">
                  Thiết lập năm / chu kỳ &amp; Mô hình AI
                </span>
                {!openAccordions.cycle_model && (oldCycle.trim() || newCycle.trim() || selectedModel) && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full bg-emerald-400"
                    title="Mục này đã có thiết lập"
                  />
                )}
              </div>
              {openAccordions.cycle_model ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-300" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-300" />
              )}
            </button>

            {openAccordions.cycle_model && (
              <div className="border-t border-slate-900/10 dark:border-white/10 p-3.5 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Năm / chu kỳ cũ cần thay (tùy chọn)
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={oldCycle}
                      onChange={(e) => setOldCycle(e.target.value)}
                      placeholder="VD: 2026"
                      className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 dark:bg-slate-950/42 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-[#0F2942] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Năm / chu kỳ mới (tùy chọn)
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={newCycle}
                      onChange={(e) => setNewCycle(e.target.value)}
                      placeholder="VD: 2027"
                      className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 dark:bg-slate-950/42 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-[#0F2942] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Mô hình AI xử lý tuần tự
                  </label>
                  <select
                    value={`${selectedProvider}::${selectedModel}`}
                    disabled={!canEdit || isRunning}
                    onChange={(e) => {
                      const [prov, mod] = e.target.value.split('::');
                      onChangeProviderModel(prov as LlmProvider, mod);
                    }}
                    className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 dark:bg-slate-950/42 px-2.5 py-2 text-xs text-slate-800 dark:text-slate-100 disabled:opacity-60"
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
            )}
          </div>

          {/* Accordion 2: Bảng trường cần sửa / Dán văn bản nguồn */}
          <div className="rounded-lg border border-slate-900/12 bg-white/55 dark:border-white/14 dark:bg-slate-900/55 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleAccordion('source_fields')}
              aria-expanded={openAccordions.source_fields}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-white/60 dark:hover:bg-white/6 transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="truncate text-xs font-semibold text-slate-800 dark:text-white">
                  Bảng trường cần sửa / Dán văn bản nguồn
                </span>
                {!openAccordions.source_fields &&
                  (activeEditCount > 0 || attachedFiles.length > 0 || rawText.trim().length > 0) && (
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-emerald-400"
                      title="Mục này đã có dữ liệu nguồn"
                    />
                  )}
              </div>
              {openAccordions.source_fields ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-300" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-300" />
              )}
            </button>

            {openAccordions.source_fields && (
              <div className="border-t border-slate-900/10 dark:border-white/10 p-3.5 space-y-3">
                <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-900/12 bg-white/45 p-1 dark:border-white/14 dark:bg-slate-950/38">
                  <button
                    type="button"
                    onClick={() => setInputTab('fields')}
                    className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-semibold transition-colors ${
                      inputTab === 'fields'
                        ? 'bg-[#0F2942] text-white shadow-sm dark:bg-emerald-500/25 dark:text-emerald-200 dark:border dark:border-emerald-400/35'
                        : 'text-slate-700 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-white/8'
                    }`}
                  >
                    <Table2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Bảng trường cần sửa (tự bóc)</span>
                    {activeEditCount > 0 && (
                      <span className="rounded-full bg-[#0F9D81] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                        {activeEditCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputTab('source')}
                    className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-semibold transition-colors ${
                      inputTab === 'source'
                        ? 'bg-[#0F2942] text-white shadow-sm dark:bg-emerald-500/25 dark:text-emerald-200 dark:border dark:border-emerald-400/35'
                        : 'text-slate-700 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-white/8'
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Dán văn bản / tải tệp nguồn</span>
                    {(attachedFiles.length > 0 || rawText.trim().length > 0) && (
                      <span className="rounded-full bg-[#0F9D81] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                        {attachedFiles.length + (rawText.trim().length > 0 ? 1 : 0)}
                      </span>
                    )}
                  </button>
                </div>

                <div className="rounded-md border border-slate-900/10 bg-white/40 px-3 py-2 text-[11px] leading-relaxed text-slate-600 dark:border-white/10 dark:bg-slate-950/30 dark:text-slate-300">
                  <strong className="text-slate-800 dark:text-slate-100">Thứ tự ưu tiên khi chạy:</strong>{' '}
                  (1) Bảng trường / sửa trực tiếp trong Xem trước → (2) Tệp đính kèm (.docx, .pdf, .txt) → (3) Văn bản dán tay. Mọi chi tiết không có trong 3 nguồn sẽ được giữ nguyên 100%.
                </div>

                {inputTab === 'fields' ? (
                  <BatchFieldTableTab
                    selectedCount={selectedItems.length}
                    scanning={scanningFields}
                    scanError={scanFieldsError}
                    extractedRows={extractedRows}
                    fieldEdits={fieldEdits}
                    customRows={customRows}
                    disabled={!canEdit || isRunning}
                    onUpdateFieldEdit={handleUpdateFieldEdit}
                    onAddCustomRow={handleAddCustomRow}
                    onUpdateCustomRow={handleUpdateCustomRow}
                    onRemoveCustomRow={handleRemoveCustomRow}
                  />
                ) : (
                  <div className="space-y-4">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Văn bản dán tay (thông báo, kế hoạch, KPI, quy định mới)
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setIsTextFullscreen(true)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-900/18 bg-white/75 px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-[#0F9D81] hover:text-[#0F9D81] dark:border-white/20 dark:bg-slate-950/50 dark:text-slate-200 dark:hover:text-emerald-300 whitespace-nowrap"
                          >
                            <Maximize2 className="h-3 w-3" />
                            Phóng to toàn màn hình
                          </button>
                        </div>
                      </div>
                      <textarea
                        rows={10}
                        disabled={!canEdit || isRunning}
                        value={rawText}
                        onChange={(e) => setRawText(e.target.value)}
                        placeholder="Dán nội dung thông báo kế hoạch, mốc thời gian, KPI, ngân sách hoặc quy định của năm / chu kỳ mới..."
                        className="min-h-[220px] w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 dark:bg-slate-950/42 p-3 text-xs leading-relaxed text-slate-900 dark:text-slate-100 focus:border-[#0F2942] focus:outline-none disabled:opacity-60"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Đính kèm nhiều tệp nguồn (.docx, .pdf, .txt)
                        </span>
                        <span className="text-[11px] text-slate-600 dark:text-slate-400">
                          Tối đa {maxUploadMb} MB/tệp
                        </span>
                      </div>

                      {canEdit && (
                        <div
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            void handleFilesSelected(e.dataTransfer.files);
                          }}
                          className="flex flex-col items-center justify-center rounded-md border border-dashed border-slate-900/18 dark:border-white/22 bg-white/42 dark:bg-slate-950/34 px-4 py-4 text-center"
                        >
                          {uploading ? (
                            <Loader2 className="h-5 w-5 animate-spin text-[#0F9D81]" />
                          ) : (
                            <FileUp className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                          )}
                          <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-200">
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
                            disabled={uploading || isRunning}
                            onClick={() => fileInputRef.current?.click()}
                            className="mt-2 rounded-md border border-slate-900/18 dark:border-white/22 bg-white/68 dark:bg-slate-950/42 px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/85 dark:hover:bg-white/12"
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
                              className="flex items-center justify-between gap-2 rounded-md border border-slate-900/12 dark:border-white/16 bg-white/42 dark:bg-slate-950/34 px-3 py-1.5 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-medium text-slate-900 dark:text-white">
                                  {f.fileName}
                                </div>
                                <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                                  {formatFileSize(f.fileSizeBytes)} · {f.totalUnits} {f.unitLabel} ·{' '}
                                  {f.charCount.toLocaleString('vi-VN')} ký tự
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setAttachedFiles((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:text-slate-400"
                                title="Gỡ tệp này"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Accordion 3: Ảnh bìa tài liệu / trang đầu */}
          <div className="rounded-lg border border-slate-900/12 bg-white/55 dark:border-white/14 dark:bg-slate-900/55 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleAccordion('cover_image')}
              aria-expanded={openAccordions.cover_image}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-white/60 dark:hover:bg-white/6 transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="truncate text-xs font-semibold text-slate-800 dark:text-white">
                  Ảnh bìa tài liệu / trang đầu
                </span>
                {!openAccordions.cover_image && (batchCover || applyCoverToAll) && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full bg-emerald-400"
                    title="Đã chọn ảnh bìa tùy chỉnh"
                  />
                )}
              </div>
              {openAccordions.cover_image ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-300" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-300" />
              )}
            </button>

            {openAccordions.cover_image && (
              <div className="border-t border-slate-900/10 dark:border-white/10 p-3">
                <CoverImageManager
                  value={batchCover}
                  onChange={setBatchCover}
                  batchMode
                  compact
                  disabled={!canEdit || isRunning}
                  keepExistingCovers={keepExistingCovers}
                  onChangeKeepExistingCovers={setKeepExistingCovers}
                  applyToAllSelected={applyCoverToAll}
                  onChangeApplyToAllSelected={setApplyCoverToAll}
                />
              </div>
            )}
          </div>

          {/* Accordion 4: Cách lưu kết quả sau khi duyệt */}
          <div className="rounded-lg border border-slate-900/12 bg-white/55 dark:border-white/14 dark:bg-slate-900/55 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleAccordion('save_mode')}
              aria-expanded={openAccordions.save_mode}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-white/60 dark:hover:bg-white/6 transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="truncate text-xs font-semibold text-slate-800 dark:text-white">
                  Cách lưu kết quả sau khi duyệt
                </span>
                {!openAccordions.save_mode && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full bg-emerald-400"
                    title={
                      saveMode === 'new_copy'
                        ? 'Đang chọn: Tạo bản sao phiên bản mới'
                        : 'Đang chọn: Ghi đè bản hiện tại'
                    }
                  />
                )}
              </div>
              {openAccordions.save_mode ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-300" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-300" />
              )}
            </button>

            {openAccordions.save_mode && (
              <div className="border-t border-slate-900/10 dark:border-white/10 p-3.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors ${
                      saveMode === 'new_copy'
                        ? 'border-[#0F9D81]/65 bg-[#0F9D81]/10 dark:border-emerald-400/50 dark:bg-emerald-500/12'
                        : 'border-slate-900/12 bg-white/42 dark:border-white/14 dark:bg-slate-950/30'
                    }`}
                  >
                    <input
                      type="radio"
                      name="batchSaveMode"
                      checked={saveMode === 'new_copy'}
                      onChange={() => setSaveMode('new_copy')}
                      className="mt-0.5 accent-[#0F9D81]"
                    />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Tạo bản sao phiên bản mới
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                        Mặc định. Giữ nguyên bản năm cũ và ghi bản mới vào Lịch sử Phiên bản.
                      </div>
                    </div>
                  </label>

                  <label
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors ${
                      saveMode === 'overwrite'
                        ? 'border-amber-500/65 bg-amber-50/80 dark:border-amber-400/50 dark:bg-amber-950/35'
                        : 'border-slate-900/12 bg-white/42 dark:border-white/14 dark:bg-slate-950/30'
                    }`}
                  >
                    <input
                      type="radio"
                      name="batchSaveMode"
                      checked={saveMode === 'overwrite'}
                      onChange={() => setSaveMode('overwrite')}
                      className="mt-0.5 accent-amber-600"
                    />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Ghi đè bản hiện tại
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                        Vẫn tự động tạo bản sao lưu trước khi ghi đè trong Lịch sử Phiên bản.
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            )}
          </div>

          {canEdit && (
            <button
              type="button"
              disabled={isRunning || uploading || selectedItems.length === 0}
              onClick={() => void handleRunBatchUpdate()}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0F2942] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#163A5C] disabled:opacity-60"
            >
              {isRunning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {isRunning
                ? `Đang cập nhật tuần tự (${processedDoneCount}/${processedItems.length})...`
                : `Cập nhật các bộ tài liệu đã chọn (${selectedItems.length})`}
            </button>
          )}
        </section>
      </div>

      {/* RESULTS: PROCESSED LIST + SIDE-BY-SIDE DIFF REVIEW & APPROVAL */}
      {processedItems.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 px-5 py-4">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                <FileCheck2 className="h-5 w-5 text-[#0F9D81] dark:text-emerald-300" />
                3. Đối chiếu thay đổi (Diff) &amp; duyệt trước khi lưu
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                Chọn từng tài liệu bên trái để xem so sánh song song <span className="font-semibold text-red-700 dark:text-rose-300">Bản cũ (đỏ nhạt: đã xóa)</span> và{' '}
                <span className="font-semibold text-emerald-700 dark:text-emerald-300">Bản mới (xanh nhạt: thêm/sửa)</span>. Bấm câu mới hoặc nhãn nguồn để mở trích dẫn.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {saveSummary && saveSummary.savedCount > 0 && (
                <button
                  type="button"
                  onClick={onGoToDocumentsList}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#0F9D81]/50 bg-[#0F9D81]/12 px-3.5 py-2 text-xs font-semibold text-[#0F2942] dark:text-emerald-200 hover:bg-[#0F9D81]/20 whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Mở Quản lý Đề cương
                </button>
              )}

              <button
                type="button"
                disabled={isRunning || isSaving || readyToSaveItems.length === 0}
                onClick={() => void handleSaveAllApproved()}
                className="inline-flex items-center gap-2 rounded-md bg-[#0F9D81] px-4 py-2 text-sm font-medium text-white hover:bg-[#0D8A72] disabled:opacity-55 whitespace-nowrap"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {isSaving
                  ? 'Đang lưu...'
                  : `Lưu tất cả tài liệu đã duyệt (${readyToSaveItems.length})`}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
            {/* LEFT: Processed documents status list */}
            <div className="lg:col-span-4 space-y-2 rounded-xl border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 p-3">
              {processedItems.map((item) => {
                const isActive = activeReviewItem?.key === item.key;
                const changedCount = item.sections.filter((s) => s.changed).length;
                const reviewFlagCount = item.sections.filter((s) => s.needsReview).length;
                const acceptedCount = item.sections.filter((s) => s.accepted).length;

                return (
                  <div
                    key={item.key}
                    onClick={() => {
                      setActiveReviewKey(item.key);
                      setActiveHighlight(null);
                      setReviewSideTab('diff');
                    }}
                    className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                      isActive
                        ? 'border-[#0F9D81]/65 bg-white/85 dark:border-emerald-400/50 dark:bg-white/12'
                        : 'border-slate-900/10 bg-white/38 hover:bg-white/62 dark:border-white/10 dark:bg-slate-950/28 dark:hover:bg-white/8'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {item.runStatus === 'done' && !item.savedResult && (
                        <input
                          type="checkbox"
                          checked={item.includeInSave}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleIncludeItemInSave(item.key)}
                          title="Đưa bộ tài liệu này vào danh sách lưu"
                          className="mt-1 h-3.5 w-3.5 shrink-0 accent-[#0F9D81]"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                          {item.originalTitle}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {item.runStatus === 'pending' && (
                            <span className="text-slate-500 dark:text-slate-400">Chờ xử lý</span>
                          )}
                          {item.runStatus === 'processing' && (
                            <span className="inline-flex items-center gap-1 font-medium text-[#0F2942] dark:text-emerald-300">
                              <Loader2 className="h-3 w-3 animate-spin" /> Đang gọi AI...
                            </span>
                          )}
                          {item.runStatus === 'error' && (
                            <span className="inline-flex items-center gap-1 font-medium text-red-700 dark:text-rose-300">
                              <AlertTriangle className="h-3 w-3" /> Lỗi xử lý
                            </span>
                          )}
                          {item.runStatus === 'done' && item.savedResult && (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" /> Đã lưu (v
                              {item.savedResult.versionNumber})
                            </span>
                          )}
                          {item.runStatus === 'done' && !item.savedResult && (
                            <span className="inline-flex items-center gap-1 font-medium text-[#0F9D81] dark:text-emerald-300">
                              <Check className="h-3 w-3" /> Hoàn tất · {changedCount}/
                              {item.sections.length} mục thay đổi
                            </span>
                          )}
                        </div>

                        {item.runStatus === 'done' && (
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                            <span>
                              Chấp nhận: {acceptedCount}/{item.sections.length} mục
                            </span>
                            {reviewFlagCount > 0 && (
                              <span className="font-medium text-amber-700 dark:text-amber-300">
                                · {reviewFlagCount} mục cần rà soát bổ sung
                              </span>
                            )}
                          </div>
                        )}

                        {item.errorMessage && (
                          <p className="text-[11px] text-red-700 dark:text-rose-300">
                            {item.errorMessage}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* RIGHT: Side-by-side Diff OR Source Grounding Viewer */}
            <div className="lg:col-span-8 rounded-xl border border-slate-900/12 dark:border-white/16 bg-white/68 backdrop-blur-xl dark:bg-slate-950/42 p-5 space-y-4">
              {!activeReviewItem ? (
                <div className="py-16 text-center text-sm text-slate-600 dark:text-slate-300">
                  Chọn một tài liệu đã xử lý ở cột bên trái để xem đối chiếu thay đổi.
                </div>
              ) : activeReviewItem.runStatus === 'processing' ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3 text-sm text-slate-700 dark:text-slate-200">
                  <Loader2 className="h-6 w-6 animate-spin text-[#0F9D81]" />
                  <span>Đang phân tích và đối chiếu "{activeReviewItem.originalTitle}"...</span>
                </div>
              ) : activeReviewItem.runStatus === 'pending' ? (
                <div className="py-16 text-center text-sm text-slate-600 dark:text-slate-300">
                  Bộ tài liệu đang nằm trong hàng đợi xử lý tuần tự.
                </div>
              ) : activeReviewItem.runStatus === 'error' ? (
                <div className="rounded-lg border border-red-300/70 bg-red-50/88 dark:border-rose-400/35 dark:bg-rose-950/60 p-4 text-sm text-red-900 dark:text-rose-100">
                  {activeReviewItem.errorMessage || 'Không thể xử lý bộ tài liệu này.'}
                </div>
              ) : (
                <>
                  {/* Header with editable output title & Diff / Grounding tabs */}
                  <div className="space-y-3 border-b border-slate-900/10 dark:border-white/12 pb-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex-1 min-w-[220px]">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          {saveMode === 'overwrite' && activeReviewItem.kind === 'document'
                            ? 'Tiêu đề tài liệu sau khi ghi đè'
                            : 'Tiêu đề bản sao chu kỳ mới'}
                        </label>
                        <input
                          type="text"
                          maxLength={200}
                          disabled={Boolean(activeReviewItem.savedResult)}
                          value={activeReviewItem.proposedTitle}
                          onChange={(e) =>
                            updateProposedTitle(activeReviewItem.key, e.target.value)
                          }
                          className="w-full rounded-md border border-slate-900/18 dark:border-white/22 bg-white/75 dark:bg-slate-950/50 px-3 py-1.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-[#0F2942] focus:outline-none disabled:opacity-70"
                        />
                        {activeReviewItem.documentSummary && (
                          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                            {activeReviewItem.documentSummary}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 rounded-md border border-slate-900/12 dark:border-white/16 bg-slate-900/6 dark:bg-white/10 p-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setReviewSideTab('diff')}
                          className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            reviewSideTab === 'diff'
                              ? 'bg-white text-[#0F2942] shadow-xs dark:bg-slate-950/70 dark:text-emerald-300'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                          }`}
                        >
                          So sánh Diff
                        </button>
                        <button
                          type="button"
                          onClick={() => setReviewSideTab('grounding')}
                          className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            reviewSideTab === 'grounding'
                              ? 'bg-white text-[#0F2942] shadow-xs dark:bg-slate-950/70 dark:text-emerald-300'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                          }`}
                        >
                          Đối chiếu nguồn
                        </button>
                      </div>
                    </div>

                    {reviewSideTab === 'diff' && !activeReviewItem.savedResult && (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => toggleAllSectionsForItem(activeReviewItem.key, true)}
                          className="inline-flex items-center gap-1 rounded border border-slate-900/15 bg-white/60 px-2.5 py-1 font-medium text-slate-700 hover:bg-white/90 dark:border-white/18 dark:bg-white/8 dark:text-slate-200 dark:hover:bg-white/15"
                        >
                          <Check className="h-3 w-3 text-[#0F9D81]" /> Chấp nhận tất cả mục
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleAllSectionsForItem(activeReviewItem.key, false)}
                          className="inline-flex items-center gap-1 rounded border border-slate-900/15 bg-white/60 px-2.5 py-1 font-medium text-slate-700 hover:bg-white/90 dark:border-white/18 dark:bg-white/8 dark:text-slate-200 dark:hover:bg-white/15"
                        >
                          <RotateCcw className="h-3 w-3 text-amber-600" /> Hoàn tác tất cả về bản cũ
                        </button>
                      </div>
                    )}
                  </div>

                  {reviewSideTab === 'grounding' ? (
                    <div className="space-y-3">
                      {activeHighlight ? (
                        <div className="rounded-md border border-amber-300 bg-amber-50/88 dark:border-amber-400/40 dark:bg-amber-950/55 p-3 text-xs space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-amber-950 dark:text-amber-100">
                              Đang đối chiếu [Nguồn {activeHighlight.citationIndex + 1}] ·{' '}
                              {activeHighlight.sourceLabel || 'Nguồn mới'} ({activeHighlight.location})
                            </span>
                            <button
                              type="button"
                              onClick={() => setActiveHighlight(null)}
                              className="rounded p-0.5 text-amber-900 dark:text-amber-200 hover:bg-amber-200/70"
                              aria-label="Bỏ tô sáng"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {activeHighlight.sentence && (
                            <div className="text-amber-950 dark:text-amber-100">
                              <strong>Câu mới đã cập nhật:</strong> {activeHighlight.sentence}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="rounded-md border border-slate-900/12 dark:border-white/16 bg-white/42 dark:bg-slate-950/34 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
                          Quay lại tab <strong>So sánh Diff</strong> và bấm vào bất kỳ câu chữ mới hoặc nhãn{' '}
                          <strong>[Nguồn #]</strong> nào để mở và tô sáng đoạn trích nguyên văn trong nguồn mới.
                        </div>
                      )}

                      <div className="max-h-[540px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-900/12 dark:border-white/16 bg-white/42 dark:bg-slate-950/34 p-4 text-xs leading-relaxed text-slate-800 dark:text-slate-100 font-sans">
                        {renderHighlightedSource(
                          runCombinedSourceText,
                          activeHighlight?.excerpt || '',
                          highlightMarkRef
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4 max-h-[640px] overflow-y-auto pr-1">
                      {activeReviewItem.sections
                        .slice()
                        .sort((a, b) => a.order - b.order)
                        .map((sec) => {
                          const wordParts = diffWords(sec.oldContent || '', sec.newContent || '');
                          const normalizedCitations = (sec.citations || []).map((c, idx) => ({
                            raw: c,
                            norm: normalizeCitation(c),
                            idx,
                          }));

                          return (
                            <article
                              key={sec.sectionId}
                              className={`rounded-lg border p-4 space-y-3 transition-opacity ${
                                sec.accepted
                                  ? 'border-slate-900/12 bg-white/55 dark:border-white/14 dark:bg-slate-950/38'
                                  : 'border-slate-900/10 bg-slate-900/5 opacity-75 dark:border-white/10 dark:bg-slate-950/20'
                              }`}
                            >
                              {/* Section header + Accept/Revert toggle */}
                              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-900/10 dark:border-white/10 pb-2.5">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                                      {sec.order}. {sec.title}
                                    </h4>
                                    {sec.needsReview ? (
                                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                        [Cần rà soát bổ sung]
                                      </span>
                                    ) : sec.changed ? (
                                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                        Đã thay đổi
                                      </span>
                                    ) : (
                                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Không đổi
                                      </span>
                                    )}
                                  </div>
                                  {sec.changeSummary && (
                                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                                      {sec.changeSummary}
                                    </p>
                                  )}
                                </div>

                                {!activeReviewItem.savedResult && (
                                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-900/15 bg-white/75 px-2.5 py-1 text-xs font-medium text-slate-800 dark:border-white/20 dark:bg-white/10 dark:text-slate-100 select-none shrink-0">
                                    <input
                                      type="checkbox"
                                      checked={sec.accepted}
                                      onChange={() =>
                                        toggleSectionAccepted(activeReviewItem.key, sec.sectionId)
                                      }
                                      className="h-3.5 w-3.5 accent-[#0F9D81]"
                                    />
                                    {sec.accepted ? 'Chấp nhận bản mới' : 'Hoàn tác về bản cũ'}
                                  </label>
                                )}
                              </div>

                              {/* Side-by-side comparison */}
                              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                <div className="space-y-1">
                                  <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                    Bản cũ {oldCycle ? `(${oldCycle})` : ''}
                                  </div>
                                  <div className="min-h-[72px] rounded-md border border-slate-900/10 bg-white/50 p-3 text-xs leading-relaxed whitespace-pre-wrap dark:border-white/12 dark:bg-slate-950/40">
                                    {sec.oldContent ? (
                                      wordParts.map((part, pIdx) => {
                                        if (part.added) return null;
                                        return (
                                          <span
                                            key={pIdx}
                                            className={
                                              part.removed
                                                ? 'rounded bg-red-200/80 px-0.5 text-red-950 line-through dark:bg-rose-500/28 dark:text-rose-100'
                                                : 'text-slate-800 dark:text-slate-200'
                                            }
                                          >
                                            {part.value}
                                          </span>
                                        );
                                      })
                                    ) : (
                                      <span className="italic text-slate-500 dark:text-slate-400">
                                        (Chưa có nội dung cũ — biểu mẫu trống)
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="space-y-1">
                                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                    Bản đã cập nhật {newCycle ? `(${newCycle})` : ''}
                                  </div>
                                  <div className="min-h-[72px] rounded-md border border-emerald-500/25 bg-white/65 p-3 text-xs leading-relaxed whitespace-pre-wrap dark:border-emerald-400/25 dark:bg-slate-950/45">
                                    {wordParts.map((part, pIdx) => {
                                      if (part.removed) return null;
                                      if (part.added) {
                                        const firstCite = normalizedCitations[0];
                                        return (
                                          <span
                                            key={pIdx}
                                            onClick={() => {
                                              if (firstCite) {
                                                openCitationInSource(
                                                  sec.sectionId,
                                                  firstCite.idx,
                                                  firstCite.raw
                                                );
                                              }
                                            }}
                                            title={
                                              firstCite
                                                ? 'Bấm để mở trích dẫn trong tab Đối chiếu nguồn'
                                                : undefined
                                            }
                                            className={`rounded bg-emerald-200/85 px-0.5 text-emerald-950 dark:bg-emerald-500/28 dark:text-emerald-100 ${
                                              firstCite
                                                ? 'cursor-pointer underline decoration-emerald-600/50 decoration-dotted underline-offset-2 hover:bg-emerald-300/90'
                                                : ''
                                            }`}
                                          >
                                            {part.value}
                                          </span>
                                        );
                                      }
                                      return (
                                        <span key={pIdx} className="text-slate-800 dark:text-slate-200">
                                          {part.value}
                                        </span>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>

                              {/* Missing/Review callout */}
                              {sec.needsReview &&
                                (sec.missingHint || sec.missingQuestions.length > 0) && (
                                  <div className="rounded-md border border-amber-300/70 bg-amber-50/88 p-2.5 text-xs text-amber-950 dark:border-amber-400/35 dark:bg-amber-950/55 dark:text-amber-100 space-y-1">
                                    {sec.missingHint && (
                                      <div>
                                        <strong>Cần xác nhận:</strong> {sec.missingHint}
                                      </div>
                                    )}
                                    {sec.missingQuestions.length > 0 && (
                                      <ul className="list-disc pl-4 space-y-0.5">
                                        {sec.missingQuestions.map((q, qi) => (
                                          <li key={qi}>{q}</li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>
                                )}

                              {/* Clickable citation tags */}
                              {normalizedCitations.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                  {normalizedCitations.map(({ raw, norm, idx }) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => openCitationInSource(sec.sectionId, idx, raw)}
                                      className="inline-flex items-center gap-1 rounded border border-slate-900/15 bg-white/60 px-2 py-0.5 text-[11px] font-medium text-[#0F2942] hover:border-[#0F9D81] hover:bg-[#0F9D81]/10 dark:border-white/18 dark:bg-white/8 dark:text-emerald-300 dark:hover:bg-white/15"
                                      title={norm.excerpt}
                                    >
                                      [Nguồn {idx + 1}]
                                      <span className="font-normal text-slate-600 dark:text-slate-400">
                                        {norm.location}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </article>
                          );
                        })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Fullscreen Pasted Text Editor Modal */}
      {isTextFullscreen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Soạn thảo văn bản nguồn mới"
        >
          <div className="flex h-[88vh] w-full max-w-5xl flex-col rounded-2xl border border-slate-900/15 bg-white/95 shadow-2xl dark:border-white/18 dark:bg-slate-950/92">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/10 px-5 py-3.5 dark:border-white/12">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Soạn thảo văn bản nguồn mới
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                  {rawText.length.toLocaleString('vi-VN')} ký tự · Nguồn ưu tiên số 3 (sau Bảng trường và Tệp đính kèm)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsTextFullscreen(false)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2942] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163a5e] dark:bg-emerald-500/25 dark:text-emerald-100 dark:border dark:border-emerald-400/35"
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  Thu nhỏ
                </button>
              </div>
            </div>
            <div className="flex-1 p-5">
              <textarea
                autoFocus
                disabled={!canEdit || isRunning}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Dán nội dung thông báo kế hoạch, bảng số liệu, mốc thời gian, KPI, ngân sách hoặc quy định của năm / chu kỳ mới..."
                className="h-full w-full resize-none rounded-lg border border-slate-900/15 bg-white p-4 text-sm leading-relaxed text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/18 dark:bg-slate-900/65 dark:text-slate-100"
              />
            </div>
          </div>
        </div>
      )}

      {/* Right Slide-Over Drawer for Document / Template Preview */}
      <BatchItemPreviewDrawer
        open={Boolean(previewDrawerKey)}
        loading={previewDrawerLoading}
        error={previewDrawerError}
        data={previewDrawerKey ? previewCache[previewDrawerKey] || null : null}
        oldCycle={oldCycle}
        isSelected={Boolean(previewDrawerKey && selectedKeys.includes(previewDrawerKey))}
        fieldEdits={mergedFieldEdits}
        voiceChangedValues={voiceChangedTerms}
        onSaveInlineEdit={handleSaveInlineEdit}
        onClearInlineEdit={handleClearInlineEdit}
        onClose={() => {
          setPreviewDrawerKey(null);
          setPreviewDrawerError('');
        }}
        onToggleSelect={() => {
          if (previewDrawerKey) toggleItem(previewDrawerKey);
        }}
        onOpenInEditor={() => {
          if (!previewDrawerKey) return;
          const target = allItems.find((i) => i.key === previewDrawerKey);
          if (!target) return;
          setPreviewDrawerKey(null);
          if (target.kind === 'document') {
            onOpenDocumentInEditor?.(target.id);
          } else {
            onOpenTemplateInEditor?.(target.id);
          }
        }}
      />

    </div>
  );
}
