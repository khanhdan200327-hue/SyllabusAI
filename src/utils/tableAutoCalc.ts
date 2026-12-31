import type { StandardTableDef, StandardFormValues } from '../data/standardTemplates35.ts';

function normCol(text: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parse score text accepting comma (,), dot (.), or fractions like "40/50" (returns numerator 40).
 * Ignores empty strings and non-numeric text.
 */
export function parseScoreNumber(raw: string): number | null {
  return parseSmartNumber(raw);
}

/**
 * Smart Vietnamese/international number parser:
 * - Supports fraction "40/50" -> 40 (numerator before '/')
 * - Supports percent "25%" -> 25
 * - Supports thousands separators ("1.500.000", "1,500,000", "1.250,50", "1,250.50")
 * - Supports comma or dot decimal separators ("7,5" or "7.5")
 * - Ignores empty strings and non-numeric text
 */
export function parseSmartNumber(raw: string | null | undefined): number | null {
  if (!raw) return null;
  let s = String(raw).trim();
  if (!s) return null;

  // Fraction format: e.g. "40/50" -> take numerator "40"
  if (s.includes('/')) {
    const left = s.split('/')[0].trim();
    if (!left) return null;
    s = left;
  }

  // Strip percent sign & common currency suffixes
  s = s.replace(/%/g, '').replace(/(vnd|vnđ|đồng|dong|đ|usd|\$)/gi, '').trim();
  // Remove spaces
  s = s.replace(/\s+/g, '');
  if (!s) return null;

  // Must start with optional sign and contain at least one digit
  if (!/^-?[\d.,]+$/.test(s)) return null;

  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  if (hasComma && hasDot) {
    const lastComma = s.lastIndexOf(',');
    const lastDot = s.lastIndexOf('.');
    if (lastComma > lastDot) {
      // European/Vietnamese: "1.250,50"
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      // US: "1,250.50"
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = s.split(',');
    if (parts.length > 2) {
      // Multiple commas -> thousands separators: "1,500,000"
      s = s.replace(/,/g, '');
    } else if (parts[1].length === 3 && parts[0].length >= 1 && parts[0] !== '0' && parts[0] !== '-0') {
      // Ambiguous single comma with exactly 3 trailing digits: treat as thousands ("1,500" -> 1500)
      s = s.replace(',', '');
    } else {
      // Decimal comma: "7,5" -> "7.5"
      s = s.replace(',', '.');
    }
  } else if (hasDot) {
    const parts = s.split('.');
    if (parts.length > 2) {
      // Multiple dots -> thousands separators: "1.500.000"
      s = s.replace(/\./g, '');
    } else if (parts[1].length === 3 && parts[0].length >= 1 && parts[0] !== '0' && parts[0] !== '-0') {
      // Vietnamese thousands separator: "50.000" -> 50000
      s = s.replace('.', '');
    }
  }

  const num = Number(s);
  if (!Number.isFinite(num)) return null;
  return num;
}

/**
 * Format number in Vietnamese style:
 * - Thousands separator: dot (.) when |num| >= 1000
 * - Decimal separator: comma (,) up to maxDecimals (default 2), trimming trailing zeros
 */
export function formatSmartNumber(num: number, maxDecimals = 2): string {
  if (!Number.isFinite(num)) return '';
  const rounded = Number(num.toFixed(maxDecimals));
  const isNeg = rounded < 0;
  const absStr = Math.abs(rounded).toString();
  const [intPart, decPart] = absStr.split('.');
  const withThousands =
    intPart.length >= 4 ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : intPart;
  const decTrimmed = decPart ? decPart.replace(/0+$/, '') : '';
  return `${isNeg ? '-' : ''}${withThousands}${decTrimmed ? `,${decTrimmed}` : ''}`;
}

function readThreeDigitsVi(n: number, full: boolean): string {
  const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const tram = Math.floor(n / 100);
  const chuc = Math.floor((n % 100) / 10);
  const donvi = n % 10;
  const out: string[] = [];

  if (tram > 0 || full) {
    out.push(digits[tram], 'trăm');
  }
  if (chuc > 1) {
    out.push(digits[chuc], 'mươi');
    if (donvi === 1) out.push('mốt');
    else if (donvi === 5) out.push('lăm');
    else if (donvi > 0) out.push(digits[donvi]);
  } else if (chuc === 1) {
    out.push('mười');
    if (donvi === 5) out.push('lăm');
    else if (donvi > 0) out.push(digits[donvi]);
  } else if (donvi > 0) {
    if (tram > 0 || full) out.push('lẻ');
    out.push(digits[donvi]);
  }
  return out.join(' ');
}

export function moneyAmountToVietnameseWords(amount: number): string {
  const n = Math.round(Math.abs(amount));
  if (!Number.isFinite(n) || n === 0) return 'Không đồng';
  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ'];
  const groups: number[] = [];
  let rem = n;
  while (rem > 0 && groups.length < units.length) {
    groups.push(rem % 1000);
    rem = Math.floor(rem / 1000);
  }
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g === 0) continue;
    const isFull = i < groups.length - 1;
    parts.push(`${readThreeDigitsVi(g, isFull)}${units[i] ? ` ${units[i]}` : ''}`);
  }
  const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
  const capitalized = joined.charAt(0).toUpperCase() + joined.slice(1);
  return `${amount < 0 ? 'Âm ' : ''}${capitalized} đồng`;
}

