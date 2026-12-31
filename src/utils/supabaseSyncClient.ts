import { getAuthHeaders } from '../lib/firebase.ts';

export interface SyncedGuideImage {
  guide_key: string;
  public_url: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  updated_by?: string;
  updated_at?: string;
}

export interface SyncedCustomTemplate {
  id: string;
  name: string;
  domain: string;
  description: string;
  payload: Record<string, unknown>;
  created_by: string;
  created_by_name: string;
  created_at?: string;
  updated_at?: string;
}

export interface SyncedDocument {
  id: string;
  template_id: string;
  title: string;
  status: string;
  version_number: number;
  payload: Record<string, unknown>;
  created_by: string;
  created_by_name: string;
  created_at?: string;
  updated_at?: string;
}

export interface SyncedUser {
  id: string;
  email: string;
  display_name: string;
  role: 'admin' | 'editor' | 'viewer';
  status: 'active' | 'locked';
  department: string;
  created_at?: string;
  updated_at?: string;
}

export interface SyncedAuditLog {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  entity_name: string;
  actor_id: string;
  actor_email: string;
  actor_name: string;
  actor_role: string;
  details: string;
  created_at?: string;
}

export interface SyncBootstrapPayload {
  configured: boolean;
  mode: 'supabase' | 'local_fallback';
  isAdmin?: boolean;
  custom_templates: SyncedCustomTemplate[];
  guide_images: SyncedGuideImage[];
  saved_documents: SyncedDocument[];
  app_users?: SyncedUser[];
  audit_logs?: SyncedAuditLog[];
}

type SyncListener = (snapshot: SyncBootstrapPayload) => void;

let lastSnapshot: SyncBootstrapPayload | null = null;
const listeners = new Set<SyncListener>();
let visibilityBound = false;
let inflightBootstrap: Promise<SyncBootstrapPayload | null> | null = null;

export function getLastSyncSnapshot(): SyncBootstrapPayload | null {
  return lastSnapshot;
}

export function isServerSupabaseActive(): boolean {
  return Boolean(lastSnapshot?.configured && lastSnapshot.mode === 'supabase');
}

export function subscribeSyncBootstrap(cb: SyncListener): () => void {
  listeners.add(cb);
  if (lastSnapshot) cb(lastSnapshot);
  return () => {
    listeners.delete(cb);
  };
}

function emit(snapshot: SyncBootstrapPayload): void {
  lastSnapshot = snapshot;
  listeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore subscriber error
    }
  });
}

export async function fetchSyncBootstrap(): Promise<SyncBootstrapPayload | null> {
  if (inflightBootstrap) return inflightBootstrap;
  inflightBootstrap = (async () => {
    try {
      const headers = await getAuthHeaders();
      if (!headers.Authorization) return lastSnapshot;
      const res = await fetch('/api/sync/bootstrap', { headers });
      if (!res.ok) return lastSnapshot;
      const data = (await res.json()) as SyncBootstrapPayload;
      emit(data);
      return data;
    } catch {
      return lastSnapshot;
    } finally {
      inflightBootstrap = null;
    }
  })();
  return inflightBootstrap;
}

export function initVisibilitySync(): void {
  if (visibilityBound || typeof document === 'undefined') return;
  visibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void fetchSyncBootstrap();
    }
  });
}

export async function syncUpsertTemplate(payload: {
  id?: string;
  name: string;
  domain?: string;
  description?: string;
  payload: Record<string, unknown>;
}): Promise<{ configured: boolean; item?: SyncedCustomTemplate } | null> {
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch('/api/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return (await res.json()) as { configured: boolean; item?: SyncedCustomTemplate };
  } catch {
    return null;
  }
}

export async function syncDeleteTemplate(id: string): Promise<boolean> {
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch(`/api/templates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncPutGuideImage(
  guideKey: string,
  dataUrl: string,
  fileName: string
): Promise<{ ok: boolean; configured: boolean; item?: SyncedGuideImage; error?: string }> {
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch(`/api/guides/${encodeURIComponent(guideKey)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ dataUrl, fileName }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      configured?: boolean;
      item?: SyncedGuideImage;
      error?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        configured: Boolean(data.configured),
        error: data.error || `HTTP ${res.status}`,
      };
    }
    if (data.configured && data.item && lastSnapshot) {
      const nextGuides = [
        data.item,
        ...lastSnapshot.guide_images.filter((g) => g.guide_key !== guideKey),
      ];
      emit({ ...lastSnapshot, guide_images: nextGuides });
    }
    return { ok: true, configured: Boolean(data.configured), item: data.item };
  } catch (err) {
    return {
      ok: false,
      configured: false,
      error: err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.',
    };
  }
}

export async function syncDeleteGuideImage(
  guideKey: string
): Promise<{ ok: boolean; configured: boolean; error?: string }> {
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch(`/api/guides/${encodeURIComponent(guideKey)}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    const data = (await res.json().catch(() => ({}))) as {
      configured?: boolean;
      error?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        configured: Boolean(data.configured),
        error: data.error || `HTTP ${res.status}`,
      };
    }
    if (data.configured && lastSnapshot) {
      emit({
        ...lastSnapshot,
        guide_images: lastSnapshot.guide_images.filter((g) => g.guide_key !== guideKey),
      });
    }
    return { ok: true, configured: Boolean(data.configured) };
  } catch (err) {
    return {
      ok: false,
      configured: false,
      error: err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.',
    };
  }
}

export async function syncSaveDocument(payload: {
  id?: string;
  template_id?: string;
  title: string;
  status?: string;
  version_number?: number;
  payload: Record<string, unknown>;
}): Promise<{ configured: boolean; item?: SyncedDocument } | null> {
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch('/api/documents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return (await res.json()) as { configured: boolean; item?: SyncedDocument };
  } catch {
    return null;
  }
}

export async function syncDeleteDocument(id: string): Promise<boolean> {
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch(`/api/documents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncPatchUser(
  userId: string,
  patch: { role?: 'admin' | 'editor' | 'viewer'; status?: 'active' | 'locked'; department?: string }
): Promise<{ ok: boolean; configured: boolean; error?: string }> {
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(patch),
    });
    const data = (await res.json().catch(() => ({}))) as { configured?: boolean; error?: string };
    if (!res.ok) {
      return { ok: false, configured: Boolean(data.configured), error: data.error || `HTTP ${res.status}` };
    }
    return { ok: true, configured: Boolean(data.configured) };
  } catch (err) {
    return { ok: false, configured: false, error: err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.' };
  }
}

export async function syncDeleteUser(
  userId: string
): Promise<{ ok: boolean; configured: boolean; error?: string }> {
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    const data = (await res.json().catch(() => ({}))) as { configured?: boolean; error?: string };
    if (!res.ok) {
      return { ok: false, configured: Boolean(data.configured), error: data.error || `HTTP ${res.status}` };
    }
    return { ok: true, configured: Boolean(data.configured) };
  } catch (err) {
    return { ok: false, configured: false, error: err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.' };
  }
}
