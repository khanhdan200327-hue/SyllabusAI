import type { LandmarkScene } from '../data/landmarks.ts';

export interface CustomBannerRecord {
  id: string;
  name: string;
  shortLabel: string;
  tagline: string;
  region: string;
  imageUrl: string;
  createdAt: string;
}

export interface PersonalMediaState {
  avatarUrl: string | null;
  logoUrl: string | null;
  customBanners: CustomBannerRecord[];
  includeDefaultBanners: boolean;
  hiddenDefaultBannerIds: string[];
  slideDurationSec: number;
  slideAutoPlay: boolean;
}

const DB_NAME = 'docuflow_personal_media';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

const KEY_AVATAR = 'avatar_url';
const KEY_LOGO = 'logo_url';
const KEY_BANNERS = 'custom_banners';
const KEY_INCLUDE_DEFAULTS = 'include_default_banners';
const KEY_HIDDEN_DEFAULT_BANNERS = 'hidden_default_banners';
const KEY_SLIDE_DURATION = 'slide_duration_sec';
const KEY_SLIDE_AUTO_PLAY = 'slide_auto_play';

export const SLIDE_DURATION_OPTIONS = [3, 5, 8, 12] as const;
export const DEFAULT_SLIDE_DURATION_SEC = 5;
export const MAX_CUSTOM_BANNERS = 12;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB per image file
const FALLBACK_GRADIENTS = [
  'linear-gradient(135deg, #071e26 0%, #0f3a44 48%, #1d2d3a 100%)',
  'linear-gradient(135deg, #1a1829 0%, #2d2647 48%, #132830 100%)',
  'linear-gradient(135deg, #0c1f1a 0%, #163d33 48%, #1e2d3b 100%)',
  'linear-gradient(135deg, #1d1a14 0%, #3a2d1b 48%, #16242b 100%)',
];

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('Trình duyệt không hỗ trợ lưu trữ ảnh cục bộ (IndexedDB).'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Không mở được kho lưu trữ ảnh cá nhân.'));
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openMediaDb();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openMediaDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

async function idbDelete(key: string): Promise<void> {
  const db = await openMediaDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function loadPersonalMedia(): Promise<PersonalMediaState> {
  try {
    const [
      avatarUrl,
      logoUrl,
      customBanners,
      includeDefaultBanners,
      hiddenDefaultBannerIds,
      slideDurationSec,
      slideAutoPlay,
    ] = await Promise.all([
      idbGet<string | null>(KEY_AVATAR),
      idbGet<string | null>(KEY_LOGO),
      idbGet<CustomBannerRecord[]>(KEY_BANNERS),
      idbGet<boolean>(KEY_INCLUDE_DEFAULTS),
      idbGet<string[]>(KEY_HIDDEN_DEFAULT_BANNERS),
      idbGet<number>(KEY_SLIDE_DURATION),
      idbGet<boolean>(KEY_SLIDE_AUTO_PLAY),
    ]);

    const safeDuration =
      typeof slideDurationSec === 'number' &&
      slideDurationSec >= 2 &&
      slideDurationSec <= 60
        ? slideDurationSec
        : DEFAULT_SLIDE_DURATION_SEC;

    return {
      avatarUrl: typeof avatarUrl === 'string' && avatarUrl.length > 0 ? avatarUrl : null,
      logoUrl: typeof logoUrl === 'string' && logoUrl.length > 0 ? logoUrl : null,
      customBanners: Array.isArray(customBanners) ? customBanners : [],
      includeDefaultBanners: typeof includeDefaultBanners === 'boolean' ? includeDefaultBanners : true,
      hiddenDefaultBannerIds: Array.isArray(hiddenDefaultBannerIds) ? hiddenDefaultBannerIds : [],
      slideDurationSec: safeDuration,
      slideAutoPlay: typeof slideAutoPlay === 'boolean' ? slideAutoPlay : true,
    };
  } catch {
    return {
      avatarUrl: null,
      logoUrl: null,
      customBanners: [],
      includeDefaultBanners: true,
      hiddenDefaultBannerIds: [],
      slideDurationSec: DEFAULT_SLIDE_DURATION_SEC,
      slideAutoPlay: true,
    };
  }
}

export async function saveAvatarUrl(url: string | null): Promise<void> {
  if (url) {
    await idbSet(KEY_AVATAR, url);
  } else {
    await idbDelete(KEY_AVATAR);
  }
}

export async function saveLogoUrl(url: string | null): Promise<void> {
  if (url) {
    await idbSet(KEY_LOGO, url);
  } else {
    await idbDelete(KEY_LOGO);
  }
}

export async function saveCustomBanners(banners: CustomBannerRecord[]): Promise<void> {
  await idbSet(KEY_BANNERS, banners);
}

export async function saveIncludeDefaultBanners(include: boolean): Promise<void> {
  await idbSet(KEY_INCLUDE_DEFAULTS, include);
}

export async function saveHiddenDefaultBannerIds(ids: string[]): Promise<void> {
  await idbSet(KEY_HIDDEN_DEFAULT_BANNERS, ids);
}

export async function saveSlideDurationSec(seconds: number): Promise<void> {
  const safe = Math.max(2, Math.min(60, Math.round(seconds)));
  await idbSet(KEY_SLIDE_DURATION, safe);
}

export async function saveSlideAutoPlay(autoPlay: boolean): Promise<void> {
  await idbSet(KEY_SLIDE_AUTO_PLAY, autoPlay);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không đọc được nội dung tệp ảnh.'));
      }
    };
    reader.onerror = () => reject(new Error('Lỗi đọc tệp ảnh từ thiết bị.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ hoặc bị hỏng.'));
    img.src = src;
  });
}

