import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  FileText,
  FileUp,
  FlipHorizontal2,
  FlipVertical2,
  Image as ImageIcon,
  Layers,
  Loader2,
  Move,
  Palette,
  RotateCw,
  Save,
  Send,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { CoverDecorTab } from '../components/CoverDecorTab.tsx';
import {
  addCoverDataUrlToLibrary,
  listCoverLibrary,
  readFileAsDataUrl,
  removeCoverFromLibrary,
  subscribeCoverChanges,
  validateCoverImageFile,
  type CoverAspect,
  type CoverDesignMeta,
  type CoverFontFamily,
  type CoverLibraryItem,
  type CoverStickerLayer,
  type CoverTextAlign,
  type CoverTextLayer,
} from '../lib/coverStore.ts';
import {
  buildSvgDataUrl,
  type BuiltinStickerDef,
} from '../lib/stickerCatalog.ts';
import type { CustomStickerItem } from '../lib/stickerStore.ts';
import { extractFriendlyError, formatFileSize } from '../lib/format.ts';
import {
  renderCoverDesignToDataUrl,
  renderPdfFirstPageToDataUrl,
} from '../lib/pdfCoverRenderer.ts';
import {
  extractCoverFromUploadedFile,
  type ExtractedCoverApiResponse,
} from '../services/apiClient.ts';

interface CoverManagerPageProps {
  maxUploadMb: number;
  onSendBodyToCreate?: (payload: {
    title: string;
    bodyText: string;
    coverItem: CoverLibraryItem | null;
  }) => void;
}

const DEFAULT_TEXT_LAYERS: CoverTextLayer[] = [
  {
    id: 'unit',
    label: 'Đơn vị / Khoa / Phòng',
    enabled: true,
    text: 'ĐẠI HỌC VĂN LANG · DOCUFLOW ENTERPRISE',
    fontFamily: 'Be Vietnam Pro',
    fontSize: 16,
    color: '#99f6e4',
    align: 'center',
  },
  {
    id: 'title',
    label: 'Tiêu đề chính',
    enabled: true,
    text: 'ĐỀ CƯƠNG KẾ HOẠCH TRIỂN KHAI',
    fontFamily: 'Be Vietnam Pro',
    fontSize: 38,
    color: '#ffffff',
    align: 'center',
  },
  {
    id: 'subtitle',
    label: 'Phụ đề / Mô tả ngắn',
    enabled: true,
    text: 'Tài liệu chuẩn hóa và tổng hợp chu kỳ mới',
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 19,
    color: '#e2e8f0',
    align: 'center',
  },
  {
    id: 'year',
    label: 'Năm / Chu kỳ',
    enabled: true,
    text: 'NĂM 2027',
    fontFamily: 'IBM Plex Mono',
    fontSize: 20,
    color: '#5eead4',
    align: 'center',
  },
];

function createDefaultDesign(): CoverDesignMeta {
  return {
    backgroundDataUrl: null,
    backgroundColor: '#0f2942',
    accentColor: '#0F9D81',
    overlayOpacity: 25,
    borderStyle: 'corners',
    bandStyle: 'bottom',
    logoOverlay: null,
    stickers: [],
    textLayers: DEFAULT_TEXT_LAYERS.map((l) => ({ ...l })),
  };
}

