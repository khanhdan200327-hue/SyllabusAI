import { diffLines } from 'diff';
import { History, RotateCcw, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatDateTime, SOURCE_ACTION_LABELS } from '../lib/format.ts';
import type { DocumentSectionRecord, DocumentVersionRecord } from '../types.ts';

interface VersionDiffModalProps {
  open: boolean;
  versions: DocumentVersionRecord[];
  currentSections: DocumentSectionRecord[];
  canEdit: boolean;
  onClose: () => void;
  onRequestRollback: (version: DocumentVersionRecord) => void;
}

export function VersionDiffModal({
  open,
  versions,
  currentSections,
  canEdit,
  onClose,
  onRequestRollback,
}: VersionDiffModalProps) {
  const [selectedVerId, setSelectedVerId] = useState<string>(versions[0]?.id || '');

  const activeVersion = useMemo(() => {
    return versions.find((v) => v.id === selectedVerId) || versions[0] || null;
  }, [versions, selectedVerId]);

  const compareTarget = useMemo(() => {
    if (!activeVersion) return null;
    const idx = versions.findIndex((v) => v.id === activeVersion.id);
    if (idx >= 0 && idx + 1 < versions.length) {
      return versions[idx + 1];
    }
    return null;
  }, [versions, activeVersion]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="df-glass flex h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-900/10 px-6 py-4 dark:border-white/12">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-[#0F9D81] dark:text-emerald-300" />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Lịch sử phiên bản &amp; So sánh thay đổi
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Lưu trữ bản chụp tự động mỗi lần AI điền, viết lại mục hoặc chỉnh sửa thủ công
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-900/8 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-1 min-h-0 flex-col md:flex-row">
          {/* Left: Version timeline */}
          <div className="w-full shrink-0 overflow-y-auto border-b border-slate-900/10 bg-white/30 p-3 md:w-72 md:border-b-0 md:border-r dark:border-white/12 dark:bg-slate-950/28">
            {versions.length === 0 ? (
              <p className="p-3 text-sm text-slate-600 dark:text-slate-300">
                Chưa có bản chụp phiên bản nào.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {versions.map((ver, index) => {
                  const isActive = activeVersion?.id === ver.id;
                  return (
                    <li key={ver.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedVerId(ver.id)}
                        className={`w-full rounded-xl border px-3 py-2.5 text-left transition-colors ${
                          isActive
                            ? 'border-[#0F9D81]/60 bg-white/80 dark:border-emerald-400/45 dark:bg-white/14'
                            : 'border-transparent hover:border-slate-900/10 hover:bg-white/50 dark:hover:border-white/12 dark:hover:bg-white/8'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-sm font-semibold text-[#0F2942] dark:text-emerald-300 tabular-nums">
                            {ver.label}
                          </span>
                          <span className="text-xs text-slate-600 dark:text-slate-300">
                            {index === 0 ? 'Mới nhất' : SOURCE_ACTION_LABELS[ver.sourceAction] || ver.sourceAction}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-700 dark:text-slate-200">
                          {ver.changeNote}
                        </p>
                        <div className="mt-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatDateTime(ver.createdAt)} · {ver.createdByName || '—'}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Right: Diff comparison */}
          <div className="flex flex-1 flex-col min-w-0">
            {activeVersion ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/10 px-6 py-3 dark:border-white/12">
                  <div className="text-xs text-slate-700 dark:text-slate-300">
                    Đang xem{' '}
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {activeVersion.label}
                    </span>
                    {compareTarget ? (
                      <>
                        {' '}
                        so với bản liền trước{' '}
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          {compareTarget.label}
                        </span>
                      </>
                    ) : (
                      ' (phiên bản khởi tạo đầu tiên)'
                    )}
                    {activeVersion.modelUsed && (
                      <span className="ml-2 text-slate-500 dark:text-slate-400">
                        · Mô hình: {activeVersion.modelUsed}
                      </span>
                    )}
                  </div>

                  {canEdit && activeVersion.id !== versions[0]?.id && (
                    <button
                      type="button"
                      onClick={() => onRequestRollback(activeVersion)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F9D81] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0D8A72] whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Khôi phục về {activeVersion.label}
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-5">
                  {activeVersion.sectionsSnapshot
                    .slice()
                    .sort((a, b) => a.order - b.order)
                    .map((sec) => {
                      const prevSec = compareTarget?.sectionsSnapshot.find((p) => p.id === sec.id);
                      const oldText = prevSec?.content ?? (compareTarget ? '' : sec.content);
                      const newText = sec.content || '';
                      const parts = compareTarget
                        ? diffLines(oldText, newText)
                        : [{ value: newText, added: false, removed: false }];
                      const changed = Boolean(compareTarget && oldText !== newText);
                      const currentMatch = currentSections.find((c) => c.id === sec.id);

                      return (
                        <div
                          key={sec.id}
                          className="border-b border-slate-900/10 pb-4 last:border-b-0 dark:border-white/12"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                              {sec.order}. {sec.title}
                            </h4>
                            <span
                              className={`text-xs font-medium ${
                                changed
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {changed
                                ? 'Có thay đổi'
                                : currentMatch && currentMatch.content !== sec.content
                                  ? 'Khác bản hiện tại'
                                  : 'Không đổi'}
                            </span>
                          </div>
                          <div className="rounded-xl border border-slate-900/10 bg-white/55 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap dark:border-white/12 dark:bg-slate-950/40">
                            {parts.map((part, idx) => (
                              <span
                                key={idx}
                                className={
                                  part.added
                                    ? 'bg-emerald-200/80 text-emerald-950 dark:bg-emerald-500/25 dark:text-emerald-100 block px-1 -mx-1'
                                    : part.removed
                                      ? 'bg-red-200/80 text-red-950 line-through dark:bg-rose-500/25 dark:text-rose-100 block px-1 -mx-1'
                                      : 'text-slate-800 dark:text-slate-200'
                                }
                              >
                                {part.value}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-600 dark:text-slate-300">
                Chọn một phiên bản ở cột trái để xem nội dung và so sánh thay đổi.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
