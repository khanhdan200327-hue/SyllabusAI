import {
  fetchSyncBootstrap,
  getLastSyncSnapshot,
  syncDeleteGuideImage,
  syncPutGuideImage,
} from './supabaseSyncClient.ts';

export type StudentGuideKey =
  | 'defer_exam'
  | 'student_confirm'
  | 'evidence_note'
  | `custom_${string}`;

export interface StudentGuideImageRecord {
  guideKey: StudentGuideKey;
  dataUrl: string;
  fileName: string;
  mimeType: string;
  size: number;
  updatedAt: number;
}

const DB_NAME = 'syllabusai_student_guides_db';
const DB_VERSION = 1;
const STORE_NAME = 'student_guide_images';

export const MAX_GUIDE_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ALLOWED_EXT_RE = /\.(png|jpe?g|webp)$/i;

function openGuideDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB để lưu ảnh hướng dẫn.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'guideKey' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không thể mở kho lưu trữ ảnh hướng dẫn.'));
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Không đọc được dữ liệu ảnh.'));
    };
    reader.onerror = () => reject(new Error('Lỗi đọc tệp ảnh từ máy tính.'));
    reader.readAsDataURL(file);
  });
}

function verifyImageDecodable(dataUrl: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) resolve();
      else reject(new Error('Tệp ảnh không hợp lệ hoặc bị hỏng.'));
    };
    img.onerror = () => reject(new Error('Tệp đã chọn không phải hình ảnh hợp lệ (.png, .jpg, .webp).'));
    img.src = dataUrl;
  });
}

export async function validateImageFileToDataUrl(
  file: File,
  maxBytes: number = MAX_GUIDE_IMAGE_BYTES
): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type) && !ALLOWED_EXT_RE.test(file.name)) {
    throw new Error('Chỉ hỗ trợ tệp ảnh định dạng .png, .jpg hoặc .webp.');
  }
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`Kích thước ảnh vượt quá giới hạn tối đa ${maxMb} MB.`);
  }
  const dataUrl = await readFileAsDataUrl(file);
  await verifyImageDecodable(dataUrl);
  return dataUrl;
}

export async function getStudentGuideImage(
  guideKey: StudentGuideKey
): Promise<StudentGuideImageRecord | null> {
  let snapshot = getLastSyncSnapshot();
  if (!snapshot) {
    snapshot = await fetchSyncBootstrap();
  }
  if (snapshot?.configured && snapshot.mode === 'supabase') {
    const remote = snapshot.guide_images.find((g) => g.guide_key === guideKey);
    if (remote && remote.public_url) {
      return {
        guideKey,
        dataUrl: remote.public_url,
        fileName: remote.file_name || `${guideKey}.png`,
        mimeType: remote.mime_type || 'image/png',
        size: remote.size_bytes || 0,
        updatedAt: remote.updated_at ? Date.parse(remote.updated_at) || Date.now() : Date.now(),
      };
    }
    return null;
  }

  const db = await openGuideDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(guideKey);
    req.onsuccess = () => resolve((req.result as StudentGuideImageRecord | undefined) || null);
    req.onerror = () => reject(req.error || new Error('Không thể đọc ảnh hướng dẫn.'));
    tx.oncomplete = () => db.close();
  });
}

export async function saveStudentGuideImage(
  guideKey: StudentGuideKey,
  file: File
): Promise<StudentGuideImageRecord> {
  const dataUrl = await validateImageFileToDataUrl(file, MAX_GUIDE_IMAGE_BYTES);
  const remoteRes = await syncPutGuideImage(guideKey, dataUrl, file.name);
  if (remoteRes.configured) {
    if (!remoteRes.ok || !remoteRes.item) {
      throw new Error(remoteRes.error || 'Không thể lưu ảnh hướng dẫn lên máy chủ.');
    }
    return {
      guideKey,
      dataUrl: remoteRes.item.public_url,
      fileName: remoteRes.item.file_name || file.name,
      mimeType: remoteRes.item.mime_type || file.type || 'image/png',
      size: remoteRes.item.size_bytes || file.size,
      updatedAt: remoteRes.item.updated_at
        ? Date.parse(remoteRes.item.updated_at) || Date.now()
        : Date.now(),
    };
  }
  if (!remoteRes.ok && remoteRes.error && /403|Quản trị viên/i.test(remoteRes.error)) {
    throw new Error(remoteRes.error);
  }

  const record: StudentGuideImageRecord = {
    guideKey,
    dataUrl,
    fileName: file.name,
    mimeType: file.type || 'image/png',
    size: file.size,
    updatedAt: Date.now(),
  };
  const db = await openGuideDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve(record);
    req.onerror = () => reject(req.error || new Error('Không thể lưu ảnh hướng dẫn vào trình duyệt.'));
    tx.oncomplete = () => db.close();
  });
}

export async function deleteStudentGuideImage(guideKey: StudentGuideKey): Promise<void> {
  const remoteRes = await syncDeleteGuideImage(guideKey);
  if (remoteRes.configured) {
    if (!remoteRes.ok) {
      throw new Error(remoteRes.error || 'Không thể xóa ảnh hướng dẫn trên máy chủ.');
    }
    return;
  }
  if (!remoteRes.ok && remoteRes.error && /403|Quản trị viên/i.test(remoteRes.error)) {
    throw new Error(remoteRes.error);
  }

  const db = await openGuideDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(guideKey);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Không thể xóa ảnh hướng dẫn tùy chỉnh.'));
    tx.oncomplete = () => db.close();
  });
}