export function CoverManagerPage({ maxUploadMb, onSendBodyToCreate }: CoverManagerPageProps) {
  const [library, setLibrary] = useState<CoverLibraryItem[]>([]);
  const [aspect, setAspect] = useState<CoverAspect>('16:9');
  const [templateName, setTemplateName] = useState('Mẫu ảnh bìa DocuFlow');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [design, setDesign] = useState<CoverDesignMeta>(createDefaultDesign);
  const [activeToolTab, setActiveToolTab] = useState<'bg' | 'logo' | 'decor' | 'text'>('bg');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Auto-extract Word / PDF page 1 state
  const [extracting, setExtracting] = useState(false);
  const [extractDragOver, setExtractDragOver] = useState(false);
  const [extractedResult, setExtractedResult] = useState<{
    api: ExtractedCoverApiResponse;
    savedCover: CoverLibraryItem;
    previewNote: string;
  } | null>(null);

  const bgFileRef = useRef<HTMLInputElement | null>(null);
  const logoFileRef = useRef<HTMLInputElement | null>(null);
  const extractFileRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingLogoRef = useRef(false);

  // === Canva-style Sticker Layer state, Undo stack & Ctrl+V Paste ===
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [historyStack, setHistoryStack] = useState<CoverDesignMeta[]>([]);
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const [pastedImageFile, setPastedImageFile] = useState<File | null>(null);
  const interactionRef = useRef<{
    type: 'drag' | 'resize' | 'rotate';
    stickerId: string;
    startX: number;
    startY: number;
    centerX: number;
    centerY: number;
    initialXPct: number;
    initialYPct: number;
    initialWidthPct: number;
    initialRotation: number;
    didSnapshot: boolean;
  } | null>(null);

  const loadLib = async () => {
    const rows = await listCoverLibrary();
    setLibrary(rows);
  };

  useEffect(() => {
    void loadLib();
    return subscribeCoverChanges(() => {
      void loadLib();
    });
  }, []);

  const pushUndoSnapshot = (snapshot: CoverDesignMeta) => {
    setHistoryStack((prev) => [...prev.slice(-24), structuredClone(snapshot)]);
  };

  const handleUndoDesign = () => {
    setHistoryStack((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setDesign(previous);
      setNotice('Đã hoàn tác thao tác gần nhất.');
      return prev.slice(0, -1);
    });
  };

  const updateDesign = (patch: Partial<CoverDesignMeta>) => {
    setDesign((prev) => ({ ...prev, ...patch }));
  };

  const updateSticker = (id: string, patch: Partial<CoverStickerLayer>, recordUndo = false) => {
    setDesign((prev) => {
      if (recordUndo) {
        setHistoryStack((h) => [...h.slice(-24), structuredClone(prev)]);
      }
      return {
        ...prev,
        stickers: (prev.stickers || []).map((s) => (s.id === id ? { ...s, ...patch } : s)),
      };
    });
  };

  const insertBuiltinSticker = (def: BuiltinStickerDef) => {
    pushUndoSnapshot(design);
    const existing = design.stickers || [];
    const maxZ = existing.reduce((m, s) => Math.max(m, s.zIndex), 0);
    const newId = `layer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newLayer: CoverStickerLayer = {
      id: newId,
      name: def.name,
      kind: 'builtin_svg',
      stickerKey: def.key,
      svgTemplate: def.svgTemplate,
      xPct: 50,
      yPct: 50,
      widthPct: aspect === 'a4' ? 22 : 16,
      aspectRatio: def.aspectRatio,
      rotation: 0,
      opacity: 100,
      flipX: false,
      flipY: false,
      color: def.defaultColor,
      isMonochrome: def.isMonochrome,
      zIndex: maxZ + 1,
    };
    setDesign((prev) => ({ ...prev, stickers: [...(prev.stickers || []), newLayer] }));
    setSelectedStickerId(newId);
    setNotice(`Đã chèn sticker "${def.name}" lên bìa. Kéo thả, phóng to hoặc xoay trực tiếp trên khung.`);
  };

  const insertCustomSticker = (item: CustomStickerItem) => {
    pushUndoSnapshot(design);
    const existing = design.stickers || [];
    const maxZ = existing.reduce((m, s) => Math.max(m, s.zIndex), 0);
    const newId = `layer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newLayer: CoverStickerLayer = {
      id: newId,
      name: item.name,
      kind: 'custom_image',
      dataUrl: item.dataUrl,
      xPct: 50,
      yPct: 50,
      widthPct: aspect === 'a4' ? 24 : 18,
      aspectRatio: item.aspectRatio || 1,
      rotation: 0,
      opacity: 100,
      flipX: false,
      flipY: false,
      isMonochrome: false,
      zIndex: maxZ + 1,
    };
    setDesign((prev) => ({ ...prev, stickers: [...(prev.stickers || []), newLayer] }));
    setSelectedStickerId(newId);
    setNotice(`Đã chèn "${item.name}" lên bìa.`);
  };

  const deleteSelectedSticker = () => {
    if (!selectedStickerId) return;
    pushUndoSnapshot(design);
    setDesign((prev) => ({
      ...prev,
      stickers: (prev.stickers || []).filter((s) => s.id !== selectedStickerId),
    }));
    setSelectedStickerId(null);
  };

  const duplicateSelectedSticker = () => {
    if (!selectedStickerId) return;
    const orig = (design.stickers || []).find((s) => s.id === selectedStickerId);
    if (!orig) return;
    pushUndoSnapshot(design);
    const maxZ = (design.stickers || []).reduce((m, s) => Math.max(m, s.zIndex), 0);
    const copyId = `layer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const copy: CoverStickerLayer = {
      ...orig,
      id: copyId,
      xPct: Math.min(92, orig.xPct + 4),
      yPct: Math.min(92, orig.yPct + 4),
      zIndex: maxZ + 1,
    };
    setDesign((prev) => ({ ...prev, stickers: [...(prev.stickers || []), copy] }));
    setSelectedStickerId(copyId);
  };

  const reorderSelectedSticker = (direction: 'up' | 'down') => {
    if (!selectedStickerId) return;
    const list = [...(design.stickers || [])].sort((a, b) => a.zIndex - b.zIndex);
    const idx = list.findIndex((s) => s.id === selectedStickerId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    pushUndoSnapshot(design);
    const swapped = [...list];
    [swapped[idx], swapped[targetIdx]] = [swapped[targetIdx], swapped[idx]];
    const normalized = swapped.map((s, i) => ({ ...s, zIndex: i + 1 }));
    setDesign((prev) => ({ ...prev, stickers: normalized }));
  };

  // Phím tắt Delete/Backspace, Ctrl+Z hoàn tác, và Ctrl+V dán nhanh ảnh sticker
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (!isTyping) {
          e.preventDefault();
          handleUndoDesign();
        }
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedStickerId && !isTyping) {
        e.preventDefault();
        deleteSelectedSticker();
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            const ext = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : blob.type === 'image/svg+xml' ? 'svg' : 'png';
            const pastedFile = new File([blob], `sticker-dan-nhanh.${ext}`, {
              type: blob.type || 'image/png',
            });
            setActiveToolTab('decor');
            setPastedImageFile(pastedFile);
            break;
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
    };
  }, [selectedStickerId, design]);

  const selectedSticker =
    (design.stickers || []).find((s) => s.id === selectedStickerId) || null;

  const updateTextLayer = (
    id: CoverTextLayer['id'],
    patch: Partial<CoverTextLayer>
  ) => {
    setDesign((prev) => ({
      ...prev,
      textLayers: prev.textLayers.map((layer) =>
        layer.id === id ? { ...layer, ...patch } : layer
      ),
    }));
  };

  // Upload background image into canvas editor
  const handleBackgroundUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError('');
    const file = files[0];
    const invalid = validateCoverImageFile(file);
    if (invalid) {
      setError(invalid);
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      updateDesign({ backgroundDataUrl: dataUrl });
      if (templateName === 'Mẫu ảnh bìa DocuFlow') {
        setTemplateName(file.name.replace(/\.(png|jpe?g|webp)$/i, '').normalize('NFC'));
      }
      setNotice('Đã nạp ảnh nền lên khung thiết kế. Bạn có thể thêm logo, khung viền và chữ rồi lưu mẫu.');
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      if (bgFileRef.current) bgFileRef.current.value = '';
    }
  };

  // Upload logo/overlay image onto canvas
  const handleLogoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError('');
    const file = files[0];
    const invalid = validateCoverImageFile(file);
    if (invalid) {
      setError(invalid);
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      updateDesign({
        logoOverlay: {
          dataUrl,
          xPct: 50,
          yPct: 16,
          scalePct: aspect === 'a4' ? 22 : 14,
        },
      });
      setNotice('Đã chèn ảnh/logo lên bìa. Kéo thả trực tiếp trên khung xem trước để đổi vị trí.');
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      if (logoFileRef.current) logoFileRef.current.value = '';
    }
  };

  // Drag logo or drag/resize/rotate stickers directly on canvas stage
  const handleLogoPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingLogoRef.current = true;
    setSelectedStickerId(null);
  };

  const startStickerAction = (
    e: ReactPointerEvent<HTMLElement>,
    sticker: CoverStickerLayer,
    type: 'drag' | 'resize' | 'rotate'
  ) => {
    e.stopPropagation();
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    setSelectedStickerId(sticker.id);
    stage.setPointerCapture(e.pointerId);
    interactionRef.current = {
      type,
      stickerId: sticker.id,
      startX: e.clientX,
      startY: e.clientY,
      centerX: rect.left + (sticker.xPct / 100) * rect.width,
      centerY: rect.top + (sticker.yPct / 100) * rect.height,
      initialXPct: sticker.xPct,
      initialYPct: sticker.yPct,
      initialWidthPct: sticker.widthPct,
      initialRotation: sticker.rotation,
      didSnapshot: false,
    };
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    if (draggingLogoRef.current && design.logoOverlay) {
      const xPct = Math.min(94, Math.max(6, ((e.clientX - rect.left) / rect.width) * 100));
      const yPct = Math.min(94, Math.max(6, ((e.clientY - rect.top) / rect.height) * 100));
      updateDesign({
        logoOverlay: {
          ...design.logoOverlay,
          xPct,
          yPct,
        },
      });
      return;
    }

    const act = interactionRef.current;
    if (!act) return;

    if (!act.didSnapshot) {
      pushUndoSnapshot(design);
      act.didSnapshot = true;
    }

    if (act.type === 'drag') {
      const dxPct = ((e.clientX - act.startX) / rect.width) * 100;
      const dyPct = ((e.clientY - act.startY) / rect.height) * 100;
      let nextX = Math.min(98, Math.max(2, act.initialXPct + dxPct));
      let nextY = Math.min(98, Math.max(2, act.initialYPct + dyPct));
      const snapX = Math.abs(nextX - 50) <= 2.2;
      const snapY = Math.abs(nextY - 50) <= 2.2;
      if (snapX) nextX = 50;
      if (snapY) nextY = 50;
      setSnapGuides({ x: snapX, y: snapY });
      updateSticker(act.stickerId, { xPct: nextX, yPct: nextY });
    } else if (act.type === 'resize') {
      const initDist = Math.max(12, Math.hypot(act.startX - act.centerX, act.startY - act.centerY));
      const currDist = Math.max(12, Math.hypot(e.clientX - act.centerX, e.clientY - act.centerY));
      const nextWidth = Math.min(82, Math.max(5, (act.initialWidthPct * currDist) / initDist));
      updateSticker(act.stickerId, { widthPct: Math.round(nextWidth * 10) / 10 });
    } else if (act.type === 'rotate') {
      const angleRad = Math.atan2(e.clientY - act.centerY, e.clientX - act.centerX);
      const deg = Math.round((angleRad * 180) / Math.PI + 90);
      const normalized = deg > 180 ? deg - 360 : deg < -180 ? deg + 360 : deg;
      updateSticker(act.stickerId, { rotation: normalized });
    }
  };

  const handleStagePointerUp = () => {
    draggingLogoRef.current = false;
    interactionRef.current = null;
    setSnapGuides({ x: false, y: false });
  };

  // Save composed cover template to IndexedDB library
  const handleSaveTemplate = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const dataUrl = await renderCoverDesignToDataUrl(design, aspect);
      const saved = await addCoverDataUrlToLibrary({
        id: editingId || undefined,
        name: templateName.trim() || `Mẫu ảnh bìa ${aspect === 'a4' ? 'A4' : '16:9'}`,
        dataUrl,
        mimeType: 'image/png',
        aspect,
        sourceKind: 'composed',
        designMeta: design,
      });
      setEditingId(saved.id);
      setNotice(
        `Đã lưu mẫu ảnh bìa "${saved.name}" (${aspect === 'a4' ? 'A4 dọc' : '16:9 ngang'}) vào Thư viện. Bạn có thể chọn ngay trong "Tạo mới từ đầu" và "Cập nhật từ bộ tài liệu có sẵn".`
      );
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadCurrentPng = async () => {
    try {
      const dataUrl = await renderCoverDesignToDataUrl(design, aspect);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${(templateName || 'anh-bia-docuflow').replace(/\s+/g, '_')}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      setError(extractFriendlyError(err));
    }
  };

  const handleLoadItemIntoEditor = (item: CoverLibraryItem) => {
    setEditingId(item.id);
    setTemplateName(item.name);
    setAspect(item.aspect || '16:9');
    if (item.designMeta) {
      setDesign(item.designMeta);
    } else {
      setDesign({
        ...createDefaultDesign(),
        backgroundDataUrl: item.dataUrl,
        overlayOpacity: 0,
        borderStyle: 'none',
        bandStyle: 'none',
        textLayers: DEFAULT_TEXT_LAYERS.map((l) => ({ ...l, enabled: false })),
      });
    }
    setNotice(`Đã nạp "${item.name}" vào khung thiết kế để chỉnh sửa tiếp.`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetEditor = () => {
    setEditingId(null);
    setTemplateName('Mẫu ảnh bìa DocuFlow');
    setDesign(createDefaultDesign());
    setNotice('Đã tạo khung thiết kế mới.');
  };

  // Auto-extract Page 1 Cover + Page 2+ body from Word (.docx) or PDF (.pdf)
  const handleExtractCoverFromFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.docx') && !lower.endsWith('.pdf')) {
      setError('Chỉ hỗ trợ tự động tách trang bìa từ tệp Word (.docx) hoặc PDF (.pdf).');
      return;
    }
    if (file.size > maxUploadMb * 1024 * 1024) {
      setError(`Dung lượng tệp vượt quá giới hạn tối đa (${maxUploadMb} MB).`);
      return;
    }

    setExtracting(true);
    setError('');
    setNotice('');
    setExtractedResult(null);

    try {
      const apiRes = await extractCoverFromUploadedFile(file);
      let coverDataUrl = '';
      let detectedAspect: CoverAspect = 'a4';
      let previewNote = '';
      let designToLoad: CoverDesignMeta;

      if (apiRes.sourceType === 'pdf') {
        try {
          const rendered = await renderPdfFirstPageToDataUrl(file);
          coverDataUrl = rendered.dataUrl;
          detectedAspect = rendered.aspect;
          previewNote = 'Đã tách nguyên bản ảnh trang 1 từ tệp PDF và tách riêng phần nội dung từ trang 2 trở đi.';
          designToLoad = {
            ...createDefaultDesign(),
            backgroundDataUrl: coverDataUrl,
            overlayOpacity: 0,
            borderStyle: 'none',
            bandStyle: 'none',
            textLayers: DEFAULT_TEXT_LAYERS.map((l) => ({
              ...l,
              enabled: false,
              text:
                l.id === 'title'
                  ? apiRes.suggestedTitle
                  : l.id === 'year'
                    ? `NĂM ${apiRes.suggestedYear}`
                    : l.text,
            })),
          };
        } catch {
          // Dự phòng vẽ ảnh bìa sạch từ tiêu đề trang 1 nếu PDF không render được canvas
          detectedAspect = 'a4';
          designToLoad = {
            ...createDefaultDesign(),
            backgroundDataUrl: null,
            overlayOpacity: 0,
            textLayers: DEFAULT_TEXT_LAYERS.map((l) => ({
              ...l,
              text:
                l.id === 'title'
                  ? apiRes.suggestedTitle
                  : l.id === 'year'
                    ? `NĂM ${apiRes.suggestedYear}`
                    : l.text,
            })),
          };
          coverDataUrl = await renderCoverDesignToDataUrl(designToLoad, detectedAspect);
          previewNote =
            'Đã tạo bản bìa trang trí từ tiêu đề trang 1 của PDF (bạn có thể thay ảnh nền hoặc chỉnh chữ ngay bên dưới).';
        }
      } else {
        // DOCX: ưu tiên ảnh bìa nhúng trong word/media/* nếu có, nếu không tự dựng thẻ bìa sạch từ chữ trang 1
        detectedAspect = 'a4';
        if (apiRes.embeddedImageDataUrl) {
          coverDataUrl = apiRes.embeddedImageDataUrl;
          previewNote =
            'Đã bóc ảnh bìa nhúng trong tệp Word (.docx) và tách riêng phần văn bản từ trang 2 trở đi.';
          designToLoad = {
            ...createDefaultDesign(),
            backgroundDataUrl: coverDataUrl,
            overlayOpacity: 10,
            borderStyle: 'none',
            bandStyle: 'none',
            textLayers: DEFAULT_TEXT_LAYERS.map((l) => ({
              ...l,
              enabled: false,
              text:
                l.id === 'title'
                  ? apiRes.suggestedTitle
                  : l.id === 'year'
                    ? `NĂM ${apiRes.suggestedYear}`
                    : l.text,
            })),
          };
        } else {
          designToLoad = {
            ...createDefaultDesign(),
            backgroundDataUrl: null,
            overlayOpacity: 0,
            textLayers: DEFAULT_TEXT_LAYERS.map((l) => ({
              ...l,
              text:
                l.id === 'title'
                  ? apiRes.suggestedTitle
                  : l.id === 'subtitle'
                    ? apiRes.coverText.split('\n').slice(1, 3).join(' · ').slice(0, 90) ||
                      'Trang bìa tách tự động từ tệp Word'
                    : l.id === 'year'
                      ? `NĂM ${apiRes.suggestedYear}`
                      : l.text,
            })),
          };
          coverDataUrl = await renderCoverDesignToDataUrl(designToLoad, detectedAspect);
          previewNote =
            'Tệp Word không chứa ảnh nền nhúng nên hệ thống đã dựng ảnh bìa chỉnh sửa được từ nội dung trang 1 và tách riêng nội dung trang 2+.';
        }
      }

      const coverName = `Bìa tách — ${apiRes.fileName.replace(/\.(docx|pdf)$/i, '')}`;
      const savedCover = await addCoverDataUrlToLibrary({
        name: coverName,
        dataUrl: coverDataUrl,
        mimeType: apiRes.embeddedImageMime || 'image/png',
        aspect: detectedAspect,
        sourceKind: apiRes.sourceType === 'pdf' ? 'extracted_pdf' : 'extracted_docx',
        designMeta: designToLoad,
      });

      setAspect(detectedAspect);
      setTemplateName(savedCover.name);
      setEditingId(savedCover.id);
      setDesign(designToLoad);
      setExtractedResult({
        api: apiRes,
        savedCover,
        previewNote,
      });
      setNotice(previewNote);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setExtracting(false);
      if (extractFileRef.current) extractFileRef.current.value = '';
    }
  };

  const yPositionClass: Record<CoverTextLayer['id'], string> = {
    unit: aspect === 'a4' ? 'top-[19%]' : 'top-[22%]',
    title: aspect === 'a4' ? 'top-[36%]' : 'top-[40%]',
    subtitle: aspect === 'a4' ? 'top-[54%]' : 'top-[59%]',
    year: aspect === 'a4' ? 'top-[77%]' : 'top-[77%]',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-900/12 dark:border-white/16 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Quản lý Ảnh bìa
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Tự động tách trang bìa từ tệp Word / PDF, thiết kế ảnh bìa trực tiếp trên khung vẽ (16:9 hoặc A4) và lưu mẫu tái sử dụng cho mọi đề cương.
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetEditor}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/18 bg-white/75 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-white dark:border-white/20 dark:bg-slate-900/75 dark:text-white"
        >
          + Tạo mẫu bìa mới
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-300/70 bg-red-50/90 px-4 py-3 text-sm text-red-900 dark:border-rose-400/35 dark:bg-rose-950/65 dark:text-rose-100">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-300/70 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-400/35 dark:bg-emerald-950/60 dark:text-emerald-100">
          {notice}
        </div>
      )}

      {/* ZONE 1: Auto-extract Page 1 Cover from Word / PDF */}
      <section className="rounded-2xl border border-slate-900/12 bg-white/78 p-5 shadow-lg backdrop-blur-xl dark:border-white/16 dark:bg-[#0d1522]">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <FileUp className="h-4 w-4 text-[#0F9D81] dark:text-emerald-300" />
              Tự động tách trang bìa từ tệp Word / PDF
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              Thả tệp <strong>.docx</strong> hoặc <strong>.pdf</strong> vào đây: hệ thống sẽ tách trang 1 làm ảnh bìa lưu vào thư viện (sửa được ngay) và tách riêng nội dung từ trang 2 trở đi để không lẫn chữ bìa vào thân đề cương.
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Tối đa {maxUploadMb} MB
          </span>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setExtractDragOver(true);
          }}
          onDragLeave={() => setExtractDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setExtractDragOver(false);
            void handleExtractCoverFromFile(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-6 text-center transition-colors ${
            extractDragOver
              ? 'border-[#0F9D81] bg-[#0F9D81]/10'
              : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-950/60'
          }`}
        >
          {extracting ? (
            <Loader2 className="h-7 w-7 animate-spin text-[#0F9D81]" />
          ) : (
            <FileText className="h-7 w-7 text-[#0F9D81] dark:text-emerald-300" />
          )}
          <p className="mt-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
            {extracting
              ? 'Đang tách trang 1 (ảnh bìa) và nội dung từ trang 2 trở đi...'
              : 'Kéo thả tệp Word (.docx) hoặc PDF (.pdf) có sẵn trang bìa vào đây'}
          </p>
          <input
            ref={extractFileRef}
            type="file"
            accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => void handleExtractCoverFromFile(e.target.files)}
          />
          <button
            type="button"
            disabled={extracting}
            onClick={() => extractFileRef.current?.click()}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#0F9D81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D8A72] disabled:opacity-55"
          >
            <Upload className="h-3.5 w-3.5" />
            Chọn tệp Word / PDF để tách bìa
          </button>
        </div>

        {extractedResult && (
          <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-emerald-500/35 bg-emerald-50/65 p-4 md:grid-cols-12 dark:bg-emerald-950/35">
            <div className="md:col-span-3 flex flex-col items-center">
              <div className="overflow-hidden rounded-lg border border-slate-900/15 bg-slate-900 shadow-md w-full max-w-[180px]">
                <img
                  src={extractedResult.savedCover.dataUrl}
                  alt={extractedResult.savedCover.name}
                  className="w-full h-auto object-cover"
                />
              </div>
              <span className="mt-1.5 text-[11px] font-medium text-emerald-800 dark:text-emerald-200">
                Đã lưu vào thư viện
              </span>
            </div>
            <div className="md:col-span-9 space-y-2.5 text-xs">
              <div className="font-semibold text-slate-900 dark:text-white">
                {extractedResult.api.fileName} ({extractedResult.api.pageCount} trang)
              </div>
              <p className="text-slate-700 dark:text-slate-200">{extractedResult.previewNote}</p>
              <div className="rounded-lg border border-slate-900/12 bg-white/80 p-3 max-h-36 overflow-y-auto whitespace-pre-wrap text-[11.5px] leading-relaxed text-slate-800 dark:border-white/12 dark:bg-slate-950/75 dark:text-slate-200">
                {extractedResult.api.bodyText ? (
                  extractedResult.api.bodyText.slice(0, 1200) +
                  (extractedResult.api.bodyText.length > 1200 ? '…' : '')
                ) : (
                  <span className="italic text-slate-500">
                    (Tệp này chỉ có 1 trang nên không có nội dung trang 2+ tách riêng.)
                  </span>
                )}
              </div>
              {onSendBodyToCreate && extractedResult.api.bodyText && (
                <button
                  type="button"
                  onClick={() =>
                    onSendBodyToCreate({
                      title: extractedResult.api.suggestedTitle,
                      bodyText: extractedResult.api.bodyText,
                      coverItem: extractedResult.savedCover,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163A5C] dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  <Send className="h-3.5 w-3.5" />
                  Đưa bìa &amp; nội dung trang 2+ sang Tạo Đề cương mới
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* ZONE 2: Interactive Canvas Cover Editor */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left: Live Interactive Canvas Stage */}
        <div className="xl:col-span-7 rounded-2xl border border-slate-900/12 bg-white/78 p-5 shadow-lg backdrop-blur-xl dark:border-white/16 dark:bg-[#0d1522] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Tên mẫu ảnh bìa
              </label>
              <input
                type="text"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="VD: Bìa Kế hoạch Chuyển đổi số 2027"
                className="w-full rounded-lg border border-slate-900/18 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/20 dark:bg-slate-950/75 dark:text-white"
              />
            </div>

            <div>
              <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Tỷ lệ khung bìa
              </span>
              <div className="inline-flex rounded-lg border border-slate-900/15 bg-slate-100 p-0.5 dark:border-white/18 dark:bg-slate-950">
                {(
                  [
                    ['16:9', '16:9 ngang'],
                    ['a4', 'A4 dọc'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAspect(val)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                      aspect === val
                        ? 'bg-[#0F9D81] text-white shadow-sm'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive Stage */}
          <div className="flex items-center justify-center rounded-xl border border-slate-900/12 bg-slate-900/90 p-4 sm:p-6">
            <div
              ref={stageRef}
              onPointerDown={() => setSelectedStickerId(null)}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              className={`relative overflow-hidden shadow-2xl select-none touch-none ${
                aspect === 'a4'
                  ? 'aspect-[210/297] w-full max-w-[390px]'
                  : 'aspect-video w-full max-w-[680px]'
              }`}
              style={{ backgroundColor: design.backgroundColor }}
            >
              {/* Background image */}
              {design.backgroundDataUrl && (
                <img
                  src={design.backgroundDataUrl}
                  alt="Ảnh nền bìa"
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />
              )}

              {/* Dark overlay */}
              <div
                className="pointer-events-none absolute inset-0 bg-slate-950"
                style={{ opacity: Math.min(60, Math.max(0, design.overlayOpacity)) / 100 }}
              />

              {/* Decorative color bands */}
              {design.bandStyle === 'bottom' && (
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[8%]"
                  style={{ backgroundColor: design.accentColor }}
                />
              )}
              {design.bandStyle === 'left' && (
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 w-[3.5%]"
                  style={{ backgroundColor: design.accentColor }}
                />
              )}
              {design.bandStyle === 'top_bottom' && (
                <>
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-[3.5%]"
                    style={{ backgroundColor: design.accentColor }}
                  />
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[4.5%]"
                    style={{ backgroundColor: design.accentColor }}
                  />
                </>
              )}

              {/* Border frames */}
              {design.borderStyle === 'thin' && (
                <div className="pointer-events-none absolute inset-[4.5%] border border-white/75" />
              )}
              {design.borderStyle === 'double' && (
                <>
                  <div className="pointer-events-none absolute inset-[4.5%] border-2 border-white/75" />
                  <div
                    className="pointer-events-none absolute inset-[6.2%] border"
                    style={{ borderColor: design.accentColor }}
                  />
                </>
              )}
              {design.borderStyle === 'corners' && (
                <>
                  <div
                    className="pointer-events-none absolute left-[4.5%] top-[4.5%] h-[10%] w-[10%] border-l-4 border-t-4"
                    style={{ borderColor: design.accentColor }}
                  />
                  <div
                    className="pointer-events-none absolute right-[4.5%] top-[4.5%] h-[10%] w-[10%] border-r-4 border-t-4"
                    style={{ borderColor: design.accentColor }}
                  />
                  <div
                    className="pointer-events-none absolute bottom-[4.5%] left-[4.5%] h-[10%] w-[10%] border-b-4 border-l-4"
                    style={{ borderColor: design.accentColor }}
                  />
                  <div
                    className="pointer-events-none absolute bottom-[4.5%] right-[4.5%] h-[10%] w-[10%] border-b-4 border-r-4"
                    style={{ borderColor: design.accentColor }}
                  />
                </>
              )}

              {/* Draggable Logo / Overlay image */}
              {design.logoOverlay?.dataUrl && (
                <div
                  onPointerDown={handleLogoPointerDown}
                  title="Kéo để di chuyển vị trí logo"
                  className="group absolute -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing ring-1 ring-transparent hover:ring-emerald-300"
                  style={{
                    left: `${design.logoOverlay.xPct}%`,
                    top: `${design.logoOverlay.yPct}%`,
                    width: `${design.logoOverlay.scalePct}%`,
                  }}
                >
                  <img
                    src={design.logoOverlay.dataUrl}
                    alt="Logo chèn trên bìa"
                    draggable={false}
                    className="block w-full h-auto pointer-events-none drop-shadow"
                  />
                  <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 hidden rounded bg-black/75 px-1.5 py-0.5 text-[9px] text-white group-hover:inline-flex items-center gap-0.5 whitespace-nowrap">
                    <Move className="h-2.5 w-2.5" /> Kéo di chuyển
                  </span>
                </div>
              )}

              {/* Snapping Center Guide Lines */}
              {snapGuides.x && (
                <div className="pointer-events-none absolute inset-y-0 left-1/2 z-40 w-[1px] -translate-x-1/2 bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
              )}
              {snapGuides.y && (
                <div className="pointer-events-none absolute inset-x-0 top-1/2 z-40 h-[1px] -translate-y-1/2 bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
              )}

              {/* Canva-style Interactive Sticker Layers */}
              {[...(design.stickers || [])]
                .sort((a, b) => a.zIndex - b.zIndex)
                .map((stk) => {
                  const isSel = selectedStickerId === stk.id;
                  const src =
                    stk.kind === 'builtin_svg' && stk.svgTemplate
                      ? buildSvgDataUrl(stk.svgTemplate, stk.color)
                      : stk.dataUrl || '';
                  if (!src) return null;
                  return (
                    <div
                      key={stk.id}
                      onPointerDown={(e) => startStickerAction(e, stk, 'drag')}
                      style={{
                        left: `${stk.xPct}%`,
                        top: `${stk.yPct}%`,
                        width: `${stk.widthPct}%`,
                        zIndex: 10 + stk.zIndex,
                        transform: `translate(-50%, -50%) rotate(${stk.rotation}deg)`,
                      }}
                      className={`absolute cursor-grab active:cursor-grabbing ${
                        isSel
                          ? 'ring-2 ring-emerald-400 ring-offset-0'
                          : 'hover:ring-1 hover:ring-emerald-300/75'
                      }`}
                    >
                      <img
                        src={src}
                        alt={stk.name}
                        draggable={false}
                        style={{
                          opacity: stk.opacity / 100,
                          transform: `scale(${stk.flipX ? -1 : 1}, ${stk.flipY ? -1 : 1})`,
                        }}
                        className="block h-auto w-full pointer-events-none select-none"
                      />

                      {isSel && (
                        <>
                          {/* Top rotation handle */}
                          <button
                            type="button"
                            title="Kéo để xoay góc (-180° đến +180°)"
                            onPointerDown={(e) => startStickerAction(e, stk, 'rotate')}
                            className="absolute -top-7 left-1/2 flex h-5 w-5 -translate-x-1/2 cursor-grab items-center justify-center rounded-full border border-white bg-emerald-500 text-slate-950 shadow"
                          >
                            <RotateCw className="h-3 w-3" />
                          </button>

                          {/* 4-corner resize handles */}
                          {(
                            [
                              ['-left-1.5 -top-1.5', 'nwse-resize'],
                              ['-right-1.5 -top-1.5', 'nesw-resize'],
                              ['-left-1.5 -bottom-1.5', 'nesw-resize'],
                              ['-right-1.5 -bottom-1.5', 'nwse-resize'],
                            ] as const
                          ).map(([posClass, cursor]) => (
                            <span
                              key={posClass}
                              onPointerDown={(e) => startStickerAction(e, stk, 'resize')}
                              style={{ cursor }}
                              className={`absolute ${posClass} h-3 w-3 rounded-full border border-slate-950 bg-white shadow`}
                            />
                          ))}
                        </>
                      )}
                    </div>
                  );
                })}

              {/* Text Layers */}
              {design.textLayers.map((layer) => {
                if (!layer.enabled || !layer.text.trim()) return null;
                return (
                  <div
                    key={layer.id}
                    className={`pointer-events-none absolute inset-x-[9%] ${yPositionClass[layer.id]} drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)]`}
                    style={{
                      fontFamily: `"${layer.fontFamily}", sans-serif`,
                      fontSize: `clamp(10px, ${layer.fontSize * (aspect === 'a4' ? 0.042 : 0.048)}vw, ${layer.fontSize}px)`,
                      color: layer.color,
                      textAlign: layer.align,
                      fontWeight: layer.id === 'title' ? 800 : layer.id === 'subtitle' ? 500 : 700,
                      lineHeight: 1.24,
                      zIndex: 35,
                    }}
                  >
                    {layer.text}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Sticker Inspector Toolbar */}
          {selectedSticker && (
            <div className="rounded-xl border border-emerald-500/40 bg-slate-950/90 p-3 text-xs text-slate-100 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-emerald-200 truncate">
                  Đang chọn lớp: {selectedSticker.name}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateSticker(selectedSticker.id, { flipX: !selectedSticker.flipX }, true)}
                    title="Lật ngang"
                    className={`rounded border p-1.5 ${
                      selectedSticker.flipX
                        ? 'border-emerald-400 bg-emerald-500/25 text-white'
                        : 'border-white/15 bg-slate-900 hover:border-emerald-400/50'
                    }`}
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSticker(selectedSticker.id, { flipY: !selectedSticker.flipY }, true)}
                    title="Lật dọc"
                    className={`rounded border p-1.5 ${
                      selectedSticker.flipY
                        ? 'border-emerald-400 bg-emerald-500/25 text-white'
                        : 'border-white/15 bg-slate-900 hover:border-emerald-400/50'
                    }`}
                  >
                    <FlipVertical2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => reorderSelectedSticker('up')}
                    title="Đưa lên trên"
                    className="rounded border border-white/15 bg-slate-900 p-1.5 hover:border-emerald-400/50"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => reorderSelectedSticker('down')}
                    title="Đẩy xuống dưới"
                    className="rounded border border-white/15 bg-slate-900 p-1.5 hover:border-emerald-400/50"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={duplicateSelectedSticker}
                    title="Nhân bản sticker"
                    className="rounded border border-white/15 bg-slate-900 p-1.5 hover:border-emerald-400/50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelectedSticker}
                    title="Xóa sticker (Delete / Backspace)"
                    className="rounded border border-rose-500/45 bg-rose-950/60 p-1.5 text-rose-200 hover:bg-rose-800/70"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-slate-300">
                    <span>Xoay góc</span>
                    <span className="font-mono tabular-nums">{selectedSticker.rotation}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={selectedSticker.rotation}
                    onChange={(e) =>
                      updateSticker(selectedSticker.id, { rotation: Number(e.target.value) })
                    }
                    className="w-full accent-emerald-400"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-slate-300">
                    <span>Độ mờ</span>
                    <span className="font-mono tabular-nums">{selectedSticker.opacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={selectedSticker.opacity}
                    onChange={(e) =>
                      updateSticker(selectedSticker.id, { opacity: Number(e.target.value) })
                    }
                    className="w-full accent-emerald-400"
                  />
                </div>
                {selectedSticker.isMonochrome ? (
                  <label className="flex items-center justify-between gap-2 rounded-lg border border-white/12 bg-slate-900 px-2.5 py-1">
                    <span className="text-[11px] text-slate-300">Màu sticker</span>
                    <input
                      type="color"
                      value={selectedSticker.color || '#ffffff'}
                      onChange={(e) =>
                        updateSticker(selectedSticker.id, { color: e.target.value })
                      }
                      className="h-6 w-10 rounded border border-slate-700"
                    />
                  </label>
                ) : (
                  <div className="flex items-center text-[10.5px] text-slate-400">
                    Kéo 4 góc để phóng to/thu nhỏ · Ctrl+Z hoàn tác
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Xuất sắc nét: {aspect === 'a4' ? '1240 × 1754 px (A4 dọc)' : '1920 × 1080 px (16:9 ngang)'}
            </span>
            <div className="flex flex-wrap gap-2">
              {historyStack.length > 0 && (
                <button
                  type="button"
                  onClick={handleUndoDesign}
                  title="Hoàn tác (Ctrl+Z)"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-900/18 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-white/20 dark:bg-slate-900 dark:text-slate-100"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Hoàn tác
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleDownloadCurrentPng()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/18 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-white/20 dark:bg-slate-900 dark:text-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
                Tải ảnh PNG
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveTemplate()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F9D81] px-4 py-2 text-xs font-semibold text-white shadow-md hover:bg-[#0D8A72] disabled:opacity-55"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {editingId ? 'Cập nhật mẫu bìa' : 'Lưu mẫu ảnh bìa'}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Design Controls */}
        <div className="xl:col-span-5 rounded-2xl border border-slate-900/12 bg-white/78 p-5 shadow-lg backdrop-blur-xl dark:border-white/16 dark:bg-[#0d1522] space-y-4">
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-900/10 bg-slate-100 p-1 dark:border-white/12 dark:bg-slate-950">
            {(
              [
                ['bg', 'Ảnh nền', ImageIcon],
                ['logo', 'Logo', Layers],
                ['decor', 'Trang trí', Palette],
                ['text', 'Lớp chữ', Type],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveToolTab(id)}
                className={`flex flex-col items-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition-colors ${
                  activeToolTab === id
                    ? 'bg-[#0F9D81] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {activeToolTab === 'bg' && (
            <div className="space-y-4 text-xs">
              <div className="space-y-2">
                <span className="font-semibold text-slate-800 dark:text-slate-100 block">
                  Tải ảnh nền bìa (.png, .jpg, .jpeg, .webp, tối đa 10 MB)
                </span>
                <input
                  ref={bgFileRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => void handleBackgroundUpload(e.target.files)}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => bgFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] px-3.5 py-2 font-semibold text-white hover:bg-[#163A5C] dark:bg-emerald-600"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Tải ảnh nền lên
                  </button>
                  {design.backgroundDataUrl && (
                    <button
                      type="button"
                      onClick={() => updateDesign({ backgroundDataUrl: null })}
                      className="rounded-lg border border-red-400/50 px-3 py-2 font-medium text-red-700 hover:bg-red-50 dark:text-rose-300 dark:hover:bg-rose-950/50"
                    >
                      Bỏ ảnh nền
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center justify-between font-semibold text-slate-800 dark:text-slate-100">
                  <span>Độ mờ lớp phủ tối (để chữ nổi bật)</span>
                  <span className="font-mono tabular-nums">{design.overlayOpacity}%</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={5}
                  value={design.overlayOpacity}
                  onChange={(e) => updateDesign({ overlayOpacity: Number(e.target.value) })}
                  className="w-full accent-[#0F9D81]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 font-semibold text-slate-800 dark:text-slate-100">
                  <span className="block">Màu nền dự phòng</span>
                  <input
                    type="color"
                    value={design.backgroundColor}
                    onChange={(e) => updateDesign({ backgroundColor: e.target.value })}
                    className="h-9 w-full rounded border border-slate-300 dark:border-slate-700"
                  />
                </label>
                <label className="space-y-1 font-semibold text-slate-800 dark:text-slate-100">
                  <span className="block">Màu nhấn trang trí</span>
                  <input
                    type="color"
                    value={design.accentColor}
                    onChange={(e) => updateDesign({ accentColor: e.target.value })}
                    className="h-9 w-full rounded border border-slate-300 dark:border-slate-700"
                  />
                </label>
              </div>
            </div>
          )}

          {activeToolTab === 'logo' && (
            <div className="space-y-4 text-xs">
              <input
                ref={logoFileRef}
                type="file"
                accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleLogoUpload(e.target.files)}
              />
              <button
                type="button"
                onClick={() => logoFileRef.current?.click()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 py-4 font-semibold text-slate-700 hover:border-[#0F9D81] hover:text-[#0F9D81] dark:border-slate-600 dark:text-slate-200"
              >
                <Upload className="h-4 w-4" />
                {design.logoOverlay ? 'Thay ảnh logo / con dấu khác' : 'Chèn logo / ảnh phủ lên bìa'}
              </button>

              {design.logoOverlay && (
                <div className="space-y-3 rounded-xl border border-slate-900/12 bg-slate-50 p-3 dark:border-white/12 dark:bg-slate-950/70">
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Mẹo: Kéo thả trực tiếp logo trên khung xem trước bên trái để đổi vị trí.
                  </p>
                  <div>
                    <div className="mb-1 flex justify-between font-semibold">
                      <span>Kích thước logo</span>
                      <span className="font-mono tabular-nums">{design.logoOverlay.scalePct}%</span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={55}
                      value={design.logoOverlay.scalePct}
                      onChange={(e) =>
                        updateDesign({
                          logoOverlay: {
                            ...design.logoOverlay!,
                            scalePct: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-[#0F9D81]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => updateDesign({ logoOverlay: null })}
                    className="inline-flex items-center gap-1 rounded-md border border-red-400/50 px-2.5 py-1 text-[11px] font-medium text-red-700 dark:text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" /> Gỡ logo khỏi bìa
                  </button>
                </div>
              )}
            </div>
          )}

          {activeToolTab === 'decor' && (
            <CoverDecorTab
              borderStyle={design.borderStyle}
              bandStyle={design.bandStyle}
              onChangeBorderStyle={(style) => updateDesign({ borderStyle: style })}
              onChangeBandStyle={(style) => updateDesign({ bandStyle: style })}
              onInsertBuiltinSticker={insertBuiltinSticker}
              onInsertCustomSticker={insertCustomSticker}
              pastedImageFile={pastedImageFile}
              onConsumePastedFile={() => setPastedImageFile(null)}
              onNotify={(msg) => setNotice(msg)}
              onError={(msg) => setError(msg)}
            />
          )}

          {activeToolTab === 'text' && (
            <div className="space-y-3 max-h-[430px] overflow-y-auto pr-1 text-xs">
              {design.textLayers.map((layer) => (
                <div
                  key={layer.id}
                  className="rounded-xl border border-slate-900/12 bg-slate-50 p-3 space-y-2 dark:border-white/12 dark:bg-slate-950/70"
                >
                  <label className="flex cursor-pointer items-center justify-between font-semibold text-slate-900 dark:text-white">
                    <span>{layer.label}</span>
                    <input
                      type="checkbox"
                      checked={layer.enabled}
                      onChange={(e) => updateTextLayer(layer.id, { enabled: e.target.checked })}
                      className="h-4 w-4 accent-[#0F9D81]"
                    />
                  </label>
                  {layer.enabled && (
                    <>
                      <input
                        type="text"
                        value={layer.text}
                        onChange={(e) => updateTextLayer(layer.id, { text: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={layer.fontFamily}
                          onChange={(e) =>
                            updateTextLayer(layer.id, {
                              fontFamily: e.target.value as CoverFontFamily,
                            })
                          }
                          className="rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        >
                          <option value="Be Vietnam Pro">Be Vietnam Pro</option>
                          <option value="Plus Jakarta Sans">Plus Jakarta</option>
                          <option value="Georgia">Serif trang trọng</option>
                          <option value="IBM Plex Mono">Mono kỹ thuật</option>
                        </select>
                        <input
                          type="number"
                          min={12}
                          max={64}
                          value={layer.fontSize}
                          onChange={(e) =>
                            updateTextLayer(layer.id, {
                              fontSize: Math.min(64, Math.max(12, Number(e.target.value) || 18)),
                            })
                          }
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <input
                          type="color"
                          value={layer.color}
                          onChange={(e) => updateTextLayer(layer.id, { color: e.target.value })}
                          className="h-7 w-full rounded border border-slate-300 dark:border-slate-700"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            ['left', 'Trái'],
                            ['center', 'Giữa'],
                            ['right', 'Phải'],
                          ] as Array<[CoverTextAlign, string]>
                        ).map(([al, lbl]) => (
                          <button
                            key={al}
                            type="button"
                            onClick={() => updateTextLayer(layer.id, { align: al })}
                            className={`rounded border py-1 text-[11px] font-medium ${
                              layer.align === al
                                ? 'border-[#0F9D81] bg-[#0F9D81]/18 text-[#0F2942] dark:text-emerald-200'
                                : 'border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ZONE 3: Saved Cover Library */}
      <section className="rounded-2xl border border-slate-900/12 bg-white/78 p-5 shadow-lg backdrop-blur-xl dark:border-white/16 dark:bg-[#0d1522] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Thư viện Ảnh bìa đã lưu ({library.length})
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Mọi mẫu bìa ở đây đều có thể chọn ngay trong &ldquo;Tạo mới từ đầu&rdquo; và &ldquo;Cập nhật từ bộ tài liệu có sẵn&rdquo;.
            </p>
          </div>
        </div>

        {library.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
            Chưa có mẫu ảnh bìa nào. Hãy tải ảnh nền, tách bìa từ tệp Word/PDF hoặc bấm &ldquo;Lưu mẫu ảnh bìa&rdquo; ở trên.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {library.map((item) => (
              <div
                key={item.id}
                className="overflow-hidden rounded-xl border border-slate-900/12 bg-white shadow-sm dark:border-white/14 dark:bg-slate-950/75 flex flex-col"
              >
                <div className="relative aspect-video w-full bg-slate-900 overflow-hidden">
                  <img
                    src={item.dataUrl}
                    alt={item.name}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute right-2 top-2 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-medium text-white">
                    {item.aspect === 'a4' ? 'A4 dọc' : '16:9 ngang'}
                  </span>
                </div>
                <div className="flex-1 p-3 space-y-2">
                  <div>
                    <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatFileSize(item.sizeBytes)}
                      {item.sourceKind === 'extracted_pdf'
                        ? ' · Tách từ PDF'
                        : item.sourceKind === 'extracted_docx'
                          ? ' · Tách từ Word'
                          : item.sourceKind === 'composed'
                            ? ' · Thiết kế'
                            : ' · Tải lên'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleLoadItemIntoEditor(item)}
                      className="flex-1 rounded-md border border-[#0F9D81]/50 bg-[#0F9D81]/12 py-1 text-[11px] font-semibold text-[#0F2942] hover:bg-[#0F9D81]/25 dark:text-emerald-200"
                    >
                      Sửa trên khung
                    </button>
                    <a
                      href={item.dataUrl}
                      download={`${item.name.replace(/\s+/g, '_')}.png`}
                      className="rounded-md border border-slate-300 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                      title="Tải ảnh"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void removeCoverFromLibrary(item.id)}
                      className="rounded-md border border-red-300/60 px-2 py-1 text-[11px] text-red-700 hover:bg-red-50 dark:border-rose-500/35 dark:text-rose-300"
                      title="Xóa mẫu bìa"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
