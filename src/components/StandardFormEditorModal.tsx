import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Copy,
  FileDown,
  FileText,
  History,
  ImagePlus,
  Loader2,
  Lock,
  Maximize2,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Square,
  Stamp,
  Sun,
  Table2,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import type {
  AllergyStatus,
  ClinicalSafetyData,
  PregnancyStatus,
  StandardFormAuditEntry,
  StandardFormBlock,
  StandardFormTemplate,
  StandardFormValues,
} from '../data/standardTemplates135.ts';
import {
  getStandardTemplateBadgeCode,
  isAutoFillableDateField,
  isPlaceholderDateText,
  resolveAutoFilledDateForField,
  resolveAutoFilledLocationDate,
} from '../data/standardTemplates135.ts';
import {
  A4_LOGICAL_MIN_HEIGHT,
  A4_LOGICAL_WIDTH,
  stripDuplicateLabelPrefix,
} from './StandardFormSheet.tsx';
import { A4FullscreenZoomModal } from './A4FullscreenZoomModal.tsx';
import { InteractiveA4Viewport } from './InteractiveA4Viewport.tsx';
import { StudentGuideSubmenu } from './StudentGuideSubmenu.tsx';
import { StudentGuideModal } from './StudentGuideModal.tsx';
import { isStudentTemplate } from '../data/studentTemplates2.ts';
import {
  MAX_GUIDE_IMAGE_BYTES,
  validateImageFileToDataUrl,
  type StudentGuideKey,
} from '../utils/studentGuideDb.ts';
import {
  clampZoomScale,
  CURSOR_ZOOM_BTN_STEP,
  CURSOR_ZOOM_MAX,
  CURSOR_ZOOM_MIN,
} from '../hooks/useCursorZoom.ts';
import {
  exportStandardFormElementToPdf,
  exportStandardFormToDocx,
} from '../utils/standardFormExport.ts';
import {
  fillStandardFormWithAI,
  setMedicalPrivacyLockActive,
} from '../services/apiClient.ts';
import {
  AgeQuickPickerPopover,
  applyFollowUpDayChip,
  applyUsageRouteChip,
  computeBmiVietnamese,
  computeLabWarningFlag,
  findDurationColumnIndex,
  findRouteColumnIndex,
  formatAuditTimestamp,
  formatQuantityWithWords,
  getActiveUsageRouteChip,
  getNumericStepperSpec,
  InlineMicButton,
  isAdviceLabel,
  isBmiLabel,
  isClinicalSafetyTemplate,
  isDiagnosisOrAdviceLabel,
  isFollowUpLabel,
  isMedicalTemplate,
  isQuantityWithWordsLabel,
  loadDoctorPresets,
  loadLocalAuditLog,
  MedicalFollowUpChipGroup,
  MedicalQuickChipBar,
  NumericStepperInput,
  saveDoctorPresets,
  saveLocalAuditLog,
  stripVnSimple,
  toggleFollowUpWarningChip,
  type DoctorSavedPreset,
} from './MedicalQuickEntryTools.tsx';
import {
  applyAndPersistTheme,
  getStoredTheme,
  subscribeThemeChange,
  type AppThemeMode,
} from '../utils/theme.ts';
import {
  finalizeDictatedText,
  mergeDictatedSegment,
  proofreadBeforeExport,
  type AutoPunctuateResult,
} from '../utils/proofreadText.ts';
import {
  analyzeTableAutoCalc,
  applyLineItemAutoCalc,
  computeCardScoresSummary,
  formatSmartNumber,
  isAutoCalcTable,
  isMedicationTable,
  isSummaryTableRow,
} from '../utils/tableAutoCalc.ts';

interface StandardFormEditorModalProps {
  open: boolean;
  template: StandardFormTemplate;
  values: StandardFormValues;
  onChangeValues: React.Dispatch<React.SetStateAction<StandardFormValues>>;
  initialFormats: Set<'docx' | 'pdf'>;
  userPrompt: string;
  userId?: string;
  editorName?: string;
  isAdmin?: boolean;
  coverDataUrl?: string;
  onBack: () => void;
  onApplyStudentTemplate?: (templateId: string) => void;
  onSaveToWorkspace: (template: StandardFormTemplate, values: StandardFormValues) => Promise<void>;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

type AccordionKey = 'header' | 'content' | 'signatures';

export const StandardFormEditorModal: React.FC<StandardFormEditorModalProps> = ({
  open,
  template,
  values,
  onChangeValues,
  initialFormats,
  userPrompt,
  userId,
  editorName = 'Nhân viên y tế',
  isAdmin = false,
  coverDataUrl,
  onBack,
  onApplyStudentTemplate,
  onSaveToWorkspace,
  onNotify,
  onError,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const stampFileInputRef = useRef<HTMLInputElement>(null);
  const evidenceFileInputRef = useRef<HTMLInputElement>(null);
  const lastEditLogAtRef = useRef<number>(0);
  const initializedAuditTplRef = useRef<string | null>(null);
  const [formats, setFormats] = useState<Set<'docx' | 'pdf'>>(
    () => new Set(initialFormats.size > 0 ? initialFormats : ['docx', 'pdf'])
  );
  const [isExporting, setIsExporting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAiFilling, setIsAiFilling] = useState(false);
  const [aiError, setAiError] = useState('');
  const medicalMode = isMedicalTemplate(template);
  const studentMode = isStudentTemplate(template);
  const isDeferExam = template.specialLayout === 'defer-exam';
  const showClinicalSafety = isClinicalSafetyTemplate(template);
  const isLocked = Boolean(values.isLocked);
  const versionNumber = values.versionNumber || 1;
  const [auditOpen, setAuditOpen] = useState(false);
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const [guideKey, setGuideKey] = useState<StudentGuideKey>(() =>
    template.specialLayout === 'defer-exam'
      ? 'defer_exam'
      : template.specialLayout === 'student-confirm'
      ? 'student_confirm'
      : `custom_${template.id}`
  );
  useEffect(() => {
    setGuideKey(
      template.specialLayout === 'defer-exam'
        ? 'defer_exam'
        : template.specialLayout === 'student-confirm'
        ? 'student_confirm'
        : `custom_${template.id}`
    );
  }, [template.id, template.specialLayout]);
  const [evidenceUploading, setEvidenceUploading] = useState(false);
  const [isDragOverEvidenceBox, setIsDragOverEvidenceBox] = useState(false);
  const [auditLog, setAuditLog] = useState<StandardFormAuditEntry[]>(() =>
    loadLocalAuditLog<StandardFormAuditEntry>(template.id)
  );
  const [activeMicId, setActiveMicId] = useState<string | null>(null);
  const [micLang, setMicLang] = useState<string>('vi-VN');
  const [focusedCell, setFocusedCell] = useState<{
    tableKey: string;
    rowIndex: number;
    colIndex: number;
  } | null>(null);
  const [doctorPresets, setDoctorPresets] = useState<DoctorSavedPreset[]>(() =>
    loadDoctorPresets(userId)
  );
  useEffect(() => {
    setDoctorPresets(loadDoctorPresets(userId));
  }, [userId]);

  // Left-panel 3 accordions — ONLY "2. Nội dung biểu mẫu" open by default
  const [openAccordions, setOpenAccordions] = useState<Record<AccordionKey, boolean>>({
    header: false,
    content: true,
    signatures: false,
  });

  // Synced Light / Dark theme state (shared with App.tsx via syllabusai_theme)
  const [theme, setTheme] = useState<AppThemeMode>(() => getStoredTheme());
  useEffect(() => {
    return subscribeThemeChange((nextMode) => {
      setTheme((prev) => (prev === nextMode ? prev : nextMode));
    });
  }, []);
  const handleToggleTheme = () => {
    const next: AppThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyAndPersistTheme(next);
  };

  // Single exact zoom factor state (decoupled from modalScale inside A4FullscreenZoomModal)
  const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit');
  const [previewScale, setPreviewScale] = useState<number>(1);
  const [viewerWidth, setViewerWidth] = useState<number>(A4_LOGICAL_WIDTH + 48);
  const [viewerHeight, setViewerHeight] = useState<number>(A4_LOGICAL_MIN_HEIGHT + 36);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  useLayoutEffect(() => {
    if (!open) return;
    const el = viewerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0) setViewerWidth(w);
      if (h > 0) setViewerHeight(h);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  useEffect(() => {
    setMedicalPrivacyLockActive(Boolean(open && medicalMode));
    return () => {
      setMedicalPrivacyLockActive(false);
    };
  }, [open, medicalMode]);

  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new CustomEvent('syllabusai:editor-visibility', { detail: { open: true } }));
    return () => {
      window.dispatchEvent(new CustomEvent('syllabusai:editor-visibility', { detail: { open: false } }));
    };
  }, [open]);

