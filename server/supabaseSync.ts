import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import type { AuthenticatedRequest } from './middleware/auth.ts';

export const GUIDE_BUCKET_NAME = 'guide-assets';
export const MAX_GUIDE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const BOOTSTRAP_ADMIN_EMAIL = (
  process.env.BOOTSTRAP_ADMIN_EMAIL || 'yunkimseo0@gmail.com'
)
  .trim()
  .toLowerCase();

const SAFE_ID_RE = /^[a-zA-Z0-9._:-]{1,160}$/;
const SAFE_GUIDE_KEY_RE = /^[a-zA-Z0-9_-]{1,120}$/;

function getSupabaseConfig(): { url: string; serviceKey: string } | null {
  const rawUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!rawUrl || !serviceKey) return null;
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.protocol !== 'https:' &&
      !(parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'))
    ) {
      return null;
    }
    return { url: rawUrl, serviceKey };
  } catch {
    return null;
  }
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

function buildHeaders(serviceKey: string, extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function pgFetch<T>(
  pathWithQuery: string,
  init: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return { ok: false, status: 503, data: null, error: 'SUPABASE_NOT_CONFIGURED' };
  }
  const url = `${cfg.url}/rest/v1/${pathWithQuery}`;
  const res = await fetch(url, {
    ...init,
    headers: buildHeaders(cfg.serviceKey, (init.headers as Record<string, string>) || {}),
  });
  const text = await res.text();
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      data: null,
      error: text.slice(0, 300) || `HTTP ${res.status}`,
    };
  }
  if (!text) return { ok: true, status: res.status, data: null };
  try {
    return { ok: true, status: res.status, data: JSON.parse(text) as T };
  } catch {
    return { ok: true, status: res.status, data: null };
  }
}

export interface AppUserRow {
  id: string;
  email: string;
  display_name: string;
  role: 'admin' | 'editor' | 'viewer';
  status: 'active' | 'locked';
  department: string;
  created_at?: string;
  updated_at?: string;
}

export interface GuideImageRow {
  guide_key: string;
  public_url: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  updated_by?: string;
  updated_at?: string;
}

export interface CustomTemplateRow {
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

export interface SavedDocumentRow {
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

export interface AuditLogRow {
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

async function resolveCallerProfile(decoded: DecodedIdToken): Promise<{
  uid: string;
  email: string;
  name: string;
  role: 'admin' | 'editor' | 'viewer';
  status: 'active' | 'locked';
}> {
  const email = (decoded.email || '').trim().toLowerCase();
  const uid = decoded.uid;
  const fallbackName = (decoded.name || email.split('@')[0] || 'Người dùng').slice(0, 120);

  if (isSupabaseConfigured()) {
    const byId = await pgFetch<AppUserRow[]>(
      `app_users?id=eq.${encodeURIComponent(uid)}&select=*&limit=1`
    );
    if (byId.ok && byId.data && byId.data[0]) {
      const row = byId.data[0];
      return {
        uid,
        email: row.email || email,
        name: row.display_name || fallbackName,
        role: row.role,
        status: row.status,
      };
    }
    if (email) {
      const byEmail = await pgFetch<AppUserRow[]>(
        `app_users?email=eq.${encodeURIComponent(email)}&select=*&limit=1`
      );
      if (byEmail.ok && byEmail.data && byEmail.data[0]) {
        const row = byEmail.data[0];
        return {
          uid,
          email: row.email || email,
          name: row.display_name || fallbackName,
          role: row.role,
          status: row.status,
        };
      }
    }
  }

  // Fallback check against Firebase Firestore user role doc if Admin SDK app is initialized
  if (getApps().length > 0) {
    try {
      const snap = await getFirestore(getApps()[0]).doc(`users/${uid}`).get();
      if (snap.exists) {
        const data = snap.data() as { role?: string; status?: string; displayName?: string };
        const role =
          data.role === 'admin' || data.role === 'editor' || data.role === 'viewer'
            ? data.role
            : 'editor';
        const status = data.status === 'locked' ? 'locked' : 'active';
        return {
          uid,
          email,
          name: data.displayName || fallbackName,
          role,
          status,
        };
      }
    } catch {
      // Ignore if Firestore IAM is unavailable in preview environment
    }
  }

  const isBootstrapAdmin = Boolean(email && email === BOOTSTRAP_ADMIN_EMAIL);
  return {
    uid,
    email,
    name: fallbackName,
    role: isBootstrapAdmin ? 'admin' : 'editor',
    status: 'active',
  };
}

async function ensureCallerInSupabase(caller: {
  uid: string;
  email: string;
  name: string;
  role: 'admin' | 'editor' | 'viewer';
  status: 'active' | 'locked';
}): Promise<void> {
  if (!isSupabaseConfigured() || !caller.email) return;
  await pgFetch('app_users?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify({
      id: caller.uid,
      email: caller.email.toLowerCase(),
      display_name: caller.name,
      role: caller.role,
      status: caller.status,
      department: caller.role === 'admin' ? 'Ban Quản trị Hệ thống' : 'Phòng Nghiệp vụ',
    }),
  });
}

