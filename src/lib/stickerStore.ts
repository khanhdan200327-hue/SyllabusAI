/**
 * Kho lưu trữ "Sticker của tôi" hoàn toàn trên IndexedDB trình duyệt
 * để chứa nhiều ảnh sắc nét mà không làm đầy bộ nhớ localStorage hay Firestore.
 * Khi xóa sticker khỏi thư viện, các mẫu ảnh bìa đã lưu vẫn giữ nguyên ảnh nhúng riêng.
 */

export type StickerCategoryTag =
  | 'Tự tải'
  | 'Học thuật'
  | 'Huy hiệu'
  | 'Hình khối'
  | 'Công nghệ';

export interface CustomStickerItem {
  id: string;
  name: string;
  category: StickerCategoryTag;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  aspectRatio: number; // height / width
  isMonochrome: boolean;
  createdAt: string;
}

const DB_NAME = 'docuflow_stickers_v1';
const DB_VERSION = 1;
const STORE_STICKERS = 'custom_stickers';

export const MAX_STICKER_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_STICKER_MIME = new Set([
  'image/png',
  'image/svg+xml',
  'image/webp',
  'image/jpeg',
]);

type StickerListener = () => void;
const listeners = new Set<StickerListener>();

export function subscribeStickerChanges(listener: StickerListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyStickerChanges() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // ignore
    }
  }
}

function openStickerDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB để lưu Sticker của tôi.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_STICKERS)) {
        db.createObjectStore(STORE_STICKERS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error || new Error('Không mở được thư viện Sticker của tôi.'));
  });
}

export function validateStickerFile(file: File): string | null {
  const lower = (file.name || '').toLowerCase();
  const validExt =
    lower.endsWith('.png') ||
    lower.endsWith('.svg') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg');
  if (!validExt && (!file.type || !ALLOWED_STICKER_MIME.has(file.type))) {
    return 'Chỉ chấp nhận tệp sticker .png, .svg, .webp hoặc .jpg.';
  }
  if (file.type && !ALLOWED_STICKER_MIME.has(file.type) && !validExt) {
    return 'Định dạng ảnh sticker không được hỗ trợ.';
  }
  if (file.size <= 0) {
    return 'Tệp sticker đang trống.';
  }
  if (file.size > MAX_STICKER_BYTES) {
    return 'Dung lượng mỗi tệp sticker tối đa là 5 MB.';
  }
  return null;
}

export function measureImageAspectRatio(dataUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = Math.max(1, img.naturalWidth || img.width || 1);
      const h = Math.max(1, img.naturalHeight || img.height || 1);
      resolve(Math.min(4, Math.max(0.25, h / w)));
    };
    img.onerror = () => resolve(1);
    img.src = dataUrl;
  });
}

export async function listCustomStickers(): Promise<CustomStickerItem[]> {
  try {
    const db = await openStickerDb();
    const items = await new Promise<CustomStickerItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_STICKERS, 'readonly');
      const req = tx.objectStore(STORE_STICKERS).getAll();
      req.onsuccess = () => resolve((req.result || []) as CustomStickerItem[]);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function addCustomSticker(params: {
  name: string;
  category: StickerCategoryTag;
  mimeType: string;
  dataUrl: string;
  aspectRatio?: number;
  isMonochrome?: boolean;
}): Promise<CustomStickerItem> {
  const aspectRatio = params.aspectRatio ?? (await measureImageAspectRatio(params.dataUrl));
  const approxBytes = Math.round((params.dataUrl.length * 3) / 4);
  const item: CustomStickerItem = {
    id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: params.name.trim().normalize('NFC') || 'Sticker mới',
    category: params.category || 'Tự tải',
    mimeType: params.mimeType || 'image/png',
    sizeBytes: approxBytes,
    dataUrl: params.dataUrl,
    aspectRatio,
    isMonochrome: Boolean(params.isMonochrome),
    createdAt: new Date().toISOString(),
  };

  const db = await openStickerDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_STICKERS, 'readwrite');
    tx.objectStore(STORE_STICKERS).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Không lưu được sticker vào thư viện.'));
  });
  db.close();
  notifyStickerChanges();
  return item;
}

export async function renameCustomSticker(
  stickerId: string,
  newName: string
): Promise<void> {
  const clean = newName.trim().normalize('NFC');
  if (!clean) return;
  const db = await openStickerDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_STICKERS, 'readwrite');
    const store = tx.objectStore(STORE_STICKERS);
    const getReq = store.get(stickerId);
    getReq.onsuccess = () => {
      const existing = getReq.result as CustomStickerItem | undefined;
      if (existing) {
        store.put({ ...existing, name: clean });
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  notifyStickerChanges();
}

export async function deleteCustomSticker(stickerId: string): Promise<void> {
  const db = await openStickerDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_STICKERS, 'readwrite');
    tx.objectStore(STORE_STICKERS).delete(stickerId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  notifyStickerChanges();
}
