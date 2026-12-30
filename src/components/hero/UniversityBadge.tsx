import { RotateCcw, Upload } from 'lucide-react';
import { useRef, useState } from 'react';

export const DEFAULT_VLU_LOGO_URL = '/assets/aistudio/vlu_logo_transparent.png';

interface UniversityBadgeProps {
  /** Optional custom logo URL passed from parent props */
  logoUrl?: string | null;
  /** Callback invoked when user uploads a custom logo image */
  onLogoChange?: (dataUrl: string | null) => void;
  /** Brand display name */
  label?: string;
}

export function DefaultVanLangCrest({
  className = 'h-8 w-8 shrink-0',
}: {
  className?: string;
}) {
  return (
    <img
      src={DEFAULT_VLU_LOGO_URL}
      alt="Logo Đại học Văn Lang"
      referrerPolicy="no-referrer"
      className={`${className} object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)]`}
    />
  );
}

export function UniversityBadge({
  logoUrl,
  onLogoChange,
  label = 'Đại học Văn Lang',
}: UniversityBadgeProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const showCustomImage = Boolean(logoUrl) && !imgFailed;

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !onLogoChange) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImgFailed(false);
        onLogoChange(reader.result);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  return (
    <div className="group inline-flex items-center gap-2.5 rounded-2xl border border-white/18 bg-slate-950/38 px-3 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.35)] backdrop-blur-md transition-colors duration-200 hover:border-white/30 hover:bg-slate-950/52">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center">
        {showCustomImage ? (
          <img
            src={logoUrl!}
            alt={`Logo ${label}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)]"
          />
        ) : (
          <DefaultVanLangCrest />
        )}
      </div>

      <span className="font-display text-sm font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
        {label}
      </span>

      {onLogoChange && (
        <div className="flex items-center gap-1 border-l border-white/15 pl-1">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/svg+xml,image/webp"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Tải logo tùy chỉnh"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            title="Thay ảnh logo tùy chỉnh"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-white/75 transition-colors duration-150 hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            aria-label="Thay ảnh logo tùy chỉnh"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
          {showCustomImage && (
            <button
              type="button"
              onClick={() => {
                setImgFailed(false);
                onLogoChange(null);
              }}
              title="Khôi phục logo mặc định"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-white/75 transition-colors duration-150 hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              aria-label="Khôi phục logo mặc định"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
