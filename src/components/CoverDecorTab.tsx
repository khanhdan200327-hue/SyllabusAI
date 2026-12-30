import {
  Check,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  type CoverBandStyle,
  type CoverBorderStyle,
  readFileAsDataUrl,
} from '../lib/coverStore.ts';
import {
  detectLightBackground,
  removeWhiteBackgroundOnCanvas,
} from '../lib/imageCutout.ts';
import {
  BUILTIN_STICKERS,
  buildSvgDataUrl,
  STICKER_CATEGORIES,
  type BuiltinStickerCategory,
  type BuiltinStickerDef,
} from '../lib/stickerCatalog.ts';
import {
  addCustomSticker,
  deleteCustomSticker,
  listCustomStickers,
  renameCustomSticker,
  subscribeStickerChanges,
  validateStickerFile,
  type CustomStickerItem,
  type StickerCategoryTag,
} from '../lib/stickerStore.ts';
import { extractFriendlyError } from '../lib/format.ts';

export interface PendingStickerDraft {
  id: string;
  name: string;
  category: StickerCategoryTag;
  mimeType: string;
  originalDataUrl: string;
  previewDataUrl: string;
  isSvg: boolean;
  hasLightBg: boolean;
  removeBg: boolean;
  sensitivityPct: number;
}

interface CoverDecorTabProps {
  borderStyle: CoverBorderStyle;
  bandStyle: CoverBandStyle;
  onChangeBorderStyle: (style: CoverBorderStyle) => void;
  onChangeBandStyle: (style: CoverBandStyle) => void;
  onInsertBuiltinSticker: (def: BuiltinStickerDef) => void;
  onInsertCustomSticker: (item: CustomStickerItem) => void;
  pastedImageFile?: File | null;
  onConsumePastedFile?: () => void;
  onNotify?: (msg: string) => void;
  onError?: (msg: string) => void;
}

const CUSTOM_CATEGORY_TAGS: StickerCategoryTag[] = [
  'Tự tải',
  'Học thuật',
  'Huy hiệu',
  'Hình khối',
  'Công nghệ',
];

