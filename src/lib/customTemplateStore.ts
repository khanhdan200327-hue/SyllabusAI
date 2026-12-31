import type { SuggestedTemplate } from '../services/apiClient.ts';
import {
  getLastSyncSnapshot,
  subscribeSyncBootstrap,
  syncDeleteTemplate,
  syncUpsertTemplate,
} from '../utils/supabaseSyncClient.ts';

/**
 * Lưu trữ các mẫu tài liệu riêng do người dùng tự tạo (userCustomTemplates).
 * Tự động đồng bộ dùng chung qua Supabase API (/api/templates) khi máy chủ đã cấu hình,
 * và fallback về IndexedDB cục bộ khi chạy thử chưa nối Supabase.
 */

export interface UserCustomTemplate extends SuggestedTemplate {
  isUserCustom: true;
  createdAt: string;
  updatedAt: string;
  backgroundDataUrl?: string;
}

const DB_NAME = 'docuflow_custom_templates_v1';
const DB_VERSION = 1;
const STORE_TEMPLATES = 'templates';

export const MAX_CUSTOM_TEMPLATE_BG_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_CUSTOM_BG_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

type Listener = () => void;
const listeners = new Set<Listener>();
let remoteTemplatesCache: UserCustomTemplate[] = [];
let bootstrapSubscribed = false;

function ensureBootstrapSubscription() {
  if (bootstrapSubscribed) return;
  bootstrapSubscribed = true;
  subscribeSyncBootstrap((snap) => {
    if (snap.configured && snap.mode === 'supabase') {
      remoteTemplatesCache = (snap.custom_templates || []).map((row) => {
        const p = (row.payload || {}) as Partial<UserCustomTemplate>;
        return {
          ...p,
          id: row.id,
          name: row.name || p.name || 'Mẫu tùy chỉnh',
          description: row.description || p.description || '',
          isUserCustom: true,
          createdAt: row.created_at || p.createdAt || new Date().toISOString(),
          updatedAt: row.updated_at || p.updatedAt || new Date().toISOString(),
        } as UserCustomTemplate;
      });
      notifyChanges();
    }
  });
}

export function subscribeCustomTemplates(listener: Listener): () => void {
  ensureBootstrapSubscription();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyChanges() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // ignore isolated listener errors
    }
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB để lưu mẫu riêng.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_TEMPLATES)) {
        db.createObjectStore(STORE_TEMPLATES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không thể mở cơ sở dữ liệu mẫu riêng.'));
  });
}

export async function listUserCustomTemplates(): Promise<UserCustomTemplate[]> {
  ensureBootstrapSubscription();
  const snap = getLastSyncSnapshot();
  if (snap?.configured && snap.mode === 'supabase') {
    const items = [...remoteTemplatesCache];
    items.sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
    return items;
  }
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_TEMPLATES, 'readonly');
      const store = tx.objectStore(STORE_TEMPLATES);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result || []) as UserCustomTemplate[];
        items.sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
        resolve(items);
      };
      req.onerror = () => reject(req.error || new Error('Không thể đọc danh sách mẫu riêng.'));
      tx.oncomplete = () => db.close();
    });
  } catch (err) {
    console.warn('listUserCustomTemplates failed:', err);
    return [];
  }
}

export async function saveUserCustomTemplate(item: UserCustomTemplate): Promise<UserCustomTemplate> {
  const now = new Date().toISOString();
  const normalized: UserCustomTemplate = {
    ...item,
    isUserCustom: true,
    name: (item.name || '').normalize('NFC').trim(),
    description: (item.description || '').normalize('NFC').trim(),
    createdAt: item.createdAt || now,
    updatedAt: now,
  };

  const remoteRes = await syncUpsertTemplate({
    id: normalized.id,
    name: normalized.name,
    domain: normalized.domain || '',
    description: normalized.description,
    payload: normalized as unknown as Record<string, unknown>,
  });
  if (remoteRes?.configured) {
    remoteTemplatesCache = [
      normalized,
      ...remoteTemplatesCache.filter((t) => t.id !== normalized.id),
    ];
    notifyChanges();
    return normalized;
  }

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TEMPLATES, 'readwrite');
    const store = tx.objectStore(STORE_TEMPLATES);
    store.put(normalized);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Không thể lưu mẫu riêng vào IndexedDB.'));
    };
  });
  notifyChanges();
  return normalized;
}

export async function deleteUserCustomTemplate(id: string): Promise<void> {
  const snap = getLastSyncSnapshot();
  await syncDeleteTemplate(id);
  if (snap?.configured && snap.mode === 'supabase') {
    remoteTemplatesCache = remoteTemplatesCache.filter((t) => t.id !== id);
    notifyChanges();
    return;
  }

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TEMPLATES, 'readwrite');
    const store = tx.objectStore(STORE_TEMPLATES);
    store.delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Không thể xóa mẫu riêng khỏi IndexedDB.'));
    };
  });
  notifyChanges();
}

/**
 * Trích xuất nhanh danh sách tiêu đề mục từ văn bản tệp .docx / .txt đã tải lên.
 */
export function extractSectionTitlesFromText(rawText: string): string[] {
  const lines = (rawText || '')
    .normalize('NFC')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length >= 2 && l.length <= 120);

  const headingPatterns = [
    /^#{1,4}\s+(.+)$/,
    /^(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)[\.\)\-:]\s+.+/i,
    /^(\d{1,2})[\.\)]\s+[A-ZÀ-Ỹa-zà-ỹ].+/,
    /^(Điều|Chương|Phần|Mục|PHẦN|CHƯƠNG|ĐIỀU|MỤC)\s+[\dIVX]+[\.\:\-\s]*.*/i,
    /^[A-Z][\.\)]\s+.+/,
  ];

  const matched: string[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    const clean = line.replace(/^#{1,4}\s+/, '').trim();
    const isPattern = headingPatterns.some((re) => re.test(line));
    const letters = clean.replace(/[^A-Za-zÀ-ỹ]/g, '');
    const upperCount = clean.replace(/[^A-ZÀ-Ỹ]/g, '').length;
    const isShortCaps =
      letters.length >= 4 && clean.length <= 80 && upperCount / letters.length > 0.85 && !clean.endsWith('.');

    if (isPattern || isShortCaps) {
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        matched.push(clean);
      }
    }
    if (matched.length >= 20) break;
  }

  if (matched.length > 0) return matched;

  // Fallback: take up to 8 concise non-empty lines
  return lines.slice(0, 8);
}
