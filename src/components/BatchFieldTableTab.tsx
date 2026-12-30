import { Loader2, Plus, Search, Table2, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  FIELD_CATEGORY_LABELS,
  normalizeFieldKey,
  type ExtractedFieldRow,
  type FieldCategory,
  type FieldEditEntry,
} from '../lib/batchFieldExtractor.ts';

export interface CustomFieldRow {
  id: string;
  oldValue: string;
  newValue: string;
  applyToAll: boolean;
}

interface BatchFieldTableTabProps {
  selectedCount: number;
  scanning: boolean;
  scanError: string;
  extractedRows: ExtractedFieldRow[];
  fieldEdits: Record<string, FieldEditEntry>;
  customRows: CustomFieldRow[];
  disabled?: boolean;
  onUpdateFieldEdit: (
    row: ExtractedFieldRow,
    patch: Partial<{ newValue: string; applyToAll: boolean }>
  ) => void;
  onAddCustomRow: () => void;
  onUpdateCustomRow: (
    id: string,
    patch: Partial<{ oldValue: string; newValue: string; applyToAll: boolean }>
  ) => void;
  onRemoveCustomRow: (id: string) => void;
}

export function BatchFieldTableTab({
  selectedCount,
  scanning,
  scanError,
  extractedRows,
  fieldEdits,
  customRows,
  disabled,
  onUpdateFieldEdit,
  onAddCustomRow,
  onUpdateCustomRow,
  onRemoveCustomRow,
}: BatchFieldTableTabProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FieldCategory>('all');
  const [onlyEdited, setOnlyEdited] = useState(false);

  const filledAutoCount = useMemo(() => {
    return extractedRows.filter((row) => {
      const edit = fieldEdits[normalizeFieldKey(row.oldValue)];
      return Boolean(edit?.newValue.trim());
    }).length;
  }, [extractedRows, fieldEdits]);

  const filledCustomCount = useMemo(() => {
    return customRows.filter((c) => c.oldValue.trim() && c.newValue.trim()).length;
  }, [customRows]);

  // Also display edits created directly in Preview Drawer whose oldValue wasn't auto-extracted
  const drawerExtraEdits = useMemo(() => {
    const autoKeys = new Set(extractedRows.map((r) => normalizeFieldKey(r.oldValue)));
    const customKeys = new Set(customRows.map((c) => normalizeFieldKey(c.oldValue)));
    return Object.entries(fieldEdits)
      .filter(
        ([key, entry]) =>
          entry.newValue.trim() && !autoKeys.has(key) && !customKeys.has(key)
      )
      .map(([, entry]) => entry);
  }, [extractedRows, customRows, fieldEdits]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return extractedRows.filter((row) => {
      if (categoryFilter !== 'all' && row.category !== categoryFilter) return false;
      const edit = fieldEdits[normalizeFieldKey(row.oldValue)];
      if (onlyEdited && !edit?.newValue.trim()) return false;
      if (q) {
        const hay = `${row.fieldLabel} ${row.oldValue} ${edit?.newValue || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [extractedRows, fieldEdits, search, categoryFilter, onlyEdited]);

  const totalFilled = filledAutoCount + filledCustomCount + drawerExtraEdits.length;

  return (
    <div className="space-y-3">
      {/* Header stats + note */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="text-slate-600 dark:text-slate-300">
          Đã điền{' '}
          <strong className="text-[#0F9D81] dark:text-emerald-300 tabular-nums">
            {totalFilled}
          </strong>{' '}
          trường thay đổi · <span className="italic">Để trống = giữ nguyên bản cũ</span>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={onAddCustomRow}
          className="inline-flex items-center gap-1 rounded-md border border-[#0F9D81]/45 bg-[#0F9D81]/10 px-2.5 py-1 text-[11px] font-semibold text-[#0F2942] hover:bg-[#0F9D81]/20 dark:border-emerald-400/40 dark:text-emerald-200 disabled:opacity-50 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          Thêm dòng thay đổi tùy chỉnh
        </button>
      </div>

      {/* Filter bar */}
      {extractedRows.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center">
          <div className="relative sm:col-span-6">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Lọc theo tên trường hoặc giá trị cũ..."
              className="w-full rounded-md border border-slate-900/18 bg-white/68 pl-8 pr-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0F2942] focus:outline-none dark:border-white/22 dark:bg-slate-950/42 dark:text-white"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | FieldCategory)}
            aria-label="Lọc nhóm trường"
            className="sm:col-span-4 rounded-md border border-slate-900/18 bg-white/68 px-2 py-1.5 text-xs text-slate-800 dark:border-white/22 dark:bg-slate-950/42 dark:text-slate-100"
          >
            <option value="all">Tất cả nhóm ({extractedRows.length})</option>
            <option value="cycle">{FIELD_CATEGORY_LABELS.cycle}</option>
            <option value="date">{FIELD_CATEGORY_LABELS.date}</option>
            <option value="person">{FIELD_CATEGORY_LABELS.person}</option>
            <option value="unit">{FIELD_CATEGORY_LABELS.unit}</option>
            <option value="budget">{FIELD_CATEGORY_LABELS.budget}</option>
            <option value="kpi">{FIELD_CATEGORY_LABELS.kpi}</option>
          </select>
          <label className="sm:col-span-2 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-200 select-none">
            <input
              type="checkbox"
              checked={onlyEdited}
              onChange={(e) => setOnlyEdited(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#0F9D81]"
            />
            Đã sửa
          </label>
        </div>
      )}

      {scanError && (
        <div className="rounded-md border border-red-300/70 bg-red-50/88 px-3 py-2 text-xs text-red-900 dark:border-rose-400/35 dark:bg-rose-950/60 dark:text-rose-100">
          {scanError}
        </div>
      )}

      {/* Custom rows section */}
      {customRows.length > 0 && (
        <div className="space-y-2 rounded-lg border border-[#0F9D81]/35 bg-[#0F9D81]/6 p-2.5 dark:border-emerald-400/30 dark:bg-emerald-950/25">
          <div className="text-[11px] font-semibold text-[#0F2942] dark:text-emerald-200">
            Dòng thay đổi tùy chỉnh (Thông tin cũ → Thông tin mới)
          </div>
          {customRows.map((cRow) => (
            <div
              key={cRow.id}
              className="rounded-md border border-slate-900/12 bg-white/75 p-2.5 space-y-2 dark:border-white/14 dark:bg-slate-950/45"
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  maxLength={240}
                  disabled={disabled}
                  value={cRow.oldValue}
                  onChange={(e) => onUpdateCustomRow(cRow.id, { oldValue: e.target.value })}
                  placeholder="Thông tin cũ cần thay..."
                  className="w-full rounded border border-slate-900/18 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/20 dark:bg-slate-900/70 dark:text-white"
                />
                <input
                  type="text"
                  maxLength={240}
                  disabled={disabled}
                  value={cRow.newValue}
                  onChange={(e) => onUpdateCustomRow(cRow.id, { newValue: e.target.value })}
                  placeholder="Nhập nội dung"
                  className="w-full rounded border border-[#0F9D81]/45 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-emerald-400/35 dark:bg-slate-900/70 dark:text-white"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-200 select-none">
                  <input
                    type="checkbox"
                    checked={cRow.applyToAll}
                    disabled={disabled}
                    onChange={(e) =>
                      onUpdateCustomRow(cRow.id, { applyToAll: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#0F9D81]"
                  />
                  Áp dụng cho tất cả tài liệu có cùng giá trị cũ
                </label>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onRemoveCustomRow(cRow.id)}
                  className="inline-flex items-center gap-1 rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-200"
                  title="Xóa dòng này"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Extra inline edits added from Preview Drawer */}
      {drawerExtraEdits.length > 0 && (
        <div className="space-y-1.5 rounded-lg border border-indigo-400/35 bg-indigo-50/70 p-2.5 dark:border-indigo-400/30 dark:bg-indigo-950/35">
          <div className="text-[11px] font-semibold text-indigo-900 dark:text-indigo-200">
            Đồng bộ từ ngăn Xem trước ({drawerExtraEdits.length})
          </div>
          {drawerExtraEdits.map((entry) => (
            <div
              key={normalizeFieldKey(entry.oldValue)}
              className="flex flex-wrap items-center justify-between gap-2 rounded bg-white/75 px-2.5 py-1.5 text-xs dark:bg-slate-950/45"
            >
              <div className="min-w-0">
                <span className="line-through text-slate-500 dark:text-slate-400">
                  {entry.oldValue}
                </span>
                <span className="mx-1.5 font-semibold text-[#0F9D81] dark:text-emerald-300">
                  →
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {entry.newValue}
                </span>
              </div>
              <span className="text-[10px] text-slate-600 dark:text-slate-300">
                {entry.applyToAll ? 'Áp dụng tất cả' : 'Chỉ 1 tài liệu'}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Auto-extracted rows list */}
      {selectedCount === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-900/15 bg-white/35 px-4 py-8 text-center text-xs text-slate-600 dark:border-white/16 dark:bg-slate-950/28 dark:text-slate-400">
          <Table2 className="mx-auto mb-2 h-6 w-6 opacity-60" />
          Hãy tích chọn ít nhất 1 bộ tài liệu ở cột bên trái để hệ thống tự động bóc tách năm cũ, mốc thời gian, chủ trì, đơn vị, KPI và ngân sách.
        </div>
      ) : scanning ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-slate-900/12 bg-white/40 py-10 text-xs text-slate-600 dark:border-white/12 dark:bg-slate-950/30 dark:text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-[#0F9D81]" />
          <span>Đang quét các trường biến động từ {selectedCount} bộ tài liệu đã chọn...</span>
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-900/15 bg-white/35 px-4 py-6 text-center text-xs text-slate-600 dark:border-white/16 dark:bg-slate-950/28 dark:text-slate-400">
          {extractedRows.length === 0
            ? 'Không tìm thấy mốc năm, ngày tháng, KPI hoặc ngân sách cụ thể trong các mục đã chọn. Bạn có thể bấm "+ Thêm dòng thay đổi tùy chỉnh" hoặc chuyển sang tab Dán văn bản / tải tệp nguồn.'
            : 'Không có trường nào khớp bộ lọc hiện tại.'}
        </div>
      ) : (
        <div className="max-h-[340px] overflow-y-auto space-y-2 pr-1">
          {filteredRows.map((row) => {
            const key = normalizeFieldKey(row.oldValue);
            const edit = fieldEdits[key];
            const currentNew = edit?.newValue || '';
            const applyToAll = edit ? edit.applyToAll : row.docKeys.length > 1 || true;
            const hasValue = Boolean(currentNew.trim());

            return (
              <div
                key={row.rowId}
                className={`rounded-lg border p-2.5 space-y-2 transition-colors ${
                  hasValue
                    ? 'border-[#0F9D81]/55 bg-[#0F9D81]/8 dark:border-emerald-400/45 dark:bg-emerald-500/10'
                    : 'border-slate-900/10 bg-white/48 dark:border-white/12 dark:bg-slate-950/34'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                    {row.fieldLabel}
                  </div>
                  <span className="rounded bg-slate-900/8 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-white/10 dark:text-slate-200 tabular-nums">
                    {row.docKeys.length} tài liệu
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 items-center">
                  <div
                    className="rounded border border-slate-900/10 bg-white/60 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-white/10 dark:bg-slate-900/55 dark:text-slate-200 break-words"
                    title="Giá trị hiện tại trong bản cũ"
                  >
                    {row.oldValue}
                  </div>

                  <input
                    type="text"
                    maxLength={240}
                    disabled={disabled}
                    value={currentNew}
                    onChange={(e) =>
                      onUpdateFieldEdit(row, {
                        newValue: e.target.value,
                        applyToAll,
                      })
                    }
                    placeholder="Nhập nội dung"
                    className="w-full rounded border border-slate-900/18 bg-white/90 px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/22 dark:bg-slate-950/65 dark:text-white"
                  />
                </div>

                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 select-none">
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={applyToAll}
                    onChange={(e) =>
                      onUpdateFieldEdit(row, {
                        newValue: currentNew,
                        applyToAll: e.target.checked,
                      })
                    }
                    className="h-3.5 w-3.5 accent-[#0F9D81]"
                  />
                  Áp dụng cho tất cả tài liệu có cùng giá trị cũ
                </label>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