async function appendAuditLog(entry: {
  action: string;
  entity_type: string;
  entity_id: string;
  entity_name: string;
  actor_id: string;
  actor_email: string;
  actor_name: string;
  actor_role: string;
  details: string;
}): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const id = `log_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  await pgFetch('audit_logs', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({
      id,
      action: entry.action.slice(0, 80),
      entity_type: entry.entity_type.slice(0, 50),
      entity_id: entry.entity_id.slice(0, 160),
      entity_name: entry.entity_name.slice(0, 200),
      actor_id: entry.actor_id.slice(0, 160),
      actor_email: entry.actor_email.slice(0, 200),
      actor_name: entry.actor_name.slice(0, 120),
      actor_role: entry.actor_role.slice(0, 32),
      details: entry.details.slice(0, 1000),
    }),
  });
}

function sniffImageMime(buf: Buffer): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (buf.length < 12) return null;
  // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG magic bytes: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // WEBP magic bytes: RIFF....WEBP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function mimeToExt(mime: 'image/png' | 'image/jpeg' | 'image/webp'): string {
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/webp') return 'webp';
  return 'png';
}

function parseDataUrlImage(dataUrl: string): { buffer: Buffer; mime: 'image/png' | 'image/jpeg' | 'image/webp' } | null {
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const rawBuf = Buffer.from(match[2], 'base64');
  if (rawBuf.length === 0 || rawBuf.length > MAX_GUIDE_UPLOAD_BYTES) return null;
  const sniffed = sniffImageMime(rawBuf);
  if (!sniffed) return null;
  return { buffer: rawBuf, mime: sniffed };
}

function sendLocalFallback(res: Response, extra: Record<string, unknown> = {}): void {
  res.json({
    configured: false,
    mode: 'local_fallback',
    message: 'Chưa cấu hình SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY — đang dùng chế độ lưu cục bộ trên trình duyệt.',
    ...extra,
  });
}

// ---------------------------------------------------------------------------
// Express Route Handlers (mounted in server.ts BEFORE SPA fallback *)
// ---------------------------------------------------------------------------

export async function handleSyncBootstrap(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!isSupabaseConfigured()) {
    sendLocalFallback(res, {
      custom_templates: [],
      guide_images: [],
      saved_documents: [],
      app_users: [],
      audit_logs: [],
      isAdmin: false,
    });
    return;
  }

  try {
    const caller = req.user ? await resolveCallerProfile(req.user) : null;
    if (caller) {
      await ensureCallerInSupabase(caller);
    }
    const isAdmin = caller?.role === 'admin' && caller?.status === 'active';

    const [tplRes, guideRes, docRes] = await Promise.all([
      pgFetch<CustomTemplateRow[]>('custom_templates?select=*&order=updated_at.desc&limit=500'),
      pgFetch<GuideImageRow[]>('guide_images?select=*&order=updated_at.desc&limit=200'),
      pgFetch<SavedDocumentRow[]>('saved_documents?select=*&order=updated_at.desc&limit=500'),
    ]);

    let appUsers: AppUserRow[] = [];
    let auditLogs: AuditLogRow[] = [];
    if (isAdmin) {
      const [uRes, aRes] = await Promise.all([
        pgFetch<AppUserRow[]>('app_users?select=*&order=created_at.desc&limit=500'),
        pgFetch<AuditLogRow[]>('audit_logs?select=*&order=created_at.desc&limit=300'),
      ]);
      if (uRes.ok && uRes.data) appUsers = uRes.data;
      if (aRes.ok && aRes.data) auditLogs = aRes.data;
    }

    res.json({
      configured: true,
      mode: 'supabase',
      isAdmin,
      custom_templates: tplRes.ok && tplRes.data ? tplRes.data : [],
      guide_images: guideRes.ok && guideRes.data ? guideRes.data : [],
      saved_documents: docRes.ok && docRes.data ? docRes.data : [],
      ...(isAdmin ? { app_users: appUsers, audit_logs: auditLogs } : {}),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Không thể đồng bộ dữ liệu từ Supabase.',
    });
  }
}

export async function handleUpsertTemplate(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Vui lòng đăng nhập để lưu biểu mẫu dùng chung.' });
    return;
  }
  const caller = await resolveCallerProfile(req.user);
  if (caller.status === 'locked') {
    res.status(403).json({ error: 'Tài khoản đã bị khóa.' });
    return;
  }
  if (caller.role === 'viewer') {
    res.status(403).json({ error: 'Tài khoản chỉ xem không có quyền tạo/sửa biểu mẫu.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const id = typeof body.id === 'string' && SAFE_ID_RE.test(body.id)
    ? body.id
    : `tpl_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 200) : '';
  if (!name) {
    res.status(400).json({ error: 'Tên biểu mẫu không được để trống.' });
    return;
  }
  const domain = typeof body.domain === 'string' ? body.domain.trim().slice(0, 120) : '';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 1000) : '';
  const payload = body.payload && typeof body.payload === 'object' ? body.payload : body;

  if (!isSupabaseConfigured()) {
    sendLocalFallback(res, { id, name, domain, description });
    return;
  }

  const row = {
    id,
    name,
    domain,
    description,
    payload,
    created_by: caller.uid,
    created_by_name: caller.name,
    updated_at: new Date().toISOString(),
  };

  const result = await pgFetch<CustomTemplateRow[]>('custom_templates?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify(row),
  });

  if (!result.ok) {
    res.status(502).json({ error: 'Không thể lưu biểu mẫu lên Supabase.' });
    return;
  }

  await appendAuditLog({
    action: 'upsert_template',
    entity_type: 'custom_template',
    entity_id: id,
    entity_name: name,
    actor_id: caller.uid,
    actor_email: caller.email,
    actor_name: caller.name,
    actor_role: caller.role,
    details: `Lưu biểu mẫu dùng chung: ${name}`,
  });

  res.json({ configured: true, mode: 'supabase', item: result.data?.[0] || row });
}

