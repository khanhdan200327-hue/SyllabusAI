import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  FilePlus2,
  Loader2,
  LogIn,
  Menu,
  Moon,
  Sun,
} from 'lucide-react';
import { type CSSProperties, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Sidebar, type NavTab } from './components/Sidebar.tsx';
import { SupportChatbot } from './components/SupportChatbot.tsx';
import { ScenicBackdrop, useSmoothParallax } from './components/hero/ScenicBackdrop.tsx';
import { UniversityBadge } from './components/hero/UniversityBadge.tsx';
import { pickRandomLandmarkIndex, VIETNAM_LANDMARKS } from './data/landmarks.ts';
import { auth, googleProvider, testConnection } from './lib/firebase.ts';
import { extractFriendlyError } from './lib/format.ts';
import {
  applyAndPersistTheme,
  getStoredTheme,
  subscribeThemeChange,
  type AppThemeMode,
} from './utils/theme.ts';
import {
  customBannerToLandmarkScene,
  DEFAULT_SLIDE_DURATION_SEC,
  loadPersonalMedia,
  saveAvatarUrl,
  saveCustomBanners,
  saveHiddenDefaultBannerIds,
  saveIncludeDefaultBanners,
  saveLogoUrl,
  saveSlideAutoPlay,
  saveSlideDurationSec,
  type CustomBannerRecord,
} from './lib/mediaStore.ts';
const AuditPage = lazy(() => import('./pages/AuditPage.tsx').then((m) => ({ default: m.AuditPage })));
const CoverManagerPage = lazy(() =>
  import('./pages/CoverManagerPage.tsx').then((m) => ({ default: m.CoverManagerPage }))
);
const DocumentWorkspacePage = lazy(() =>
  import('./pages/DocumentWorkspacePage.tsx').then((m) => ({ default: m.DocumentWorkspacePage }))
);
const LlmSettingsPage = lazy(() =>
  import('./pages/LlmSettingsPage.tsx').then((m) => ({ default: m.LlmSettingsPage }))
);
const OverviewPage = lazy(() =>
  import('./pages/OverviewPage.tsx').then((m) => ({ default: m.OverviewPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage.tsx').then((m) => ({ default: m.ProfilePage }))
);
const TemplatesPage = lazy(() =>
  import('./pages/TemplatesPage.tsx').then((m) => ({ default: m.TemplatesPage }))
);
import type { CoverLibraryItem } from './lib/coverStore.ts';
import { fetchLlmProviderStatus } from './services/apiClient.ts';
import {
  listDocuments,
  listTemplates,
  seedEnterpriseDefaults,
  syncUserProfileOnSignIn,
} from './services/repository.ts';
import {
  fetchSyncBootstrap,
  initVisibilitySync,
} from './utils/supabaseSyncClient.ts';
import type {
  DocumentRecord,
  ProviderStatus,
  TemplateRecord,
  UserProfile,
} from './types.ts';

const CUSTOM_LOGO_STORAGE_KEY = 'vlu_hero_custom_logo';
const GLASS_OPACITY_STORAGE_KEY = 'docuflow_glass_opacity';
const SIDEBAR_OPEN_STORAGE_KEY = 'docuflow_sidebar_open';

const PAGE_TITLES: Record<NavTab, string> = {
  overview: 'Tổng quan',
  documents: 'Quản lý Đề cương',
  create: 'Tạo Đề cương mới',
  editor: 'Tạo Đề cương mới',
  review: 'Kiểm duyệt & Duyệt',
  audit: 'Lịch sử Phiên bản',
  templates: 'Quản lý Biểu mẫu',
  covers: 'Quản lý Ảnh bìa',
  llm: 'Cấu hình Hệ thống',
  profile: 'Thông tin cá nhân',
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Light / Dark theme state synced cleanly with html.dark and syllabusai_theme
  const [theme, setTheme] = useState<AppThemeMode>(() => getStoredTheme());

  useEffect(() => {
    applyAndPersistTheme(theme);
  }, [theme]);

  useEffect(() => {
    return subscribeThemeChange((nextMode) => {
      setTheme((prev) => (prev === nextMode ? prev : nextMode));
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: AppThemeMode = prev === 'dark' ? 'light' : 'dark';
      applyAndPersistTheme(next);
      return next;
    });
  }, []);

  // DocuFlow Enterprise workspace state
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_OPEN_STORAGE_KEY);
      if (saved === '0') return false;
      if (saved === '1') return true;
    } catch {
      // ignore
    }
    return true;
  });

  const sidebarOpenRef = useRef(sidebarOpen);
  const prevSidebarOpenBeforeEditorRef = useRef<boolean | null>(null);
  useEffect(() => {
    sidebarOpenRef.current = sidebarOpen;
    try {
      window.localStorage.setItem(SIDEBAR_OPEN_STORAGE_KEY, sidebarOpen ? '1' : '0');
    } catch {
      // ignore
    }
  }, [sidebarOpen]);

  useEffect(() => {
    const onEditorVisibility = (event: Event) => {
      const detail = (event as CustomEvent<{ open?: boolean }>).detail;
      if (detail?.open) {
        if (prevSidebarOpenBeforeEditorRef.current === null) {
          prevSidebarOpenBeforeEditorRef.current = sidebarOpenRef.current;
        }
        setSidebarOpen(false);
        setMobileMenuOpen(false);
      } else {
        const restore = prevSidebarOpenBeforeEditorRef.current;
        prevSidebarOpenBeforeEditorRef.current = null;
        if (restore !== null) {
          setSidebarOpen(restore);
        }
      }
    };
    window.addEventListener('syllabusai:editor-visibility', onEditorVisibility);
    return () => {
      window.removeEventListener('syllabusai:editor-visibility', onEditorVisibility);
    };
  }, []);

  const toggleSidebarDesktop = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
        const target = event.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
          return;
        }
        event.preventDefault();
        setSidebarOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [providerStatuses, setProviderStatuses] = useState<ProviderStatus[]>([]);
  const [maxUploadMb, setMaxUploadMb] = useState(15);
  const [dataLoading, setDataLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [restoringDemo, setRestoringDemo] = useState(false);
  const [globalError, setGlobalError] = useState('');

  // Document navigation intents
  const [initialOpenDocId, setInitialOpenDocId] = useState<string | null>(null);
  const [initialCreateMode, setInitialCreateMode] = useState(false);
  const [initialStatusFilter, setInitialStatusFilter] = useState<string | null>(null);
  const [initialListReset, setInitialListReset] = useState(false);
  const [pendingExtractedDraft, setPendingExtractedDraft] = useState<{
    title: string;
    bodyText: string;
    coverItem: CoverLibraryItem | null;
  } | null>(null);

  // Unified 3D Vietnam scenic theme state
  const [sceneIndex, setSceneIndex] = useState<number>(() => pickRandomLandmarkIndex());
  const [isPlaying, setIsPlaying] = useState(true);
  const enable3D = true;
  const glassOpacity = useMemo(() => {
    try {
      const saved = window.localStorage.getItem(GLASS_OPACITY_STORAGE_KEY);
      if (saved) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed >= 0.18 && parsed <= 0.96) return parsed;
      }
    } catch {
      // ignore
    }
    return 0.8;
  }, []);
  const [logoUrl, setLogoUrl] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(CUSTOM_LOGO_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [customBanners, setCustomBanners] = useState<CustomBannerRecord[]>([]);
  const [includeDefaultBanners, setIncludeDefaultBanners] = useState<boolean>(true);
  const [hiddenDefaultBannerIds, setHiddenDefaultBannerIds] = useState<string[]>([]);
  const [slideDurationSec, setSlideDurationSec] = useState<number>(DEFAULT_SLIDE_DURATION_SEC);

  const availableBanners = useMemo(() => {
    const customScenes = customBanners.map((b, i) => customBannerToLandmarkScene(b, i));
    const visibleDefaults = VIETNAM_LANDMARKS.filter(
      (scene) => !hiddenDefaultBannerIds.includes(scene.id)
    );
    let combined: typeof VIETNAM_LANDMARKS;
    if (customScenes.length === 0) {
      combined = visibleDefaults;
    } else {
      combined = includeDefaultBanners ? [...customScenes, ...visibleDefaults] : customScenes;
    }
    return combined.length > 0 ? combined : [VIETNAM_LANDMARKS[0]];
  }, [customBanners, includeDefaultBanners, hiddenDefaultBannerIds]);

  const parallax = useSmoothParallax(enable3D);
  const autoSeedAttemptedRef = useRef<string | null>(null);
  const safeSceneIndex = availableBanners.length > 0 ? sceneIndex % availableBanners.length : 0;
  const activeScene = availableBanners[safeSceneIndex] ?? VIETNAM_LANDMARKS[0];
  const slideIntervalMs = Math.max(2000, slideDurationSec * 1000);

  // Hydrate personal media (avatar, logo, custom lobby slides, playback settings) from IndexedDB
  useEffect(() => {
    let active = true;
    void loadPersonalMedia().then((media) => {
      if (!active) return;
      if (media.avatarUrl) setAvatarUrl(media.avatarUrl);
      if (media.logoUrl) {
        setLogoUrl(media.logoUrl);
      }
      if (media.customBanners.length > 0) {
        setCustomBanners(media.customBanners);
      }
      setIncludeDefaultBanners(media.includeDefaultBanners);
      setHiddenDefaultBannerIds(media.hiddenDefaultBannerIds);
      setSlideDurationSec(media.slideDurationSec);
      setIsPlaying(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (sceneIndex >= availableBanners.length) {
      setSceneIndex(0);
    }
  }, [availableBanners.length, sceneIndex]);

  useEffect(() => {
    void testConnection();
    initVisibilitySync();
  }, []);

  useEffect(() => {
    if (!isPlaying || availableBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setSceneIndex((prev) => (prev + 1) % availableBanners.length);
    }, slideIntervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, safeSceneIndex, availableBanners.length, slideIntervalMs]);

  const handleLogoChange = useCallback(async (nextDataUrl: string | null) => {
    setLogoUrl(nextDataUrl);
    try {
      await saveLogoUrl(nextDataUrl);
    } catch (err) {
      console.warn('Không lưu được logo vào IndexedDB:', err);
    }
    try {
      if (nextDataUrl && nextDataUrl.length < 1_500_000) {
        window.localStorage.setItem(CUSTOM_LOGO_STORAGE_KEY, nextDataUrl);
      } else if (!nextDataUrl) {
        window.localStorage.removeItem(CUSTOM_LOGO_STORAGE_KEY);
      } else {
        window.localStorage.removeItem(CUSTOM_LOGO_STORAGE_KEY);
      }
    } catch {
      // ignore localStorage quota overflow for large logos
    }
  }, []);

  const handleAvatarChange = useCallback(async (nextDataUrl: string | null) => {
    setAvatarUrl(nextDataUrl);
    await saveAvatarUrl(nextDataUrl);
  }, []);

  const handleCustomBannersChange = useCallback(async (nextBanners: CustomBannerRecord[]) => {
    setCustomBanners(nextBanners);
    await saveCustomBanners(nextBanners);
  }, []);

  const handleIncludeDefaultBannersChange = useCallback(async (include: boolean) => {
    setIncludeDefaultBanners(include);
    await saveIncludeDefaultBanners(include);
  }, []);

  const handleHiddenDefaultBannerIdsChange = useCallback(async (ids: string[]) => {
    setHiddenDefaultBannerIds(ids);
    await saveHiddenDefaultBannerIds(ids);
  }, []);

  const handleSlideDurationChange = useCallback(async (seconds: number) => {
    setSlideDurationSec(seconds);
    await saveSlideDurationSec(seconds);
  }, []);

  const handleSetPlaying = useCallback((play: boolean) => {
    setIsPlaying(play);
    void saveSlideAutoPlay(play);
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      void saveSlideAutoPlay(next);
      return next;
    });
  }, []);

  const handleActivateSceneById = useCallback(
    (sceneId: string) => {
      const idx = availableBanners.findIndex((item) => item.id === sceneId);
      if (idx >= 0) {
        setSceneIndex(idx);
      } else {
        // Newly added banner sits at index 0 when list updates
        setSceneIndex(0);
      }
    },
    [availableBanners]
  );

  const loadWorkspaceData = useCallback(async (profile: UserProfile) => {
    setDataLoading(true);
    setGlobalError('');
    try {
      const [tmpls, docs] = await Promise.all([
        listTemplates(),
        listDocuments(profile),
      ]);

      if (
        docs.length === 0 &&
        (profile.role === 'admin' || profile.role === 'editor') &&
        autoSeedAttemptedRef.current !== profile.uid
      ) {
        autoSeedAttemptedRef.current = profile.uid;
        try {
          await seedEnterpriseDefaults(profile);
          const [refreshedTmpls, refreshedDocs] = await Promise.all([
            listTemplates(),
            listDocuments(profile),
          ]);
          setTemplates(refreshedTmpls);
          setDocuments(refreshedDocs);
        } catch (seedErr) {
          console.warn('Auto-seed skipped:', seedErr);
          setTemplates(tmpls);
          setDocuments(docs);
        }
      } else {
        setTemplates(tmpls);
        setDocuments(docs);
      }

      try {
        const llmInfo = await fetchLlmProviderStatus();
        setProviderStatuses(llmInfo.providers);
        setMaxUploadMb(llmInfo.maxUploadMb);
      } catch (llmErr) {
        console.warn('Không tải được trạng thái LLM:', llmErr);
      }
    } catch (err) {
      setGlobalError(extractFriendlyError(err));
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError('');
      if (!user) {
        setUserProfile(null);
        setDocuments([]);
        setTemplates([]);
        setAuthReady(true);
        return;
      }

      try {
        const profile = await syncUserProfileOnSignIn({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email || 'Người dùng',
        });

        if (profile.status === 'locked') {
          setAuthError('Tài khoản này đã bị khóa bởi Quản trị viên.');
          await signOut(auth);
          setUserProfile(null);
          setAuthReady(true);
          return;
        }

        setUserProfile(profile);
        void fetchSyncBootstrap();
        await loadWorkspaceData(profile);
      } catch (err) {
        setAuthError(extractFriendlyError(err));
        setUserProfile(null);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [loadWorkspaceData]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(extractFriendlyError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setActiveTab('overview');
    } catch (err) {
      setGlobalError(extractFriendlyError(err));
    }
  };

  const handleRefreshAll = useCallback(async () => {
    if (!userProfile) return;
    await loadWorkspaceData(userProfile);
  }, [userProfile, loadWorkspaceData]);

  const handleRefreshDocuments = useCallback(async () => {
    if (!userProfile) return;
    try {
      const docs = await listDocuments(userProfile);
      setDocuments(docs);
    } catch (err) {
      setGlobalError(extractFriendlyError(err));
    }
  }, [userProfile]);

  const handleSeedDefaults = useCallback(async () => {
    if (!userProfile) return;
    setSeeding(true);
    setGlobalError('');
    try {
      await seedEnterpriseDefaults(userProfile);
      await loadWorkspaceData(userProfile);
    } catch (err) {
      setGlobalError(extractFriendlyError(err));
    } finally {
      setSeeding(false);
    }
  }, [userProfile, loadWorkspaceData]);

  const handleRestoreDemoData = useCallback(async () => {
    if (!userProfile || userProfile.role !== 'admin') return;
    setRestoringDemo(true);
    setGlobalError('');
    try {
      await seedEnterpriseDefaults(userProfile, { forceRestore: true });
      await loadWorkspaceData(userProfile);
    } finally {
      setRestoringDemo(false);
    }
  }, [userProfile, loadWorkspaceData]);

  const clearIntents = useCallback(() => {
    setInitialOpenDocId(null);
    setInitialCreateMode(false);
    setInitialStatusFilter(null);
    setInitialListReset(false);
  }, []);

  const handleSelectNav = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);

    if (tab === 'create') {
      setInitialOpenDocId(null);
      setInitialStatusFilter(null);
      setInitialListReset(false);
      setInitialCreateMode(true);
    } else if (tab === 'documents') {
      setInitialOpenDocId(null);
      setInitialCreateMode(false);
      setInitialStatusFilter(null);
      setInitialListReset(true);
    } else if (tab === 'review') {
      setInitialOpenDocId(null);
      setInitialCreateMode(false);
      setInitialListReset(false);
      setInitialStatusFilter('review');
    } else if (tab === 'editor') {
      setActiveTab('create');
      setInitialCreateMode(false);
      setInitialStatusFilter(null);
      setInitialListReset(false);
      return;
    } else {
      clearIntents();
    }
  };

  const handleOpenDocument = (doc: DocumentRecord) => {
    setInitialCreateMode(false);
    setInitialStatusFilter(null);
    setInitialListReset(false);
    setInitialOpenDocId(doc.id);
    setActiveTab('documents');
  };

  const handleCreateNewDocument = () => {
    setInitialOpenDocId(null);
    setInitialStatusFilter(null);
    setInitialListReset(false);
    setInitialCreateMode(true);
    setActiveTab('create');
  };

  const glassStyle = { '--glass-alpha': String(glassOpacity) } as CSSProperties;
  const titleTiltStyle: CSSProperties = enable3D
    ? {
        transform: `perspective(1200px) rotateY(${(parallax.x * 2.2).toFixed(3)}deg) rotateX(${(
          -parallax.y * 1.6
        ).toFixed(3)}deg) translate3d(${(parallax.x * 8).toFixed(2)}px, ${(parallax.y * 6).toFixed(
          2
        )}px, 0)`,
      }
    : { transform: 'none' };

  if (!authReady) {
    return (
      <ErrorBoundary>
        <div className="relative flex min-h-screen items-center justify-center bg-[#05080d] text-white">
          <ScenicBackdrop
            landmarks={availableBanners}
            activeIndex={safeSceneIndex}
            enable3D={enable3D}
            isPlaying={isPlaying}
            variant="hero"
            theme={theme}
            parallax={parallax}
          />
          <div className="relative z-20 flex items-center gap-3 rounded-2xl border border-white/15 bg-slate-950/50 px-5 py-3.5 text-sm font-medium backdrop-blur-xl">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-300" />
            <span>Đang tải dữ liệu SyllabusAI...</span>
          </div>
        </div>
      </ErrorBoundary>
    );
  }

  if (!firebaseUser || !userProfile) {
    return (
      <ErrorBoundary>
        <div className="relative flex min-h-[100svh] w-full flex-col justify-between overflow-hidden bg-[#05080d] text-white">
          <ScenicBackdrop
            landmarks={availableBanners}
            activeIndex={safeSceneIndex}
            enable3D={enable3D}
            isPlaying={isPlaying}
            variant="hero"
            theme="dark"
            parallax={parallax}
          />

          <header className="relative z-20 mx-auto flex w-full max-w-[1680px] items-center justify-between gap-4 px-5 pt-5 sm:px-8 sm:pt-7 lg:px-12">
            <UniversityBadge logoUrl={logoUrl} onLogoChange={(next) => void handleLogoChange(next)} />
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/40 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-slate-950/65 whitespace-nowrap shrink-0"
              >
                {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-amber-300" /> : <Moon className="h-3.5 w-3.5 text-sky-200" />}
                <span className="hidden sm:inline">{theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'}</span>
              </button>
              <div className="hidden sm:flex items-center font-mono text-xs text-white/80 tabular-nums whitespace-nowrap shrink-0">
                <span>{activeScene.shortLabel}</span>
                <span className="mx-2 text-white/40">·</span>
                <span className="text-white font-medium">
                  {String(safeSceneIndex + 1).padStart(2, '0')}/{String(availableBanners.length).padStart(2, '0')}
                </span>
              </div>
            </div>
          </header>

          <main className="relative z-20 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-5 py-10 text-center sm:px-8">
            <div
              className="flex flex-col items-center transition-transform duration-150 ease-out will-change-transform"
              style={{ ...titleTiltStyle, ...glassStyle }}
            >
              <p className="mb-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs font-medium tracking-wide text-white/88 sm:text-sm drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
                <span>Nền tảng Quản lý &amp; Biên soạn Đề cương bằng AI</span>
                <span aria-hidden="true" className="text-white/45">·</span>
                <span>{activeScene.name}</span>
              </p>

              <div className="relative select-none px-2 py-1">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center font-display text-[clamp(3rem,10vw,7.4rem)] font-extrabold leading-[1.1] tracking-[-0.025em] text-slate-950/42 blur-xl whitespace-nowrap"
                >
                  SyllabusAI
                </span>
                <h1 className="glass-display-title relative text-[clamp(3rem,10vw,7.4rem)] whitespace-nowrap">
                  SyllabusAI
                </h1>
              </div>

              <p className="glass-display-subtitle mt-1.5 text-xl font-semibold tracking-tight sm:text-3xl">
                Hệ thống AI hỗ trợ biên soạn &amp; quản lý đề cương
              </p>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-100/86 sm:text-base drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
                Trích xuất chính xác từ biên bản họp, tệp Word (.docx), PDF (.pdf) và văn bản (.txt) vào biểu mẫu cố định. Mọi nội dung đều có trích dẫn nguồn, cảnh báo thiếu dữ liệu, kiểm soát phiên bản và phân quyền theo vai trò.
              </p>

              {authError && (
                <div className="mt-5 max-w-lg rounded-xl border border-red-300/40 bg-red-950/70 px-4 py-2.5 text-xs text-red-100 backdrop-blur-md">
                  {authError}
                </div>
              )}

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handleSignIn()}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-semibold text-slate-950 shadow-[0_14px_34px_rgba(0,0,0,0.42)] transition-all duration-150 hover:bg-slate-100 hover:-translate-y-0.5 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {signingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                  <span>Đăng nhập với Google</span>
                </button>
              </div>
            </div>
          </main>

          <div className="relative z-20 mx-auto flex w-full max-w-[1680px] items-end justify-between gap-4 px-5 pb-6 sm:px-8 sm:pb-8 lg:px-12">
            <div className="max-w-sm text-xs leading-relaxed text-white/75">
              <div className="font-medium text-white">
                {activeScene.name} — {activeScene.tagline}
              </div>
              <div className="mt-0.5 font-mono tabular-nums text-white/65">
                {activeScene.region} · {activeScene.coordinates}
              </div>
            </div>
            <div className="font-mono text-xs tabular-nums text-white/75 whitespace-nowrap">
              Slide {String(safeSceneIndex + 1).padStart(2, '0')}/{String(availableBanners.length).padStart(2, '0')}
            </div>
          </div>

          <div aria-hidden="true" className="pointer-events-none relative z-20 h-[2px] w-full bg-white/10">
            <div
              key={`${activeScene.id}-${slideIntervalMs}-${isPlaying && availableBanners.length > 1 ? 'run' : 'pause'}`}
              className={`h-full w-full bg-white/75 ${isPlaying && availableBanners.length > 1 ? 'animate-hero-progress' : 'scale-x-0'}`}
              style={{ animationDuration: `${slideIntervalMs}ms` }}
            />
          </div>
        </div>
      </ErrorBoundary>
    );
  }

  const isDocWorkspaceTab =
    activeTab === 'documents' ||
    activeTab === 'create' ||
    activeTab === 'editor' ||
    activeTab === 'review';

  return (
    <ErrorBoundary>
      <div className="relative min-h-screen w-full overflow-x-hidden bg-[#05080d] text-slate-900 dark:text-slate-100">
        {/* Live 3D Vietnam scenic backdrop spanning the entire app */}
        <ScenicBackdrop
          landmarks={availableBanners}
          activeIndex={safeSceneIndex}
          enable3D={enable3D}
          isPlaying={isPlaying}
          variant="workspace"
          theme={theme}
          parallax={parallax}
        />

        {/* Desktop Glass Sidebar */}
        <div className="hidden lg:block">
          <Sidebar
            activeTab={activeTab}
            user={userProfile}
            logoUrl={logoUrl}
            avatarUrl={avatarUrl}
            isOpen={sidebarOpen}
            onSelect={handleSelectNav}
            onSignOut={() => void handleSignOut()}
            onCloseSidebar={() => setSidebarOpen(false)}
          />
        </div>

        {/* Mobile Drawer Sidebar */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-50 w-64">
              <Sidebar
                activeTab={activeTab}
                user={userProfile}
                logoUrl={logoUrl}
                avatarUrl={avatarUrl}
                isOpen={true}
                onSelect={handleSelectNav}
                onSignOut={() => void handleSignOut()}
                onCloseSidebar={() => setMobileMenuOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Main Glass Workspace Shell */}
        <div
          className={`relative z-10 flex min-h-screen flex-col transition-[padding-left] duration-200 ease-out ${
            sidebarOpen ? 'lg:pl-64' : 'lg:pl-0'
          }`}
        >
          {/* Translucent Glass Top Bar with Menu Toggle & Light/Dark Toggle */}
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-white/55 bg-white/62 px-4 text-slate-900 backdrop-blur-xl transition-colors duration-200 dark:border-white/12 dark:bg-slate-950/48 dark:text-white sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              {/* Unified 3-line Menu Toggle: only visible outside when the menu bar is hidden */}
              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth >= 1024) {
                    toggleSidebarDesktop();
                  } else {
                    setMobileMenuOpen((prev) => !prev);
                  }
                }}
                aria-label="Hiện thanh menu"
                title="Hiện thanh menu (Ctrl+B)"
                className={`h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/15 bg-white/60 text-slate-800 transition-colors hover:bg-white/85 dark:border-white/20 dark:bg-white/8 dark:text-white dark:hover:bg-white/16 ${
                  mobileMenuOpen ? 'hidden' : 'inline-flex'
                } ${sidebarOpen ? 'lg:hidden' : 'lg:inline-flex'}`}
              >
                <Menu className="h-4 w-4" />
              </button>

              <span className="truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
                {PAGE_TITLES[activeTab]}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-slate-400 dark:text-white/35">
                ·
              </span>
              <span className="hidden sm:inline truncate text-xs text-slate-700 dark:text-white/75">
                Slide {safeSceneIndex + 1}/{availableBanners.length} · {activeScene.name}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Light / Dark Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                title={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/15 bg-white/60 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-white/85 dark:border-white/18 dark:bg-white/8 dark:text-white dark:hover:bg-white/16 whitespace-nowrap shrink-0"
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

            </div>
          </header>

          {/* Slim auto-rotate progress line */}
          <div aria-hidden="true" className="pointer-events-none h-[2px] w-full bg-white/15">
            <div
              key={`${activeScene.id}-${slideIntervalMs}-${isPlaying && availableBanners.length > 1 ? 'run' : 'pause'}`}
              className={`h-full w-full bg-[#0F9D81] dark:bg-emerald-300/75 ${
                isPlaying && availableBanners.length > 1 ? 'animate-hero-progress' : 'scale-x-0'
              }`}
              style={{ animationDuration: `${slideIntervalMs}ms` }}
            />
          </div>

          {/* EVERY page now floats directly as transparent frosted glass over the live 3D Vietnam backdrop */}
          <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
            {globalError && (
              <div className="rounded-xl border border-red-300/50 bg-red-950/75 px-4 py-3 text-sm text-red-100 backdrop-blur-md">
                {globalError}
              </div>
            )}

            {activeTab === 'overview' && (
              <section
                aria-label="Giới thiệu SyllabusAI"
                className="relative flex flex-col justify-between gap-6 py-3 sm:py-6 lg:flex-row lg:items-end"
                style={{ ...titleTiltStyle, ...glassStyle }}
              >
                <div className="max-w-3xl transition-transform duration-150 ease-out will-change-transform">
                  <p className="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-white/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]">
                    <span>{activeScene.heritageType}</span>
                    <span aria-hidden="true" className="text-white/50">·</span>
                    <span>
                      {activeScene.name} — {activeScene.tagline}
                    </span>
                  </p>
                  <h1 className="glass-display-title text-[clamp(2.4rem,6vw,4.9rem)] leading-[1.1] tracking-[-0.02em]">
                    SyllabusAI
                  </h1>
                  <p className="glass-display-subtitle mt-2 max-w-2xl text-sm leading-relaxed sm:text-base">
                    Hệ thống tạo, đối chiếu trích dẫn và phê duyệt đề cương tự động dành cho Đại học Văn Lang &amp; Doanh nghiệp.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={handleCreateNewDocument}
                    className="inline-flex items-center gap-2 rounded-full bg-[#0F9D81] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(15,157,129,0.4)] transition-all duration-150 hover:bg-[#0c856d] hover:-translate-y-0.5 whitespace-nowrap shrink-0"
                  >
                    <FilePlus2 className="h-4 w-4" />
                    <span>Tạo Đề cương mới</span>
                  </button>
                </div>
              </section>
            )}

            <Suspense
              fallback={
                <div className="df-glass flex items-center gap-3 rounded-2xl border px-5 py-6 text-sm text-slate-700 dark:text-slate-200">
                  <Loader2 className="h-4 w-4 animate-spin text-[#0F9D81]" />
                  <span>Đang tải không gian làm việc...</span>
                </div>
              }
            >
              {activeTab === 'overview' && (
                <OverviewPage
                  user={userProfile}
                  documents={documents}
                  templates={templates}
                  loading={dataLoading}
                  seeding={seeding}
                  onCreateNewDocument={handleCreateNewDocument}
                  onOpenDocument={handleOpenDocument}
                  onViewAllHistory={() => handleSelectNav('audit')}
                  onSeedDefaults={() => void handleSeedDefaults()}
                />
              )}

              {isDocWorkspaceTab && (
                <DocumentWorkspacePage
                  user={userProfile}
                  documents={documents}
                  templates={templates}
                  providerStatuses={providerStatuses}
                  maxUploadMb={maxUploadMb}
                  initialOpenDocId={initialOpenDocId}
                  initialCreateMode={initialCreateMode}
                  initialStatusFilter={initialStatusFilter}
                  initialListReset={initialListReset}
                  initialExtractedDraft={pendingExtractedDraft}
                  onClearExtractedDraft={() => setPendingExtractedDraft(null)}
                  onRefreshDocuments={handleRefreshDocuments}
                  onClearInitialIntent={clearIntents}
                />
              )}

              {activeTab === 'audit' && (
                <AuditPage
                  user={userProfile}
                  documents={documents}
                  onOpenDocument={handleOpenDocument}
                />
              )}

              {activeTab === 'templates' && (
                <TemplatesPage
                  user={userProfile}
                  templates={templates}
                  seeding={seeding}
                  onRefresh={handleRefreshAll}
                  onSeedDefaults={() => void handleSeedDefaults()}
                />
              )}

              {activeTab === 'covers' && (
                <CoverManagerPage
                  maxUploadMb={maxUploadMb}
                  onSendBodyToCreate={(payload) => {
                    setPendingExtractedDraft(payload);
                    setInitialOpenDocId(null);
                    setInitialStatusFilter(null);
                    setInitialListReset(false);
                    setInitialCreateMode(true);
                    setActiveTab('create');
                  }}
                />
              )}

              {activeTab === 'llm' && (
                userProfile.role === 'admin' ? (
                  <LlmSettingsPage
                    user={userProfile}
                    providerStatuses={providerStatuses}
                    maxUploadMb={maxUploadMb}
                    restoringDemo={restoringDemo}
                    onRestoreDemoData={handleRestoreDemoData}
                  />
                ) : (
                  <div className="df-glass rounded-2xl border p-6 text-sm text-slate-700 dark:text-slate-200">
                    Mục <strong>Cấu hình Hệ thống</strong> chỉ dành cho tài khoản vai trò <strong>Quản trị viên</strong>.
                  </div>
                )
              )}

              {activeTab === 'profile' && (
                <ProfilePage
                  user={userProfile}
                  avatarUrl={avatarUrl}
                  logoUrl={logoUrl}
                  customBanners={customBanners}
                  defaultLandmarks={VIETNAM_LANDMARKS}
                  activeSlides={availableBanners}
                  activeSceneIndex={safeSceneIndex}
                  includeDefaultBanners={includeDefaultBanners}
                  hiddenDefaultBannerIds={hiddenDefaultBannerIds}
                  activeSceneId={activeScene.id}
                  slideDurationSec={slideDurationSec}
                  isPlaying={isPlaying}
                  onProfileUpdated={(updated) => {
                    setUserProfile((prev) =>
                      prev
                        ? {
                            ...prev,
                            displayName: updated.displayName,
                            department: updated.department,
                          }
                        : prev
                    );
                  }}
                  onAvatarChange={handleAvatarChange}
                  onLogoChange={handleLogoChange}
                  onCustomBannersChange={handleCustomBannersChange}
                  onIncludeDefaultBannersChange={handleIncludeDefaultBannersChange}
                  onHiddenDefaultBannerIdsChange={handleHiddenDefaultBannerIdsChange}
                  onSlideDurationChange={handleSlideDurationChange}
                  onTogglePlay={handleTogglePlay}
                  onSetPlaying={handleSetPlaying}
                  onSelectSlideIndex={setSceneIndex}
                  onActivateSceneById={handleActivateSceneById}
                />
              )}
            </Suspense>
          </main>
        </div>

        {/* Floating customer support & guidance chatbot */}
        <SupportChatbot
          currentTabLabel={PAGE_TITLES[activeTab]}
          userName={userProfile.displayName}
        />
      </div>
    </ErrorBoundary>
  );
}