// Column classification regexes (normalized ASCII lowercase)
const SKIP_COL_RE = /\b(stt|no\.?|ma\b|code|tuan|ngay|date|sdt|dien thoai|phone|icd|bac|muc dat|level|email|ghi chu|note|mach|nhiet do|huyet ap|spo2|nhip tho|tan suat)\b/i;
const QTY_COL_RE = /(so luong|\bsl\b|\bqty\b|quantity)/i;
const UNIT_PRICE_COL_RE = /(don gia|unit price)/i;
const AMOUNT_COL_RE = /(thanh tien|\bamount\b|tri gia)/i;
const SCORE_COL_RE = /(\bdiem\b|\bscore\b|\bcc\b|\bqt\b|\bgk\b|\bck\b|muc 1)/i;
const WEIGHT_COL_RE = /(trong so|ty trong|\bweight\b)/i;
const NUMERIC_SUM_COL_RE = /(net weight|gross weight|khoi luong|so tiet|\blt\b|\bth\b|\bcong\b|so tien|thanh tien|so luong|\bsl\b|\bqty\b|quantity|tri gia|\bamount\b)/i;

export type TableAutoCalcMode = 'none' | 'finance' | 'score' | 'sum';

export interface TableColumnCalcSummary {
  colIndex: number;
  colLabel: string;
  sum: number;
  count: number;
  average: number | null;
  formattedSum: string;
  formattedAverage: string | null;
}

export interface TableAutoCalcResult {
  mode: TableAutoCalcMode;
  hasAnyData: boolean;
  qtyColIndex: number;
  unitPriceColIndex: number;
  amountColIndex: number;
  scoreColIndex: number;
  weightColIndex: number;
  totalLabel: string;
  colTotals: Record<number, TableColumnCalcSummary>;
  /** For score tables */
  scoreTotal: number | null;
  scoreAverage: number | null;
  scoreCount: number;
  weightTotal: number | null;
  weightedScore: number | null;
  /** For finance tables */
  amountTotal: number | null;
  amountInWords: string | null;
  /** Ready-to-display concise inline summary for left editor bar */
  summaryText: string;
}

export function isIgnoredCalcColumn(colLabel: string): boolean {
  const n = normCol(colLabel);
  if (!n) return true;
  // Allow "Số lượng", "Thành tiền", "Số tiền", "Điểm", "Khối lượng" even if partial words overlap
  if (/(so luong|thanh tien|so tien|tri gia|khoi luong|net weight|gross weight|so tiet|\bdiem\b|\bscore\b|trong so|ty trong)/.test(n)) {
    return false;
  }
  return SKIP_COL_RE.test(n);
}

const SUMMARY_ROW_LABEL_RE =
  /^(tổng điểm|tổng cộng|tổng hợp|tổng|cộng|total|subtotal)\b/i;

/**
 * Detect manual summary row labels ("Tổng", "Tổng điểm", "Tổng cộng", "Tổng hợp", "Cộng", "Total", "Subtotal").
 */
export function isSummaryRowLabel(text: string | null | undefined): boolean {
  const clean = (text || '').normalize('NFC').trim();
  if (!clean) return false;
  return SUMMARY_ROW_LABEL_RE.test(clean);
}

