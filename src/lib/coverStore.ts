/**
 * Lưu trữ ảnh bìa tùy chỉnh, thư viện ảnh bìa đã tải và gắn ảnh bìa theo từng hồ sơ / phiên bản
 * hoàn toàn trên bộ nhớ trình duyệt (IndexedDB), không tự sinh ảnh AI và không làm phình Firestore.
 */

export type CoverAspect = '16:9' | 'a4';
export type CoverPosition = 'top' | 'center' | 'bottom';
export type CoverBorderStyle = 'none' | 'thin' | 'double' | 'corners';
export type CoverBandStyle = 'none' | 'bottom' | 'left' | 'top_bottom';
export type CoverTextAlign = 'left' | 'center' | 'right';
export type CoverFontFamily = 'Be Vietnam Pro' | 'Plus Jakarta Sans' | 'Georgia' | 'IBM Plex Mono';

export interface CoverTextLayer {
  id: 'title' | 'subtitle' | 'unit' | 'year';
  label: string;
  enabled: boolean;
  text: string;
  fontFamily: CoverFontFamily;
  fontSize: number;
  color: string;
  align: CoverTextAlign;
}

export interface CoverLogoOverlay {
  dataUrl: string;
  xPct: number; // 0..100
  yPct: number; // 0..100
  scalePct: number; // 5..60 (% of canvas width)
}

export interface CoverStickerLayer {
  id: string;
  name: string;
  kind: 'builtin_svg' | 'custom_image';
  stickerKey?: string;
  svgTemplate?: string;
  dataUrl?: string;
  xPct: number; // 0..100
  yPct: number; // 0..100
  widthPct: number; // 4..80 (% of stage width)
  aspectRatio: number; // height / width
  rotation: number; // -180..180 degrees
  opacity: number; // 10..100
  flipX: boolean;
  flipY: boolean;
  color?: string;
  isMonochrome?: boolean;
  zIndex: number;
}

export interface CoverDesignMeta {
  backgroundDataUrl?: string | null;
  backgroundColor: string;
  accentColor: string;
  overlayOpacity: number; // 0..60
  borderStyle: CoverBorderStyle;
  bandStyle: CoverBandStyle;
  logoOverlay?: CoverLogoOverlay | null;
  stickers?: CoverStickerLayer[];
  textLayers: CoverTextLayer[];
}

export interface CoverLibraryItem {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  aspect?: CoverAspect;
  sourceKind?: 'upload' | 'composed' | 'extracted_pdf' | 'extracted_docx';
  designMeta?: CoverDesignMeta;
  createdAt: string;
}

export interface DocumentCoverMeta {
  coverId: string;
  aspect: CoverAspect;
  position: CoverPosition;
  overlayOpacity: number; // 0..60
  updatedAt: string;
}

export interface ResolvedDocumentCover extends DocumentCoverMeta {
  name: string;
  dataUrl: string;
  mimeType: string;
}

const DB_NAME = 'docuflow_covers_v1';
const DB_VERSION = 1;
const STORE_LIBRARY = 'library';
const STORE_ASSIGNMENTS = 'assignments';

const MAX_COVER_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

type CoverListener = () => void;
const listeners = new Set<CoverListener>();

export function subscribeCoverChanges(listener: CoverListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyCoverChanges() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // Bỏ qua lỗi listener đơn lẻ
    }
  }
}

function openCoverDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt không hỗ trợ lưu trữ IndexedDB cho ảnh bìa.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_LIBRARY)) {
        db.createObjectStore(STORE_LIBRARY, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ASSIGNMENTS)) {
        db.createObjectStore(STORE_ASSIGNMENTS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không mở được kho ảnh bìa trên trình duyệt.'));
  });
}

export function validateCoverImageFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const hasValidExt =
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp');
  if (!hasValidExt || (file.type && !ALLOWED_IMAGE_TYPES.has(file.type))) {
    return 'Chỉ chấp nhận tệp ảnh .png, .jpg, .jpeg hoặc .webp.';
  }
  if (file.size <= 0) {
    return 'Tệp ảnh đang trống.';
  }
  if (file.size > MAX_COVER_BYTES) {
    return 'Dung lượng ảnh bìa vượt quá giới hạn tối đa 10 MB.';
  }
  return null;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không đọc được dữ liệu ảnh.'));
      }
    };
    reader.onerror = () => reject(new Error('Lỗi khi đọc tệp ảnh từ máy tính.'));
    reader.readAsDataURL(file);
  });
}

export async function addCoverToLibrary(file: File): Promise<CoverLibraryItem> {
  const invalid = validateCoverImageFile(file);
  if (invalid) throw new Error(invalid);

  const dataUrl = await readFileAsDataUrl(file);
  const item: CoverLibraryItem = {
    id: `cov_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: file.name.normalize('NFC'),
    mimeType: file.type || 'image/jpeg',
    sizeBytes: file.size,
    dataUrl,
    createdAt: new Date().toISOString(),
  };

  const db = await openCoverDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_LIBRARY, 'readwrite');
    tx.objectStore(STORE_LIBRARY).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Không lưu được ảnh bìa vào thư viện.'));
  });
  db.close();
  notifyCoverChanges();
  return item;
}

export async function addCoverDataUrlToLibrary(params: {
  id?: string;
  name: string;
  dataUrl: string;
  mimeType?: string;
  aspect?: CoverAspect;
  sourceKind?: CoverLibraryItem['sourceKind'];
  designMeta?: CoverDesignMeta;
}): Promise<CoverLibraryItem> {
  const mimeType = params.mimeType || 'image/png';
  const approxBytes = Math.round((params.dataUrl.length * 3) / 4);
  const item: CoverLibraryItem = {
    id: params.id || `cov_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: params.name.normalize('NFC'),
    mimeType,
    sizeBytes: approxBytes,
    dataUrl: params.dataUrl,
    aspect: params.aspect || '16:9',
    sourceKind: params.sourceKind || 'composed',
    designMeta: params.designMeta,
    createdAt: new Date().toISOString(),
  };

  const db = await openCoverDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_LIBRARY, 'readwrite');
    tx.objectStore(STORE_LIBRARY).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Không lưu được mẫu ảnh bìa vào thư viện.'));
  });
  db.close();
  notifyCoverChanges();
  return item;
}

