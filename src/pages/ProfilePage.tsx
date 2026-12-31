import {
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ImagePlus,
  Loader2,
  Mountain,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { DEFAULT_VLU_LOGO_URL } from '../components/hero/UniversityBadge.tsx';
import type { LandmarkScene } from '../data/landmarks.ts';
import { extractFriendlyError, ROLE_LABELS } from '../lib/format.ts';
import {
  createCustomBannerRecord,
  deriveBannerTitleFromFileName,
  makeShortLabel,
  MAX_CUSTOM_BANNERS,
  processAvatarFile,
  processBannerFile,
  processLogoFile,
  SLIDE_DURATION_OPTIONS,
  type CustomBannerRecord,
} from '../lib/mediaStore.ts';
import { updateOwnProfile } from '../services/repository.ts';
import type { UserProfile } from '../types.ts';
import { UsersPage } from './UsersPage.tsx';

interface ProfilePageProps {
  user: UserProfile;
  avatarUrl: string | null;
  logoUrl: string | null;
  customBanners: CustomBannerRecord[];
  defaultLandmarks: LandmarkScene[];
  activeSlides: LandmarkScene[];
  activeSceneIndex: number;
  includeDefaultBanners: boolean;
  hiddenDefaultBannerIds: string[];
  activeSceneId: string;
  slideDurationSec: number;
  isPlaying: boolean;
  onProfileUpdated: (next: { displayName: string; department: string }) => void;
  onAvatarChange: (nextUrl: string | null) => Promise<void>;
  onLogoChange: (nextUrl: string | null) => Promise<void>;
  onCustomBannersChange: (next: CustomBannerRecord[]) => Promise<void>;
  onIncludeDefaultBannersChange: (include: boolean) => Promise<void>;
  onHiddenDefaultBannerIdsChange: (ids: string[]) => Promise<void>;
  onSlideDurationChange: (seconds: number) => Promise<void>;
  onTogglePlay: () => void;
  onSetPlaying: (play: boolean) => void;
  onSelectSlideIndex: (idx: number) => void;
  onActivateSceneById: (sceneId: string) => void;
}

function SlideImg({
  src,
  alt,
  className,
  objectPosition = 'center center',
}: {
  src: string;
  alt: string;
  className: string;
  objectPosition?: string;
}) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [useContain, setUseContain] = useState(false);
  const timerRef = useRef<number | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const naturalRef = useRef<{ w: number; h: number } | null>(null);

  const recomputeFit = () => {
    const box = boxRef.current;
    const nat = naturalRef.current;
    if (!box || !nat || nat.h <= 0 || box.clientHeight <= 0) return;
    const imgRatio = nat.w / nat.h;
    const boxRatio = box.clientWidth / box.clientHeight;
    const mismatch = Math.max(imgRatio / boxRatio, boxRatio / imgRatio);
    setUseContain(mismatch > 1.45);
  };

  useEffect(() => {
    setAttempt(0);
    setFailed(false);
    setUseContain(false);
    naturalRef.current = null;
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [src]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => recomputeFit());
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  const handleError = () => {
    setFailed(true);
    const canRetry = attempt < 2 && !src.startsWith('data:') && !src.startsWith('blob:');
    if (!canRetry || timerRef.current !== null) return;
    const delay = attempt === 0 ? 2500 : 6000;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setAttempt((prev) => prev + 1);
      setFailed(false);
    }, delay);
  };

  const handleLoad = (img: HTMLImageElement) => {
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      naturalRef.current = { w: img.naturalWidth, h: img.naturalHeight };
      recomputeFit();
    }
  };

  if (failed) {
    return (
      <div
        className={`${className} flex flex-col items-center justify-center gap-1 bg-slate-900/90 text-slate-400`}
        aria-label={alt}
      >
        <Mountain className="h-5 w-5 opacity-60" />
      </div>
    );
  }

  const resolvedSrc =
    attempt > 0 && !src.startsWith('data:') && !src.startsWith('blob:')
      ? `${src}${src.includes('?') ? '&' : '?'}retry=${attempt}`
      : src;

  return (
    <div ref={boxRef} className={`${className} overflow-hidden bg-slate-950`}>
      {useContain && (
        <img
          src={resolvedSrc}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-xl brightness-[0.65]"
        />
      )}
      <img
        key={attempt}
        src={resolvedSrc}
        alt={alt}
        decoding="async"
        onLoad={(e) => handleLoad(e.currentTarget)}
        onError={handleError}
        style={{ objectPosition }}
        className={`relative h-full w-full ${useContain ? 'object-contain' : 'object-cover'}`}
      />
    </div>
  );
}