function validateImageFile(file: File): void {
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
  if (!allowed.includes(file.type) && !file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh hợp lệ (.png, .jpg, .webp, .svg).');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Kích thước ảnh tối đa là 10 MB mỗi tệp.');
  }
}

/**
 * Processes an uploaded logo while preserving transparency (PNG/SVG/WebP).
 */
export async function processLogoFile(file: File): Promise<string> {
  validateImageFile(file);
  const raw = await readFileAsDataUrl(file);
  if (file.type === 'image/svg+xml') {
    return raw;
  }

  const img = await loadImage(raw);
  const maxDim = 512;
  if (img.width <= maxDim && img.height <= maxDim && file.size <= 800 * 1024) {
    return raw;
  }

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return raw;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}

/**
 * Processes an uploaded user avatar into a crisp square-friendly Data URL (max 512px).
 */
export async function processAvatarFile(file: File): Promise<string> {
  validateImageFile(file);
  const raw = await readFileAsDataUrl(file);
  if (file.type === 'image/svg+xml') {
    return raw;
  }

  const img = await loadImage(raw);
  const maxDim = 512;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return raw;

  if (file.type === 'image/png' || file.type === 'image/webp') {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', 0.88);
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.86);
}

/**
 * Compresses an uploaded lobby banner to max 1920px wide while keeping high visual sharpness.
 */
export async function processBannerFile(file: File): Promise<string> {
  validateImageFile(file);
  if (file.type === 'image/svg+xml') {
    throw new Error('Ảnh banner sảnh nền hỗ trợ định dạng .jpg, .png hoặc .webp.');
  }
  const raw = await readFileAsDataUrl(file);
  const img = await loadImage(raw);

  const maxWidth = 1600;
  const maxHeight = 1000;
  const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return raw;

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.78);
}

export function deriveBannerTitleFromFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, '');
  const cleaned = withoutExt.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Banner tùy chỉnh';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1, 60);
}

export function makeShortLabel(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length <= 16) return trimmed;
  return `${trimmed.slice(0, 14).trim()}…`;
}

export function createCustomBannerRecord(params: {
  name: string;
  tagline?: string;
  region?: string;
  imageUrl: string;
}): CustomBannerRecord {
  const cleanName = params.name.trim().slice(0, 60) || 'Banner sảnh tùy chỉnh';
  const randomSuffix = Math.random().toString(36).slice(2, 7);
  return {
    id: `custom-${Date.now()}-${randomSuffix}`,
    name: cleanName,
    shortLabel: makeShortLabel(cleanName),
    tagline: params.tagline?.trim().slice(0, 60) || 'Ảnh nền sảnh cá nhân',
    region: params.region?.trim().slice(0, 40) || 'Tùy chỉnh',
    imageUrl: params.imageUrl,
    createdAt: new Date().toISOString(),
  };
}

export function customBannerToLandmarkScene(
  record: CustomBannerRecord,
  index = 0
): LandmarkScene {
  return {
    id: record.id,
    name: record.name,
    shortLabel: record.shortLabel || makeShortLabel(record.name),
    tagline: record.tagline || 'Ảnh nền sảnh cá nhân',
    region: record.region || 'Tùy chỉnh',
    heritageType: 'Banner sảnh tùy chỉnh',
    coordinates: 'Cá nhân hóa',
    imageUrl: record.imageUrl,
    imageAlt: `Ảnh banner sảnh tùy chỉnh: ${record.name}`,
    particleRgb: '209, 250, 229',
    ambientTint: 'rgba(15, 157, 129, 0.14)',
    fallbackGradient: FALLBACK_GRADIENTS[index % FALLBACK_GRADIENTS.length],
    objectPosition: 'center center',
    description: 'Ảnh nền sảnh 3D được tải lên từ trang Thông tin cá nhân.',
    bestSeason: 'Tùy chỉnh',
    elevationLabel: 'Nguồn ảnh',
    elevationOrScale: 'Cá nhân',
    highlights: ['Lưu trữ cục bộ an toàn trên trình duyệt của bạn.'],
    isCustom: true,
  };
}
