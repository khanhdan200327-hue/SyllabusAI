-- SyllabusAI — Supabase PostgreSQL + Storage Schema
-- Chạy toàn bộ file này trong Supabase SQL Editor để khởi tạo 5 bảng đồng bộ & bucket lưu ảnh hướng dẫn.

-- 1. Bảng người dùng & phân quyền
CREATE TABLE IF NOT EXISTS public.app_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('admin', 'editor', 'viewer')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'locked')),
  department TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_users_email ON public.app_users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_app_users_role_status ON public.app_users (role, status);

-- 2. Bảng biểu mẫu tự tạo dùng chung
CREATE TABLE IF NOT EXISTS public.custom_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  domain TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT NOT NULL DEFAULT '',
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_custom_templates_updated ON public.custom_templates (updated_at DESC);

-- 3. Bảng ảnh hướng dẫn (URL trỏ tới bucket Storage công khai đọc guide-assets)
CREATE TABLE IF NOT EXISTS public.guide_images (
  guide_key TEXT PRIMARY KEY,
  public_url TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT 'image/png',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Bảng hồ sơ / tài liệu đã lưu
CREATE TABLE IF NOT EXISTS public.saved_documents (
  id TEXT PRIMARY KEY,
  template_id TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  version_number INTEGER NOT NULL DEFAULT 1,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT NOT NULL DEFAULT '',
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saved_documents_updated ON public.saved_documents (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_saved_documents_template ON public.saved_documents (template_id);

-- 5. Bảng nhật ký kiểm toán hệ thống (chỉ thêm mới)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  entity_name TEXT NOT NULL DEFAULT '',
  actor_id TEXT NOT NULL DEFAULT '',
  actor_email TEXT NOT NULL DEFAULT '',
  actor_name TEXT NOT NULL DEFAULT '',
  actor_role TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs (created_at DESC);

-- Bật Row Level Security (RLS) trên tất cả bảng.
-- Mọi truy vấn ghi/đọc đi qua backend server.ts bằng SUPABASE_SERVICE_ROLE_KEY (không lộ key xuống trình duyệt).
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guide_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Khởi tạo Storage bucket công khai đọc cho ảnh hướng dẫn (tối đa 10 MB, chỉ .png/.jpg/.webp)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'guide-assets',
  'guide-assets',
  true,
  10485760,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Policy cho phép đọc công khai ảnh trong bucket guide-assets
DROP POLICY IF EXISTS "Public read guide-assets" ON storage.objects;
CREATE POLICY "Public read guide-assets"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'guide-assets');