export function ProfilePage({
  user,
  avatarUrl,
  logoUrl,
  customBanners,
  defaultLandmarks,
  activeSlides,
  activeSceneIndex,
  includeDefaultBanners,
  hiddenDefaultBannerIds,
  activeSceneId,
  slideDurationSec,
  isPlaying,
  onProfileUpdated,
  onAvatarChange,
  onLogoChange,
  onCustomBannersChange,
  onIncludeDefaultBannersChange,
  onHiddenDefaultBannerIdsChange,
  onSlideDurationChange,
  onTogglePlay,
  onSetPlaying,
  onSelectSlideIndex,
  onActivateSceneById,
}: ProfilePageProps) {
  const isAdmin = user.role === 'admin';
  const [activeSubTab, setActiveSubTab] = useState<'personal' | 'users'>('personal');

  // Profile metadata state
  const [displayName, setDisplayName] = useState(user.displayName);
  const [department, setDepartment] = useState(user.department || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Avatar & logo state
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [busyAvatar, setBusyAvatar] = useState(false);
  const [busyLogo, setBusyLogo] = useState(false);
  const [logoNotice, setLogoNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [logoPreviewFailed, setLogoPreviewFailed] = useState(false);

  // Lobby slideshow upload state
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingBanners, setUploadingBanners] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Inline edit banner metadata state
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editTagline, setEditTagline] = useState('');
  const [editRegion, setEditRegion] = useState('');

  // Confirm delete banner (supports both custom & built-in default lobby banners)
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'custom' | 'default';
    id: string;
    name: string;
  } | null>(null);
  const [deletingBanner, setDeletingBanner] = useState(false);

  useEffect(() => {
    setDisplayName(user.displayName);
    setDepartment(user.department || '');
  }, [user.displayName, user.department]);

  useEffect(() => {
    setLogoPreviewFailed(false);
  }, [logoUrl]);

  const initials = (user.displayName || user.email || 'U')
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileNotice(null);
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setProfileNotice({ type: 'err', text: 'Vui lòng nhập họ và tên hiển thị.' });
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await updateOwnProfile({
        actor: user,
        displayName: trimmedName,
        department,
      });
      onProfileUpdated(updated);
      setProfileNotice({ type: 'ok', text: 'Đã lưu thông tin cá nhân thành công.' });
    } catch (err) {
      setProfileNotice({ type: 'err', text: extractFriendlyError(err) });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarSelected = async (file: File | undefined) => {
    if (!file) return;
    setProfileNotice(null);
    setBusyAvatar(true);
    try {
      const dataUrl = await processAvatarFile(file);
      await onAvatarChange(dataUrl);
      setProfileNotice({ type: 'ok', text: 'Đã cập nhật ảnh đại diện cá nhân.' });
    } catch (err) {
      setProfileNotice({ type: 'err', text: extractFriendlyError(err) });
    } finally {
      setBusyAvatar(false);
    }
  };

  const handleLogoSelected = async (file: File | undefined) => {
    if (!file) return;
    setLogoNotice(null);
    setBusyLogo(true);
    try {
      const dataUrl = await processLogoFile(file);
      await onLogoChange(dataUrl);
      setLogoPreviewFailed(false);
      setLogoNotice({
        type: 'ok',
        text: 'Đã cập nhật logo hiển thị trên thanh điều hướng và màn hình đăng nhập.',
      });
    } catch (err) {
      setLogoNotice({ type: 'err', text: extractFriendlyError(err) });
    } finally {
      setBusyLogo(false);
    }
  };

  const handleResetLogo = async () => {
    setLogoNotice(null);
    setBusyLogo(true);
    try {
      await onLogoChange(null);
      setLogoPreviewFailed(false);
      setLogoNotice({ type: 'ok', text: 'Đã khôi phục logo Đại học Văn Lang mặc định.' });
    } catch (err) {
      setLogoNotice({ type: 'err', text: extractFriendlyError(err) });
    } finally {
      setBusyLogo(false);
    }
  };

  const handleBannerFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setBannerNotice(null);

    const remainingSlots = MAX_CUSTOM_BANNERS - customBanners.length;
    if (remainingSlots <= 0) {
      setBannerNotice({
        type: 'err',
        text: `Bạn đã đạt giới hạn tối đa ${MAX_CUSTOM_BANNERS} ảnh banner tùy chỉnh. Vui lòng xóa bớt trước khi tải thêm.`,
      });
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    setUploadingBanners(true);
    try {
      const created: CustomBannerRecord[] = [];
      for (const file of toProcess) {
        const imageUrl = await processBannerFile(file);
        created.push(
          createCustomBannerRecord({
            name: deriveBannerTitleFromFileName(file.name),
            tagline: `Slide trình chiếu`,
            region: 'Tùy chỉnh',
            imageUrl,
          })
        );
      }

      const nextList = [...customBanners, ...created];
      const firstNewIndex = customBanners.length;
      await onCustomBannersChange(nextList);

      // Immediately start auto-playing the slideshow from the first newly uploaded photo
      onSetPlaying(true);
      onSelectSlideIndex(firstNewIndex);

      const skipped = files.length - toProcess.length;
      setBannerNotice({
        type: 'ok',
        text:
          skipped > 0
            ? `Đã thêm ${created.length} slide vào trình chiếu (${skipped} ảnh vượt giới hạn ${MAX_CUSTOM_BANNERS} đã được bỏ qua). Đang tự động chiếu slide.`
            : `Đã thêm ${created.length} slide mới và bắt đầu tự động trình chiếu (${slideDurationSec} giây/slide).`,
      });
    } catch (err) {
      setBannerNotice({ type: 'err', text: extractFriendlyError(err) });
    } finally {
      setUploadingBanners(false);
    }
  };

  const handleMoveCustomSlide = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= customBanners.length) return;
    const nextList = [...customBanners];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(target, 0, moved);
    await onCustomBannersChange(nextList);
    onSelectSlideIndex(target);
  };

  const startEditBanner = (banner: CustomBannerRecord) => {
    setEditingBannerId(banner.id);
    setEditName(banner.name);
    setEditTagline(banner.tagline);
    setEditRegion(banner.region);
  };

  const saveEditBanner = async (bannerId: string) => {
    const cleanName = editName.trim();
    if (!cleanName) {
      setBannerNotice({ type: 'err', text: 'Tên banner không được để trống.' });
      return;
    }
    const nextList = customBanners.map((item) =>
      item.id === bannerId
        ? {
            ...item,
            name: cleanName.slice(0, 60),
            shortLabel: makeShortLabel(cleanName),
            tagline: editTagline.trim().slice(0, 60) || 'Ảnh nền sảnh cá nhân',
            region: editRegion.trim().slice(0, 40) || 'Tùy chỉnh',
          }
        : item
    );
    await onCustomBannersChange(nextList);
    setEditingBannerId(null);
    setBannerNotice({ type: 'ok', text: 'Đã cập nhật thông tin banner.' });
  };

  const visibleDefaultLandmarks = defaultLandmarks.filter(
    (scene) => !hiddenDefaultBannerIds.includes(scene.id)
  );
  const totalVisibleBannerCount =
    customBanners.length +
    (includeDefaultBanners || customBanners.length === 0 ? visibleDefaultLandmarks.length : 0);

  const confirmDeleteBanner = async () => {
    if (!deleteTarget) return;
    if (totalVisibleBannerCount <= 1) {
      setBannerNotice({
        type: 'err',
        text: 'Cần giữ lại tối thiểu 1 ảnh banner sảnh đang hiển thị.',
      });
      setDeleteTarget(null);
      return;
    }
    setDeletingBanner(true);
    try {
      if (deleteTarget.kind === 'custom') {
        const nextList = customBanners.filter((b) => b.id !== deleteTarget.id);
        await onCustomBannersChange(nextList);
        if (nextList.length === 0 && !includeDefaultBanners) {
          await onIncludeDefaultBannersChange(true);
        }
      } else {
        const nextHidden = Array.from(new Set([...hiddenDefaultBannerIds, deleteTarget.id]));
        await onHiddenDefaultBannerIdsChange(nextHidden);
      }
      setBannerNotice({ type: 'ok', text: `Đã xóa banner "${deleteTarget.name}".` });
      setDeleteTarget(null);
    } catch (err) {
      setBannerNotice({ type: 'err', text: extractFriendlyError(err) });
    } finally {
      setDeletingBanner(false);
    }
  };

  const handleRestoreDefaultBanners = async () => {
    setBannerNotice(null);
    try {
      await onHiddenDefaultBannerIdsChange([]);
      await onIncludeDefaultBannersChange(true);
      setBannerNotice({
        type: 'ok',
        text: 'Đã khôi phục đầy đủ 5 banner danh lam Việt Nam mặc định.',
      });
    } catch (err) {
      setBannerNotice({ type: 'err', text: extractFriendlyError(err) });
    }
  };

  const effectiveLogoSrc = logoUrl && !logoPreviewFailed ? logoUrl : DEFAULT_VLU_LOGO_URL;
  const effectiveIncludeDefaults = includeDefaultBanners || customBanners.length === 0;

  return (
    <div className="space-y-6">
      {/* Page Intro */}
      <div className="df-glass rounded-2xl border p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F9D81]/18 text-[#0B735F] dark:bg-[#0F9D81]/28 dark:text-emerald-300">
              <UserCircle className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Thông tin cá nhân &amp; Thương hiệu
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Quản lý hồ sơ tài khoản, logo hiển thị và bộ ảnh banner sảnh nền 3D của riêng bạn.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-xl border border-emerald-600/25 bg-emerald-500/12 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:border-emerald-300/25 dark:bg-emerald-400/12 dark:text-emerald-200 sm:self-auto">
            <ShieldCheck className="h-4 w-4" />
            <span>{ROLE_LABELS[user.role]}</span>
          </div>
        </div>

        {/* Sub-page tabs: keep Người dùng & Phân quyền inside Thông tin cá nhân (admin only) */}
        {isAdmin && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-900/10 pt-4 dark:border-white/12">
            <button
              type="button"
              onClick={() => setActiveSubTab('personal')}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                activeSubTab === 'personal'
                  ? 'bg-[#0F9D81] text-white shadow-[0_6px_16px_rgba(15,157,129,0.28)]'
                  : 'border border-slate-900/15 bg-white/55 text-slate-700 hover:bg-white/85 dark:border-white/16 dark:bg-white/6 dark:text-slate-200 dark:hover:bg-white/14'
              }`}
            >
              <UserCircle className="h-3.5 w-3.5" />
              <span>Hồ sơ, Logo &amp; Slide sảnh</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('users')}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                activeSubTab === 'users'
                  ? 'bg-[#0F9D81] text-white shadow-[0_6px_16px_rgba(15,157,129,0.28)]'
                  : 'border border-slate-900/15 bg-white/55 text-slate-700 hover:bg-white/85 dark:border-white/16 dark:bg-white/6 dark:text-slate-200 dark:hover:bg-white/14'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Người dùng &amp; Phân quyền</span>
            </button>
          </div>
        )}
      </div>

      {isAdmin && activeSubTab === 'users' ? (
        <UsersPage user={user} />
      ) : (
        <>
      {/* Top Row: Personal Profile + Brand Logo */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Card 1: Personal Profile */}
        <section className="df-glass rounded-2xl border p-5 sm:p-6 xl:col-span-7">
          <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-900/10 pb-3.5 dark:border-white/12">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Hồ sơ cá nhân
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Họ tên và phòng ban được lưu trực tiếp trên tài khoản SyllabusAI của bạn.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-5">
            {/* Avatar uploader */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-white/80 bg-[#0F9D81]/20 shadow-md dark:border-white/25">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={user.displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-2xl font-bold text-[#0B735F] dark:text-emerald-200">
                    {initials || 'U'}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Ảnh đại diện
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      void handleAvatarSelected(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={busyAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/15 bg-white/75 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-white dark:border-white/20 dark:bg-white/10 dark:text-white dark:hover:bg-white/18 disabled:opacity-60"
                  >
                    {busyAvatar ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Camera className="h-3.5 w-3.5" />
                    )}
                    <span>Tải ảnh đại diện</span>
                  </button>
                  {avatarUrl && (
                    <button
                      type="button"
                      disabled={busyAvatar}
                      onClick={() => void onAvatarChange(null)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-500/18 dark:border-rose-400/25 dark:text-rose-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Xóa ảnh</span>
                    </button>
                  )}
                </div>
                <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                  Hỗ trợ JPG, PNG, WebP (tối đa 10 MB, tự động nén tối ưu trên trình duyệt).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Họ và tên hiển thị <span className="text-red-500">*</span>
                </span>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={120}
                  placeholder="Nhập họ và tên..."
                  className="w-full rounded-xl border border-slate-900/15 bg-white/75 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F9D81] focus:outline-none dark:border-white/18 dark:bg-slate-950/45 dark:text-white dark:placeholder:text-slate-400"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Phòng ban / Đơn vị
                </span>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  maxLength={100}
                  placeholder="Ví dụ: Phòng Đào tạo, Ban Dự án..."
                  className="w-full rounded-xl border border-slate-900/15 bg-white/75 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F9D81] focus:outline-none dark:border-white/18 dark:bg-slate-950/45 dark:text-white dark:placeholder:text-slate-400"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Email đăng nhập
                </span>
                <input
                  type="text"
                  value={user.email}
                  readOnly
                  className="w-full cursor-not-allowed rounded-xl border border-slate-900/10 bg-slate-900/5 px-3.5 py-2.5 text-sm text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Trạng thái tài khoản
                </span>
                <input
                  type="text"
                  value={user.status === 'active' ? 'Đang hoạt động' : 'Đã khóa'}
                  readOnly
                  className="w-full cursor-not-allowed rounded-xl border border-slate-900/10 bg-slate-900/5 px-3.5 py-2.5 text-sm text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                />
              </label>
            </div>

            {profileNotice && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  profileNotice.type === 'ok'
                    ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-900 dark:text-emerald-200'
                    : 'border-red-500/35 bg-red-500/12 text-red-900 dark:text-rose-200'
                }`}
              >
                {profileNotice.text}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0F9D81] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(15,157,129,0.3)] transition-colors hover:bg-[#0D8A72] disabled:opacity-60"
              >
                {savingProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Lưu thông tin cá nhân</span>
              </button>
            </div>
          </form>
        </section>

        {/* Card 2: Custom Brand Logo */}
        <section className="df-glass flex flex-col rounded-2xl border p-5 sm:p-6 xl:col-span-5">
          <div className="mb-5 border-b border-slate-900/10 pb-3.5 dark:border-white/12">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Logo thương hiệu hiển thị
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Áp dụng đồng bộ ở thanh điều hướng, màn hình đăng nhập và bảng điều khiển 3D.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-900/12 bg-white/82 p-4 text-center shadow-inner">
              <div className="flex h-16 w-16 items-center justify-center">
                <img
                  src={effectiveLogoSrc}
                  alt="Xem trước logo trên nền sáng"
                  onError={() => setLogoPreviewFailed(true)}
                  className="max-h-16 max-w-16 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.18)]"
                />
              </div>
              <span className="text-[11px] font-medium text-slate-600">Trên nền sáng</span>
            </div>

            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-950/80 p-4 text-center shadow-inner">
              <div className="flex h-16 w-16 items-center justify-center">
                <img
                  src={effectiveLogoSrc}
                  alt="Xem trước logo trên nền tối"
                  onError={() => setLogoPreviewFailed(true)}
                  className="max-h-16 max-w-16 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
                />
              </div>
              <span className="text-[11px] font-medium text-slate-300">Trên nền tối</span>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Khuyến nghị sử dụng tệp <strong className="font-semibold text-slate-800 dark:text-white">PNG hoặc SVG nền trong suốt</strong> để logo hiển thị sắc nét trên cả hai giao diện Sáng / Tối.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/svg+xml,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                void handleLogoSelected(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={busyLogo}
              onClick={() => logoInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F9D81] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0D8A72] disabled:opacity-60"
            >
              {busyLogo ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>Tải logo mới</span>
            </button>

            {logoUrl && (
              <button
                type="button"
                disabled={busyLogo}
                onClick={() => void handleResetLogo()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/15 bg-white/70 px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-white dark:border-white/20 dark:bg-white/10 dark:text-white dark:hover:bg-white/18 disabled:opacity-60"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Khôi phục logo Đại học Văn Lang</span>
              </button>
            )}
          </div>

          {logoNotice && (
            <div
              className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                logoNotice.type === 'ok'
                  ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-900 dark:text-emerald-200'
                  : 'border-red-500/35 bg-red-500/12 text-red-900 dark:text-rose-200'
              }`}
            >
              {logoNotice.text}
            </div>
          )}

          <div className="mt-auto pt-4 text-[11.5px] text-slate-500 dark:text-slate-400">
            Trạng thái hiện tại:{' '}
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {logoUrl ? 'Đang dùng logo tùy chỉnh cá nhân' : 'Đang dùng logo Đại học Văn Lang mặc định'}
            </span>
          </div>
        </section>
      </div>

      {/* Card 3: Unified, Clean Lobby 3D Slideshow Manager */}
      <section className="df-glass rounded-2xl border p-5 sm:p-6 space-y-5">
        {/* Hidden shared multi-image file input */}
        <input
          ref={bannerInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) {
              void handleBannerFiles(e.target.files);
            }
            e.target.value = '';
          }}
        />

        {/* Single Clean Header Bar */}
        <div className="flex flex-col gap-3 border-b border-slate-900/10 pb-4 dark:border-white/12 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Trình chiếu Slide sảnh nền 3D
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {activeSlides.length} slide đang tự động trình chiếu lần lượt trên nền sảnh &amp; màn hình làm việc.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/15 bg-white/60 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-white/18 dark:bg-white/8 dark:text-slate-100">
              <span className="text-slate-500 dark:text-slate-300">Tốc độ</span>
              <select
                value={slideDurationSec}
                onChange={(e) => void onSlideDurationChange(Number(e.target.value))}
                aria-label="Thời gian hiển thị mỗi slide"
                className="bg-transparent font-semibold text-slate-900 focus:outline-none dark:text-white"
              >
                {SLIDE_DURATION_OPTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}s
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={onTogglePlay}
              disabled={activeSlides.length <= 1}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/15 bg-white/65 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-white disabled:opacity-50 dark:border-white/18 dark:bg-white/8 dark:text-white dark:hover:bg-white/16"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'Đang chạy' : 'Tạm dừng'}</span>
            </button>

            <button
              type="button"
              disabled={uploadingBanners}
              onClick={() => bannerInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F9D81] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0D8A72] disabled:opacity-60"
            >
              {uploadingBanners ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{uploadingBanners ? 'Đang tải...' : 'Thêm ảnh'}</span>
            </button>
          </div>
        </div>

        {/* Clean Compact Preview Player */}
        {activeSlides.length > 0 && (() => {
          const currentSlide = activeSlides[activeSceneIndex] ?? activeSlides[0];
          const canSlide = activeSlides.length > 1;
          return (
            <div className="relative overflow-hidden rounded-xl border border-slate-900/12 bg-slate-950 dark:border-white/15">
              {/* Soft ambient blur of active slide filling wide card sides */}
              <img
                src={currentSlide.imageUrl}
                alt=""
                aria-hidden="true"
                decoding="async"
                className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-2xl brightness-[0.65]"
              />
              <div className="relative mx-auto aspect-[16/9] w-full max-w-[680px] overflow-hidden shadow-2xl">
                {activeSlides.map((slide, idx) => (
                  <SlideImg
                    key={slide.id}
                    src={slide.imageUrl}
                    alt={slide.imageAlt}
                    objectPosition={slide.objectPosition}
                    className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${
                      idx === activeSceneIndex ? 'opacity-100 z-10' : 'opacity-0 z-0'
                    }`}
                  />
                ))}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/15"
                />

                {canSlide && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        onSelectSlideIndex(
                          (activeSceneIndex - 1 + activeSlides.length) % activeSlides.length
                        )
                      }
                      aria-label="Slide trước"
                      className="absolute left-2.5 top-1/2 z-30 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/55 text-white backdrop-blur-xs transition-colors hover:bg-slate-950/80"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSelectSlideIndex((activeSceneIndex + 1) % activeSlides.length)
                      }
                      aria-label="Slide tiếp theo"
                      className="absolute right-2.5 top-1/2 z-30 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/55 text-white backdrop-blur-xs transition-colors hover:bg-slate-950/80"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}

                <div className="absolute inset-x-0 bottom-0 z-30 flex items-end justify-between gap-3 px-4 pb-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">
                      {currentSlide.name}
                    </div>
                    <div className="truncate text-[11px] text-white/75">
                      Slide {activeSceneIndex + 1}/{activeSlides.length} · {currentSlide.region}
                    </div>
                  </div>
                </div>

                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[2px] bg-white/15">
                  <div
                    key={`${currentSlide.id}-${slideDurationSec}-${isPlaying && canSlide ? 'run' : 'pause'}`}
                    className={`h-full w-full bg-emerald-400 ${
                      isPlaying && canSlide ? 'animate-hero-progress' : 'scale-x-0'
                    }`}
                    style={{ animationDuration: `${slideDurationSec * 1000}ms` }}
                  />
                </div>
              </div>
            </div>
          );
        })()}

        {bannerNotice && (
          <div
            className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${
              bannerNotice.type === 'ok'
                ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-900 dark:text-emerald-200'
                : 'border-red-500/35 bg-red-500/12 text-red-900 dark:text-rose-200'
            }`}
          >
            {bannerNotice.text}
          </div>
        )}

        {/* ONE Unified Ordered Slide Grid (Custom + Default + Single "+" Tile) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Danh sách slide ({customBanners.length} riêng · {effectiveIncludeDefaults ? visibleDefaultLandmarks.length : 0} mặc định)
            </h4>

            <div className="flex flex-wrap items-center gap-3">
              {customBanners.length > 0 && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={effectiveIncludeDefaults}
                    onChange={(e) => void onIncludeDefaultBannersChange(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#0F9D81]"
                  />
                  <span>Kèm ảnh mặc định</span>
                </label>
              )}

              {hiddenDefaultBannerIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleRestoreDefaultBanners()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0D8A72] hover:underline dark:text-emerald-300"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Khôi phục ({hiddenDefaultBannerIds.length}) ảnh mặc định</span>
                </button>
              )}
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              void handleBannerFiles(e.dataTransfer.files);
            }}
            className={`grid grid-cols-2 gap-3 rounded-xl transition-colors sm:grid-cols-3 lg:grid-cols-5 ${
              dragActive ? 'bg-[#0F9D81]/10 ring-2 ring-[#0F9D81]/50 p-2' : ''
            }`}
          >
            {/* Custom uploaded slides first */}
            {customBanners.map((banner, idx) => {
              const isActive = banner.id === activeSceneId;
              const isEditing = editingBannerId === banner.id;

              return (
                <div
                  key={banner.id}
                  className={`flex flex-col overflow-hidden rounded-xl border transition-colors ${
                    isActive
                      ? 'border-[#0F9D81] ring-2 ring-[#0F9D81]/30 bg-white/80 dark:bg-slate-900/70'
                      : 'border-slate-900/12 bg-white/55 dark:border-white/14 dark:bg-slate-950/40'
                  }`}
                >
                  <div
                    onClick={() => onActivateSceneById(banner.id)}
                    className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden bg-slate-900"
                  >
                    <SlideImg
                      src={banner.imageUrl}
                      alt={banner.name}
                      className="relative h-full w-full"
                    />
                    <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-slate-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      #{idx + 1}
                      {isActive && <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400" />}
                    </span>
                  </div>

                  {isEditing ? (
                    <div className="p-2 space-y-1.5">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        maxLength={60}
                        placeholder="Tên slide"
                        className="w-full rounded-md border border-slate-900/15 bg-white px-2 py-1 text-[11px] text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/20 dark:bg-slate-950 dark:text-white"
                      />
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingBannerId(null)}
                          className="rounded-md px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-900/5 dark:text-slate-300"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void saveEditBanner(banner.id)}
                          className="rounded-md bg-[#0F9D81] px-2 py-0.5 text-[11px] font-medium text-white hover:bg-[#0D8A72]"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                      <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {banner.name}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleMoveCustomSlide(idx, -1)}
                          disabled={idx === 0}
                          title="Đưa lên trước"
                          aria-label="Đưa lên trước"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-900/12 text-slate-600 hover:bg-slate-900/8 disabled:opacity-30 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/12"
                        >
                          <ChevronLeft className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMoveCustomSlide(idx, 1)}
                          disabled={idx === customBanners.length - 1}
                          title="Đưa ra sau"
                          aria-label="Đưa ra sau"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-900/12 text-slate-600 hover:bg-slate-900/8 disabled:opacity-30 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/12"
                        >
                          <ChevronRight className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditBanner(banner)}
                          title="Đổi tên"
                          aria-label="Đổi tên slide"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-900/12 text-slate-600 hover:bg-slate-900/8 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/12"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ kind: 'custom', id: banner.id, name: banner.name })
                          }
                          disabled={totalVisibleBannerCount <= 1}
                          title="Xóa slide"
                          aria-label={`Xóa slide ${banner.name}`}
                          className="ml-auto inline-flex h-6 w-6 items-center justify-center rounded-md border border-red-500/25 bg-red-500/10 text-red-700 hover:bg-red-500/20 disabled:opacity-35 dark:border-rose-400/25 dark:text-rose-200"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Built-in default landmarks (only shown when included) */}
            {effectiveIncludeDefaults &&
              visibleDefaultLandmarks.map((scene, idx) => {
                const isActive = scene.id === activeSceneId;
                const canDelete = totalVisibleBannerCount > 1;
                return (
                  <div
                    key={scene.id}
                    className={`flex flex-col overflow-hidden rounded-xl border transition-colors ${
                      isActive
                        ? 'border-[#0F9D81] ring-2 ring-[#0F9D81]/30 bg-white/80 dark:bg-slate-900/70'
                        : 'border-slate-900/12 bg-white/55 dark:border-white/14 dark:bg-slate-950/40'
                    }`}
                  >
                    <div
                      onClick={() => onActivateSceneById(scene.id)}
                      className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden bg-slate-900"
                    >
                      <SlideImg
                        src={scene.imageUrl}
                        alt={scene.imageAlt}
                        objectPosition={scene.objectPosition}
                        className="relative h-full w-full"
                      />
                      <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-slate-950/65 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        #{customBanners.length + idx + 1}
                        {isActive && <Check className="h-2.5 w-2.5 text-emerald-400" />}
                      </span>
                    </div>

                    <div className="flex flex-1 items-center justify-between gap-2 p-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {scene.shortLabel}
                        </div>
                        <div className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                          {scene.region}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({ kind: 'default', id: scene.id, name: scene.name })
                        }
                        disabled={!canDelete}
                        title={canDelete ? `Xóa ${scene.name}` : 'Cần giữ lại ít nhất 1 slide'}
                        aria-label={`Xóa slide ${scene.name}`}
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-red-500/25 bg-red-500/10 text-red-700 hover:bg-red-500/20 disabled:opacity-35 dark:border-rose-400/25 dark:text-rose-200"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}

            {/* Single clean "+" Add Image tile */}
            <button
              type="button"
              onClick={() => bannerInputRef.current?.click()}
              disabled={uploadingBanners}
              aria-label="Thêm ảnh mới vào slide"
              title="Bấm hoặc kéo thả ảnh JPG/PNG/WebP"
              className="flex min-h-[128px] flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-900/18 bg-white/35 px-3 py-4 text-center text-slate-600 transition-colors hover:border-[#0F9D81] hover:bg-[#0F9D81]/10 hover:text-[#0B735F] disabled:opacity-60 dark:border-white/20 dark:bg-white/5 dark:text-slate-300 dark:hover:border-emerald-300/65 dark:hover:text-emerald-200"
            >
              {uploadingBanners ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#0F9D81]" />
              ) : (
                <ImagePlus className="h-5 w-5" />
              )}
              <span className="text-xs font-semibold">
                {uploadingBanners ? 'Đang tải...' : 'Thêm ảnh'}
              </span>
            </button>
          </div>

          {customBanners.length === 0 && visibleDefaultLandmarks.length === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:border-amber-300/25 dark:bg-amber-400/10 dark:text-amber-100">
              <span>Hiện chưa có slide nào được hiển thị trong danh sách.</span>
              <button
                type="button"
                onClick={() => void handleRestoreDefaultBanners()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F9D81] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0D8A72]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Khôi phục 5 ảnh mặc định</span>
              </button>
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa ảnh banner sảnh?"
        description={
          deleteTarget?.kind === 'default'
            ? `Ảnh mặc định "${deleteTarget.name}" sẽ được gỡ khỏi danh sách sảnh nền trên trình duyệt này. Bạn có thể bấm "Khôi phục" bất cứ lúc nào.`
            : `Ảnh "${deleteTarget?.name ?? ''}" sẽ bị gỡ khỏi danh sách banner sảnh nền trên trình duyệt này.`
        }
        confirmLabel="Xóa banner"
        destructive
        busy={deletingBanner}
        onConfirm={() => void confirmDeleteBanner()}
        onCancel={() => {
          if (!deletingBanner) setDeleteTarget(null);
        }}
      />
        </>
      )}
    </div>
  );
}
