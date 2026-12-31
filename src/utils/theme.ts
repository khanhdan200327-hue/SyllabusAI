export type AppThemeMode = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'syllabusai_theme';
const LEGACY_THEME_STORAGE_KEY = 'docuflow_theme';
const THEME_EVENT_NAME = 'syllabusai-theme-change';

export function getStoredTheme(): AppThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const current = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (current === 'light' || current === 'dark') return current;
    const legacy = window.localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (legacy === 'light' || legacy === 'dark') return legacy;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

export function applyAndPersistTheme(mode: AppThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent<AppThemeMode>(THEME_EVENT_NAME, { detail: mode }));
  }
}

export function subscribeThemeChange(cb: (mode: AppThemeMode) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (ev: Event) => {
    const mode = (ev as CustomEvent<AppThemeMode>).detail;
    if (mode === 'light' || mode === 'dark') cb(mode);
  };
  const storageHandler = (ev: StorageEvent) => {
    if (ev.key === THEME_STORAGE_KEY && (ev.newValue === 'light' || ev.newValue === 'dark')) {
      document.documentElement.classList.toggle('dark', ev.newValue === 'dark');
      cb(ev.newValue);
    }
  };
  window.addEventListener(THEME_EVENT_NAME, handler);
  window.addEventListener('storage', storageHandler);
  return () => {
    window.removeEventListener(THEME_EVENT_NAME, handler);
    window.removeEventListener('storage', storageHandler);
  };
}
