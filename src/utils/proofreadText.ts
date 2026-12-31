import type {
  StandardFormTemplate,
  StandardFormValues,
} from '../data/standardTemplates135.ts';

const ADMIN_END_TOKEN = '__ADMIN_END_SLASH_DOT__';

const VI_WORD_TYPOS: Array<[RegExp, string]> = [
  [/(^|[\s,.;:!?()\[\]"'–-])ko(?=$|[\s,.;:!?()\[\]"'–-])/gi, '$1không'],
  [/(^|[\s,.;:!?()\[\]"'–-])đc(?=$|[\s,.;:!?()\[\]"'–-])/gi, '$1được'],
  [/(^|[\s,.;:!?()\[\]"'–-])dc(?=$|[\s,.;:!?()\[\]"'–-])/gi, '$1được'],
  [/(^|[\s,.;:!?()\[\]"'–-])vs(?=$|[\s,.;:!?()\[\]"'–-])/gi, '$1với'],
  [/(^|[\s,.;:!?()\[\]"'–-])ntn(?=$|[\s,.;:!?()\[\]"'–-])/gi, '$1như thế nào'],
  [/(^|[\s,.;:!?()\[\]"'–-])ng(?=$|[\s,.;:!?()\[\]"'–-])/gi, '$1người'],
  [/(^|[\s,.;:!?()\[\]"'–-])trc(?=$|[\s,.;:!?()\[\]"'–-])/gi, '$1trước'],
  // Only replace lowercase "bn" in regular prose (avoid BN01, BN:, Vitamin, etc.)
  [/(^|[\s,.;:!?()\[\]"'–-])bn(?=$|[\s,.;:!?()\[\]"'–-])/g, '$1bệnh nhân'],
];

const CONNECTORS_NEED_COMMA = [
  'tuy nhiên',
  'ngoài ra',
  'đồng thời',
  'bên cạnh đó',
  'mặt khác',
  'do đó',
  'vì vậy',
];

const CLAUSE_SPLIT_WORDS = ['tuy nhiên', 'do đó', 'vì vậy', 'nhưng', 'song'];

function matchCase(source: string, replacement: string): string {
  if (!source) return replacement;
  const first = source[0];
  if (first && first === first.toUpperCase() && first !== first.toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function normalizeVietnameseKey(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function capitalizeFirstAlpha(text: string): string {
  if (!text) return text;
  const idx = text.search(/\p{L}/u);
  if (idx === -1) return text;
  return text.slice(0, idx) + text[idx].toUpperCase() + text.slice(idx + 1);
}

function replaceSpokenVietnamesePunctuation(raw: string): string {
  let out = ` ${raw.normalize('NFC')} `;
  // Order matters: multi-word phrases first before single-word aliases
  out = out
    .replace(/\s+dấu\s+chấm\s+phẩy\s+/gi, '; ')
    .replace(/\s+chấm\s+phẩy\s+/gi, '; ')
    .replace(/\s+dấu\s+hai\s+chấm\s+/gi, ': ')
    .replace(/\s+hai\s+chấm\s+/gi, ': ')
    .replace(/\s+xuống\s+dòng\s+/gi, '\n')
    .replace(/\s+dấu\s+phẩy\s+/gi, ', ')
    .replace(/\s+phẩy\s+/gi, ', ')
    .replace(/\s+dấu\s+chấm\s+/gi, '. ')
    .replace(/\s+chấm\s+/gi, '. ');
  return out;
}

export interface AutoPunctuateResult {
  text: string;
  prefixSep: '' | ', ' | '. ';
  capitalizeNext: boolean;
}

const SPEECH_CLAUSE_CONNECTORS = [
  'tuy nhiên',
  'ngoài ra',
  'đồng thời',
  'kèm theo',
  'sau đó',
  'đặc biệt',
  'do đó',
  'vì vậy',
  'nhưng',
  'song',
  'nên',
  'mà',
];

const SPEECH_SENTENCE_STARTERS = [
  'hiện tại',
  'bệnh nhân',
  'người bệnh',
  'tiền sử',
  'khám thấy',
  'kết quả',
  'đề nghị',
  'lưu ý',
  'hẹn',
];

function applyIntraUtteranceVietnamesePunctuation(input: string): string {
  let s = input;

  // 1. Split into new sentences before starter phrases when preceding clause already has >= 6 words
  for (const starter of SPEECH_SENTENCE_STARTERS) {
    const re = new RegExp(`([^.!?\\n])\\s+(${starter})(?=\\s|,|\\.|$)`, 'gi');
    s = s.replace(re, (match, prevChar: string, phrase: string, offset: number, whole: string) => {
      const upToHere = whole.slice(0, offset + 1);
      const lastSentBreak = Math.max(
        upToHere.lastIndexOf('.'),
        upToHere.lastIndexOf('!'),
        upToHere.lastIndexOf('?'),
        upToHere.lastIndexOf('\n')
      );
      const currentClause = upToHere.slice(lastSentBreak + 1).trim();
      const wordCount = currentClause.split(/\s+/).filter(Boolean).length;
      if (wordCount < 6) return match;
      // Avoid breaking phrases like "đã hẹn" or "tới hẹn" or "tiếp nhận bệnh nhân"
      if (starter === 'hẹn' && /(đã|sẽ|tái|đúng|theo|giờ|lịch)\s*$/i.test(currentClause)) {
        return match;
      }
      if (
        (starter === 'bệnh nhân' || starter === 'người bệnh') &&
        /(cho|của|với|theo|đối với|khám|hỏi|hướng dẫn|tư vấn|gặp)\s*$/i.test(currentClause)
      ) {
        return match;
      }
      const trimmedPrev = prevChar.replace(/[,;:\s]+$/, '');
      const capPhrase = capitalizeFirstAlpha(phrase);
      return `${trimmedPrev}. ${capPhrase}`;
    });
  }

  // 2. Insert ", " before mid-sentence connectors when no punctuation already precedes them
  for (const conn of SPEECH_CLAUSE_CONNECTORS) {
    const re = new RegExp(`([^,.;:!?–\\-\\(\\[\\n\\s]\\s+)(${conn})(?=\\s|,|\\.|$)`, 'gi');
    s = s.replace(re, (match, before: string, phrase: string, offset: number, whole: string) => {
      if (/[.!?]\s*$/.test(before)) return match;
      const prevContext = whole.slice(Math.max(0, offset - 12), offset + before.length).toLowerCase();
      // Keep natural Vietnamese phrases intact (e.g. "không nên", "chưa nên", "rất đặc biệt")
      if (conn === 'nên' && /(không|chưa|chẳng|có)\s+$/i.test(prevContext)) return match;
      if (conn === 'mà' && /(không|chẳng|chưa)\s+$/i.test(prevContext)) return match;
      if (conn === 'đặc biệt' && /(rất|không|khá|cực kỳ)\s+$/i.test(prevContext)) return match;
      if (conn === 'kèm theo' && /(được|có|và)\s+$/i.test(prevContext)) return match;
      return `${before.trimEnd()}, ${phrase}`;
    });
  }

  // Clean accidental duplicate marks and ensure capitalization after new sentence boundaries
  s = s
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:])([,;:])+/g, '$1')
    .replace(/,\./g, '.')
    .replace(/\.,/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/([,.;:!?])([^\s\d.,;:!?\n])/g, '$1 $2')
    .replace(/([.!?]\s+)(\p{L})/gu, (_, p1: string, ch: string) => p1 + ch.toUpperCase());

  return s;
}

/**
 * 100% local speech-to-text punctuation helper.
 * Converts spoken Vietnamese punctuation keywords, infers pauses
 * (450ms–1000ms => ", ", >1000ms => ". " + capitalize), and detects
 * natural intra-utterance commas & sentence boundaries inside long segments.
 */
export function autoPunctuateSpeech(
  rawTranscript: string,
  lang: string,
  pauseGapMs: number
): AutoPunctuateResult {
  let text = (rawTranscript || '').normalize('NFC').trim();
  if (!text) {
    return { text: '', prefixSep: '', capitalizeNext: false };
  }

  const isVi = (lang || 'vi-VN').toLowerCase().startsWith('vi');
  if (isVi) {
    text = replaceSpokenVietnamesePunctuation(text);
  }

  text = text
    .replace(/[ \t]+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:])([,;:])+/g, '$1')
    .replace(/\.{2,}/g, '.')
    .replace(/,\./g, '.')
    .replace(/\.,/g, '.')
    .replace(/([,.;:!?])([^\s\d.,;:!?\n])/g, '$1 $2')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .trim();

  if (isVi) {
    text = applyIntraUtteranceVietnamesePunctuation(text);
  }

  let prefixSep: '' | ', ' | '. ' = '';
  let capitalizeNext = false;
  if (pauseGapMs > 1000) {
    prefixSep = '. ';
    capitalizeNext = true;
  } else if (pauseGapMs >= 450) {
    prefixSep = ', ';
    capitalizeNext = false;
  }

  if (capitalizeNext) {
    text = capitalizeFirstAlpha(text);
  }

  return { text, prefixSep, capitalizeNext };
}

/**
 * Merges a dictated segment cleanly into an existing field/cell text using pause-aware separators.
 */
export function mergeDictatedSegment(
  existing: string,
  segment: AutoPunctuateResult
): string {
  const cur = (existing || '').normalize('NFC').trimEnd();
  const seg = segment.text;
  if (!seg) return existing;
  if (!cur) {
    return capitalizeFirstAlpha(seg);
  }
  const lastChar = cur.slice(-1);
  if (lastChar === '\n') {
    return `${cur}${capitalizeFirstAlpha(seg)}`;
  }
  if (/[.!?]/.test(lastChar)) {
    return `${cur} ${capitalizeFirstAlpha(seg)}`;
  }
  if (/[,;:]/.test(lastChar)) {
    return `${cur} ${seg}`;
  }
  if (/^[,.;:!?\n]/.test(seg)) {
    return `${cur}${seg}`;
  }
  if (segment.prefixSep === '. ') {
    return `${cur}. ${capitalizeFirstAlpha(seg)}`;
  }
  if (segment.prefixSep === ', ') {
    return `${cur}, ${seg}`;
  }
  return `${cur} ${seg}`;
}

/**
 * Cleans punctuation, removes duplicate marks, capitalizes sentence starts,
 * and adds a trailing period for longer dictated passages when missing.
 */
export function finalizeDictatedText(raw: string): string {
  const input = (raw || '').normalize('NFC');
  if (!input.trim()) return input;

  const lines = input.split('\n').map((line) => {
    let s = line.trim();
    if (!s) return '';
    s = s.replace(/\s+\.\/\.\s*$/g, ` ${ADMIN_END_TOKEN}`);
    s = s.replace(/\.\/\.\s*$/g, ADMIN_END_TOKEN);
    s = s
      .replace(/[ \t]+/g, ' ')
      .replace(/\s+([,.;:!?])/g, '$1')
      .replace(/([,;:])([,;:])+/g, '$1')
      .replace(/\.{2,}/g, '.')
      .replace(/,\./g, '.')
      .replace(/\.,/g, '.')
      .replace(/([,.;:!?])([^\s\d.,;:!?\n])/g, '$1 $2');

    // Also apply intra-utterance punctuation polish before closing sentence
    s = applyIntraUtteranceVietnamesePunctuation(s);

    // Capitalize start of line and after . ! ?
    s = capitalizeFirstAlpha(s);
    s = s.replace(/([.!?]\s+)(\p{L})/gu, (_, p1: string, ch: string) => p1 + ch.toUpperCase());

    const cleanCheck = s.replace(ADMIN_END_TOKEN, '').trim();
    if (
      cleanCheck.length > 0 &&
      !s.endsWith(ADMIN_END_TOKEN) &&
      !/[.!?;:)]$/.test(s)
    ) {
      s += '.';
    }

    s = s.replace(ADMIN_END_TOKEN, './.');
    return s;
  });

  return lines.join('\n');
}

function splitLongSentenceAtBoundary(sentence: string): string {
  const words = sentence.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 22 || /[.!?]$/.test(sentence.trim())) {
    return sentence;
  }

  let current = sentence.trim();
  // Try up to 4 clause splits so very long passages break cleanly
  for (let pass = 0; pass < 4; pass += 1) {
    const tokens = current.split(/\s+/).filter(Boolean);
    if (tokens.length <= 22) break;

    let bestIdx = -1;
    let bestWord = '';
    const minSearch = 5;
    const maxSearch = current.length - 10;

    for (const cw of CLAUSE_SPLIT_WORDS) {
      const re = new RegExp(`(?:,\\s*|\\s+)(${cw})(?=\\s)`, 'gi');
      let m: RegExpExecArray | null;
      while ((m = re.exec(current)) !== null) {
        const pos = m.index;
        if (pos < minSearch || pos > maxSearch) continue;
        const leftPart = current.slice(0, pos).trim();
        const leftWords = leftPart.split(/\s+/).filter(Boolean).length;
        if (leftWords >= 6 && leftWords <= 24) {
          bestIdx = pos;
          bestWord = m[1];
          break;
        }
      }
      if (bestIdx !== -1) break;
    }

    if (bestIdx === -1) break;

    const before = current.slice(0, bestIdx).replace(/[,;:\s]+$/, '');
    const afterStart = current.slice(bestIdx).replace(/^[,\s]+/, '');
    const capitalizedAfter =
      bestWord[0].toUpperCase() + afterStart.slice(1);
    current = `${before}. ${capitalizedAfter}`;

    // Only keep looping on the tail after the last period
    const lastDot = current.lastIndexOf('. ');
    const tailWords = lastDot !== -1 ? current.slice(lastDot + 2).split(/\s+/).filter(Boolean).length : 0;
    if (tailWords <= 22) break;
  }

  return current;
}

function fixCommonVietnameseTypos(line: string): string {
  let s = line;
  for (const [pattern, replacement] of VI_WORD_TYPOS) {
    s = s.replace(pattern, (match, prefix: string) => {
      const wordPart = match.slice(prefix.length);
      return prefix + matchCase(wordPart, replacement);
    });
  }
  // Standalone lowercase "k" -> "không" (never touch "Vitamin K", uppercase "K", "k.", or alphanumeric codes)
  s = s.replace(
    /(^|[\s,.;:!?()\[\]"'–-])(k)(?=$|[\s,.;:!?()\[\]"'–-])/g,
    (full, prefix: string, _k: string, offset: number, whole: string) => {
      const prevSlice = whole.slice(Math.max(0, offset - 12), offset).toLowerCase();
      if (/(vitamin|nhóm|loại|điểm|mã|hệ số)\s*$/.test(prevSlice)) return full;
      return `${prefix}không`;
    }
  );
  return s;
}

/**
 * Proofreads a single prose field/paragraph 100% locally in the browser.
 */
export function proofreadSentenceText(raw: string): string {
  const input = (raw || '').normalize('NFC');
  if (!input.trim()) return raw;

  // Skip pure numbers, dates, vitals (e.g. 120/80, 37,5), phone numbers, ICD-10 codes
  const trimmedAll = input.trim();
  if (/^[\d\s.,/:\-+%°()]+$/.test(trimmedAll)) return raw;
  if (/^[A-Z]\d{2}(\.\d{1,2})?$/i.test(trimmedAll)) return raw;

  const lines = input.split('\n').map((line) => {
    let s = line.trim();
    if (!s) return '';

    const hadAdminEnd = /\.\/\.\s*$/.test(s);
    if (hadAdminEnd) {
      s = s.replace(/\.\/\.\s*$/, ADMIN_END_TOKEN);
    }

    // 1. Normalize spacing & punctuation
    s = s
      .replace(/[ \t]+/g, ' ')
      .replace(/\s+([,.;:!?])/g, '$1')
      .replace(/([,;:])([,;:])+/g, '$1')
      .replace(/\.{2,}/g, '.')
      .replace(/,\./g, '.')
      .replace(/\.,/g, '.')
      .replace(/([,.;:!?])([^\s\d.,;:!?\n])/g, '$1 $2');

    // 2. Fix common typos
    s = fixCommonVietnameseTypos(s);

    // 3. Insert comma before mid-sentence connectors if missing
    for (const conn of CONNECTORS_NEED_COMMA) {
      const re = new RegExp(`([^,.;:!?–\\-\\(\\[\\n\\s]\\s+)(${conn})(?=\\s|,|\\.|$)`, 'gi');
      s = s.replace(re, (match, before: string, phrase: string) => {
        // Skip if at the very start of a sentence (e.g. after ". " or beginning)
        if (/[.!?]\s*$/.test(before)) return match;
        return `${before.trimEnd()}, ${phrase}`;
      });
    }

    // 4. Split overly long (>22 words) unpunctuated clauses at natural boundaries
    const sentenceChunks = s.split(/(?<=[.!?])\s+/);
    s = sentenceChunks.map((chunk) => splitLongSentenceAtBoundary(chunk)).join(' ');

    // 5. Final punctuation & capitalization polish
    s = s
      .replace(/\s+([,.;:!?])/g, '$1')
      .replace(/([,;:])([,;:])+/g, '$1')
      .replace(/\.{2,}/g, '.')
      .replace(/,\./g, '.')
      .replace(/\.,/g, '.')
      .replace(/([,.;:!?])([^\s\d.,;:!?\n])/g, '$1 $2');

    s = capitalizeFirstAlpha(s);
    s = s.replace(/([.!?]\s+)(\p{L})/gu, (_, p1: string, ch: string) => p1 + ch.toUpperCase());

    // 6. Add trailing period if prose line lacks ending punctuation
    const wordCount = s.replace(ADMIN_END_TOKEN, '').trim().split(/\s+/).filter(Boolean).length;
    if (
      !hadAdminEnd &&
      (wordCount >= 6 || s.length >= 28) &&
      !/[.!?;:)]$/.test(s)
    ) {
      s += '.';
    }

    if (hadAdminEnd) {
      s = s.replace(ADMIN_END_TOKEN, './.');
    }
    return s;
  });

  return lines.join('\n');
}

const SKIP_LABEL_RE =
  /\b(ma|ma so|so hieu|so:|so van ban|icd|icd-?10|ngay|thang|nam|tuoi|ngay sinh|dob|dien thoai|sdt|so dien thoai|email|website|so luong|don gia|thanh tien|tong|tong tien|chi phi|mach|nhiet do|huyet ap|nhip tho|spo2|can nang|chieu cao|bmi|stt|bhyt|cccd|cmnd|mst|ma so thue|so tai khoan|stk|code|phone|qty|price|date|age)\b/;

const PROSE_LABEL_RE =
  /\b(ly do|mo ta|noi dung|ghi chu|ket luan|loi dan|dan do|dien giai|dien bien|tom tat|tien su|benh su|trieu chung|kham|chan doan|huong xu tri|xu tri|de nghi|kien nghi|y kien|muc tieu|ke hoach|nhan xet|danh gia|can cu|kinh gui|tom luoc|giai phap|yeu cau|cam ket|chinh sach|quy dinh|reason|description|content|note|conclusion|advice|summary|diagnosis|remark|comment)\b/;

function isProseFieldOrColumn(keyOrLabel: string): boolean {
  const n = normalizeVietnameseKey(keyOrLabel);
  if (!n) return false;
  if (SKIP_LABEL_RE.test(n)) return false;
  return PROSE_LABEL_RE.test(n);
}

/**
 * Runs 100% local proofreading on eligible prose fields/sections/table columns before DOCX/PDF export.
 * Never touches codes, ICD-10, dates, phone numbers, quantities, prices, or vital signs.
 */
export function proofreadBeforeExport(
  values: StandardFormValues,
  template: StandardFormTemplate,
  _templateDomain?: string
): { values: StandardFormValues; changedCount: number } {
  let changedCount = 0;

  const fieldLabelMap = new Map<string, string>();
  for (const f of template.fields || []) {
    fieldLabelMap.set(f.key, `${f.key} ${f.label}`);
  }
  const sectionLabelMap = new Map<string, string>();
  for (const s of template.sections || []) {
    sectionLabelMap.set(s.key, `${s.key} ${s.heading}`);
  }

  // 1. Eligible fields
  const nextFields: Record<string, string> = { ...values.fields };
  for (const [k, rawVal] of Object.entries(values.fields)) {
    if (!rawVal || !rawVal.trim()) continue;
    const hint = fieldLabelMap.get(k) || k;
    if (!isProseFieldOrColumn(hint)) continue;
    const fixed = proofreadSentenceText(rawVal);
    if (fixed !== rawVal) {
      nextFields[k] = fixed;
      changedCount += 1;
    }
  }

  // 2. Eligible sections (all template sections are prose blocks unless explicitly skipped)
  const nextSections: Record<string, string> = { ...values.sections };
  for (const [k, rawVal] of Object.entries(values.sections)) {
    if (!rawVal || !rawVal.trim()) continue;
    const hint = sectionLabelMap.get(k) || k;
    if (SKIP_LABEL_RE.test(normalizeVietnameseKey(hint)) && !PROSE_LABEL_RE.test(normalizeVietnameseKey(hint))) {
      continue;
    }
    const fixed = proofreadSentenceText(rawVal);
    if (fixed !== rawVal) {
      nextSections[k] = fixed;
      changedCount += 1;
    }
  }

  // 3. Eligible prose columns in tables (e.g., Ghi chú, Diễn giải, Mô tả, Kết luận, Cách dùng)
  const nextTables: Record<string, string[][]> = { ...values.tables };
  for (const tbl of template.tables || []) {
    const rows = values.tables[tbl.key];
    if (!Array.isArray(rows) || rows.length === 0) continue;
    const proseCols = tbl.columns.map((colName) => isProseFieldOrColumn(colName));
    if (!proseCols.some(Boolean)) continue;

    let tableChanged = false;
    const updatedRows = rows.map((row) =>
      row.map((cell, ci) => {
        if (!proseCols[ci] || !cell || !cell.trim()) return cell;
        const fixed = proofreadSentenceText(cell);
        if (fixed !== cell) {
          tableChanged = true;
          changedCount += 1;
        }
        return fixed;
      })
    );
    if (tableChanged) {
      nextTables[tbl.key] = updatedRows;
    }
  }

  return {
    values:
      changedCount > 0
        ? {
            ...values,
            fields: nextFields,
            sections: nextSections,
            tables: nextTables,
          }
        : values,
    changedCount,
  };
}