/**
 * Detect whether a table row is a manual summary row (checking col 0, or col 1 when col 0 is blank/STT).
 */
export function isSummaryTableRow(row: string[] | null | undefined): boolean {
  if (!row || row.length === 0) return false;
  if (isSummaryRowLabel(row[0])) return true;
  if (row.length > 1 && isSummaryRowLabel(row[1])) {
    const col0 = (row[0] || '').trim();
    if (!col0 || /^\d+\.?$/.test(col0)) return true;
  }
  return false;
}

const MEDICATION_TABLE_TITLE_RE =
  /\b(thuoc dieu tri|don thuoc|ke don|cap phat thuoc|danh muc thuoc)\b/i;
const MEDICATION_TABLE_COL_RE =
  /\b(ten hoat chat|ten thuoc|hoat chat|ham luong|lieu dung|cach dung|duong dung)\b/i;

/**
 * Medication / prescription tables mix incompatible dosage units (viên, ống, tuýp, hộp...)
 * and must NEVER be auto-summed into a "TỔNG CỘNG" footer row.
 */
export function isMedicationTable(table: StandardTableDef): boolean {
  const normCols = table.columns.map(normCol);
  const isFinance =
    normCols.some((c) => QTY_COL_RE.test(c)) &&
    normCols.some((c) => UNIT_PRICE_COL_RE.test(c)) &&
    normCols.some((c) => AMOUNT_COL_RE.test(c));
  if (isFinance) return false;

  const keyNorm = normCol(table.key);
  if (keyNorm === 'meds' || keyNorm === 'medications' || keyNorm === 'prescriptions') {
    return true;
  }
  const titleNorm = normCol(table.title || '');
  if (MEDICATION_TABLE_TITLE_RE.test(titleNorm)) {
    return true;
  }
  return normCols.some((c) => MEDICATION_TABLE_COL_RE.test(c));
}

/**
 * Detect whether a table qualifies for auto-calculation (finance, score/rubric, or numeric sum).
 */
export function isAutoCalcTable(table: StandardTableDef): boolean {
  if (isMedicationTable(table)) return false;
  const normCols = table.columns.map(normCol);
  const qtyColIndex = normCols.findIndex((c) => QTY_COL_RE.test(c));
  const unitPriceColIndex = normCols.findIndex((c) => UNIT_PRICE_COL_RE.test(c));
  const amountColIndex = normCols.findIndex((c) => AMOUNT_COL_RE.test(c));
  if (qtyColIndex !== -1 && unitPriceColIndex !== -1 && amountColIndex !== -1) return true;
  if (normCols.some((c, idx) => !isIgnoredCalcColumn(table.columns[idx]) && SCORE_COL_RE.test(c))) {
    return true;
  }
  return normCols.some(
    (c, idx) => !isIgnoredCalcColumn(table.columns[idx]) && NUMERIC_SUM_COL_RE.test(c)
  );
}

export function getAutoCalcDataRows(table: StandardTableDef, rows: string[][]): string[][] {
  if (!isAutoCalcTable(table)) return rows;
  return rows.filter((r) => !isSummaryTableRow(r));
}

