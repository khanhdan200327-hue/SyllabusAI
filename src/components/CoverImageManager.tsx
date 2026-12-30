import {
  Check,
  Image as ImageIcon,
  ImagePlus,
  Library,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  addCoverToLibrary,
  getCoverObjectPositionClass,
  listCoverLibrary,
  removeCoverFromLibrary,
  subscribeCoverChanges,
  type CoverAspect,
  type CoverLibraryItem,
  type CoverPosition,
  type ResolvedDocumentCover,
} from '../lib/coverStore.ts';
import { extractFriendlyError, formatFileSize } from '../lib/format.ts';

interface CoverImageManagerProps {
  value: ResolvedDocumentCover | null;
  onChange: (next: ResolvedDocumentCover | null) => void;
  title?: string;
  compact?: boolean;
  disabled?: boolean;
  batchMode?: boolean;
  keepExistingCovers?: boolean;
  onChangeKeepExistingCovers?: (keep: boolean) => void;
  applyToAllSelected?: boolean;
  onChangeApplyToAllSelected?: (apply: boolean) => void;
}

export function CoverImageManager({
  value,
  onChange,
  title = 'Ảnh bìa tài liệu / trang đầu (tùy chọn)',
  compact = false,
  disabled = false,
  batchMode = false,
  keepExistingCovers = true,
  onChangeKeepExistingCovers,
  applyToAllSelected = false,
  onChangeApplyToAllSelected,
}: CoverImageManagerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [library, setLibrary] = useState<CoverLibraryItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const loadLibrary = async () => {
    const items = await listCoverLibrary();
    setLibrary(items);
  };

  useEffect(() => {
    void loadLibrary();
    return subscribeCoverChanges(() => {
      void loadLibrary();
    });
  }, []);

  const handleSelectFile = async (files: FileList | null) => {
    if (!files || files.length === 0 || disabled) return;
    const file = files[0];
    setUploading(true);
    setError('');
    try {
      const saved = await addCoverToLibrary(file);
      onChange({
        coverId: saved.id,
        name: saved.name,
        dataUrl: saved.dataUrl,
        mimeType: saved.mimeType,
        aspect: value?.aspect || '16:9',
        position: value?.position || 'center',
        overlayOpacity: value?.overlayOpacity ?? 25,
        updatedAt: new Date().toISOString(),
      });
      if (batchMode) {
        onChangeKeepExistingCovers?.(false);
      }
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePickFromLibrary = (item: CoverLibraryItem) => {
    onChange({
      coverId: item.id,
      name: item.name,
      dataUrl: item.dataUrl,
      mimeType: item.mimeType,
      aspect: value?.aspect || '16:9',
      position: value?.position || 'center',
      overlayOpacity: value?.overlayOpacity ?? 25,
      updatedAt: new Date().toISOString(),
    });
    if (batchMode) {
      onChangeKeepExistingCovers?.(false);
    }
    setLibraryOpen(false);
  };

  const updateMeta = (
    patch: Partial<{ aspect: CoverAspect; position: CoverPosition; overlayOpacity: number }>
  ) => {
    if (!value) return;
    onChange({
      ...value,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const aspect = value?.aspect || '16:9';
  const position = value?.position || 'center';
  const overlayOpacity = value?.overlayOpacity ?? 25;

  return (
    <div
      className={`rounded-xl border border-slate-900/12 bg-white/48 dark:border-white/14 dark:bg-slate-950/34 ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
            <ImageIcon className="h-3.5 w-3.5 text-[#0F9D81] dark:text-emerald-300 shrink-0" />
            <span>{title}</span>
          </div>
          {!compact && (
            <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              Hỗ trợ .png, .jpg, .jpeg, .webp (tối đa 10 MB). Gợi ý: 1920×1080 px (bìa ngang 16:9) hoặc 1240×1754 px (bìa dọc A4). Không tự chèn ảnh AI mặc định.
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            void loadLibrary();
            setLibraryOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-900/16 bg-white/75 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#0F9D81] hover:text-[#0F9D81] disabled:opacity-50 dark:border-white/20 dark:bg-white/10 dark:text-slate-200 dark:hover:text-emerald-300 whitespace-nowrap"
        >
          <Library className="h-3 w-3" />
          Chọn từ thư viện bìa đã tải ({library.length})
        </button>
      </div>

      {batchMode && (
        <div className="space-y-1.5 rounded-lg border border-slate-900/10 bg-white/50 p-2.5 text-[11px] dark:border-white/12 dark:bg-slate-950/38">
          <label className="flex cursor-pointer items-center gap-2 text-slate-800 dark:text-slate-100 select-none">
            <input
              type="checkbox"
              disabled={disabled}
              checked={keepExistingCovers}
              onChange={(e) => onChangeKeepExistingCovers?.(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#0F9D81]"
            />
            <span>Giữ nguyên ảnh bìa cũ của từng tài liệu (mặc định)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-slate-700 dark:text-slate-200 select-none">
            <input
              type="checkbox"
              disabled={disabled || !value}
              checked={Boolean(value && applyToAllSelected)}
              onChange={(e) => {
                onChangeApplyToAllSelected?.(e.target.checked);
                if (e.target.checked) onChangeKeepExistingCovers?.(false);
              }}
              className="h-3.5 w-3.5 accent-[#0F9D81]"
            />
            <span>Áp dụng ảnh bìa này cho tất cả tài liệu đã tích chọn</span>
          </label>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-red-300/70 bg-red-50/90 px-3 py-1.5 text-[11px] text-red-800 dark:border-rose-400/35 dark:bg-rose-950/60 dark:text-rose-100">
          {error}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => void handleSelectFile(e.target.files)}
      />

      {!value ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            void handleSelectFile(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center rounded-lg border border-dashed px-4 ${
            compact ? 'py-3.5' : 'py-5'
          } text-center transition-colors ${
            dragOver
              ? 'border-[#0F9D81] bg-[#0F9D81]/10'
              : 'border-slate-900/18 bg-white/38 dark:border-white/22 dark:bg-slate-950/28'
          }`}
        >
          <ImagePlus className="h-5 w-5 text-slate-500 dark:text-slate-400" />
          <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-200">
            {uploading
              ? 'Đang nạp ảnh bìa vào bộ nhớ trình duyệt...'
              : 'Kéo thả ảnh bìa (.png, .jpg, .jpeg, .webp) vào đây'}
          </p>
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => fileInputRef.current?.click()}
            className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-slate-900/18 bg-white/80 px-3 py-1 text-xs font-medium text-slate-800 hover:bg-white disabled:opacity-50 dark:border-white/20 dark:bg-white/10 dark:text-white"
          >
            <Upload className="h-3 w-3" />
            Chọn tệp ảnh từ máy tính
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Preview frame */}
          <div className="flex justify-center rounded-lg border border-slate-900/10 bg-slate-900/6 p-2.5 dark:border-white/10 dark:bg-slate-950/45">
            <div
              className={`relative overflow-hidden rounded-md bg-slate-900 shadow-sm ${
                aspect === 'a4'
                  ? compact
                    ? 'aspect-[210/297] w-36'
                    : 'aspect-[210/297] w-44'
                  : compact
                    ? 'aspect-video w-full max-w-sm'
                    : 'aspect-video w-full max-w-md'
              }`}
            >
              <img
                src={value.dataUrl}
                alt={value.name}
                className={`h-full w-full object-cover ${getCoverObjectPositionClass(position)}`}
              />
              <div
                className="absolute inset-0 bg-slate-950 transition-opacity"
                style={{ opacity: Math.min(60, Math.max(0, overlayOpacity)) / 100 }}
              />
              <div className="absolute bottom-2 left-2 right-2 flex items-end justify-between gap-2 text-[10px] font-medium text-white/95 drop-shadow">
                <span className="truncate">{value.name}</span>
                <span className="rounded bg-black/50 px-1.5 py-0.5 whitespace-nowrap">
                  {aspect === 'a4' ? 'A4 dọc' : '16:9 ngang'}
                </span>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div>
              <span className="mb-1 block text-[11px] font-medium text-slate-700 dark:text-slate-300">
                Tỷ lệ khung bìa
              </span>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    ['16:9', '16:9 ngang'],
                    ['a4', 'A4 dọc'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    disabled={disabled}
                    onClick={() => updateMeta({ aspect: val })}
                    className={`rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                      aspect === val
                        ? 'border-[#0F9D81] bg-[#0F9D81]/15 text-[#0F2942] dark:text-emerald-200'
                        : 'border-slate-900/14 bg-white/60 text-slate-600 hover:bg-white dark:border-white/14 dark:bg-white/6 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1 block text-[11px] font-medium text-slate-700 dark:text-slate-300">
                Vị trí ảnh
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['top', 'Trên'],
                    ['center', 'Giữa'],
                    ['bottom', 'Dưới'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    disabled={disabled}
                    onClick={() => updateMeta({ position: val })}
                    className={`rounded border px-1.5 py-1 text-[11px] font-medium transition-colors ${
                      position === val
                        ? 'border-[#0F9D81] bg-[#0F9D81]/15 text-[#0F2942] dark:text-emerald-200'
                        : 'border-slate-900/14 bg-white/60 text-slate-600 hover:bg-white dark:border-white/14 dark:bg-white/6 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-700 dark:text-slate-300">
                <span>Lớp phủ tối</span>
                <span className="font-mono tabular-nums">{overlayOpacity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={5}
                disabled={disabled}
                value={overlayOpacity}
                onChange={(e) => updateMeta({ overlayOpacity: Number(e.target.value) })}
                className="w-full accent-[#0F9D81]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-md border border-slate-900/18 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-white dark:border-white/20 dark:bg-white/10 dark:text-slate-100"
            >
              Thay ảnh khác
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange(null)}
              className="inline-flex items-center gap-1 rounded-md border border-red-300/70 bg-red-50/85 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100 dark:border-rose-400/35 dark:bg-rose-950/55 dark:text-rose-200"
            >
              <Trash2 className="h-3 w-3" />
              Gỡ ảnh bìa
            </button>
          </div>
        </div>
      )}

      {/* Library Modal */}
      {libraryOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Thư viện ảnh bìa đã tải"
        >
          <div className="flex max-h-[82vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-900/15 bg-white/95 shadow-2xl dark:border-white/18 dark:bg-slate-950/94">
            <div className="flex items-center justify-between border-b border-slate-900/10 px-5 py-3.5 dark:border-white/12">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Thư viện ảnh bìa đã tải ({library.length})
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Chọn lại ảnh bìa cũ để dùng chung cho nhiều bộ tài liệu khác nhau.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLibraryOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-900/8 dark:text-slate-400 dark:hover:bg-white/12"
                aria-label="Đóng thư viện bìa"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {library.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-900/15 py-10 text-center text-xs text-slate-600 dark:border-white/16 dark:text-slate-400">
                  Chưa có ảnh bìa nào trong thư viện. Hãy tải lên ảnh .png, .jpg, .jpeg hoặc .webp từ máy tính.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {library.map((item) => {
                    const isCurrent = value?.coverId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`group relative overflow-hidden rounded-lg border transition-all ${
                          isCurrent
                            ? 'border-[#0F9D81] ring-2 ring-[#0F9D81]/40'
                            : 'border-slate-900/12 dark:border-white/14'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handlePickFromLibrary(item)}
                          className="block w-full text-left"
                        >
                          <div className="relative aspect-video w-full bg-slate-900 overflow-hidden">
                            <img
                              src={item.dataUrl}
                              alt={item.name}
                              className="h-full w-full object-cover transition-transform group-hover:scale-105"
                            />
                            {isCurrent && (
                              <span className="absolute right-1.5 top-1.5 rounded-full bg-[#0F9D81] p-1 text-white shadow">
                                <Check className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                          <div className="bg-white/85 px-2.5 py-1.5 dark:bg-slate-900/85">
                            <div className="truncate text-[11px] font-medium text-slate-900 dark:text-white">
                              {item.name}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {formatFileSize(item.sizeBytes)}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void removeCoverFromLibrary(item.id);
                            if (value?.coverId === item.id) onChange(null);
                          }}
                          title="Xóa ảnh này khỏi thư viện"
                          className="absolute left-1.5 top-1.5 rounded bg-black/60 p-1 text-white opacity-0 transition-opacity hover:bg-red-600 group-hover:opacity-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