export async function handleDeleteTemplate(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Vui lòng đăng nhập.' });
    return;
  }
  const caller = await resolveCallerProfile(req.user);
  if (caller.status === 'locked' || caller.role === 'viewer') {
    res.status(403).json({ error: 'Không có quyền xóa biểu mẫu dùng chung.' });
    return;
  }
  const id = String(req.params.id || '');
  if (!SAFE_ID_RE.test(id)) {
    res.status(400).json({ error: 'Mã biểu mẫu không hợp lệ.' });
    return;
  }
  if (!isSupabaseConfigured()) {
    sendLocalFallback(res, { deletedId: id });
    return;
  }

  const delRes = await pgFetch(`custom_templates?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
  });
  if (!delRes.ok) {
    res.status(502).json({ error: 'Không thể xóa biểu mẫu trên Supabase.' });
    return;
  }

  await appendAuditLog({
    action: 'delete_template',
    entity_type: 'custom_template',
    entity_id: id,
    entity_name: id,
    actor_id: caller.uid,
    actor_email: caller.email,
    actor_name: caller.name,
    actor_role: caller.role,
    details: `Xóa biểu mẫu dùng chung (${id})`,
  });

  res.json({ configured: true, mode: 'supabase', deletedId: id });
}

export async function handlePutGuideImage(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Vui lòng đăng nhập với vai trò Quản trị viên.' });
    return;
  }
  const caller = await resolveCallerProfile(req.user);
  if (caller.status === 'locked' || caller.role !== 'admin') {
    res.status(403).json({ error: 'Chỉ Quản trị viên mới được phép thay đổi ảnh hướng dẫn.' });
    return;
  }

  const guideKey = String(req.params.guideKey || '');
  if (!SAFE_GUIDE_KEY_RE.test(guideKey)) {
    res.status(400).json({ error: 'Khóa ảnh hướng dẫn không hợp lệ.' });
    return;
  }

  if (!isSupabaseConfigured()) {
    sendLocalFallback(res, { guide_key: guideKey });
    return;
  }

  const cfg = getSupabaseConfig()!;
  let fileBuffer: Buffer | null = null;
  let detectedMime: 'image/png' | 'image/jpeg' | 'image/webp' | null = null;
  let originalName = `${guideKey}.png`;

  const reqWithFile = req as Request & { file?: Express.Multer.File };
  if (reqWithFile.file && reqWithFile.file.buffer) {
    if (reqWithFile.file.size > MAX_GUIDE_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Kích thước ảnh vượt quá tối đa 10 MB.' });
      return;
    }
    detectedMime = sniffImageMime(reqWithFile.file.buffer);
    fileBuffer = reqWithFile.file.buffer;
    originalName = (reqWithFile.file.originalname || originalName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  } else if (typeof req.body?.dataUrl === 'string') {
    const parsed = parseDataUrlImage(req.body.dataUrl);
    if (!parsed) {
      res.status(400).json({ error: 'Ảnh không hợp lệ (chỉ hỗ trợ .png, .jpg, .webp tối đa 10 MB).' });
      return;
    }
    fileBuffer = parsed.buffer;
    detectedMime = parsed.mime;
    if (typeof req.body?.fileName === 'string' && req.body.fileName.trim()) {
      originalName = req.body.fileName.trim().replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    }
  }

  if (!fileBuffer || !detectedMime) {
    res.status(400).json({ error: 'Chỉ hỗ trợ tệp ảnh hợp lệ định dạng .png, .jpg hoặc .webp (tối đa 10 MB).' });
    return;
  }

  const ext = mimeToExt(detectedMime);
  const storagePath = `guides/${guideKey}_${Date.now()}.${ext}`;
  const uploadUrl = `${cfg.url}/storage/v1/object/${GUIDE_BUCKET_NAME}/${storagePath}`;
  const uploadRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`,
      'Content-Type': detectedMime,
      'x-upsert': 'true',
    },
    body: new Uint8Array(fileBuffer),
  });

  if (!uploadRes.ok) {
    res.status(502).json({ error: 'Không thể tải ảnh hướng dẫn lên Supabase Storage.' });
    return;
  }

  const publicUrl = `${cfg.url}/storage/v1/object/public/${GUIDE_BUCKET_NAME}/${storagePath}`;
  const row: GuideImageRow = {
    guide_key: guideKey,
    public_url: publicUrl,
    storage_path: storagePath,
    file_name: originalName,
    mime_type: detectedMime,
    size_bytes: fileBuffer.length,
    updated_by: caller.email || caller.uid,
    updated_at: new Date().toISOString(),
  };

  const dbRes = await pgFetch<GuideImageRow[]>('guide_images?on_conflict=guide_key', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify(row),
  });

  if (!dbRes.ok) {
    res.status(502).json({ error: 'Đã tải ảnh nhưng không thể cập nhật bảng guide_images.' });
    return;
  }

  await appendAuditLog({
    action: 'update_guide_image',
    entity_type: 'guide_image',
    entity_id: guideKey,
    entity_name: originalName,
    actor_id: caller.uid,
    actor_email: caller.email,
    actor_name: caller.name,
    actor_role: caller.role,
    details: `Cập nhật ảnh hướng dẫn: ${guideKey} (${originalName})`,
  });

  res.json({ configured: true, mode: 'supabase', item: dbRes.data?.[0] || row });
}