export async function listCoverLibrary(): Promise<CoverLibraryItem[]> {
  try {
    const db = await openCoverDb();
    const items = await new Promise<CoverLibraryItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_LIBRARY, 'readonly');
      const req = tx.objectStore(STORE_LIBRARY).getAll();
      req.onsuccess = () => resolve((req.result || []) as CoverLibraryItem[]);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function removeCoverFromLibrary(coverId: string): Promise<void> {
  const db = await openCoverDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_LIBRARY, 'readwrite');
    tx.objectStore(STORE_LIBRARY).delete(coverId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  notifyCoverChanges();
}

export async function setDocumentCover(
  documentKey: string,
  meta: DocumentCoverMeta | null,
  versionNumber?: number
): Promise<void> {
  const db = await openCoverDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_ASSIGNMENTS, 'readwrite');
    const store = tx.objectStore(STORE_ASSIGNMENTS);
    if (meta) {
      store.put(meta, `doc:${documentKey}`);
      if (typeof versionNumber === 'number' && versionNumber > 0) {
        store.put(meta, `ver:${documentKey}:v${versionNumber}`);
      }
    } else {
      store.delete(`doc:${documentKey}`);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  notifyCoverChanges();
}

export async function getDocumentCover(
  documentKey: string,
  versionNumber?: number
): Promise<ResolvedDocumentCover | null> {
  try {
    const db = await openCoverDb();
    const meta = await new Promise<DocumentCoverMeta | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_ASSIGNMENTS, 'readonly');
      const store = tx.objectStore(STORE_ASSIGNMENTS);
      const key =
        typeof versionNumber === 'number' && versionNumber > 0
          ? `ver:${documentKey}:v${versionNumber}`
          : `doc:${documentKey}`;
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as DocumentCoverMeta | undefined);
      req.onerror = () => reject(req.error);
    });

    if (!meta) {
      // Nếu tra cứu phiên bản cụ thể không có thì thử rơi về ảnh hiện tại của hồ sơ
      if (typeof versionNumber === 'number') {
        db.close();
        return getDocumentCover(documentKey);
      }
      db.close();
      return null;
    }

    const libItem = await new Promise<CoverLibraryItem | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_LIBRARY, 'readonly');
      const req = tx.objectStore(STORE_LIBRARY).get(meta.coverId);
      req.onsuccess = () => resolve(req.result as CoverLibraryItem | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (!libItem) return null;
    return {
      ...meta,
      name: libItem.name,
      dataUrl: libItem.dataUrl,
      mimeType: libItem.mimeType,
    };
  } catch {
    return null;
  }
}

export async function getAllDocumentCovers(): Promise<Record<string, ResolvedDocumentCover>> {
  try {
    const [library, db] = await Promise.all([listCoverLibrary(), openCoverDb()]);
    const libMap = new Map(library.map((item) => [item.id, item]));

    const result: Record<string, ResolvedDocumentCover> = {};
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_ASSIGNMENTS, 'readonly');
      const store = tx.objectStore(STORE_ASSIGNMENTS);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve();
          return;
        }
        const key = String(cursor.key);
        if (key.startsWith('doc:')) {
          const docKey = key.slice(4);
          const meta = cursor.value as DocumentCoverMeta;
          const libItem = libMap.get(meta.coverId);
          if (libItem) {
            result[docKey] = {
              ...meta,
              name: libItem.name,
              dataUrl: libItem.dataUrl,
              mimeType: libItem.mimeType,
            };
          }
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return {};
  }
}

/**
 * Thu nhỏ nhẹ ảnh bìa trước khi gửi sang server xuất Word/PDF để đảm bảo ổn định dung lượng.
 */
export async function prepareCoverDataUrlForExport(
  cover: ResolvedDocumentCover
): Promise<string | undefined> {
  if (!cover.dataUrl.startsWith('data:image/')) return undefined;
  // Nếu nhỏ hơn 2.5MB và là PNG/JPEG thì dùng thẳng
  if (
    cover.dataUrl.length < 3_400_000 &&
    (cover.mimeType === 'image/png' || cover.mimeType === 'image/jpeg')
  ) {
    return cover.dataUrl;
  }
  // Chuyển WebP hoặc ảnh quá nặng sang JPEG tối ưu 1600px để PDFKit / DOCX nhúng an toàn
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 1600;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(undefined);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => resolve(undefined);
    img.src = cover.dataUrl;
  });
}

export function getCoverObjectPositionClass(pos: CoverPosition): string {
  if (pos === 'top') return 'object-top';
  if (pos === 'bottom') return 'object-bottom';
  return 'object-center';
}