export function analyzeTableAutoCalc(
  table: StandardTableDef,
  rows: string[][]
): TableAutoCalcResult {
  if (isMedicationTable(table)) {
    return {
      mode: 'none',
      hasAnyData: false,
      qtyColIndex: -1,
      unitPriceColIndex: -1,
      amountColIndex: -1,
      scoreColIndex: -1,
      weightColIndex: -1,
      totalLabel: 'TỔNG CỘNG',
      colTotals: {},
      scoreTotal: null,
      scoreAverage: null,
      scoreCount: 0,
      weightTotal: null,
      weightedScore: null,
      amountTotal: null,
      amountInWords: null,
      summaryText: '',
    };
  }

  const normCols = table.columns.map(normCol);
  const qtyColIndex = normCols.findIndex((c) => QTY_COL_RE.test(c));
  const unitPriceColIndex = normCols.findIndex((c) => UNIT_PRICE_COL_RE.test(c));
  const amountColIndex = normCols.findIndex((c) => AMOUNT_COL_RE.test(c));
  const scoreColIndex = normCols.findIndex((c) => SCORE_COL_RE.test(c) && !SKIP_COL_RE.test(c));
  const weightColIndex = normCols.findIndex((c) => WEIGHT_COL_RE.test(c));

  const isFinance = qtyColIndex !== -1 && unitPriceColIndex !== -1 && amountColIndex !== -1;
  const isScore = !isFinance && scoreColIndex !== -1;

  const sumIndices = new Set<number>();
  if (isFinance) {
    sumIndices.add(qtyColIndex);
    sumIndices.add(amountColIndex);
  }
  if (isScore) {
    normCols.forEach((c, idx) => {
      if (isIgnoredCalcColumn(table.columns[idx])) return;
      if (SCORE_COL_RE.test(c) || WEIGHT_COL_RE.test(c)) sumIndices.add(idx);
    });
  }
  normCols.forEach((c, idx) => {
    if (isIgnoredCalcColumn(table.columns[idx])) return;
    if (NUMERIC_SUM_COL_RE.test(c)) sumIndices.add(idx);
  });

  const mode: TableAutoCalcMode = isFinance
    ? 'finance'
    : isScore
    ? 'score'
    : sumIndices.size > 0
    ? 'sum'
    : 'none';

  const colTotals: Record<number, TableColumnCalcSummary> = {};
  let hasAnyData = false;

  const dataRows = rows.filter((r) => !isSummaryTableRow(r));

  if (mode !== 'none') {
    for (const ci of sumIndices) {
      let sum = 0;
      let count = 0;
      for (const r of dataRows) {
        const val = parseSmartNumber(r[ci] ?? '');
        if (val !== null) {
          sum += val;
          count++;
        }
      }
      if (count > 0) hasAnyData = true;
      colTotals[ci] = {
        colIndex: ci,
        colLabel: table.columns[ci],
        sum,
        count,
        average: count > 0 ? sum / count : null,
        formattedSum: count > 0 ? formatSmartNumber(sum, 2) : '',
        formattedAverage: count > 0 ? formatSmartNumber(sum / count, 2) : null,
      };
    }
  }

  let scoreTotal: number | null = null;
  let scoreAverage: number | null = null;
  let scoreCount = 0;
  let weightTotal: number | null = null;
  let weightedScore: number | null = null;

  if (isScore) {
    const primaryScore = colTotals[scoreColIndex];
    if (primaryScore && primaryScore.count > 0) {
      scoreTotal = primaryScore.sum;
      scoreCount = primaryScore.count;
      scoreAverage = primaryScore.sum / primaryScore.count;
    }
    if (weightColIndex !== -1) {
      let wSum = 0;
      let wCount = 0;
      let wScoreSum = 0;
      let wScoreCount = 0;
      for (const r of dataRows) {
        const w = parseSmartNumber(r[weightColIndex] ?? '');
        const sc = parseSmartNumber(r[scoreColIndex] ?? '');
        if (w !== null) {
          wSum += w;
          wCount++;
        }
        if (w !== null && sc !== null) {
          wScoreSum += (sc * w) / 100;
          wScoreCount++;
        }
      }
      if (wCount > 0) weightTotal = wSum;
      if (wScoreCount > 0) weightedScore = wScoreSum;
    }
  }

  let amountTotal: number | null = null;
  let amountInWords: string | null = null;
  if (isFinance && colTotals[amountColIndex] && colTotals[amountColIndex].count > 0) {
    amountTotal = colTotals[amountColIndex].sum;
    amountInWords = moneyAmountToVietnameseWords(amountTotal);
  }

  // Build concise summary bar text
  const parts: string[] = [];
  if (isFinance) {
    if (colTotals[qtyColIndex]?.count) {
      parts.push(`Tổng ${table.columns[qtyColIndex]}: ${colTotals[qtyColIndex].formattedSum}`);
    }
    if (amountTotal !== null) {
      parts.push(`Tổng tiền: ${formatSmartNumber(amountTotal, 0)}`);
    }
    if (amountInWords) {
      parts.push(`Bằng chữ: ${amountInWords}`);
    }
  } else if (isScore && scoreTotal !== null && scoreAverage !== null) {
    parts.push(`Tổng điểm: ${formatSmartNumber(scoreTotal, 2)}`);
    parts.push(`Trung bình: ${formatSmartNumber(scoreAverage, 2)}`);
    if (weightTotal !== null) {
      parts.push(`Tổng trọng số: ${formatSmartNumber(weightTotal, 2)}%`);
    }
    if (weightedScore !== null) {
      parts.push(`Điểm quy đổi: ${formatSmartNumber(weightedScore, 2)}`);
    }
  } else if (mode === 'sum') {
    for (const ci of Array.from(sumIndices).sort((a, b) => a - b)) {
      const ct = colTotals[ci];
      if (ct && ct.count > 0) {
        parts.push(`${ct.colLabel}: ${ct.formattedSum}`);
      }
    }
  }

  return {
    mode,
    hasAnyData,
    qtyColIndex,
    unitPriceColIndex,
    amountColIndex,
    scoreColIndex,
    weightColIndex,
    totalLabel: isScore ? 'Tổng điểm' : 'TỔNG CỘNG',
    colTotals,
    scoreTotal,
    scoreAverage,
    scoreCount,
    weightTotal,
    weightedScore,
    amountTotal,
    amountInWords,
    summaryText: parts.join(' | '),
  };
}