  useEffect(() => {
    if (!open || !medicalMode) return;
    const loaded = loadLocalAuditLog<StandardFormAuditEntry>(template.id);
    if (initializedAuditTplRef.current !== template.id) {
      initializedAuditTplRef.current = template.id;
      const entry: StandardFormAuditEntry = {
        time: formatAuditTimestamp(),
        editorName,
        action: 'create',
        summary: `Mở phiếu ${getStandardTemplateBadgeCode(template)} (v${values.versionNumber || 1})`,
      };
      const next = [entry, ...loaded].slice(0, 120);
      setAuditLog(next);
      saveLocalAuditLog(template.id, next);
      onChangeValues((p) => ({
        ...p,
        versionNumber: p.versionNumber || 1,
        auditLog: next,
      }));
    } else {
      setAuditLog(loaded);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, template.id, medicalMode]);

  const fitScaleByWidth = (viewerWidth - 40) / A4_LOGICAL_WIDTH;
  const fitScaleByHeight = (viewerHeight - 36) / A4_LOGICAL_MIN_HEIGHT;
  const effectiveScale =
    zoomMode === 'fit'
      ? Math.min(1, Math.max(0.25, Math.min(fitScaleByWidth, fitScaleByHeight)))
      : previewScale;
  const displayPercent = Math.round(effectiveScale * 100);

  if (!open) return null;

  const appendAudit = (
    action: StandardFormAuditEntry['action'],
    summary: string,
    throttleMs = 0
  ) => {
    if (!medicalMode) return;
    const now = Date.now();
    if (throttleMs > 0 && now - lastEditLogAtRef.current < throttleMs) return;
    if (action === 'edit') lastEditLogAtRef.current = now;
    const entry: StandardFormAuditEntry = {
      time: formatAuditTimestamp(),
      editorName,
      action,
      summary,
    };
    setAuditLog((prev) => {
      const next = [entry, ...prev].slice(0, 120);
      saveLocalAuditLog(template.id, next);
      return next;
    });
  };

  const updateClinicalSafety = (patch: Partial<ClinicalSafetyData>) => {
    if (isLocked) return;
    onChangeValues((p) => ({
      ...p,
      clinicalSafety: {
        allergyStatus: 'unknown',
        allergyDetail: '',
        comorbidities: '',
        pregnancyStatus: 'na',
        icd10: '',
        heightCm: '',
        ...(p.clinicalSafety || {}),
        ...patch,
      },
    }));
    appendAudit('edit', 'Cập nhật thông tin an toàn lâm sàng', 8000);
  };

  const handleLockApprovedRecord = () => {
    if (isLocked) return;
    const entry: StandardFormAuditEntry = {
      time: formatAuditTimestamp(),
      editorName,
      action: 'lock',
      summary: `Khóa phiếu đã duyệt (v${versionNumber})`,
    };
    const nextLog = [entry, ...auditLog].slice(0, 120);
    setAuditLog(nextLog);
    saveLocalAuditLog(template.id, nextLog);
    onChangeValues((p) => ({
      ...p,
      isLocked: true,
      versionNumber: p.versionNumber || 1,
      auditLog: nextLog,
    }));
    onNotify(`Đã khóa phiếu v${versionNumber} ở chế độ chỉ đọc.`);
  };

  const handleCreateNextVersion = () => {
    const nextVer = versionNumber + 1;
    const entry: StandardFormAuditEntry = {
      time: formatAuditTimestamp(),
      editorName,
      action: 'new_version',
      summary: `Tạo bản chỉnh sửa mới v${nextVer} (từ bản đã khóa v${versionNumber})`,
    };
    const nextLog = [entry, ...auditLog].slice(0, 120);
    setAuditLog(nextLog);
    saveLocalAuditLog(template.id, nextLog);
    onChangeValues((p) => ({
      ...p,
      isLocked: false,
      versionNumber: nextVer,
      auditLog: nextLog,
    }));
    onNotify(`Đã mở bản chỉnh sửa mới v${nextVer}. Bản v${versionNumber} được lưu trong nhật ký.`);
  };

  const toggleAccordion = (key: AccordionKey) => {
    setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renumberSttRows = (rows: string[][], columns: string[]): string[][] => {
    const isSttFirst = Boolean(columns[0] && /^(stt|no\.?)$/i.test(columns[0].trim()));
    if (!isSttFirst) return rows;
    return rows.map((r, idx) => {
      const next = [...r];
      next[0] = String(idx + 1);
      return next;
    });
  };

  const findAdviceTarget = (): { kind: 'section' | 'field'; key: string } | null => {
    const sec = (template.sections || []).find(
      (s) => s.hasTextArea !== false && isAdviceLabel(s.heading)
    );
    if (sec) return { kind: 'section', key: sec.key };
    const fld = template.fields.find((f) => isAdviceLabel(f.label));
    if (fld) return { kind: 'field', key: fld.key };
    return null;
  };

  const findFollowUpTarget = (): { kind: 'section' | 'field'; key: string } | null => {
    const sec = (template.sections || []).find(
      (s) => s.hasTextArea !== false && isFollowUpLabel(s.heading)
    );
    if (sec) return { kind: 'section', key: sec.key };
    const fld = template.fields.find((f) => isFollowUpLabel(f.label));
    if (fld) return { kind: 'field', key: fld.key };
    return null;
  };

  const appendTextClean = (existing: string, snippet: string): string => {
    const cur = (existing || '').trim();
    const add = snippet.normalize('NFC').trim();
    if (!add) return cur;
    if (cur.includes(add)) return cur;
    if (!cur) return add;
    const sep = cur.endsWith('.') || cur.endsWith(';') || cur.endsWith('\n') ? '\n' : '; ';
    return `${cur}${sep}${add}`;
  };

  const handleApplyMedicalAdviceChip = (text: string) => {
    const target = findAdviceTarget();
    if (!target) return;
    onChangeValues((p) => {
      if (target.kind === 'section') {
        return {
          ...p,
          sections: {
            ...p.sections,
            [target.key]: appendTextClean(p.sections[target.key] ?? '', text),
          },
        };
      }
      return {
        ...p,
        fields: {
          ...p.fields,
          [target.key]: appendTextClean(p.fields[target.key] ?? '', text),
        },
      };
    });
    onNotify('Đã chèn nhanh câu dặn dò vào mục Lời dặn.');
  };

  const handleApplyMedicalFollowUpDay = (dayChip: string) => {
    if (isLocked) return;
    const target = findFollowUpTarget();
    if (!target) return;
    onChangeValues((p) => {
      if (target.kind === 'section') {
        return {
          ...p,
          sections: {
            ...p.sections,
            [target.key]: applyFollowUpDayChip(p.sections[target.key] ?? '', dayChip),
          },
        };
      }
      return {
        ...p,
        fields: {
          ...p.fields,
          [target.key]: applyFollowUpDayChip(p.fields[target.key] ?? '', dayChip),
        },
      };
    });
    appendAudit('edit', `Chọn mốc hẹn tái khám: ${dayChip}`, 3000);
  };

  const handleToggleMedicalFollowUpWarning = () => {
    if (isLocked) return;
    const target = findFollowUpTarget();
    if (!target) return;
    onChangeValues((p) => {
      if (target.kind === 'section') {
        return {
          ...p,
          sections: {
            ...p.sections,
            [target.key]: toggleFollowUpWarningChip(p.sections[target.key] ?? ''),
          },
        };
      }
      return {
        ...p,
        fields: {
          ...p.fields,
          [target.key]: toggleFollowUpWarningChip(p.fields[target.key] ?? ''),
        },
      };
    });
    appendAudit('edit', 'Bật/tắt ghi chú dấu hiệu bất thường khi tái khám', 3000);
  };

  const handleApplyMedicalColumnChip = (
    tableKey: string,
    columns: string[],
    activeRowIndex: number,
    kind: 'route' | 'duration',
    label: string
  ) => {
    if (isLocked) return;
    const colIdx =
      kind === 'route'
        ? findRouteColumnIndex(columns)
        : findDurationColumnIndex(columns);
    if (colIdx === -1) return;

    onChangeValues((p) => {
      const curRows = (p.tables[tableKey] || []).map((r) => [...r]);
      if (!curRows[activeRowIndex]) return p;
      const prevVal = (curRows[activeRowIndex][colIdx] ?? '').trim();
      if (kind === 'route') {
        curRows[activeRowIndex][colIdx] = applyUsageRouteChip(prevVal, label);
      } else {
        curRows[activeRowIndex][colIdx] = prevVal === label ? '' : label;
      }
      return { ...p, tables: { ...p.tables, [tableKey]: curRows } };
    });
    appendAudit('edit', `Chọn nhanh ${kind === 'route' ? 'cách dùng' : 'số ngày'}: ${label}`, 4000);
  };

  const handleSaveDoctorPreset = (
    tableKey: string,
    columns: string[],
    activeRowIndex: number,
    name: string
  ) => {
    const curRows = values.tables[tableKey] || [];
    const targetRow = curRows[activeRowIndex] || curRows[0] || columns.map(() => '');
    const adviceTarget = findAdviceTarget();
    const adviceText = adviceTarget
      ? adviceTarget.kind === 'section'
        ? values.sections[adviceTarget.key] || ''
        : values.fields[adviceTarget.key] || ''
      : '';

    const preset: DoctorSavedPreset = {
      id: `doc_preset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      tableKey,
      columns: [...columns],
      row: columns.map((_, ci) => String(targetRow[ci] ?? '')),
      adviceText: adviceText.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    const next = [preset, ...doctorPresets].slice(0, 50);
    setDoctorPresets(next);
    saveDoctorPresets(next, userId);
    onNotify(`Đã lưu mẫu riêng "${name}" vào bộ nhớ máy.`);
  };

  const handleApplyDoctorPreset = (
    tableKey: string,
    columns: string[],
    preset: DoctorSavedPreset
  ) => {
    onChangeValues((p) => {
      const curRows = (p.tables[tableKey] || []).map((r) => [...r]);
      const isSttFirst = Boolean(columns[0] && /^(stt|no\.?)$/i.test(columns[0].trim()));
      const mappedRow = columns.map((_, ci) => {
        if (ci === 0 && isSttFirst) return '';
        return preset.row[ci] ?? '';
      });

      // Reuse the first blank data row (excluding STT col), otherwise append
      const blankIdx = curRows.findIndex((r) =>
        columns.every((_, ci) => (ci === 0 && isSttFirst) || !(r[ci] || '').trim())
      );
      if (blankIdx !== -1) {
        curRows[blankIdx] = mappedRow;
      } else {
        curRows.push(mappedRow);
      }

      const nextSections = { ...p.sections };
      const nextFields = { ...p.fields };
      if (preset.adviceText) {
        const adviceTarget = findAdviceTarget();
        if (adviceTarget?.kind === 'section') {
          nextSections[adviceTarget.key] = appendTextClean(
            nextSections[adviceTarget.key] ?? '',
            preset.adviceText
          );
        } else if (adviceTarget?.kind === 'field') {
          nextFields[adviceTarget.key] = appendTextClean(
            nextFields[adviceTarget.key] ?? '',
            preset.adviceText
          );
        }
      }

      return {
        ...p,
        sections: nextSections,
        fields: nextFields,
        tables: {
          ...p.tables,
          [tableKey]: renumberSttRows(curRows, columns),
        },
      };
    });
    onNotify(`Đã chèn mẫu riêng "${preset.name}" vào bảng.`);
  };

  const handleDeleteDoctorPreset = (presetId: string) => {
    const next = doctorPresets.filter((item) => item.id !== presetId);
    setDoctorPresets(next);
    saveDoctorPresets(next, userId);
  };

  const handleUploadStampPng = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError('Vui lòng chọn tệp ảnh PNG nền trong suốt.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl) {
        onChangeValues((p) => ({
          ...p,
          stamp: {
            ...p.stamp,
            enabled: true,
            customPng: dataUrl,
          },
        }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const toggleFormat = (fmt: 'docx' | 'pdf') => {
    setFormats((prev) => {
      const next = new Set(prev);
      if (next.has(fmt)) {
        if (next.size > 1) next.delete(fmt);
      } else {
        next.add(fmt);
      }
      return next;
    });
  };

  const handleAiFillValues = async () => {
    if (medicalMode || isLocked) return;
    const promptText = (userPrompt || '').trim() || template.title;
    setIsAiFilling(true);
    setAiError('');
    try {
      const result = await fillStandardFormWithAI({
        userRequest: promptText,
        templateId: template.id,
        templateTitle: template.title,
        domain: template.domain,
        fields: template.fields.map((f) => ({ key: f.key, label: f.label })),
        checkboxes: template.checkboxes.map((cb) => ({
          key: cb.key,
          label: cb.label,
          options: cb.options,
        })),
        sections: (template.sections || []).map((s) => ({
          key: s.key,
          heading: s.heading,
          hasTextArea: s.hasTextArea,
        })),
        tables: template.tables.map((t) => ({
          key: t.key,
          title: t.title,
          columns: t.columns,
          rowCount: Math.max(1, (values.tables[t.key] || []).length || t.defaultRowCount),
        })),
      });

      onChangeValues((prev) => {
        const nextFields = { ...prev.fields };
        for (const f of template.fields) {
          const v = result.fields?.[f.key];
          if (typeof v === 'string' && v.trim() && !isPlaceholderDateText(v)) {
            nextFields[f.key] = stripDuplicateLabelPrefix(
              f.label,
              v.normalize('NFC').trim()
            );
          } else if (
            isAutoFillableDateField(f.label, f.key) &&
            isPlaceholderDateText(nextFields[f.key])
          ) {
            nextFields[f.key] = resolveAutoFilledDateForField(nextFields[f.key]);
          }
        }

        const nextCheckboxes = { ...prev.checkboxes };
        for (const cb of template.checkboxes) {
          const arr = result.checkboxes?.[cb.key];
          if (Array.isArray(arr)) {
            const valid = arr.filter((opt) => typeof opt === 'string' && cb.options.includes(opt));
            if (valid.length > 0) nextCheckboxes[cb.key] = valid;
          }
        }

        const nextSections = { ...prev.sections };
        for (const sec of template.sections || []) {
          const v = result.sections?.[sec.key];
          if (typeof v === 'string' && v.trim() && sec.hasTextArea !== false) {
            nextSections[sec.key] = v.normalize('NFC').trim();
          }
        }

        const nextTables = { ...prev.tables };
        for (const tbl of template.tables) {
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
              template.recipientLabel || 'Kính gửi',
              result.recipient.normalize('NFC').trim()
            )
          : prev.recipient;

        const aiLocDate =
          typeof result.locationDate === 'string' ? result.locationDate.normalize('NFC').trim() : '';
        const nextLocationDate =
          aiLocDate && !isPlaceholderDateText(aiLocDate)
            ? aiLocDate
            : template.showLocationDate && isPlaceholderDateText(prev.locationDate)
            ? resolveAutoFilledLocationDate(prev.locationDate || template.locationDateDefault)
            : prev.locationDate;

        return {
          ...prev,
          superiorOrg: result.superiorOrg || prev.superiorOrg,
          orgName: result.orgName || prev.orgName,
          docNumber: result.docNumber || prev.docNumber,
          locationDate: nextLocationDate,
          recipient: cleanedRecipient,
          fields: nextFields,
          checkboxes: nextCheckboxes,
          sections: nextSections,
          tables: nextTables,
        };
      });

      onNotify('Đã điền nội dung vào các trường trống theo đúng cấu trúc biểu mẫu đang chọn.');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Không thể điền nội dung tự động.');
    } finally {
      setIsAiFilling(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSaveToWorkspace(template, values);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Không thể lưu biểu mẫu vào kho.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const { values: proofreadValues, changedCount } = proofreadBeforeExport(
        values,
        template,
        template.domain
      );
      if (changedCount > 0) {
        onChangeValues(proofreadValues);
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        );
      }

      const effectiveTitle = (proofreadValues.titleOverride || template.title).trim();
      if (formats.has('docx')) {
        await exportStandardFormToDocx(template, proofreadValues);
      }
      if (formats.has('pdf') && sheetRef.current) {
        await exportStandardFormElementToPdf(
          sheetRef.current,
          effectiveTitle,
          proofreadValues.stamp
        );
      }
      appendAudit(
        'export',
        `Xuất tệp ${Array.from(formats).join(' & ').toUpperCase()} (v${versionNumber})`
      );
      await onSaveToWorkspace(template, proofreadValues);
      onNotify(
        changedCount > 0
          ? `Đã rà soát dấu câu & chính tả trước khi xuất (${changedCount} mục) — xuất thành công ${Array.from(formats).join(' & ').toUpperCase()}.`
          : `Đã rà soát dấu câu & chính tả trước khi xuất — xuất thành công ${Array.from(formats).join(' & ').toUpperCase()}.`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Lỗi xuất tệp tài liệu.');
    } finally {
      setIsExporting(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-[#0F2942] dark:focus:border-sky-400 focus:outline-none';
  const labelCls = 'block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300';

  // Partition template.blocks into exact 3 accordion groups (preserving 1-1 block order inside each group)
  const headerBlocks = template.blocks.filter(
    (b) => b.type === 'national-header' || b.type === 'org-header' || b.type === 'title'
  );
  const contentBlocks = template.blocks.filter(
    (b) =>
      b.type === 'fields-row' ||
      b.type === 'checkbox-row' ||
      b.type === 'section-heading' ||
      b.type === 'dots-lines' ||
      b.type === 'table' ||
      b.type === 'note'
  );
  const signatureBlocks = template.blocks.filter((b) => b.type === 'signatures');

  const renderBlockInputs = (
    blk: StandardFormBlock,
    blkIdx = -1,
    blockList: StandardFormBlock[] = contentBlocks
  ) => {
    const resolvedIdx = blkIdx >= 0 ? blkIdx : blockList.indexOf(blk);
    switch (blk.type) {
      case 'national-header': {
        if (!template.hasNationalHeader) return null;
        if (!blk.showLeftOrg && !blk.showDocNumber && !blk.showLocationDate) return null;
        return (
          <div key={blk.id} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {blk.showLeftOrg && (
              <>
                <div>
                  <label className={labelCls}>Cơ quan chủ quản</label>
                  <input
                    type="text"
                    value={values.superiorOrg}
                    onChange={(e) =>
                      onChangeValues((p) => ({
                        ...p,
                        superiorOrg: e.target.value.normalize('NFC'),
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Cơ quan / đơn vị ban hành</label>
                  <input
                    type="text"
                    value={values.orgName}
                    onChange={(e) =>
                      onChangeValues((p) => ({
                        ...p,
                        orgName: e.target.value.normalize('NFC'),
                      }))
                    }
                    className={inputCls}
                  />
                </div>
              </>
            )}
            {blk.showDocNumber && (
              <div>
                <label className={labelCls}>Số ký hiệu</label>
                <input
                  type="text"
                  value={values.docNumber}
                  onChange={(e) =>
                    onChangeValues((p) => ({
                      ...p,
                      docNumber: e.target.value.normalize('NFC'),
                    }))
                  }
                  className={inputCls}
                />
              </div>
            )}
            {blk.showLocationDate && (
              <div>
                <label className={labelCls}>Địa danh, ngày tháng</label>
                <input
                  type="text"
                  value={values.locationDate}
                  onChange={(e) =>
                    onChangeValues((p) => ({
                      ...p,
                      locationDate: e.target.value.normalize('NFC'),
                    }))
                  }
                  className={inputCls}
                />
              </div>
            )}
          </div>
        );
      }

      case 'org-header': {
        if (blk.centeredTop || blk.centeredMain) {
          return (
            <div key={blk.id} className="text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {blk.centeredTop || blk.centeredMain}
              </span>
              {blk.centeredTop && blk.centeredMain ? ` · ${blk.centeredMain}` : ''}
            </div>
          );
        }
        return (
          <div key={blk.id} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className={labelCls}>Dòng đơn vị trên</label>
              <input
                type="text"
                value={values.superiorOrg}
                onChange={(e) =>
                  onChangeValues((p) => ({
                    ...p,
                    superiorOrg: e.target.value.normalize('NFC'),
                  }))
                }
                placeholder={blk.leftTop || ''}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Tên đơn vị</label>
              <input
                type="text"
                value={values.orgName}
                onChange={(e) =>
                  onChangeValues((p) => ({
                    ...p,
                    orgName: e.target.value.normalize('NFC'),
                  }))
                }
                placeholder={blk.leftMain || ''}
                className={inputCls}
              />
            </div>
            {(blk.leftSub || values.orgSubLine) && (
              <div className="sm:col-span-2">
                <label className={labelCls}>Dòng phụ đơn vị</label>
                <input
                  type="text"
                  value={values.orgSubLine ?? ''}
                  onChange={(e) =>
                    onChangeValues((p) => ({
                      ...p,
                      orgSubLine: e.target.value.normalize('NFC'),
                    }))
                  }
                  placeholder={blk.leftSub || ''}
                  className={inputCls}
                />
              </div>
            )}
          </div>
        );
      }

      case 'title':
        return (
          <div key={blk.id} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className={labelCls}>Tiêu đề biểu mẫu</label>
              <input
                type="text"
                value={values.titleOverride ?? template.title}
                onChange={(e) =>
                  onChangeValues((p) => ({
                    ...p,
                    titleOverride: e.target.value.normalize('NFC'),
                  }))
                }
                className={`${inputCls} font-bold`}
              />
            </div>

            {blk.showLocationDateBelow && (
              <div className="sm:col-span-2">
                <label className={labelCls}>Địa danh, ngày tháng</label>
                <input
                  type="text"
                  value={values.locationDate}
                  onChange={(e) =>
                    onChangeValues((p) => ({
                      ...p,
                      locationDate: e.target.value.normalize('NFC'),
                    }))
                  }
                  className={inputCls}
                />
              </div>
            )}

            {blk.recipientLabel && (
              <div className="sm:col-span-2">
                <label className={labelCls}>{blk.recipientLabel}</label>
                <input
                  type="text"
                  value={values.recipient}
                  onChange={(e) =>
                    onChangeValues((p) => ({
                      ...p,
                      recipient: e.target.value.normalize('NFC'),
                    }))
                  }
                  placeholder={template.recipientDefault}
                  className={inputCls}
                />
              </div>
            )}
          </div>
        );

      case 'fields-row':
        return (
          <div
            key={blk.id}
            className={`grid grid-cols-1 gap-3.5 ${
              blk.fields.length === 2 ? 'sm:grid-cols-2' : ''
            }`}
          >
            {blk.fields.map((f) => {
              const showMic = medicalMode && isDiagnosisOrAdviceLabel(f.label);
              const showAgePicker = medicalMode && f.key === 'ageOrDob';
              return (
                <div key={f.key}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {f.label}
                    </label>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {showAgePicker && (
                        <AgeQuickPickerPopover
                          value={values.fields[f.key] ?? ''}
                          disabled={isLocked}
                          onSelect={(formatted) => {
                            if (isLocked) return;
                            onChangeValues((p) => ({
                              ...p,
                              fields: { ...p.fields, [f.key]: formatted },
                            }));
                            appendAudit('edit', `Chọn nhanh ${f.label}: ${formatted}`, 4000);
                          }}
                        />
                      )}
                      {showMic && (
                        <InlineMicButton
                          fieldId={`fld-${f.key}`}
                          activeMicId={activeMicId}
                          setActiveMicId={setActiveMicId}
                          lang={micLang}
                          size="xs"
                          onTranscript={(text, meta?: AutoPunctuateResult) =>
                            onChangeValues((p) => {
                              const seg: AutoPunctuateResult = meta || {
                                text,
                                prefixSep: '',
                                capitalizeNext: false,
                              };
                              return {
                                ...p,
                                fields: {
                                  ...p.fields,
                                  [f.key]: mergeDictatedSegment(p.fields[f.key] ?? '', seg),
                                },
                              };
                            })
                          }
                          onFinalize={() =>
                            onChangeValues((p) => ({
                              ...p,
                              fields: {
                                ...p.fields,
                                [f.key]: finalizeDictatedText(p.fields[f.key] ?? ''),
                              },
                            }))
                          }
                          onError={onError}
                        />
                      )}
                    </div>
                  </div>
                  {medicalMode && isFollowUpLabel(f.label) && (
                    <MedicalFollowUpChipGroup
                      followUpText={values.fields[f.key] ?? ''}
                      disabled={isLocked}
                      onApplyDay={(chip) =>
                        onChangeValues((p) => ({
                          ...p,
                          fields: {
                            ...p.fields,
                            [f.key]: applyFollowUpDayChip(p.fields[f.key] ?? '', chip),
                          },
                        }))
                      }
                      onToggleWarning={() =>
                        onChangeValues((p) => ({
                          ...p,
                          fields: {
                            ...p.fields,
                            [f.key]: toggleFollowUpWarningChip(p.fields[f.key] ?? ''),
                          },
                        }))
                      }
                    />
                  )}
                  {f.multiline ? (
                    <textarea
                      rows={f.lines ?? 2}
                      disabled={isLocked}
                      value={values.fields[f.key] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value.normalize('NFC');
                        onChangeValues((p) => ({
                          ...p,
                          fields: { ...p.fields, [f.key]: val },
                        }));
                        appendAudit('edit', `Cập nhật trường ${f.label}`, 8000);
                      }}
                      placeholder={f.placeholder || 'Để trống nếu muốn in dòng chấm...'}
                      className={`${inputCls} resize-y disabled:opacity-65 disabled:cursor-not-allowed`}
                    />
                  ) : medicalMode && getNumericStepperSpec(f.label) ? (
                    <div className={isLocked ? 'opacity-65 pointer-events-none' : ''}>
                      <NumericStepperInput
                        value={values.fields[f.key] ?? ''}
                        spec={getNumericStepperSpec(f.label)!}
                        ariaLabel={f.label}
                        placeholder={f.placeholder || 'Nhập số (vd: 62,5)...'}
                        onChange={(nextVal) => {
                          if (isLocked) return;
                          onChangeValues((p) => ({
                            ...p,
                            fields: { ...p.fields, [f.key]: nextVal },
                          }));
                          appendAudit('edit', `Cập nhật ${f.label}`, 8000);
                        }}
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>
                  ) : (
                    <input
                      type="text"
                      disabled={isLocked}
                      value={values.fields[f.key] ?? ''}
                      onChange={(e) => {
                        let val = e.target.value.normalize('NFC');
                        if (medicalMode && f.key === 'ageOrDob' && /^(19[2-9]\d|20[0-2]\d)$/.test(val.trim())) {
                          const yr = Number(val.trim());
                          if (yr >= 1926 && yr <= 2026) {
                            const age = 2026 - yr;
                            val = age === 0 ? `< 1 tuổi (${yr})` : `${age} tuổi (${yr})`;
                          }
                        }
                        onChangeValues((p) => ({
                          ...p,
                          fields: { ...p.fields, [f.key]: val },
                        }));
                        appendAudit('edit', `Cập nhật trường ${f.label}`, 8000);
                      }}
                      placeholder={
                        medicalMode && f.key === 'ageOrDob'
                          ? 'Nhập số tuổi (10) hoặc năm sinh (2016)...'
                          : medicalMode &&
                            (f.key === 'ageGender' ||
                              (/\btuoi\b/.test(stripVnSimple(f.label)) &&
                                /\bgioi tinh\b/.test(stripVnSimple(f.label))))
                          ? 'Ví dụ: 35 / Nam (hoặc để trống)'
                          : f.placeholder || 'Để trống nếu muốn in dòng chấm...'
                      }
                      className={`${inputCls} disabled:opacity-65 disabled:cursor-not-allowed`}
                    />
                  )}
                </div>
              );
            })}
            {template.specialLayout === 'score-boxes' &&
              blk.fields.some((f) => f.key === 'listening') &&
              (() => {
                const cardCalc = computeCardScoresSummary(values);
                if (cardCalc.count === 0) return null;
                return (
                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-300/80 dark:border-teal-500/40 bg-teal-50/85 dark:bg-teal-950/35 px-3 py-1.5 text-[11.5px] font-semibold text-teal-900 dark:text-teal-200 tabular-nums">
                    <span>
                      Tổng điểm ({cardCalc.count} kỹ năng): {cardCalc.formattedTotal}
                    </span>
                    <span>Trung bình: {cardCalc.formattedAverage}</span>
                  </div>
                );
              })()}
          </div>
        );

      case 'checkbox-row': {
        const cb = blk.checkbox;
        const selected = values.checkboxes[cb.key] || [];
        const clinical = values.clinicalSafety || {
          allergyStatus: 'unknown' as AllergyStatus,
          allergyDetail: '',
          comorbidities: '',
          pregnancyStatus: 'na' as PregnancyStatus,
          icd10: '',
          heightCm: '',
        };
        const rxBmi =
          template.id === 'std-05'
            ? computeBmiVietnamese(values.fields['weight'] || '', clinical.heightCm || '')
            : '';
        return (
          <div key={blk.id} className="space-y-3">
            <div>
              {cb.label && <div className={labelCls}>{cb.label}</div>}
              <div className="flex flex-wrap gap-2">
                {cb.options.map((opt) => {
                  const isChecked = selected.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        onChangeValues((p) => {
                          const cur = p.checkboxes[cb.key] || [];
                          const isGenderKey = cb.key === 'gender';
                          let next: string[];
                          if (isGenderKey && (opt === 'Nam' || opt === 'Nữ')) {
                            // Keep gender selection mutually exclusive for clean clinical logic
                            next = cur.includes(opt) ? [] : [opt];
                          } else {
                            next = cur.includes(opt)
                              ? cur.filter((x) => x !== opt)
                              : [...cur, opt];
                          }
                          const isFemaleNow = next.includes('Nữ');
                          const nextClinical =
                            isGenderKey && !isFemaleNow
                              ? {
                                  allergyStatus: 'unknown' as AllergyStatus,
                                  allergyDetail: '',
                                  comorbidities: '',
                                  icd10: '',
                                  heightCm: '',
                                  ...(p.clinicalSafety || {}),
                                  pregnancyStatus: 'na' as PregnancyStatus,
                                }
                              : p.clinicalSafety;
                          return {
                            ...p,
                            checkboxes: { ...p.checkboxes, [cb.key]: next },
                            ...(nextClinical ? { clinicalSafety: nextClinical } : {}),
                          };
                        });
                        appendAudit('edit', `Chọn ${cb.label || 'mục'}: ${opt}`, 4000);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
                        isChecked
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-400 dark:bg-sky-600'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {isChecked ? (
                        <CheckSquare className="h-3.5 w-3.5" />
                      ) : (
                        <Square className="h-3.5 w-3.5" />
                      )}
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {showClinicalSafety && (
              <div className="space-y-3 rounded-xl border border-slate-300/80 dark:border-white/15 bg-slate-50/90 dark:bg-slate-800/45 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                  An toàn lâm sàng
                </div>

                {/* Tiền sử dị ứng */}
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Tiền sử dị ứng
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => updateClinicalSafety({ allergyStatus: 'unknown', allergyDetail: '' })}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-60 ${
                        clinical.allergyStatus !== 'has_allergy'
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      Chưa ghi nhận
                    </button>
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => updateClinicalSafety({ allergyStatus: 'has_allergy' })}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-60 ${
                        clinical.allergyStatus === 'has_allergy'
                          ? 'border-red-600 bg-red-600 text-white'
                          : 'border-red-300 dark:border-red-500/40 bg-white dark:bg-slate-900 text-red-700 dark:text-red-300'
                      }`}
                    >
                      Có dị ứng
                    </button>
                  </div>
                  {clinical.allergyStatus === 'has_allergy' && (
                    <input
                      type="text"
                      disabled={isLocked}
                      value={clinical.allergyDetail}
                      onChange={(e) =>
                        updateClinicalSafety({ allergyDetail: e.target.value.normalize('NFC') })
                      }
                      placeholder="Nhập chi tiết dị ứng (thuốc, thức ăn, phản ứng)..."
                      className={`${inputCls} border-red-400 focus:border-red-600 bg-red-50/60 dark:bg-red-950/30 disabled:opacity-65`}
                    />
                  )}
                </div>

                {/* Tình trạng thai kỳ / cho con bú — chỉ hiện khi tích chọn giới tính Nữ */}
                {(values.checkboxes['gender'] || []).includes('Nữ') && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Tình trạng thai kỳ / cho con bú
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['na', 'Không áp dụng'],
                          ['no', 'Không'],
                          ['pregnant', 'Đang mang thai'],
                          ['breastfeeding', 'Đang cho con bú'],
                        ] as const
                      ).map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          disabled={isLocked}
                          onClick={() => updateClinicalSafety({ pregnancyStatus: val })}
                          className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors disabled:opacity-60 ${
                            clinical.pregnancyStatus === val
                              ? 'border-[#0F2942] bg-[#0F2942] text-white dark:border-sky-500 dark:bg-sky-600'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Mã ICD-10 — đồng bộ đúng vị trí bên trong khung An toàn lâm sàng như trên giấy A4 */}
                <div>
                  <label className={labelCls}>Mã ICD-10</label>
                  <input
                    type="text"
                    disabled={isLocked}
                    value={clinical.icd10 ?? ''}
                    onChange={(e) =>
                      updateClinicalSafety({ icd10: e.target.value.normalize('NFC').toUpperCase() })
                    }
                    placeholder="Bác sĩ tự nhập (vd: J00, I10...)"
                    className={`${inputCls} max-w-[240px] font-mono disabled:opacity-65`}
                  />
                </div>

                {/* Chiều cao + BMI tự động cho #05 (trên #06 đã nằm trong bảng Dấu hiệu sinh) */}
                {template.id === 'std-05' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className={labelCls}>Chiều cao (cm)</label>
                      <div className={isLocked ? 'opacity-65 pointer-events-none' : ''}>
                        <NumericStepperInput
                          value={clinical.heightCm}
                          spec={getNumericStepperSpec('Chiều cao (cm)')!}
                          ariaLabel="Chiều cao (cm)"
                          placeholder="vd: 165,0"
                          onChange={(nextVal) => {
                            if (isLocked) return;
                            updateClinicalSafety({ heightCm: nextVal });
                          }}
                          className={`${inputCls} tabular-nums`}
                        />
                      </div>
                    </div>
                    <div>
                      <label className={labelCls}>BMI (kg/m²) — tự động tính</label>
                      <input
                        type="text"
                        readOnly
                        value={rxBmi ? `${rxBmi} kg/m²` : ''}
                        placeholder="Tự tính khi có Cân nặng & Chiều cao"
                        className={`${inputCls} bg-slate-100 dark:bg-slate-900/70 font-semibold tabular-nums cursor-default`}
                      />
                    </div>
                  </div>
                )}

                {/* Bệnh nền & thuốc đang dùng kèm — khớp đúng dòng cuối khung An toàn lâm sàng trên giấy A4 */}
                <div>
                  <label className={labelCls}>Bệnh nền &amp; thuốc đang dùng kèm</label>
                  <input
                    type="text"
                    disabled={isLocked}
                    value={clinical.comorbidities}
                    onChange={(e) =>
                      updateClinicalSafety({ comorbidities: e.target.value.normalize('NFC') })
                    }
                    placeholder="VD: Tăng huyết áp, đái tháo đường, thuốc đang dùng..."
                    className={`${inputCls} disabled:opacity-65`}
                  />
                </div>
              </div>
            )}
          </div>
        );
      }

      case 'section-heading': {
        // Skip standalone heading line when the immediately following block is dots-lines/table that displays it once as its own label
        const nextBlk = resolvedIdx >= 0 ? blockList[resolvedIdx + 1] : undefined;
        if (nextBlk && (nextBlk.type === 'dots-lines' || nextBlk.type === 'table')) {
          return null;
        }
        return (
          <div
            key={blk.id}
            className="pt-2 border-t border-slate-200/80 dark:border-white/10 text-xs font-bold text-slate-800 dark:text-slate-100"
          >
            {blk.heading}
          </div>
        );
      }

      case 'dots-lines': {
        const prevBlk = resolvedIdx > 0 ? blockList[resolvedIdx - 1] : undefined;
        const singleLabel =
          blk.heading || (prevBlk?.type === 'section-heading' ? prevBlk.heading : '');
        const showMic = medicalMode && isDiagnosisOrAdviceLabel(singleLabel || blk.key);
        return (
          <div key={blk.id}>
            {(singleLabel || showMic) && (
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {singleLabel || 'Nội dung'}
                </label>
                {showMic && (
                  <InlineMicButton
                    fieldId={`sec-${blk.key}`}
                    activeMicId={activeMicId}
                    setActiveMicId={setActiveMicId}
                    lang={micLang}
                    size="xs"
                    onTranscript={(text, meta?: AutoPunctuateResult) =>
                      onChangeValues((p) => {
                        const seg: AutoPunctuateResult = meta || {
                          text,
                          prefixSep: '',
                          capitalizeNext: false,
                        };
                        return {
                          ...p,
                          sections: {
                            ...p.sections,
                            [blk.key]: mergeDictatedSegment(p.sections[blk.key] ?? '', seg),
                          },
                        };
                      })
                    }
                    onFinalize={() =>
                      onChangeValues((p) => ({
                        ...p,
                        sections: {
                          ...p.sections,
                          [blk.key]: finalizeDictatedText(p.sections[blk.key] ?? ''),
                        },
                      }))
                    }
                    onError={onError}
                  />
                )}
              </div>
            )}
            {medicalMode && isFollowUpLabel(singleLabel || blk.key) && (
              <MedicalFollowUpChipGroup
                followUpText={values.sections[blk.key] ?? ''}
                disabled={isLocked}
                onApplyDay={(chip) =>
                  onChangeValues((p) => ({
                    ...p,
                    sections: {
                      ...p.sections,
                      [blk.key]: applyFollowUpDayChip(p.sections[blk.key] ?? '', chip),
                    },
                  }))
                }
                onToggleWarning={() =>
                  onChangeValues((p) => ({
                    ...p,
                    sections: {
                      ...p.sections,
                      [blk.key]: toggleFollowUpWarningChip(p.sections[blk.key] ?? ''),
                    },
                  }))
                }
              />
            )}
            <textarea
              rows={Math.max(2, blk.lines)}
              disabled={isLocked}
              value={values.sections[blk.key] ?? ''}
              onChange={(e) => {
                const val = e.target.value.normalize('NFC');
                onChangeValues((p) => ({
                  ...p,
                  sections: { ...p.sections, [blk.key]: val },
                }));
                appendAudit('edit', `Cập nhật mục ${singleLabel || blk.key}`, 8000);
              }}
              placeholder={blk.placeholder || 'Để trống nếu muốn in dòng chấm điền tay...'}
              className={`${inputCls} resize-y disabled:opacity-65 disabled:cursor-not-allowed`}
            />
          </div>
        );
      }

      case 'table': {
        const tbl = blk.table;
        const rows = values.tables[tbl.key] || [];
        const prevBlk = resolvedIdx > 0 ? blockList[resolvedIdx - 1] : undefined;
        const singleHeading =
          tbl.title ||
          (prevBlk?.type === 'section-heading' ? prevBlk.heading : '') ||
          `Bảng dữ liệu (${tbl.columns.length} cột)`;
        const activeRowIndex =
          focusedCell?.tableKey === tbl.key &&
          focusedCell.rowIndex >= 0 &&
          focusedCell.rowIndex < rows.length
            ? focusedCell.rowIndex
            : 0;
        const matchingPresets = doctorPresets.filter(
          (p) => p.columns.length === tbl.columns.length || p.tableKey === tbl.key
        );

        const routeColIdx = findRouteColumnIndex(tbl.columns);
        const durationColIdx = findDurationColumnIndex(tbl.columns);
        const hasRouteCol = routeColIdx !== -1;
        const hasDurationCol = durationColIdx !== -1;
        const hasAdviceTarget = Boolean(findAdviceTarget());
        const showMedicalChipBar =
          medicalMode &&
          tbl.key !== 'vitals' &&
          (hasRouteCol || hasDurationCol || hasAdviceTarget || isMedicationTable(tbl));
        const activeRouteChip = hasRouteCol
          ? getActiveUsageRouteChip(rows[activeRowIndex]?.[routeColIdx] ?? '')
          : null;
        const activeDurationChip = hasDurationCol
          ? (rows[activeRowIndex]?.[durationColIdx] ?? '').trim() || null
          : null;
        const autoCalcEnabled = isAutoCalcTable(tbl);
        const tableCalc = analyzeTableAutoCalc(tbl, rows);
        const visibleRowCount = autoCalcEnabled
          ? rows.filter((r) => !isSummaryTableRow(r)).length
          : rows.length;
        const calcSumColIndices = Object.keys(tableCalc.colTotals)
          .map(Number)
          .sort((a, b) => a - b);
        const firstCalcColIdx = calcSumColIndices.length > 0 ? calcSumColIndices[0] : -1;

        return (
          <div
            key={blk.id}
            className={
              showMedicalChipBar
                ? 'space-y-2.5 rounded-xl border border-slate-200/90 dark:border-white/10 bg-slate-50/45 dark:bg-slate-900/35 p-3'
                : 'space-y-2.5 pt-1'
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                <Table2 className="h-3.5 w-3.5 text-slate-500 dark:text-sky-400" />
                <span>{singleHeading}</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChangeValues((p) => {
                    const rawCur = p.tables[tbl.key] || [];
                    const cur = autoCalcEnabled
                      ? rawCur.filter((r) => !isSummaryTableRow(r))
                      : rawCur;
                    const blankRow = tbl.columns.map((c, ci) =>
                      ci === 0 && /^(stt|no\.?)$/i.test(c.trim()) ? String(cur.length + 1) : ''
                    );
                    return { ...p, tables: { ...p.tables, [tbl.key]: [...cur, blankRow] } };
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 dark:bg-emerald-600 text-white px-2.5 py-1 text-[11px] font-semibold"
              >
                <Plus className="h-3 w-3" />
                <span>Thêm dòng</span>
              </button>
            </div>

            {showMedicalChipBar && (
              <MedicalQuickChipBar
                tableTitle={singleHeading}
                tableKey={tbl.key}
                columns={tbl.columns}
                activeRowIndex={activeRowIndex}
                activeRouteChip={activeRouteChip}
                activeDurationChip={activeDurationChip}
                presets={matchingPresets.length > 0 ? matchingPresets : doctorPresets}
                showRouteChips={hasRouteCol}
                showDurationChips={hasDurationCol}
                showAdviceChips={hasAdviceTarget}
                disabled={isLocked}
                onApplyRoute={(label) =>
                  handleApplyMedicalColumnChip(tbl.key, tbl.columns, activeRowIndex, 'route', label)
                }
                onApplyDuration={(label) =>
                  handleApplyMedicalColumnChip(tbl.key, tbl.columns, activeRowIndex, 'duration', label)
                }
                onApplyAdvice={handleApplyMedicalAdviceChip}
                onApplyPreset={(preset) => handleApplyDoctorPreset(tbl.key, tbl.columns, preset)}
                onDeletePreset={handleDeleteDoctorPreset}
                onSavePreset={(name) =>
                  handleSaveDoctorPreset(tbl.key, tbl.columns, activeRowIndex, name)
                }
              />
            )}

            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800">
                    {tbl.columns.map((col, ci) => (
                      <th
                        key={ci}
                        className="border-b border-r last:border-r-0 border-slate-200 dark:border-slate-700 px-2 py-1.5 text-left font-semibold whitespace-nowrap"
                      >
                        {col}
                      </th>
                    ))}
                    <th
                      className={`border-b border-slate-200 dark:border-slate-700 px-1 py-1.5 ${
                        medicalMode ? 'w-14' : 'w-7'
                      }`}
                    />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, ri) => {
                    if (autoCalcEnabled && isSummaryTableRow(row)) return null;
                    return (
                    <tr
                      key={ri}
                      className={`border-b last:border-b-0 border-slate-200 dark:border-slate-700 ${
                        medicalMode && activeRowIndex === ri
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                          : ''
                      }`}
                    >
                      {tbl.columns.map((col, ci) => {
                        const isSttCol = ci === 0 && /^(stt|no\.?)$/i.test(col.trim());
                        const isBmiCol = isBmiLabel(col);
                        const isQtyWordsCol = isQuantityWithWordsLabel(col);
                        const stepSpec = !isSttCol && !isBmiCol ? getNumericStepperSpec(col) : null;
                        const weightIdx = tbl.columns.findIndex((c) => /\bcan nang\b/.test(stripVnSimple(c)));
                        const heightIdx = tbl.columns.findIndex((c) => /\bchieu cao\b/.test(stripVnSimple(c)));
                        const labResultIdx = tbl.columns.findIndex((c) => /^ket qua\b/.test(stripVnSimple(c)));
                        const labRefIdx = tbl.columns.findIndex((c) => /khoang tham chieu/.test(stripVnSimple(c)));
                        const labFlagIdx = tbl.columns.findIndex((c) => /co canh bao/.test(stripVnSimple(c)));
                        const hasLabAutoFlag =
                          labResultIdx !== -1 && labRefIdx !== -1 && labFlagIdx !== -1;
                        const bmiComputed =
                          isBmiCol && weightIdx !== -1 && heightIdx !== -1
                            ? computeBmiVietnamese(row[weightIdx] || '', row[heightIdx] || '')
                            : '';

                        const applyLabAutoFlagOnRow = (targetRow: string[], editedColIdx: number) => {
                          if (!hasLabAutoFlag) return;
                          if (editedColIdx !== labResultIdx && editedColIdx !== labRefIdx) return;
                          const nextRes = targetRow[labResultIdx] || '';
                          const nextRef = targetRow[labRefIdx] || '';
                          const computedFlag = computeLabWarningFlag(nextRes, nextRef);
                          if (computedFlag !== null) {
                            targetRow[labFlagIdx] = computedFlag;
                          } else if (!nextRes.trim() || !nextRef.trim()) {
                            const curFlag = (targetRow[labFlagIdx] || '').trim();
                            if (curFlag === 'L' || curFlag === 'H') {
                              targetRow[labFlagIdx] = '';
                            }
                          }
                        };

                        const updateCellAndAutoBmi = (nextVal: string) => {
                          if (isLocked) return;
                          onChangeValues((p) => {
                            const cur = (p.tables[tbl.key] || []).map((r) => [...r]);
                            if (!cur[ri]) return p;
                            cur[ri][ci] = nextVal;
                            const bmiIdx = tbl.columns.findIndex((c) => isBmiLabel(c));
                            if (bmiIdx !== -1 && weightIdx !== -1 && heightIdx !== -1) {
                              cur[ri][bmiIdx] = computeBmiVietnamese(
                                cur[ri][weightIdx] || '',
                                cur[ri][heightIdx] || ''
                              );
                            }
                            applyLabAutoFlagOnRow(cur[ri], ci);
                            const autoCalc = applyLineItemAutoCalc(
                              tbl,
                              cur,
                              ri,
                              ci,
                              p.footerSummary
                            );
                            return {
                              ...p,
                              tables: { ...p.tables, [tbl.key]: autoCalc.rows },
                              footerSummary: autoCalc.footerSummary,
                            };
                          });
                          appendAudit('edit', `Cập nhật bảng ${singleHeading}`, 8000);
                        };

                        const navigateTableGridCell = (
                          dir: 'up' | 'down' | 'left' | 'right',
                          e: React.KeyboardEvent<HTMLInputElement>
                        ) => {
                          const inputEl = e.currentTarget;
                          if (dir === 'left') {
                            const selStart = inputEl.selectionStart ?? 0;
                            const selEnd = inputEl.selectionEnd ?? 0;
                            if (inputEl.value.length > 0 && !(selStart === 0 && selEnd === 0)) {
                              return;
                            }
                          } else if (dir === 'right') {
                            const len = inputEl.value.length;
                            const selStart = inputEl.selectionStart ?? len;
                            const selEnd = inputEl.selectionEnd ?? len;
                            if (len > 0 && !(selStart === len && selEnd === len)) {
                              return;
                            }
                          }

                          const tableEl = inputEl.closest('table');
                          if (!tableEl) return;

                          let target: HTMLInputElement | null = null;
                          if (dir === 'up' || dir === 'down') {
                            const step = dir === 'up' ? -1 : 1;
                            for (let r = ri + step; r >= 0 && r < rows.length; r += step) {
                              const cand = tableEl.querySelector<HTMLInputElement>(
                                `input[data-grid-row="${r}"][data-grid-col="${ci}"]`
                              );
                              if (cand && !cand.disabled && !cand.readOnly) {
                                target = cand;
                                break;
                              }
                            }
                          } else {
                            const step = dir === 'left' ? -1 : 1;
                            for (let c = ci + step; c >= 0 && c < tbl.columns.length; c += step) {
                              const cand = tableEl.querySelector<HTMLInputElement>(
                                `input[data-grid-row="${ri}"][data-grid-col="${c}"]`
                              );
                              if (cand && !cand.disabled && !cand.readOnly) {
                                target = cand;
                                break;
                              }
                            }
                          }

                          if (target) {
                            e.preventDefault();
                            target.focus();
                            try {
                              target.select();
                            } catch {
                              // ignore selection errors on non-selectable inputs
                            }
                          }
                        };

                        return (
                          <td
                            key={ci}
                            className={`border-r border-slate-200 dark:border-slate-700 p-0.5 align-top ${
                              stepSpec ? 'min-w-[84px]' : 'min-w-[78px]'
                            }`}
                          >
                            {isBmiCol ? (
                              <input
                                type="text"
                                readOnly
                                tabIndex={-1}
                                value={bmiComputed || row[ci] || ''}
                                placeholder="Tự tính"
                                className="w-full min-w-[52px] bg-slate-100/80 dark:bg-slate-800/70 px-1.5 py-1 text-center font-semibold tabular-nums text-slate-700 dark:text-slate-200 cursor-default focus:outline-none"
                              />
                            ) : (
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-0.5">
                                  {stepSpec ? (
                                    <div className={isLocked ? 'w-full opacity-65 pointer-events-none' : 'w-full'}>
                                      <NumericStepperInput
                                        compact
                                        gridRow={ri}
                                        gridCol={ci}
                                        value={row[ci] ?? ''}
                                        spec={stepSpec}
                                        ariaLabel={col}
                                        onArrowNavigate={navigateTableGridCell}
                                        onFocus={() =>
                                          setFocusedCell({
                                            tableKey: tbl.key,
                                            rowIndex: ri,
                                            colIndex: ci,
                                          })
                                        }
                                        onChange={updateCellAndAutoBmi}
                                      />
                                    </div>
                                  ) : (
                                    <input
                                      type="text"
                                      disabled={isLocked}
                                      readOnly={isSttCol}
                                      tabIndex={isSttCol ? -1 : undefined}
                                      data-grid-row={isSttCol ? undefined : ri}
                                      data-grid-col={isSttCol ? undefined : ci}
                                      value={row[ci] ?? ''}
                                      onFocus={() =>
                                        setFocusedCell({
                                          tableKey: tbl.key,
                                          rowIndex: ri,
                                          colIndex: ci,
                                        })
                                      }
                                      onKeyDown={
                                        isSttCol
                                          ? undefined
                                          : (e) => {
                                              if (e.key === 'ArrowUp') {
                                                navigateTableGridCell('up', e);
                                              } else if (e.key === 'ArrowDown') {
                                                navigateTableGridCell('down', e);
                                              } else if (e.key === 'ArrowLeft') {
                                                navigateTableGridCell('left', e);
                                              } else if (e.key === 'ArrowRight') {
                                                navigateTableGridCell('right', e);
                                              }
                                            }
                                      }
                                      onChange={(e) => {
                                        if (isSttCol) return;
                                        updateCellAndAutoBmi(e.target.value.normalize('NFC'));
                                      }}
                                      className={`w-full min-w-[44px] px-1.5 py-1 focus:outline-none disabled:opacity-65 ${
                                        isSttCol
                                          ? 'bg-slate-50/70 dark:bg-slate-800/40 text-center text-slate-600 dark:text-slate-300 cursor-default'
                                          : 'bg-transparent focus:bg-sky-50 dark:focus:bg-slate-800'
                                      }`}
                                    />
                                  )}
                                  {medicalMode && !isSttCol && !stepSpec && !isLocked && (
                                    <InlineMicButton
                                      fieldId={`tbl-${tbl.key}-${ri}-${ci}`}
                                      activeMicId={activeMicId}
                                      setActiveMicId={setActiveMicId}
                                      lang={micLang}
                                      size="xs"
                                      onTranscript={(text, meta?: AutoPunctuateResult) => {
                                        const seg: AutoPunctuateResult = meta || {
                                          text,
                                          prefixSep: '',
                                          capitalizeNext: false,
                                        };
                                        onChangeValues((p) => {
                                          const prevRows = p.tables[tbl.key] || [];
                                          const prevCell = prevRows[ri]?.[ci] ?? '';
                                          const merged = mergeDictatedSegment(prevCell, seg);
                                          const nextRows = prevRows.map((r, rIdx) => {
                                            if (rIdx !== ri) return r;
                                            const copy = r.map((c, cIdx) => (cIdx === ci ? merged : c));
                                            applyLabAutoFlagOnRow(copy, ci);
                                            return copy;
                                          });
                                          return {
                                            ...p,
                                            tables: { ...p.tables, [tbl.key]: nextRows },
                                          };
                                        });
                                      }}
                                      onFinalize={() => {
                                        onChangeValues((p) => {
                                          const prevRows = p.tables[tbl.key] || [];
                                          const prevCell = prevRows[ri]?.[ci] ?? '';
                                          const cleaned = finalizeDictatedText(prevCell);
                                          if (cleaned === prevCell) return p;
                                          const nextRows = prevRows.map((r, rIdx) => {
                                            if (rIdx !== ri) return r;
                                            const copy = r.map((c, cIdx) => (cIdx === ci ? cleaned : c));
                                            applyLabAutoFlagOnRow(copy, ci);
                                            return copy;
                                          });
                                          return {
                                            ...p,
                                            tables: { ...p.tables, [tbl.key]: nextRows },
                                          };
                                        });
                                      }}
                                      onError={onError}
                                    />
                                  )}
                                </div>
                                {isQtyWordsCol && (row[ci] || '').trim() && (
                                  <div className="px-1 text-[10px] leading-tight text-emerald-700 dark:text-emerald-300 font-medium">
                                    {formatQuantityWithWords(row[ci] || '')}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                        );
                      })}
                      <td className="text-center whitespace-nowrap px-0.5">
                        {medicalMode && (
                          <button
                            type="button"
                            tabIndex={-1}
                            title="Copy dòng"
                            aria-label="Copy dòng"
                            onClick={() =>
                              onChangeValues((p) => {
                                const cur = (p.tables[tbl.key] || []).map((r) => [...r]);
                                const source = cur[ri];
                                if (!source) return p;
                                cur.splice(ri + 1, 0, [...source]);
                                return {
                                  ...p,
                                  tables: {
                                    ...p.tables,
                                    [tbl.key]: renumberSttRows(cur, tbl.columns),
                                  },
                                };
                              })
                            }
                            className="p-1 text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-300"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          tabIndex={-1}
                          title="Xóa dòng"
                          disabled={visibleRowCount <= 1}
                          onClick={() =>
                            onChangeValues((p) => {
                              const cur = (p.tables[tbl.key] || []).filter((_, i) => i !== ri);
                              const renumbered = renumberSttRows(cur, tbl.columns);
                              const autoCalc = applyLineItemAutoCalc(
                                tbl,
                                renumbered,
                                -1,
                                -1,
                                p.footerSummary
                              );
                              return {
                                ...p,
                                tables: {
                                  ...p.tables,
                                  [tbl.key]: autoCalc.rows,
                                },
                                footerSummary: autoCalc.footerSummary,
                              };
                            })
                          }
                          className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
                {tableCalc.mode !== 'none' && firstCalcColIdx !== -1 && (
                  <tfoot className="bg-teal-50/75 dark:bg-teal-950/35 text-slate-800 dark:text-teal-100 font-bold tabular-nums select-none">
                    <tr className="border-t border-teal-200 dark:border-teal-800/70">
                      {firstCalcColIdx > 0 && (
                        <td
                          colSpan={firstCalcColIdx}
                          className="border-r border-slate-200 dark:border-slate-700 px-2 py-1.5 text-right text-[11px] font-bold text-teal-800 dark:text-teal-200"
                        >
                          {tableCalc.totalLabel}
                        </td>
                      )}
                      {tbl.columns.slice(firstCalcColIdx).map((_, offset) => {
                        const ci = firstCalcColIdx + offset;
                        const ct = tableCalc.colTotals[ci];
                        const displayVal =
                          ct && ct.count > 0
                            ? ci === tableCalc.weightColIndex
                              ? `${ct.formattedSum}%`
                              : ct.formattedSum
                            : ct
                            ? '—'
                            : '';
                        return (
                          <td
                            key={ci}
                            className="border-r border-slate-200 dark:border-slate-700 px-2 py-1.5 text-center text-[11px] font-bold"
                          >
                            {displayVal}
                          </td>
                        );
                      })}
                      <td className="px-1 py-1.5 text-center text-[10px] text-teal-600/80 dark:text-teal-400/80">
                        Tự tính
                      </td>
                    </tr>
                    {tableCalc.mode === 'score' && (
                      <tr className="border-t border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/70">
                        {firstCalcColIdx > 0 && (
                          <td
                            colSpan={firstCalcColIdx}
                            className="border-r border-slate-200 dark:border-slate-700 px-2 py-1.5 text-right text-[11px] font-bold text-slate-700 dark:text-slate-200"
                          >
                            Trung bình
                          </td>
                        )}
                        {tbl.columns.slice(firstCalcColIdx).map((_, offset) => {
                          const ci = firstCalcColIdx + offset;
                          const ct = tableCalc.colTotals[ci];
                          const isWeight = ci === tableCalc.weightColIndex;
                          const displayVal =
                            isWeight && tableCalc.weightedScore !== null
                              ? `QĐ: ${formatSmartNumber(tableCalc.weightedScore, 2)}`
                              : !isWeight && ct
                              ? ct.formattedAverage || '—'
                              : '';
                          return (
                            <td
                              key={ci}
                              className="border-r border-slate-200 dark:border-slate-700 px-2 py-1.5 text-center text-[11px] font-bold text-teal-700 dark:text-teal-300"
                            >
                              {displayVal}
                            </td>
                          );
                        })}
                        <td className="px-1 py-1.5 text-center text-[10px] text-slate-500">
                          —
                        </td>
                      </tr>
                    )}
                  </tfoot>
                )}
              </table>
            </div>

            {tableCalc.mode !== 'none' && tableCalc.hasAnyData && tableCalc.summaryText && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-300/80 dark:border-teal-500/40 bg-teal-50/85 dark:bg-teal-950/35 px-3 py-1.5 text-[11.5px] font-semibold text-teal-900 dark:text-teal-200 tabular-nums">
                <span>{tableCalc.summaryText}</span>
              </div>
            )}

            {tbl.footerSummaryLabels && tbl.footerSummaryLabels.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                {tbl.footerSummaryLabels.map((lbl) => (
                  <div key={lbl}>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {lbl}
                    </label>
                    <input
                      type="text"
                      value={values.footerSummary[`${tbl.key}:${lbl}`] ?? ''}
                      onChange={(e) =>
                        onChangeValues((p) => ({
                          ...p,
                          footerSummary: {
                            ...p.footerSummary,
                            [`${tbl.key}:${lbl}`]: e.target.value.normalize('NFC'),
                          },
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'note':
        return (
          <p
            key={blk.id}
            className="text-[11px] italic text-slate-500 dark:text-slate-400 pt-1"
          >
            {blk.text}
          </p>
        );

      case 'signatures': {
        const stamp = values.stamp;
        return (
          <div key={blk.id} className="space-y-4">
            {/* Con dấu minh họa nội bộ */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <Stamp className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
                  <span>Con dấu tròn minh họa nội bộ</span>
                </span>
                {stamp.enabled ? (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeValues((p) => ({
                        ...p,
                        stamp: { ...p.stamp, enabled: false },
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/40 px-2.5 py-1 text-[11px] font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Xóa con dấu</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeValues((p) => ({
                        ...p,
                        stamp: { ...p.stamp, enabled: true },
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>+ Thêm con dấu</span>
                  </button>
                )}
              </div>

              {stamp.enabled && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className={labelCls}>Dòng chữ vòng ngoài</label>
                      <input
                        type="text"
                        value={stamp.outerText}
                        onChange={(e) =>
                          onChangeValues((p) => ({
                            ...p,
                            stamp: {
                              ...p.stamp,
                              outerText: e.target.value.normalize('NFC'),
                            },
                          }))
                        }
                        placeholder="VD: CÔNG TY TNHH ABC"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Dòng chữ tâm dấu</label>
                      <input
                        type="text"
                        value={stamp.innerText}
                        onChange={(e) =>
                          onChangeValues((p) => ({
                            ...p,
                            stamp: {
                              ...p.stamp,
                              innerText: e.target.value.normalize('NFC'),
                            },
                          }))
                        }
                        placeholder="VD: PHÒNG HÀNH CHÍNH"
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mr-1">
                        Màu mực:
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeValues((p) => ({
                            ...p,
                            stamp: { ...p.stamp, color: '#c81e1e' },
                          }))
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                          stamp.color === '#c81e1e'
                            ? 'border-red-600 bg-red-600 text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        Đỏ
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeValues((p) => ({
                            ...p,
                            stamp: { ...p.stamp, color: '#1d4ed8' },
                          }))
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                          stamp.color === '#1d4ed8'
                            ? 'border-blue-700 bg-blue-700 text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        Xanh dương
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        ref={stampFileInputRef}
                        type="file"
                        accept="image/png"
                        onChange={handleUploadStampPng}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => stampFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        <Upload className="h-3 w-3" />
                        <span>Tải ảnh PNG dấu nội bộ</span>
                      </button>
                      {stamp.customPng && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeValues((p) => ({
                              ...p,
                              stamp: { ...p.stamp, customPng: undefined },
                            }))
                          }
                          title="Gỡ ảnh PNG và dùng lại dấu SVG"
                          className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 p-1 text-slate-600 dark:text-slate-300 hover:text-red-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <label className="flex items-center gap-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <span className="shrink-0">Xoay nghiêng</span>
                    <input
                      type="range"
                      min={-20}
                      max={20}
                      step={1}
                      value={stamp.rotation}
                      onChange={(e) =>
                        onChangeValues((p) => ({
                          ...p,
                          stamp: { ...p.stamp, rotation: Number(e.target.value) },
                        }))
                      }
                      className="flex-1 accent-red-600"
                    />
                    <span className="w-10 text-right tabular-nums">{stamp.rotation}°</span>
                  </label>
                </div>
              )}
            </div>

            {blk.layout === 'recipients-and-signer' && (
              <div className="pt-2 border-t border-slate-200/80 dark:border-white/10">
                <label className={labelCls}>Nơi nhận (mỗi dòng 1 mục)</label>
                <textarea
                  rows={2}
                  value={values.recipientsText}
                  onChange={(e) =>
                    onChangeValues((p) => ({
                      ...p,
                      recipientsText: e.target.value.normalize('NFC'),
                    }))
                  }
                  className={inputCls}
                />
              </div>
            )}

            <div className="pt-2 border-t border-slate-200/80 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {blk.signers
                .map((sig, idx) => ({ sig, idx }))
                .filter(({ sig }) => !sig.isRecipientBox)
                .map(({ sig, idx }) => (
                  <div key={`${sig.title}-${idx}`}>
                    <label className={labelCls}>Họ tên {sig.title}</label>
                    <input
                      type="text"
                      value={values.signerNames[idx] ?? ''}
                      onChange={(e) =>
                        onChangeValues((p) => ({
                          ...p,
                          signerNames: {
                            ...p.signerNames,
                            [idx]: e.target.value.normalize('NFC'),
                          },
                        }))
                      }
                      placeholder="Để trống nếu ký tay"
                      className={inputCls}
                    />
                  </div>
                ))}
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  const renderAccordionSection = (
    key: AccordionKey,
    title: string,
    summary: string,
    children: React.ReactNode
  ) => {
    const isOpen = openAccordions[key];
    return (
      <section className="rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-slate-900/90 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => toggleAccordion(key)}
          className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            {isOpen ? (
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
            )}
            <span className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white truncate">
              {title}
            </span>
          </div>
          {!isOpen && summary && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[45%]">
              {summary}
            </span>
          )}
        </button>
        {isOpen && (
          <div className="border-t border-slate-100 dark:border-white/10 p-4 space-y-4">
            {children}
          </div>
        )}
      </section>
    );
  };

  const processEvidenceFiles = async (fileList: File[]) => {
    if (isLocked || fileList.length === 0) return;
    setEvidenceUploading(true);
    try {
      const added: Array<{ id: string; name: string; dataUrl: string }> = [];
      for (const file of fileList) {
        const dataUrl = await validateImageFileToDataUrl(file, MAX_GUIDE_IMAGE_BYTES);
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          dataUrl,
        });
      }
      onChangeValues((prev) => ({
        ...prev,
        evidenceImages: [...(prev.evidenceImages || []), ...added],
      }));
      onNotify(`Đã chèn ${added.length} ảnh minh chứng vào Trang 2.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Không thể đọc ảnh minh chứng.');
    } finally {
      setEvidenceUploading(false);
    }
  };

  const handleUploadEvidenceImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    await processEvidenceFiles(fileList);
  };

  const handleRemoveEvidenceImage = (id: string) => {
    onChangeValues((prev) => ({
      ...prev,
      evidenceImages: (prev.evidenceImages || []).filter((item) => item.id !== id),
    }));
  };

  const badgeCode = getStandardTemplateBadgeCode(template);

  return (
    <>
      <div className="fixed inset-0 z-50 flex flex-col bg-slate-100/95 dark:bg-slate-950/92 backdrop-blur-md text-slate-900 dark:text-slate-100 overflow-hidden">
        {/* Top Bar */}
        <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2.5 lg:min-h-[64px] border-b border-slate-300/80 dark:border-white/15 bg-white/98 dark:bg-slate-900/95 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/8 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/16 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Quay lại chọn mẫu</span>
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  Chỉnh sửa mẫu trước khi xuất
                </h2>
                <span className="shrink-0 rounded-full bg-slate-200/90 dark:bg-slate-700 px-2 py-0.5 text-[10px] font-semibold text-slate-800 dark:text-slate-200">
                  {badgeCode} · {template.domainTag}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {template.title}{' '}
                {template.hasNationalHeader
                  ? '• Có quốc hiệu - tiêu ngữ'
                  : '• Không quốc hiệu - tiêu ngữ'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-300 dark:border-white/15 bg-slate-100/80 dark:bg-slate-800/80 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => toggleFormat('docx')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition-colors ${
                  formats.has('docx')
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Word (.docx)</span>
              </button>
              <button
                type="button"
                onClick={() => toggleFormat('pdf')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition-colors ${
                  formats.has('pdf')
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>PDF (.pdf)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              title={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shrink-0"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                  <span>Sáng</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-700" />
                  <span>Tối</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isSaving || isExporting}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/20 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Lưu vào Quản lý Đề cương</span>
            </button>

            <button
              type="button"
              disabled={isExporting || isSaving}
              onClick={() => void handleExport()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] dark:bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-[#163A5C] dark:hover:bg-emerald-500 disabled:opacity-50 shadow-sm"
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              )}
              <span>Xuất bản chính</span>
            </button>
          </div>
        </header>

        {/* Main 2-column Editor */}
        <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 sm:p-4 lg:h-[calc(100vh-64px)]">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,54fr)_minmax(0,46fr)] gap-4 lg:h-full max-w-[1600px] mx-auto">
            {/* LEFT: Clean 3-accordion input panel (independent scroll on wide screens) */}
            <div className="space-y-3.5 lg:h-full lg:overflow-y-auto lg:pr-1.5 lg:pb-6">
              {medicalMode ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-slate-900/90 px-3.5 py-2.5 shadow-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold ${
                          isLocked
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-400/50'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border border-slate-300 dark:border-white/15'
                        }`}
                      >
                        {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                        <span>{isLocked ? `Đã khóa duyệt · v${versionNumber}` : `Đang soạn · v${versionNumber}`}</span>
                      </span>

                      <select
                        aria-label="Ngôn ngữ micro điền ô"
                        value={micLang}
                        onChange={(e) => setMicLang(e.target.value)}
                        className="rounded-md border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                      >
                        <option value="vi-VN">Mic: Tiếng Việt</option>
                        <option value="en-US">Mic: English (US)</option>
                        <option value="en-GB">Mic: English (UK)</option>
                        <option value="ja-JP">Mic: 日本語</option>
                        <option value="ko-KR">Mic: 한국어</option>
                        <option value="zh-CN">Mic: 中文</option>
                        <option value="fr-FR">Mic: Français</option>
                      </select>
                    </div>

                    {isLocked ? (
                      <button
                        type="button"
                        onClick={handleCreateNextVersion}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] dark:bg-sky-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#163A5C] dark:hover:bg-sky-500 transition-colors"
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        <span>Mở bản chỉnh sửa mới (tạo phiên bản kế tiếp)</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleLockApprovedRecord}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500 transition-colors"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        <span>Khóa phiếu đã duyệt</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {/* AI Fill Bar (chỉ hiện cho các lĩnh vực ngoài Y tế) */}
                  <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-slate-900/90 px-4 py-3 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          Điền tự động vào các trường/ô trống của mẫu
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Giữ nguyên 100% đầu trang, bảng cột và số cột ký đang chọn.
                        </p>
                      </div>
                      {studentMode && (
                        <StudentGuideSubmenu
                          template={template}
                          onOpenGuide={(key) => {
                            setGuideKey(key);
                            setGuideModalOpen(true);
                          }}
                        />
                      )}
                    </div>
                    <div>
                      <button
                        type="button"
                        disabled={isAiFilling}
                        onClick={() => void handleAiFillValues()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] dark:bg-sky-600 hover:bg-[#163A5C] dark:hover:bg-sky-500 text-white px-3.5 py-2 text-xs font-semibold disabled:opacity-50 shrink-0"
                      >
                        {isAiFilling ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                        )}
                        <span>AI điền nội dung theo yêu cầu</span>
                      </button>
                    </div>
                  </div>

                  {isAiFilling && (
                    <div className="rounded-xl border border-sky-300 dark:border-sky-600/60 bg-sky-50 dark:bg-sky-950/50 px-4 py-2.5 text-xs font-semibold text-sky-900 dark:text-sky-200 flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
                      <span>AI đang biên soạn nội dung theo yêu cầu của bạn...</span>
                    </div>
                  )}
                  {aiError && !isAiFilling && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 dark:border-amber-600/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
                      <span>{aiError}</span>
                      <button
                        type="button"
                        onClick={() => void handleAiFillValues()}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-600 text-white px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Thử lại
                      </button>
                    </div>
                  )}
                </>
              )}

              {medicalMode ? (
                <>
                  {/* Nhóm Y tế: duyệt trực tiếp mảng template.blocks theo đúng thứ tự trên -> dưới của giấy A4 */}
                  {(() => {
                    const orderedHeader: StandardFormBlock[] = [];
                    const orderedBody: StandardFormBlock[] = [];
                    const orderedSig: StandardFormBlock[] = [];
                    template.blocks.forEach((blk) => {
                      if (
                        blk.type === 'national-header' ||
                        blk.type === 'org-header' ||
                        blk.type === 'title'
                      ) {
                        orderedHeader.push(blk);
                      } else if (blk.type === 'signatures') {
                        orderedSig.push(blk);
                      } else {
                        orderedBody.push(blk);
                      }
                    });
                    return (
                      <>
                        {orderedHeader.length > 0 &&
                          renderAccordionSection(
                            'header',
                            '1. Đầu trang & thông tin chính',
                            values.titleOverride || template.title,
                            <div className={isLocked ? 'pointer-events-none opacity-65 space-y-4' : 'space-y-4'}>
                              {orderedHeader.map((blk, idx) =>
                                renderBlockInputs(blk, idx, orderedHeader)
                              )}
                            </div>
                          )}

                        {renderAccordionSection(
                          'content',
                          '2. Nội dung biểu mẫu',
                          `${template.fields.length} trường · ${template.tables.length} bảng`,
                          <div className="space-y-4">
                            {orderedBody.map((blk, idx) =>
                              renderBlockInputs(blk, idx, orderedBody)
                            )}
                          </div>
                        )}

                        {orderedSig.length > 0 &&
                          renderAccordionSection(
                            'signatures',
                            '3. Chữ ký & con dấu',
                            `${template.signers.length} cột ký · ${values.stamp.enabled ? 'Đang hiện dấu' : 'Đã ẩn dấu'}`,
                            <div className={isLocked ? 'pointer-events-none opacity-65' : ''}>
                              {orderedSig.map((blk, idx) =>
                                renderBlockInputs(blk, idx, orderedSig)
                              )}
                            </div>
                          )}
                      </>
                    );
                  })()}
                </>
              ) : (
                <>
                  {/* Accordion 1: Đầu trang & thông tin chính (collapsed by default) */}
                  {renderAccordionSection(
                    'header',
                    '1. Đầu trang & thông tin chính',
                    values.titleOverride || template.title,
                    <div className={isLocked ? 'pointer-events-none opacity-65 space-y-4' : 'space-y-4'}>
                      {headerBlocks.map((blk, idx) => renderBlockInputs(blk, idx, headerBlocks))}
                    </div>
                  )}

                  {/* Accordion 2: Nội dung biểu mẫu (OPEN by default) */}
                  {renderAccordionSection(
                    'content',
                    '2. Nội dung biểu mẫu',
                    `${template.fields.length} trường · ${template.tables.length} bảng${isDeferExam ? ` · ${(values.evidenceImages || []).length} ảnh minh chứng` : ''}`,
                    <div className="space-y-4">
                      {contentBlocks.map((blk, idx) => renderBlockInputs(blk, idx, contentBlocks))}
                      {isDeferExam && (
                        <div
                          onDragOver={(e) => {
                            if (isLocked) return;
                            e.preventDefault();
                            e.stopPropagation();
                            if (!isDragOverEvidenceBox) setIsDragOverEvidenceBox(true);
                          }}
                          onDragEnter={(e) => {
                            if (isLocked) return;
                            e.preventDefault();
                            e.stopPropagation();
                            setIsDragOverEvidenceBox(true);
                          }}
                          onDragLeave={(e) => {
                            if (e.currentTarget === e.target) setIsDragOverEvidenceBox(false);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setIsDragOverEvidenceBox(false);
                            if (isLocked) return;
                            const dropped = Array.from(e.dataTransfer?.files || []);
                            if (dropped.length > 0) void processEvidenceFiles(dropped);
                          }}
                          className={`rounded-xl border p-3.5 space-y-3 transition-colors ${
                            isDragOverEvidenceBox
                              ? 'border-2 border-dashed border-teal-500 bg-teal-100/70 dark:border-teal-300 dark:bg-teal-900/40'
                              : 'border-teal-200 dark:border-teal-500/30 bg-teal-50/55 dark:bg-teal-950/20'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold text-slate-900 dark:text-white">
                                Ảnh minh chứng đính kèm (Trang 2 — [Chèn minh chứng tại đây])
                              </div>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                                Kéo thả ảnh trực tiếp vào khung này hoặc lên Trang 2 bên phải (.png, .jpg, .webp, tối đa 10 MB/ảnh).
                              </p>
                            </div>
                            <input
                              ref={evidenceFileInputRef}
                              type="file"
                              multiple
                              accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                              onChange={handleUploadEvidenceImages}
                              className="hidden"
                            />
                            <button
                              type="button"
                              disabled={evidenceUploading || isLocked}
                              onClick={() => evidenceFileInputRef.current?.click()}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 disabled:opacity-50"
                            >
                              {evidenceUploading ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ImagePlus className="h-3.5 w-3.5" />
                              )}
                              <span>Chèn ảnh minh chứng</span>
                            </button>
                          </div>

                          {(values.evidenceImages || []).length > 0 ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                              {(values.evidenceImages || []).map((img, idx) => (
                                <div
                                  key={img.id}
                                  className="relative group rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-900 p-1.5"
                                >
                                  <img
                                    src={img.dataUrl}
                                    alt={img.name}
                                    className="w-full h-24 object-contain rounded bg-slate-50 dark:bg-slate-950"
                                  />
                                  <div className="mt-1 text-[10px] text-slate-600 dark:text-slate-300 truncate text-center">
                                    {idx + 1}. {img.name}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveEvidenceImage(img.id)}
                                    title="Xóa ảnh này"
                                    className="absolute top-1 right-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-700 text-white shadow hover:bg-slate-900"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="rounded-lg border border-dashed border-teal-300 dark:border-teal-500/40 bg-white/70 dark:bg-slate-900/50 py-5 text-center text-[11px] text-slate-600 dark:text-slate-300">
                              {isDragOverEvidenceBox
                                ? 'Thả ảnh vào đây để chèn ngay vào Trang 2...'
                                : 'Kéo thả ảnh vào đây hoặc bấm "Chèn ảnh minh chứng" để thêm tệp từ máy tính.'}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Accordion 3: Chữ ký & con dấu (collapsed by default) */}
                  {renderAccordionSection(
                    'signatures',
                    '3. Chữ ký & con dấu',
                    `${template.signers.length} cột ký · ${values.stamp.enabled ? 'Đang hiện dấu' : 'Đã ẩn dấu'}`,
                    <div className={isLocked ? 'pointer-events-none opacity-65' : ''}>
                      {signatureBlocks.map((blk, idx) =>
                        renderBlockInputs(blk, idx, signatureBlocks)
                      )}
                    </div>
                  )}
                </>
              )}

              {/* Nhật ký chỉnh sửa cục bộ (chỉ hiện trên nhóm Y tế) */}
              {medicalMode && (
                <section className="rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-slate-900/90 shadow-sm overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setAuditOpen((o) => !o)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <History className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                        Nhật ký chỉnh sửa cục bộ ({auditLog.length})
                      </span>
                    </div>
                    {auditOpen ? (
                      <ChevronDown className="h-4 w-4 text-slate-500" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-500" />
                    )}
                  </button>
                  {auditOpen && (
                    <div className="border-t border-slate-100 dark:border-white/10 max-h-[220px] overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
                      {auditLog.length === 0 ? (
                        <p className="px-4 py-3 text-[11px] italic text-slate-500 dark:text-slate-400">
                          Chưa có bản ghi chỉnh sửa nào trên máy này.
                        </p>
                      ) : (
                        auditLog.map((entry, idx) => (
                          <div
                            key={`${entry.time}-${idx}`}
                            className="px-4 py-2 text-[11px] flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5"
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                                  entry.action === 'lock'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : entry.action === 'export'
                                    ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                                    : entry.action === 'new_version'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {entry.action === 'lock'
                                  ? 'Khóa'
                                  : entry.action === 'export'
                                  ? 'Xuất'
                                  : entry.action === 'new_version'
                                  ? 'Phiên bản'
                                  : entry.action === 'create'
                                  ? 'Mở'
                                  : 'Sửa'}
                              </span>
                              <span className="font-medium text-slate-800 dark:text-slate-200">
                                {entry.summary}
                              </span>
                            </div>
                            <span className="text-[10.5px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                              {entry.editorName} · {entry.time}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* RIGHT: Live A4 Preview with Zoom controls (fills remaining width & height) */}
            <div className="flex flex-col min-w-0 lg:h-full lg:min-h-0 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Bản xem trước A4 trực tiếp
                  </span>
                </div>

                {/* Zoom toolbar */}
                <div className="flex flex-wrap items-center gap-1 text-[11px]">
                  <button
                    type="button"
                    disabled={effectiveScale <= CURSOR_ZOOM_MIN && zoomMode === 'manual'}
                    onClick={() => {
                      const next = clampZoomScale(effectiveScale - CURSOR_ZOOM_BTN_STEP);
                      setZoomMode('manual');
                      setPreviewScale(next);
                    }}
                    title="Thu nhỏ 15%"
                    className="inline-flex items-center justify-center rounded-md border border-slate-300 dark:border-white/20 bg-white dark:bg-slate-800 p-1 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[68px] text-center font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                    {zoomMode === 'fit' ? `Vừa · ${displayPercent}%` : `${displayPercent}%`}
                  </span>
                  <button
                    type="button"
                    disabled={effectiveScale >= CURSOR_ZOOM_MAX && zoomMode === 'manual'}
                    onClick={() => {
                      const next = clampZoomScale(effectiveScale + CURSOR_ZOOM_BTN_STEP);
                      setZoomMode('manual');
                      setPreviewScale(next);
                    }}
                    title="Phóng to 15%"
                    className="inline-flex items-center justify-center rounded-md border border-slate-300 dark:border-white/20 bg-white dark:bg-slate-800 p-1 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoomMode('fit');
                      setPreviewScale(1);
                      requestAnimationFrame(() => {
                        if (viewerRef.current) {
                          viewerRef.current.scrollTop = 0;
                          viewerRef.current.scrollLeft = 0;
                        }
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-white/20 bg-white dark:bg-slate-800 px-2 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 ml-0.5"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Đặt lại</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFullscreenOpen(true)}
                    className="inline-flex items-center gap-1 rounded-md bg-[#0F2942] dark:bg-sky-600 px-2.5 py-1 font-semibold text-white hover:bg-[#163A5C] dark:hover:bg-sky-500 ml-0.5"
                  >
                    <Maximize2 className="h-3 w-3" />
                    <span>Phóng to</span>
                  </button>
                </div>
              </div>

              <InteractiveA4Viewport
                containerRef={viewerRef}
                template={template}
                values={values}
                sheetRef={sheetRef}
                coverDataUrl={coverDataUrl}
                scale={effectiveScale}
                setScale={setPreviewScale}
                onBeforeZoom={() => setZoomMode('manual')}
                onDropEvidenceFiles={isDeferExam && !isLocked ? (files) => void processEvidenceFiles(files) : undefined}
                active={open}
                className="bg-slate-200/90 dark:bg-slate-950/80 rounded-xl border border-slate-300 dark:border-white/10 shadow-inner flex-1 min-h-[420px] lg:min-h-0"
              />
            </div>
          </div>
        </div>
      </div>

      <A4FullscreenZoomModal
        open={fullscreenOpen}
        template={template}
        values={values}
        coverDataUrl={coverDataUrl}
        onClose={() => setFullscreenOpen(false)}
      />

      <StudentGuideModal
        open={guideModalOpen}
        guideKey={guideKey}
        onChangeGuideKey={setGuideKey}
        templateTitle={template.title}
        isAdmin={isAdmin}
        onApplyTemplate={(tplId) => {
          setGuideModalOpen(false);
          if (tplId !== template.id) {
            onApplyStudentTemplate?.(tplId);
          }
        }}
        onNotify={onNotify}
        onError={onError}
        onClose={() => setGuideModalOpen(false)}
      />
    </>
  );
};
