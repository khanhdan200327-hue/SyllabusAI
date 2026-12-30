import { RefreshCw, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  DOCUMENT_STATUS_LABELS,
  extractFriendlyError,
  formatDateTime,
  ROLE_LABELS,
} from '../lib/format.ts';
import { listAuditLogs } from '../services/repository.ts';
import type { AuditLogRecord, DocumentRecord, UserProfile } from '../types.ts';

interface AuditPageProps {
  user: UserProfile;
  documents: DocumentRecord[];
  onOpenDocument: (doc: DocumentRecord) => void;
}

type EventCategory = 'all' | 'content' | 'approval' | 'config';

const ACTION_LABELS: Record<string, string> = {
  LOGIN_REGISTER: 'Khởi tạo tài khoản',
  USER_ROLE_UPDATED: 'Thay đổi vai trò',
  USER_STATUS_UPDATED: 'Khóa / mở tài khoản',
  TEMPLATE_CREATED: 'Tạo biểu mẫu mới',
  TEMPLATE_UPDATED: 'Cập nhật biểu mẫu',
  TEMPLATE_STATUS_CHANGED: 'Đổi trạng thái biểu mẫu',
  TEMPLATE_SECTION_ADDED: 'Thêm mục cố định',
  TEMPLATE_SECTION_UPDATED: 'Sửa mục cố định',
  TEMPLATE_SECTION_DELETED: 'Xóa mục cố định',
  LLM_AUTOFILL: 'AI điền tự động',
  LLM_REWRITE_SECTION: 'AI viết lại mục',
  SECTION_MANUAL_SAVE: 'Lưu chỉnh sửa mục',
  DOCUMENT_APPROVED: 'Phê duyệt đề cương',
  DOCUMENT_STATUS_UPDATED: 'Đổi trạng thái đề cương',
  DOCUMENT_ROLLBACK: 'Khôi phục phiên bản',
  DOCUMENT_EXPORTED: 'Xuất file .docx / .pdf',
  DOCUMENT_DELETED: 'Xóa đề cương',
  LLM_CONFIG_UPDATED: 'Cập nhật cấu hình AI',
  SYSTEM_SEED_DEFAULTS: 'Khôi phục dữ liệu mẫu',
};

function classifyAction(action: string): Exclude<EventCategory, 'all'> {
  if (
    action === 'LLM_AUTOFILL' ||
    action === 'LLM_REWRITE_SECTION' ||
    action === 'SECTION_MANUAL_SAVE' ||
    action === 'DOCUMENT_ROLLBACK' ||
    action === 'DOCUMENT_EXPORTED'
  ) {
    return 'content';
  }
  if (
    action === 'DOCUMENT_APPROVED' ||
    action === 'DOCUMENT_STATUS_UPDATED' ||
    action === 'DOCUMENT_DELETED'
  ) {
    return 'approval';
  }
  return 'config';
}

const CATEGORY_TABS: Array<{ id: EventCategory; label: string }> = [
  { id: 'all', label: 'Tất cả sự kiện' },
  { id: 'content', label: 'Phiên bản nội dung' },
  { id: 'approval', label: 'Phê duyệt' },
  { id: 'config', label: 'Thay đổi cấu hình' },
];