export async function handleDeleteGuideImage(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Vui lòng đăng nhập với vai trò Quản trị viên.' });
    return;
  }
  const caller = await resolveCallerProfile(req.user);
  if (caller.status === 'locked' || caller.role !== 'admin') {
    res.status(403).json({ error: 'Chỉ Quản trị viên mới được phép xóa ảnh hướng dẫn.' });
    return;
  }

  const guideKey = String(req.params.guideKey || '');
  if (!SAFE_GUIDE_KEY_RE.test(guideKey)) {
    res.status(400).json({ error: 'Khóa ảnh hướng dẫn không hợp lệ.' });
    return;
  }

  if (!isSupabaseConfigured()) {
    sendLocalFallback(res, { deletedKey: guideKey });
    return;
  }

  const existing = await pgFetch<GuideImageRow[]>(
    `guide_images?guide_key=eq.${encodeURIComponent(guideKey)}&select=storage_path&limit=1`
  );
  const cfg = getSupabaseConfig()!;
  const storagePath = existing.data?.[0]?.storage_path;
  if (storagePath && !storagePath.includes('..')) {
    await fetch(`${cfg.url}/storage/v1/object/${GUIDE_BUCKET_NAME}/${storagePath}`, {
      method: 'DELETE',
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
      },
    }).catch(() => undefined);
  }

  await pgFetch(`guide_images?guide_key=eq.${encodeURIComponent(guideKey)}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
  });

  await appendAuditLog({
    action: 'delete_guide_image',
    entity_type: 'guide_image',
    entity_id: guideKey,
    entity_name: guideKey,
    actor_id: caller.uid,
    actor_email: caller.email,
    actor_name: caller.name,
    actor_role: caller.role,
    details: `Khôi phục sơ đồ hướng dẫn mặc định: ${guideKey}`,
  });

  res.json({ configured: true, mode: 'supabase', deletedKey: guideKey });
}

export async function handleSaveDocument(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Vui lòng đăng nhập để lưu hồ sơ.' });
    return;
  }
  const caller = await resolveCallerProfile(req.user);
  if (caller.status === 'locked' || caller.role === 'viewer') {
    res.status(403).json({ error: 'Không có quyền lưu hoặc sửa hồ sơ.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const id =
    typeof body.id === 'string' && SAFE_ID_RE.test(body.id)
      ? body.id
      : `doc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 220) : 'Hồ sơ chưa đặt tên';
  const templateId = typeof body.template_id === 'string' ? body.template_id.trim().slice(0, 120) : '';
  const status = typeof body.status === 'string' ? body.status.trim().slice(0, 40) : 'draft';
  const versionNumber = Number.isFinite(Number(body.version_number))
    ? Math.max(1, Math.round(Number(body.version_number)))
    : 1;
  const payload = body.payload && typeof body.payload === 'object' ? body.payload : {};

  if (!isSupabaseConfigured()) {
    sendLocalFallback(res, { id, title, template_id: templateId, status, version_number: versionNumber });
    return;
  }

  const row = {
    id,
    template_id: templateId,
    title,
    status,
    version_number: versionNumber,
    payload,
    created_by: caller.uid,
    created_by_name: caller.name,
    updated_at: new Date().toISOString(),
  };

  const result = await pgFetch<SavedDocumentRow[]>('saved_documents?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify(row),
  });

  if (!result.ok) {
    res.status(502).json({ error: 'Không thể lưu hồ sơ lên Supabase.' });
    return;
  }

  await appendAuditLog({
    action: 'save_document',
    entity_type: 'saved_document',
    entity_id: id,
    entity_name: title,
    actor_id: caller.uid,
    actor_email: caller.email,
    actor_name: caller.name,
    actor_role: caller.role,
    details: `Lưu hồ sơ "${title}" (phiên bản ${versionNumber})`,
  });

  res.json({ configured: true, mode: 'supabase', item: result.data?.[0] || row });
}