/**
 * Auto-compute Thành tiền = Số lượng × Đơn giá on a row when user edits Qty or Unit Price.
 * Also returns updated footerSummary["key:Bằng chữ"] if template has a "Bằng chữ" summary label.
 */
export function applyLineItemAutoCalc(
  table: StandardTableDef,
  rows: string[][],
  editedRowIndex: number,
  editedColIndex: number,
  currentFooterSummary: Record<string, string>
): { rows: string[][]; footerSummary: Record<string, string> } {
  const normCols = table.columns.map(normCol);
  const qtyIdx = normCols.findIndex((c) => QTY_COL_RE.test(c));
  const priceIdx = normCols.findIndex((c) => UNIT_PRICE_COL_RE.test(c));
  const amtIdx = normCols.findIndex((c) => AMOUNT_COL_RE.test(c));

  let nextRows = rows;
  if (
    qtyIdx !== -1 &&
    priceIdx !== -1 &&
    amtIdx !== -1 &&
    (editedColIndex === qtyIdx || editedColIndex === priceIdx)
  ) {
    const target = rows[editedRowIndex];
    if (target) {
      const qty = parseSmartNumber(target[qtyIdx] ?? '');
      const price = parseSmartNumber(target[priceIdx] ?? '');
      if (qty !== null && price !== null) {
        const computed = qty * price;
        nextRows = rows.map((r, ri) =>
          ri === editedRowIndex
            ? r.map((c, ci) => (ci === amtIdx ? formatSmartNumber(computed, 2) : c))
            : r
        );
      }
    }
  }

  let nextFooter = currentFooterSummary;
  if (table.footerSummaryLabels && table.footerSummaryLabels.length > 0) {
    const calc = analyzeTableAutoCalc(table, nextRows);
    for (const lbl of table.footerSummaryLabels) {
      const nl = normCol(lbl);
      if (nl.includes('bang chu') && calc.amountInWords) {
        nextFooter = { ...nextFooter, [`${table.key}:${lbl}`]: calc.amountInWords };
      } else if (nl.includes('tong tien') && calc.amountTotal !== null) {
        nextFooter = {
          ...nextFooter,
          [`${table.key}:${lbl}`]: formatSmartNumber(calc.amountTotal, 0),
        };
      }
    }
  }

  return { rows: nextRows, footerSummary: nextFooter };
}

/**
 * Compute Total & Average for CC-NN-01 horizontal score cards (Nghe, Đọc, Viết, Nói).
 */
export function computeCardScoresSummary(values: StandardFormValues): {
  count: number;
  total: number | null;
  average: number | null;
  formattedTotal: string;
  formattedAverage: string;
} {
  const keys = ['listening', 'reading', 'writing', 'speaking'];
  let sum = 0;
  let count = 0;
  for (const k of keys) {
    const n = parseScoreNumber(values.fields[k] ?? '');
    if (n !== null) {
      sum += n;
      count++;
    }
  }
  if (count === 0) {
    return {
      count: 0,
      total: null,
      average: null,
      formattedTotal: '',
      formattedAverage: '',
    };
  }
  const avg = sum / count;
  return {
    count,
    total: sum,
    average: avg,
    formattedTotal: formatSmartNumber(sum, 2),
    formattedAverage: formatSmartNumber(avg, 2),
  };
}
