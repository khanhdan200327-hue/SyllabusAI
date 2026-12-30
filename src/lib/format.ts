import type {
  DocumentStatus,
  SectionFillStatus,
  TemplateStatus,
  UserRole,
  UserStatus,
} from '../types.ts';

/**
 * Chuyển đổi Firestore Timestamp / Date / string sang chuỗi DD/MM/YYYY HH:mm:ss theo múi giờ người dùng.
 */
export function formatDateTime(value: unknown): string {
  if (!value) return '—';
  let date: Date | null = null;
  if (typeof value === 'object' && value !== null) {
    const obj = value as { toDate?: () => Date; seconds?: number; _seconds?: number };
    if (typeof obj.toDate === 'function') {
      try {
        date = obj.toDate();
      } catch {
        date = null;
      }
    } else if (typeof obj.seconds === 'number') {
      date = new Date(obj.seconds * 1000);
    } else if (typeof obj._seconds === 'number') {
      date = new Date(obj._seconds * 1000);
    } else if (value instanceof Date) {
      date = value;
    }
  } else if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) date = d;
  }

  if (!date || Number.isNaN(date.getTime())) return '—';

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Quản trị viên',
  editor: 'Biên tập viên',
  viewer: 'Người xem',
};

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  active: 'Đang hoạt động',
  locked: 'Đã khóa',
};

export const TEMPLATE_STATUS_LABELS: Record<TemplateStatus, string> = {
  draft: 'Bản nháp',
  active: 'Đang áp dụng',
  archived: 'Đã lưu trữ',
};

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  draft: 'Bản nháp AI',
  review: 'Đang kiểm duyệt',
  approved: 'Đã phê duyệt',
  archived: 'Đã lưu trữ',
};

export const SECTION_STATUS_LABELS: Record<SectionFillStatus, string> = {
  filled: 'Đã điền từ nguồn',
  missing: 'Cần bổ sung dữ liệu',
  edited: 'Đã chỉnh sửa',
};

export const SOURCE_ACTION_LABELS: Record<string, string> = {
  ai_autofill: 'AI điền tự động',
  manual_save: 'Lưu chỉnh sửa thủ công',
  ai_rewrite: 'AI viết lại mục',
  rollback: 'Khôi phục phiên bản',
  status_change: 'Cập nhật trạng thái',
};

export function normalizeCitation(raw: {
  sentence?: string;
  source_excerpt?: string;
  source_location?: string;
  source_label?: string;
  location?: string;
  quote?: string;
}): {
  sentence: string;
  excerpt: string;
  location: string;
  sourceLabel: string;
} {
  return {
    sentence: (raw.sentence || '').trim(),
    excerpt: (raw.source_excerpt || raw.quote || '').trim(),
    location: (raw.source_location || raw.location || 'Nguồn').trim(),
    sourceLabel: (raw.source_label || '').trim(),
  };
}

export function formatDurationHours(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return 'Chưa có dữ liệu';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} phút`;
  if (hours < 48) return `${hours.toFixed(1).replace(/\.0$/, '')} giờ`;
  const days = Math.floor(hours / 24);
  const remHours = Math.round(hours % 24);
  return remHours > 0 ? `${days} ngày ${remHours} giờ` : `${days} ngày`;
}

export function createSafeId(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function extractFriendlyError(err: unknown): string {
  if (!(err instanceof Error)) return 'Đã xảy ra lỗi không xác định.';
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    if (parsed.error && parsed.error.includes('Missing or insufficient permissions')) {
      return 'Bạn không có quyền thực hiện thao tác này hoặc phiên đã hết hạn.';
    }
    return parsed.error || err.message;
  } catch {
    return err.message;
  }
}