export async function handleDeleteDocument(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Vui lòng đăng nhập.' });
    return;
  }
  const caller = await resolveCallerProfile(req.user);
  if (caller.status === 'locked' || caller.role === 'viewer') {
    res.status(403).json({ error: 'Không có quyền xóa hồ sơ.' });
    return;
  }

  const id = String(req.params.id || '');
  if (!SAFE_ID_RE.test(id)) {
    res.status(400).json({ error: 'Mã hồ sơ không hợp lệ.' });
    return;
  }
  if (!isSupabaseConfigured()) {
    sendLocalFallback(res, { deletedId: id });
    return;
  }

  const delRes = await pgFetch(`saved_documents?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
  });
  if (!delRes.ok) {
    res.status(502).json({ error: 'Không thể xóa hồ sơ trên Supabase.' });
    return;
  }

  await appendAuditLog({
    action: 'delete_document',
    entity_type: 'saved_document',
    entity_id: id,
    entity_name: id,
    actor_id: caller.uid,
    actor_email: caller.email,
    actor_name: caller.name,
    actor_role: caller.role,
    details: `Xóa hồ sơ đã lưu (${id})`,
  });

  res.json({ configured: true, mode: 'supabase', deletedId: id });
}

export async function handlePatchUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Vui lòng đăng nhập.' });
    return;
  }
  const caller = await resolveCallerProfile(req.user);
  if (caller.status === 'locked' || caller.role !== 'admin') {
    res.status(403).json({ error: 'Chỉ Quản trị viên mới được phép thay đổi thông tin tài khoản.' });
    return;
  }

  const targetId = String(req.params.id || '');
  if (!SAFE_ID_RE.test(targetId)) {
    res.status(400).json({ error: 'Mã người dùng không hợp lệ.' });
    return;
  }

  if (!isSupabaseConfigured()) {
    sendLocalFallback(res, { id: targetId });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const targetRes = await pgFetch<AppUserRow[]>(
    `app_users?id=eq.${encodeURIComponent(targetId)}&select=*&limit=1`
  );
  const target = targetRes.data?.[0];
  if (!target) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    return;
  }

  const nextRole =
    body.role === 'admin' || body.role === 'editor' || body.role === 'viewer'
      ? body.role
      : target.role;
  const nextStatus =
    body.status === 'active' || body.status === 'locked' ? body.status : target.status;
  const nextDepartment =
    typeof body.department === 'string' ? body.department.trim().slice(0, 120) : target.department;

  // Block self-lock and self-demotion
  if (targetId === caller.uid || target.email.toLowerCase() === caller.email.toLowerCase()) {
    if (nextStatus === 'locked') {
      res.status(400).json({ error: 'Không thể tự khóa tài khoản của chính mình.' });
      return;
    }
    if (nextRole !== 'admin') {
      res.status(400).json({ error: 'Không thể tự hạ quyền Quản trị viên của chính mình.' });
      return;
    }
  }

  // Block demoting or locking the last active admin
  if (target.role === 'admin' && (nextRole !== 'admin' || nextStatus === 'locked')) {
    const activeAdminsRes = await pgFetch<AppUserRow[]>(
      'app_users?role=eq.admin&status=eq.active&select=id'
    );
    const activeAdmins = activeAdminsRes.data || [];
    if (activeAdmins.length <= 1 && activeAdmins.some((a) => a.id === targetId)) {
      res.status(400).json({ error: 'Không thể khóa hoặc hạ quyền Quản trị viên cuối cùng của hệ thống.' });
      return;
    }
  }

  const patchRes = await pgFetch<AppUserRow[]>(
    `app_users?id=eq.${encodeURIComponent(targetId)}`,
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        role: nextRole,
        status: nextStatus,
        department: nextDepartment,
        updated_at: new Date().toISOString(),
      }),
    }
  );
  if (!patchRes.ok) {
    res.status(502).json({ error: 'Không thể cập nhật tài khoản trên Supabase.' });
    return;
  }

  await appendAuditLog({
    action: 'update_user',
    entity_type: 'app_user',
    entity_id: targetId,
    entity_name: target.email,
    actor_id: caller.uid,
    actor_email: caller.email,
    actor_name: caller.name,
    actor_role: caller.role,
    details: `Cập nhật ${target.email}: vai trò=${nextRole}, trạng thái=${nextStatus}, phòng ban=${nextDepartment}`,
  });

  res.json({ configured: true, mode: 'supabase', item: patchRes.data?.[0] || null });
}

export async function handleDeleteUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Vui lòng đăng nhập.' });
    return;
  }
  const caller = await resolveCallerProfile(req.user);
  if (caller.status === 'locked' || caller.role !== 'admin') {
    res.status(403).json({ error: 'Chỉ Quản trị viên mới được phép xóa tài khoản.' });
    return;
  }

  const targetId = String(req.params.id || '');
  if (!SAFE_ID_RE.test(targetId)) {
    res.status(400).json({ error: 'Mã người dùng không hợp lệ.' });
    return;
  }

  if (!isSupabaseConfigured()) {
    sendLocalFallback(res, { deletedId: targetId });
    return;
  }

  const targetRes = await pgFetch<AppUserRow[]>(
    `app_users?id=eq.${encodeURIComponent(targetId)}&select=*&limit=1`
  );
  const target = targetRes.data?.[0];
  if (!target) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    return;
  }

  if (targetId === caller.uid || target.email.toLowerCase() === caller.email.toLowerCase()) {
    res.status(400).json({ error: 'Không thể tự xóa tài khoản của chính mình.' });
    return;
  }

  if (target.role === 'admin') {
    const adminsRes = await pgFetch<AppUserRow[]>('app_users?role=eq.admin&select=id');
    const admins = adminsRes.data || [];
    if (admins.length <= 1) {
      res.status(400).json({ error: 'Không thể xóa Quản trị viên cuối cùng của hệ thống.' });
      return;
    }
  }

  const delRes = await pgFetch(`app_users?id=eq.${encodeURIComponent(targetId)}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
  });
  if (!delRes.ok) {
    res.status(502).json({ error: 'Không thể xóa tài khoản trên Supabase.' });
    return;
  }

  await appendAuditLog({
    action: 'delete_user',
    entity_type: 'app_user',
    entity_id: targetId,
    entity_name: target.email,
    actor_id: caller.uid,
    actor_email: caller.email,
    actor_name: caller.name,
    actor_role: caller.role,
    details: `Xóa tài khoản ${target.email}`,
  });

  res.json({ configured: true, mode: 'supabase', deletedId: targetId });
}