export function CoverDecorTab({
  borderStyle,
  bandStyle,
  onChangeBorderStyle,
  onChangeBandStyle,
  onInsertBuiltinSticker,
  onInsertCustomSticker,
  pastedImageFile,
  onConsumePastedFile,
  onNotify,
  onError,
}: CoverDecorTabProps) {
  // === My Stickers (IndexedDB) ===
  const [customStickers, setCustomStickers] = useState<CustomStickerItem[]>([]);
  const [mySearch, setMySearch] = useState('');
  const [myTagFilter, setMyTagFilter] = useState<string>('all');
  const [dragOver, setDragOver] = useState(false);
  const [pendingQueue, setPendingQueue] = useState<PendingStickerDraft[]>([]);
  const [processingBg, setProcessingBg] = useState(false);
  const [savingSticker, setSavingSticker] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  // === Built-in Sticker Library ===
  const [builtinCategory, setBuiltinCategory] =
    useState<BuiltinStickerCategory>('academic');
  const [builtinSearch, setBuiltinSearch] = useState('');

  useEffect(() => {
    const refresh = () => {
      void listCustomStickers().then(setCustomStickers);
    };
    refresh();
    return subscribeStickerChanges(refresh);
  }, []);

  const activeDraft = pendingQueue[0] || null;

  const enqueueStickerFiles = async (files: File[]) => {
    if (files.length === 0) return;
    const newDrafts: PendingStickerDraft[] = [];
    const errors: string[] = [];

    for (const file of files) {
      const invalid = validateStickerFile(file);
      if (invalid) {
        errors.push(`${file.name || 'Ảnh dán'}: ${invalid}`);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const lower = (file.name || '').toLowerCase();
        const isSvg = file.type === 'image/svg+xml' || lower.endsWith('.svg');
        const hasLightBg = isSvg ? false : await detectLightBackground(dataUrl);
        const defaultName = (file.name || 'Sticker dán nhanh')
          .replace(/\.(png|svg|webp|jpe?g)$/i, '')
          .normalize('NFC')
          .slice(0, 42);

        newDrafts.push({
          id: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: defaultName || 'Sticker mới',
          category: 'Tự tải',
          mimeType: isSvg ? 'image/svg+xml' : file.type || 'image/png',
          originalDataUrl: dataUrl,
          previewDataUrl: dataUrl,
          isSvg,
          hasLightBg,
          removeBg: false,
          sensitivityPct: 16,
        });
      } catch (err) {
        errors.push(extractFriendlyError(err));
      }
    }

    if (errors.length > 0) {
      onError?.(errors.join(' | '));
    }
    if (newDrafts.length > 0) {
      setPendingQueue((prev) => [...prev, ...newDrafts]);
      onNotify?.(
        `Đã nạp ${newDrafts.length} sticker vào khung xem trước. Đặt tên và bấm "Lưu vào Sticker của tôi".`
      );
    }
  };

  // Nhận ảnh dán nhanh bằng Ctrl+V từ trang Quản lý Ảnh bìa
  useEffect(() => {
    if (!pastedImageFile) return;
    void enqueueStickerFiles([pastedImageFile]);
    onConsumePastedFile?.();
  }, [pastedImageFile]);

  // Cập nhật xem trước tách nền trắng trực tiếp trên canvas khi đổi công tắc hoặc thanh trượt
  useEffect(() => {
    if (!activeDraft || activeDraft.isSvg) return;
    if (!activeDraft.removeBg) {
      if (activeDraft.previewDataUrl !== activeDraft.originalDataUrl) {
        setPendingQueue((prev) =>
          prev.map((d, i) =>
            i === 0 ? { ...d, previewDataUrl: d.originalDataUrl } : d
          )
        );
      }
      return;
    }

    let cancelled = false;
    setProcessingBg(true);
    const timer = window.setTimeout(() => {
      void removeWhiteBackgroundOnCanvas(
        activeDraft.originalDataUrl,
        activeDraft.sensitivityPct
      )
        .then((resultUrl) => {
          if (cancelled) return;
          setPendingQueue((prev) =>
            prev.map((d, i) => (i === 0 ? { ...d, previewDataUrl: resultUrl } : d))
          );
        })
        .catch((err) => {
          if (!cancelled) onError?.(extractFriendlyError(err));
        })
        .finally(() => {
          if (!cancelled) setProcessingBg(false);
        });
    }, 90);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    activeDraft?.id,
    activeDraft?.removeBg,
    activeDraft?.sensitivityPct,
  ]);

  const updateActiveDraft = (patch: Partial<PendingStickerDraft>) => {
    setPendingQueue((prev) =>
      prev.map((d, i) => (i === 0 ? { ...d, ...patch } : d))
    );
  };

  const handleSaveActiveDraft = async () => {
    if (!activeDraft || savingSticker) return;
    setSavingSticker(true);
    try {
      const saved = await addCustomSticker({
        name: activeDraft.name.trim() || 'Sticker mới',
        category: activeDraft.category,
        mimeType: activeDraft.removeBg ? 'image/png' : activeDraft.mimeType,
        dataUrl: activeDraft.previewDataUrl,
        isMonochrome: false,
      });
      setPendingQueue((prev) => prev.slice(1));
      onNotify?.(`Đã lưu "${saved.name}" vào Sticker của tôi. Bấm vào ô sticker để chèn lên bìa.`);
    } catch (err) {
      onError?.(extractFriendlyError(err));
    } finally {
      setSavingSticker(false);
    }
  };

  const filteredCustomStickers = useMemo(() => {
    const q = mySearch.trim().toLowerCase();
    return customStickers.filter((s) => {
      if (myTagFilter !== 'all' && s.category !== myTagFilter) return false;
      if (q && !`${s.name} ${s.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [customStickers, mySearch, myTagFilter]);

  const filteredBuiltinStickers = useMemo(() => {
    const q = builtinSearch.trim().toLowerCase();
    return BUILTIN_STICKERS.filter((s) => {
      if (q) {
        return `${s.name} ${s.keywords}`.toLowerCase().includes(q);
      }
      return s.category === builtinCategory;
    });
  }, [builtinCategory, builtinSearch]);

  return (
    <div className="space-y-5 max-h-[540px] overflow-y-auto pr-1 text-xs">
      {/* 1. VỊ TRÍ ĐẦU TIÊN: STICKER CỦA TÔI */}
      <div className="rounded-xl border border-emerald-500/35 bg-slate-950/65 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-white">Sticker của tôi</h3>
            <p className="text-[10.5px] text-slate-400">
              Lưu trữ trong IndexedDB trình duyệt · Hỗ trợ dán nhanh Ctrl+V
            </p>
          </div>
          <span className="font-mono text-[11px] text-emerald-300 tabular-nums">
            {customStickers.length} sticker
          </span>
        </div>

        {/* Khung kéo thả lớn + nút tải nhiều tệp */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            void enqueueStickerFiles(Array.from(e.dataTransfer.files));
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-3 py-4 text-center transition-colors ${
            dragOver
              ? 'border-emerald-400 bg-emerald-500/15'
              : 'border-slate-700 bg-slate-900/70'
          }`}
        >
          <Upload className="h-5 w-5 text-emerald-300" />
          <p className="mt-1.5 text-[11px] font-medium text-slate-200">
            Kéo thả nhiều tệp .png, .svg, .webp, .jpg (tối đa 5 MB/tệp) hoặc nhấn Ctrl+V
          </p>
          <input
            ref={uploadInputRef}
            type="file"
            multiple
            accept=".png,.svg,.webp,.jpg,.jpeg,image/png,image/svg+xml,image/webp,image/jpeg"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void enqueueStickerFiles(Array.from(e.target.files));
              if (uploadInputRef.current) uploadInputRef.current.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#0F9D81] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0D8A72]"
          >
            <Plus className="h-3.5 w-3.5" />
            Tải sticker từ máy tính
          </button>
        </div>

        {/* Khung xem trước tách nền trắng & đặt tên trước khi lưu */}
        {activeDraft && (
          <div className="rounded-xl border border-sky-400/40 bg-slate-900 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-sky-200">
                Xem trước trước khi lưu {pendingQueue.length > 1 ? `(còn ${pendingQueue.length} ảnh)` : ''}
              </span>
              <button
                type="button"
                onClick={() => setPendingQueue((prev) => prev.slice(1))}
                className="rounded p-0.5 text-slate-400 hover:text-white"
                title="Bỏ qua ảnh này"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="df-checkerboard relative flex h-32 items-center justify-center overflow-hidden rounded-lg border border-white/12 p-2">
              <img
                src={activeDraft.previewDataUrl}
                alt={activeDraft.name}
                className="max-h-full max-w-full object-contain"
              />
              {processingBg && (
                <span className="absolute bottom-1.5 right-1.5 rounded bg-black/75 px-2 py-0.5 text-[10px] text-sky-200">
                  Đang tách nền...
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={activeDraft.name}
                onChange={(e) => updateActiveDraft({ name: e.target.value })}
                placeholder="Đặt tên ngắn..."
                className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] text-white focus:border-emerald-400 focus:outline-none"
              />
              <select
                value={activeDraft.category}
                onChange={(e) =>
                  updateActiveDraft({ category: e.target.value as StickerCategoryTag })
                }
                className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-[11px] text-white"
              >
                {CUSTOM_CATEGORY_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>

            {!activeDraft.isSvg && (
              <div className="space-y-2 rounded-lg border border-white/10 bg-slate-950/70 p-2.5">
                <label className="flex cursor-pointer items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-200">
                    Tự xóa nền trắng{' '}
                    {activeDraft.hasLightBg && (
                      <span className="text-amber-300">(phát hiện nền sáng)</span>
                    )}
                  </span>
                  <input
                    type="checkbox"
                    checked={activeDraft.removeBg}
                    onChange={(e) => updateActiveDraft({ removeBg: e.target.checked })}
                    className="h-3.5 w-3.5 accent-emerald-400"
                  />
                </label>
                {activeDraft.removeBg && (
                  <div>
                    <div className="mb-1 flex justify-between text-[10.5px] text-slate-300">
                      <span>Độ nhạy tách nền</span>
                      <span className="font-mono tabular-nums">
                        {activeDraft.sensitivityPct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      step={1}
                      value={activeDraft.sensitivityPct}
                      onChange={(e) =>
                        updateActiveDraft({ sensitivityPct: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-400"
                    />
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={savingSticker || processingBg}
              onClick={() => void handleSaveActiveDraft()}
              className="w-full rounded-lg bg-emerald-500 py-2 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {savingSticker ? 'Đang lưu...' : 'Lưu vào Sticker của tôi'}
            </button>
          </div>
        )}

        {/* Tìm kiếm riêng trong Sticker của tôi */}
        {customStickers.length > 0 && (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-1.5">
              <div className="relative col-span-2">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={mySearch}
                  onChange={(e) => setMySearch(e.target.value)}
                  placeholder="Tìm trong Sticker của tôi..."
                  className="w-full rounded-md border border-slate-700 bg-slate-900 pl-6 pr-2 py-1 text-[11px] text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
                />
              </div>
              <select
                value={myTagFilter}
                onChange={(e) => setMyTagFilter(e.target.value)}
                className="rounded-md border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-200"
              >
                <option value="all">Tất cả nhãn</option>
                {CUSTOM_CATEGORY_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>

            {filteredCustomStickers.length === 0 ? (
              <div className="py-3 text-center text-[11px] text-slate-400">
                Không tìm thấy sticker nào phù hợp.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {filteredCustomStickers.map((stk) => {
                  const isRenaming = renamingId === stk.id;
                  const isConfirmingDel = confirmDeleteId === stk.id;
                  return (
                    <div
                      key={stk.id}
                      className="group relative flex flex-col overflow-hidden rounded-lg border border-white/12 bg-slate-900/90"
                    >
                      <button
                        type="button"
                        onClick={() => onInsertCustomSticker(stk)}
                        title={`Chèn "${stk.name}" lên bìa`}
                        className="df-checkerboard flex h-16 w-full items-center justify-center p-1.5 transition-transform hover:scale-[1.03]"
                      >
                        <img
                          src={stk.dataUrl}
                          alt={stk.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      </button>

                      <div className="p-1.5 space-y-1">
                        {isRenaming ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              autoFocus
                              value={renameText}
                              onChange={(e) => setRenameText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  void renameCustomSticker(stk.id, renameText);
                                  setRenamingId(null);
                                } else if (e.key === 'Escape') {
                                  setRenamingId(null);
                                }
                              }}
                              className="w-full rounded border border-emerald-400 bg-slate-950 px-1 py-0.5 text-[10px] text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                void renameCustomSticker(stk.id, renameText);
                                setRenamingId(null);
                              }}
                              className="text-emerald-300"
                              title="Lưu tên"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                          </div>
                        ) : isConfirmingDel ? (
                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            <button
                              type="button"
                              onClick={() => {
                                void deleteCustomSticker(stk.id);
                                setConfirmDeleteId(null);
                                onNotify?.('Đã xóa sticker khỏi thư viện (các bìa đã lưu vẫn giữ nguyên).');
                              }}
                              className="rounded bg-rose-600 px-1.5 py-0.5 font-semibold text-white"
                            >
                              Xóa
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-slate-600 px-1.5 py-0.5 text-slate-300"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="truncate text-[10.5px] font-medium text-slate-100">
                              {stk.name}
                            </div>
                            <div className="flex items-center justify-between text-[9.5px] text-slate-400">
                              <span className="truncate">{stk.category}</span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRenamingId(stk.id);
                                    setRenameText(stk.name);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="hover:text-emerald-300"
                                  title="Sửa tên"
                                >
                                  <Pencil className="h-2.5 w-2.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteId(stk.id);
                                    setRenamingId(null);
                                  }}
                                  className="hover:text-rose-300"
                                  title="Xóa khỏi thư viện"
                                >
                                  <Trash2 className="h-2.5 w-2.5" />
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. KHO NHÃN DÁN & HỌA TIẾT (STICKER) 4 NHÓM */}
      <div className="space-y-2.5 rounded-xl border border-white/12 bg-slate-950/45 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-800 dark:text-white">
            Nhãn dán &amp; họa tiết (Sticker)
          </h3>
          <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
            Bấm để chèn lên bìa
          </span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={builtinSearch}
            onChange={(e) => setBuiltinSearch(e.target.value)}
            placeholder="Tìm nhanh sticker (VD: tốt nghiệp, 2027, biểu đồ...)"
            className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-[11px] text-slate-900 placeholder:text-slate-400 focus:border-[#0F9D81] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        {!builtinSearch.trim() && (
          <div className="flex flex-wrap gap-1">
            {STICKER_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setBuiltinCategory(cat.id)}
                className={`rounded-md border px-2 py-1 text-[10.5px] font-semibold transition-colors ${
                  builtinCategory === cat.id
                    ? 'border-[#0F9D81] bg-[#0F9D81]/25 text-emerald-100'
                    : 'border-white/12 bg-slate-900/70 text-slate-300 hover:border-emerald-400/50 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {filteredBuiltinStickers.map((stk) => (
            <button
              key={stk.key}
              type="button"
              onClick={() => onInsertBuiltinSticker(stk)}
              className="group flex flex-col items-center gap-1 rounded-lg border border-white/12 bg-slate-900/80 p-2 text-center transition-colors hover:border-emerald-400/60 hover:bg-slate-800/90"
            >
              <div className="flex h-11 w-full items-center justify-center">
                <img
                  src={buildSvgDataUrl(stk.svgTemplate, stk.defaultColor)}
                  alt={stk.name}
                  className="max-h-full max-w-full object-contain transition-transform group-hover:scale-110"
                />
              </div>
              <span className="line-clamp-1 text-[10px] font-medium text-slate-200">
                {stk.name}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 3. GIỮ NGUYÊN: KHUNG VIỀN TRANG TRÍ */}
      <div className="space-y-2">
        <span className="block font-semibold text-slate-800 dark:text-slate-100">
          Khung viền trang trí
        </span>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['none', 'Không có'],
              ['thin', 'Viền mảnh'],
              ['double', 'Viền đôi'],
              ['corners', 'Góc doanh nghiệp'],
            ] as Array<[CoverBorderStyle, string]>
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => onChangeBorderStyle(val)}
              className={`rounded-lg border px-3 py-2 font-medium transition-colors ${
                borderStyle === val
                  ? 'border-[#0F9D81] bg-[#0F9D81]/18 text-[#0F2942] dark:text-emerald-200'
                  : 'border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 4. GIỮ NGUYÊN: DẢI MÀU & MẢNG HÌNH KHỐI */}
      <div className="space-y-2">
        <span className="block font-semibold text-slate-800 dark:text-slate-100">
          Dải màu &amp; mảng hình khối
        </span>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['none', 'Không có'],
              ['bottom', 'Dải ngang đáy'],
              ['left', 'Cột đứng trái'],
              ['top_bottom', 'Dải trên + đáy'],
            ] as Array<[CoverBandStyle, string]>
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => onChangeBandStyle(val)}
              className={`rounded-lg border px-3 py-2 font-medium transition-colors ${
                bandStyle === val
                  ? 'border-[#0F9D81] bg-[#0F9D81]/18 text-[#0F2942] dark:text-emerald-200'
                  : 'border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
