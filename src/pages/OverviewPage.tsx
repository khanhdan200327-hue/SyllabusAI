import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  Hourglass,
  Sparkles,
  Timer,
} from 'lucide-react';
import {
  DOCUMENT_STATUS_LABELS,
  formatDateTime,
  formatDurationHours,
} from '../lib/format.ts';
import type {
  DocumentRecord,
  TemplateRecord,
  UserProfile,
} from '../types.ts';

interface OverviewPageProps {
  user: UserProfile;
  documents: DocumentRecord[];
  templates: TemplateRecord[];
  loading: boolean;
  seeding: boolean;
  onCreateNewDocument: () => void;
  onOpenDocument: (doc: DocumentRecord) => void;
  onViewAllHistory: () => void;
  onSeedDefaults: () => void;
}

export function OverviewPage({
  user,
  documents,
  templates,
  loading,
  seeding,
  onCreateNewDocument,
  onOpenDocument,
  onViewAllHistory,
  onSeedDefaults,
}: OverviewPageProps) {
  const canEdit = user.role === 'admin' || user.role === 'editor';
  const currentYear = new Date().getFullYear();

  const totalDocs = documents.length;
  const approvedCount = documents.filter((d) => d.status === 'approved').length;
  const reviewCount = documents.filter((d) => d.status === 'review').length;
  const draftCount = documents.filter((d) => d.status === 'draft').length;
  const archivedCount = documents.filter((d) => d.status === 'archived').length;
  const missingDocsCount = documents.filter((d) => (d.missingCount || 0) > 0).length;
  const totalMissingSections = documents.reduce((acc, d) => acc + (d.missingCount || 0), 0);
  const totalFilledSections = documents.reduce((acc, d) => acc + (d.filledCount || 0), 0);

  const estimatedHoursSaved = Math.round((totalFilledSections * 0.45 + totalDocs * 0.5) * 10) / 10;

  const missingRankMap = new Map<string, number>();
  for (const doc of documents) {
    for (const title of doc.missingSectionTitles || []) {
      const clean = title.trim();
      if (!clean) continue;
      missingRankMap.set(clean, (missingRankMap.get(clean) || 0) + 1);
    }
  }
  const rankedMissing = Array.from(missingRankMap.entries()).sort((a, b) => b[1] - a[1]);
  const topMissingSection = rankedMissing[0] || null;

  const approvalDurationsHours: number[] = [];
  for (const doc of documents) {
    if (doc.reviewRequestedAt && doc.approvedAt) {
      const start = new Date(doc.reviewRequestedAt).getTime();
      const end = new Date(doc.approvedAt).getTime();
      if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
        approvalDurationsHours.push((end - start) / (1000 * 60 * 60));
      }
    }
  }
  const avgApprovalHours =
    approvalDurationsHours.length > 0
      ? approvalDurationsHours.reduce((a, b) => a + b, 0) / approvalDurationsHours.length
      : 0;

  const pct = (n: number) => (totalDocs > 0 ? Math.round((n / totalDocs) * 100) : 0);

  const statusDistribution = [
    { label: 'Đã phê duyệt', count: approvedCount, barColor: 'bg-[#0F9D81]' },
    { label: 'Đang kiểm duyệt', count: reviewCount, barColor: 'bg-[#F59E0B]' },
    { label: 'Cần bổ sung dữ liệu', count: missingDocsCount, barColor: 'bg-[#DC2626]' },
    { label: 'Bản nháp AI', count: draftCount, barColor: 'bg-[#0D9488]' },
    { label: 'Đã lưu trữ', count: archivedCount, barColor: 'bg-slate-400' },
  ];

  const recentDocs = [...documents].slice(0, 6);
  const glassCard =
    'df-glass rounded-2xl border transition-colors duration-150 hover:bg-white/78 dark:hover:bg-slate-950/52';

  return (
    <div className="space-y-5 text-slate-900 dark:text-white">
      {canEdit && templates.length === 0 && !loading && (
        <div className="df-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3.5">
          <div className="text-sm text-slate-800 dark:text-emerald-50">
            Chưa có biểu mẫu chuẩn nào trong hệ thống. Bạn có thể nạp ngay biểu mẫu chuẩn 6 mục và 5 đề cương minh họa.
          </div>
          <button
            type="button"
            onClick={onSeedDefaults}
            disabled={seeding}
            className="rounded-lg bg-[#0F9D81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D8A72] whitespace-nowrap disabled:opacity-60"
          >
            {seeding ? 'Đang khởi tạo...' : 'Nạp dữ liệu mẫu'}
          </button>
        </div>
      )}

      {/* Top Row: 5 Dual-Theme Transparent Glass KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className={`${glassCard} p-5 flex flex-col justify-between min-h-[132px]`}>
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-slate-700 dark:text-white/80 leading-snug">
              Tổng số đề cương
            </span>
            <FileText className="h-4.5 w-4.5 shrink-0 text-[#0F2942] dark:text-white/85" />
          </div>
          <div className="mt-3 font-mono text-[30px] font-bold leading-none text-slate-900 dark:text-white tabular-nums">
            {loading ? '—' : totalDocs}
          </div>
          <div className="mt-3 text-xs text-slate-600 dark:text-white/60">
            Năm {currentYear} · {templates.length} biểu mẫu
          </div>
        </div>

        <div className={`${glassCard} p-5 flex flex-col justify-between min-h-[132px]`}>
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-slate-700 dark:text-white/80 leading-snug">
              Đã phê duyệt
            </span>
            <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#0D8A72] dark:text-emerald-300" />
          </div>
          <div className="mt-3 font-mono text-[30px] font-bold leading-none text-[#0D8A72] dark:text-emerald-300 tabular-nums">
            {loading ? '—' : approvedCount}
          </div>
          <div className="mt-3 text-xs text-slate-600 dark:text-white/60 tabular-nums">
            {pct(approvedCount)}% tổng số
          </div>
        </div>

        <div className={`${glassCard} p-5 flex flex-col justify-between min-h-[132px]`}>
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-slate-700 dark:text-white/80 leading-snug">
              Bản nháp AI
            </span>
            <Sparkles className="h-4.5 w-4.5 shrink-0 text-teal-700 dark:text-teal-300" />
          </div>
          <div className="mt-3 font-mono text-[30px] font-bold leading-none text-teal-700 dark:text-teal-300 tabular-nums">
            {loading ? '—' : draftCount}
          </div>
          <div className="mt-3 text-xs text-slate-600 dark:text-white/60">
            Cần biên tập viên rà soát
          </div>
        </div>

        <div className={`${glassCard} p-5 flex flex-col justify-between min-h-[132px]`}>
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-slate-700 dark:text-white/80 leading-snug">
              Đang kiểm duyệt
            </span>
            <Clock className="h-4.5 w-4.5 shrink-0 text-amber-700 dark:text-amber-300" />
          </div>
          <div className="mt-3 font-mono text-[30px] font-bold leading-none text-amber-700 dark:text-amber-300 tabular-nums">
            {loading ? '—' : reviewCount}
          </div>
          <div className="mt-3 text-xs text-slate-600 dark:text-white/60">
            Chờ phê duyệt xuất bản
          </div>
        </div>

        <div className={`${glassCard} p-5 flex flex-col justify-between min-h-[132px]`}>
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-slate-700 dark:text-white/80 leading-snug">
              Mục cần bổ sung
            </span>
            <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-rose-700 dark:text-rose-300" />
          </div>
          <div className="mt-3 font-mono text-[30px] font-bold leading-none text-rose-700 dark:text-rose-300 tabular-nums">
            {loading ? '—' : totalMissingSections}
          </div>
          <div className="mt-3 text-xs text-slate-600 dark:text-white/60">
            {missingDocsCount > 0
              ? `Trên ${missingDocsCount} đề cương thiếu dữ liệu`
              : 'Chưa có mục thiếu'}
          </div>
        </div>
      </div>

      {/* Operational ROI Metrics Row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className={`${glassCard} p-5 flex items-start gap-3.5`}>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-600/20 bg-emerald-500/15 text-emerald-800 dark:border-emerald-300/25 dark:bg-emerald-400/15 dark:text-emerald-200">
            <Timer className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-600 dark:text-white/70">
              Thời gian ước tính tiết kiệm
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {loading ? '—' : `${estimatedHoursSaved.toLocaleString('vi-VN')} giờ`}
            </div>
            <div className="mt-1 text-[11.5px] text-slate-600 dark:text-white/60 leading-snug">
              Tính trên {totalDocs} đề cương và {totalFilledSections} mục đã điền tự động (~27 phút/mục + 30 phút tổng hợp).
            </div>
          </div>
        </div>

        <div className={`${glassCard} p-5 flex items-start gap-3.5`}>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-600/20 bg-amber-500/15 text-amber-800 dark:border-amber-300/25 dark:bg-amber-400/15 dark:text-amber-200">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-600 dark:text-white/70">
              Mục hay thiếu dữ liệu nhất
            </div>
            <div className="mt-1 text-base font-bold text-slate-900 dark:text-white truncate">
              {loading
                ? '—'
                : topMissingSection
                  ? topMissingSection[0]
                  : 'Đầy đủ trên mọi đề cương'}
            </div>
            <div className="mt-1 text-[11.5px] text-slate-600 dark:text-white/60 leading-snug">
              {topMissingSection
                ? `Thiếu trên ${topMissingSection[1]} đề cương${
                    rankedMissing[1] ? ` · Tiếp theo: ${rankedMissing[1][0]} (${rankedMissing[1][1]})` : ''
                  }.`
                : 'Chưa ghi nhận mục nào gắn nhãn cần bổ sung.'}
            </div>
          </div>
        </div>

        <div className={`${glassCard} p-5 flex items-start gap-3.5`}>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-900/12 bg-slate-900/8 text-slate-800 dark:border-white/20 dark:bg-white/12 dark:text-white">
            <Hourglass className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-600 dark:text-white/70">
              Thời gian chờ duyệt trung bình
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {loading ? '—' : formatDurationHours(avgApprovalHours)}
            </div>
            <div className="mt-1 text-[11.5px] text-slate-600 dark:text-white/60 leading-snug">
              {approvalDurationsHours.length > 0
                ? `Tính từ lúc gửi kiểm duyệt đến phê duyệt (${approvalDurationsHours.length} đề cương hoàn tất).`
                : 'Sẽ tự động tính khi có đề cương đi qua bước Đang kiểm duyệt → Đã phê duyệt.'}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 2-Column Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className={`${glassCard} lg:col-span-7 p-6`}>
          <div className="mb-6 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[17px] font-semibold text-slate-900 dark:text-white">
                Phân bổ trạng thái phê duyệt
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-white/65">
                Tỷ lệ hoàn thành trên tổng số {totalDocs} đề cương đang quản lý
              </p>
            </div>
            <span className="font-mono text-xs font-medium text-slate-600 dark:text-white/70 tabular-nums">
              Năm {currentYear}
            </span>
          </div>

          <div className="space-y-5">
            {statusDistribution.map((row) => {
              const percent = pct(row.count);
              return (
                <div key={row.label} className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="font-medium text-slate-800 dark:text-white/90">{row.label}</span>
                    <span className="font-mono text-xs text-slate-600 dark:text-white/65 tabular-nums whitespace-nowrap">
                      {row.count} đề cương · {percent}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900/12 dark:bg-white/14">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${row.barColor}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`${glassCard} lg:col-span-5 p-6`}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-semibold text-slate-900 dark:text-white">
              Đề cương cập nhật gần đây
            </h2>
            <button
              type="button"
              onClick={onViewAllHistory}
              className="text-xs font-semibold text-[#0D8A72] hover:underline dark:text-emerald-300 dark:hover:text-emerald-200 whitespace-nowrap"
            >
              Xem tất cả
            </button>
          </div>

          {loading ? (
            <div className="space-y-3 py-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-900/10 dark:bg-white/10" />
              ))}
            </div>
          ) : recentDocs.length === 0 ? (
            <div className="py-8 text-center">
              <FileText className="mx-auto h-8 w-8 text-slate-400 dark:text-white/35" />
              <p className="mt-2.5 text-sm font-medium text-slate-900 dark:text-white">
                Chưa có đề cương nào
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-white/65">
                {canEdit
                  ? 'Tạo đề cương đầu tiên từ văn bản, file .docx, .pdf hoặc .txt.'
                  : 'Chưa có đề cương đã phê duyệt để hiển thị.'}
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={onCreateNewDocument}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0F9D81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D8A72]"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Tạo đề cương mới
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-slate-900/10 dark:divide-white/12">
              {recentDocs.map((doc) => {
                const hasMissing = (doc.missingCount || 0) > 0;
                const badgeText =
                  doc.status === 'approved'
                    ? 'Đã phê duyệt'
                    : hasMissing
                      ? 'Cần bổ sung'
                      : DOCUMENT_STATUS_LABELS[doc.status];
                const badgeColor =
                  doc.status === 'approved'
                    ? 'text-[#0D8A72] dark:text-emerald-300'
                    : hasMissing
                      ? 'text-rose-700 dark:text-rose-300'
                      : doc.status === 'review'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-slate-600 dark:text-white/75';

                return (
                  <li key={doc.id}>
                    <button
                      type="button"
                      onClick={() => onOpenDocument(doc)}
                      className="flex w-full items-start justify-between gap-3 rounded-lg px-2 py-3.5 text-left transition-colors hover:bg-slate-900/6 dark:hover:bg-white/10 -mx-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2">
                          {doc.title}
                        </div>
                        <div className="mt-1 font-mono text-[11.5px] text-slate-600 dark:text-white/60 tabular-nums">
                          {doc.docCode ? `${doc.docCode} · ` : ''}v{doc.currentVersion} · {formatDateTime(doc.updatedAt)}
                        </div>
                      </div>
                      <span className={`shrink-0 text-xs font-semibold whitespace-nowrap ${badgeColor}`}>
                        {badgeText}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