export function AuditPage({ user, documents, onOpenDocument }: AuditPageProps) {
  const isAdmin = user.role === 'admin';
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<EventCategory>('all');

  const fetchLogs = async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const rows = await listAuditLogs(120);
      setLogs(rows);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchLogs();
  }, [isAdmin]);

  const sortedDocs = [...documents].slice(0, 12);
  const filteredDocs = sortedDocs.filter((d) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      d.title.toLowerCase().includes(q) ||
      (d.docCode || '').toLowerCase().includes(q) ||
      (d.updatedByName || '').toLowerCase().includes(q)
    );
  });

  const filteredLogs = logs.filter((l) => {
    if (categoryFilter !== 'all' && classifyAction(l.action) !== categoryFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (l.actorEmail || '').toLowerCase().includes(q) ||
      (l.actorName || '').toLowerCase().includes(q) ||
      (l.entityName || '').toLowerCase().includes(q) ||
      (l.details || '').toLowerCase().includes(q) ||
      (l.modelName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="df-glass flex flex-wrap items-end justify-between gap-4 rounded-2xl border p-5 sm:p-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Lịch sử Phiên bản &amp; Nhật ký hoạt động
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Theo dõi dòng thời gian cập nhật đề cương và lọc nhanh sự kiện theo nhóm: phiên bản nội dung, phê duyệt và thay đổi cấu hình.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => void fetchLogs()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/15 bg-white/75 px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-white dark:border-white/20 dark:bg-white/10 dark:text-white dark:hover:bg-white/18 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        )}
      </div>

      {/* Shared filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm đề cương, người thực hiện, chi tiết..."
            className="df-glass-soft w-full rounded-xl border pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#0F9D81] focus:outline-none dark:text-white dark:placeholder:text-slate-400"
          />
        </div>

        <div className="df-glass-soft flex flex-wrap items-center gap-1 rounded-xl border p-1">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                categoryFilter === tab.id
                  ? 'bg-[#0F9D81] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-900/6 dark:text-slate-200 dark:hover:bg-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Merged Document Update Timeline */}
      {(categoryFilter === 'all' || categoryFilter === 'content' || categoryFilter === 'approval') && (
        <div className="df-glass overflow-x-auto rounded-2xl border">
          <div className="flex items-center justify-between border-b border-slate-900/10 px-5 py-3.5 dark:border-white/12">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Dòng thời gian cập nhật đề cương ({filteredDocs.length})
            </h2>
            <span className="text-xs text-slate-600 dark:text-slate-300">
              Bấm vào dòng để mở đúng đề cương
            </span>
          </div>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-900/10 bg-white/35 text-xs font-medium text-slate-700 dark:border-white/12 dark:bg-slate-950/35 dark:text-slate-300">
                <th className="px-5 py-2.5">Mã &amp; Đề cương</th>
                <th className="px-4 py-2.5">Phiên bản</th>
                <th className="px-4 py-2.5">Trạng thái</th>
                <th className="px-4 py-2.5">Người cập nhật</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Thời gian cập nhật</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/8 dark:divide-white/10">
              {filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-sm text-slate-600 dark:text-slate-300">
                    Chưa có đề cương phù hợp.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => (
                  <tr
                    key={doc.id}
                    onClick={() => onOpenDocument(doc)}
                    className="cursor-pointer transition-colors hover:bg-slate-900/5 dark:hover:bg-white/8"
                  >
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900 dark:text-white">{doc.title}</div>
                      <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                        {doc.docCode || 'Chưa cấp mã'} · {doc.templateName}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-800 dark:text-slate-200 tabular-nums">
                      v{doc.currentVersion}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          doc.status === 'approved'
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : doc.status === 'review'
                              ? 'text-amber-700 dark:text-amber-300'
                              : (doc.missingCount || 0) > 0
                                ? 'text-rose-700 dark:text-rose-300'
                                : 'text-slate-700 dark:text-slate-300'
                        }
                      >
                        {DOCUMENT_STATUS_LABELS[doc.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                      {doc.updatedByName || '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {formatDateTime(doc.updatedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Immutable Audit Log table (Admin only) */}
      {isAdmin ? (
        <>
          {error && (
            <div className="rounded-xl border border-red-300/60 bg-red-50/90 px-4 py-3 text-sm text-red-900 backdrop-blur-md dark:border-rose-400/35 dark:bg-rose-950/70 dark:text-rose-100">
              {error}
            </div>
          )}

          <div className="df-glass overflow-x-auto rounded-2xl border">
            <div className="border-b border-slate-900/10 px-5 py-3.5 dark:border-white/12">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Nhật ký kiểm toán chi tiết ({filteredLogs.length})
              </h2>
            </div>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-900/10 bg-white/35 text-xs font-medium text-slate-700 dark:border-white/12 dark:bg-slate-950/35 dark:text-slate-300">
                  <th className="px-4 py-3 whitespace-nowrap">Thời gian</th>
                  <th className="px-4 py-3">Người thực hiện</th>
                  <th className="px-4 py-3">Loại sự kiện</th>
                  <th className="px-4 py-3">Chi tiết</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Mô hình / Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/8 dark:divide-white/10">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-600 dark:text-slate-300">
                      Đang tải nhật ký hoạt động...
                    </td>
                  </tr>
                ) : filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-600 dark:text-slate-300">
                      Chưa có sự kiện nào trong nhóm lọc này.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="align-top transition-colors hover:bg-slate-900/5 dark:hover:bg-white/8"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-medium text-slate-900 dark:text-white">
                          {log.actorName || log.actorEmail}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                          {log.actorEmail} · {ROLE_LABELS[log.actorRole] || log.actorRole}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-[#0F2942] dark:text-emerald-300 whitespace-nowrap">
                        {ACTION_LABELS[log.action] || log.action}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-800 dark:text-slate-200 max-w-md">
                        {log.entityName && (
                          <span className="font-medium text-slate-900 dark:text-white">
                            [{log.entityName}]{' '}
                          </span>
                        )}
                        {log.details}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {log.modelName ? (
                          <div>
                            <div className="text-slate-800 dark:text-slate-200">{log.modelName}</div>
                            <div>
                              {log.processingMs ? `${(log.processingMs / 1000).toFixed(2)}s` : '—'} ·{' '}
                              {log.tokenCount ? `${log.tokenCount} mã thông báo` : '—'}
                            </div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="df-glass rounded-2xl border px-5 py-4 text-xs text-slate-700 dark:text-slate-200">
          Nhật ký kiểm toán chi tiết chỉ dành cho vai trò <strong>Quản trị viên</strong>. Bạn vẫn có thể xem đầy đủ lịch sử các phiên bản (v1, v2, v3...) và so sánh dòng thay đổi khi mở trực tiếp từng đề cương.
        </div>
      )}
    </div>
  );
}
