/**
 * Tiện ích chuẩn hóa Unicode tiếng Việt (NFC), sửa lỗi vỡ dấu / khoảng trắng thừa
 * khi đọc tệp .pdf / .docx / .txt, và phát hiện cấu trúc gốc theo Phần / Bài / Câu.
 */

export interface OriginalSectionItem {
  id: string;
  order: number;
  title: string;
  content: string;
}

export interface StructureMismatchAnalysis {
  isMismatch: boolean;
  reason: string;
  detectedSections: OriginalSectionItem[];
  overlapScore: number;
}

// Mẫu nhận diện tên tệp bị giải mã sai bảng mã UTF-8 -> Latin-1 (vd: "de thi cuai kÃ")
const MOJIBAKE_PATTERN = /(?:Ã[\x80-\xBF]|Â[\x80-\xBF]|áº[\x80-\xBF]|á»[\x80-\xBF]|Ä[\x80-\xBF]|Æ[\x80-\xBF]|Å[\x80-\xBF]|â€)/;

// Một số cụm từ tiếng Việt rất phổ biến hay bị PDF tách khoảng trắng giữa âm tiết
const COMMON_BROKEN_SYLLABLES: Array<[RegExp, string]> = [
  [/\bkh\s+(ồng|ông|ống|ổng|ỗng|ộng|ong|ác|ác|í|óa|ó|ổ|ả|ởi|úc|i)\b/giu, 'kh$1'],
  [/\bnh\s+(ững|ững|iều|ân|ất|ận|ư|ỏ|ớ|à|ờ|ập|ắc|iệm|ánh|óm)\b/giu, 'nh$1'],
  [/\bth\s+(ực|ực|ời|ống|áng|ành|ế|ể|ì|ị|ứ|ương|ông|ường|êm|ay|u)\b/giu, 'th$1'],
  [/\bch\s+(ương|uyên|ính|ức|ủ|úng|ưa|ưa|ọn|ấm|ất|ỉ|ị|ỗ|uyển|ủ)\b/giu, 'ch$1'],
  [/\bng\s+(ười|ày|uồn|ân|hị|hiệm|hĩa|ắn|oài|ược|ôn|uyên)\b/giu, 'ng$1'],
  [/\bph\s+(ần|ương|áp|ận|ạm|òng|ụ|át|ải|ân|ục|í)\b/giu, 'ph$1'],
  [/\btr\s+(ong|ình|ên|ước|ả|ắc|ực|ung|ọng|ường|ạng|ách)\b/giu, 'tr$1'],
  [/\bqu\s+(ản|yết|yền|ý|an|ả|á|ốc|y)\b/giu, 'qu$1'],
  [/\bđ\s+(ược|ề|ầu|ơn|ối|ịnh|iều|ánh|ảm|ăng|ộ|úng|iểm|ọc|áp|óng|ộng)\b/giu, 'đ$1'],
  [/\bĐ\s+(ược|ề|ầu|ơn|ối|ịnh|iều|ánh|ảm|ăng|ộ|úng|iểm|ọc|áp|óng|ộng)\b/gu, 'Đ$1'],
  [/\bhi\s+(ện|ệu|ểu|ển|ền|ểm)\b/giu, 'hi$1'],
  [/\b(\p{L}+)\s+([\u0300-\u036f]+)/gu, '$1$2'],
];

// Bản đồ sửa nhanh các lỗi dấu PDF đặc thù (như "kh ồng" -> "không", "cuai kÃ" -> "cuối kỳ")
function applyExactOcrFixes(input: string): string {
  let out = input;
  out = out.replace(/(?<!\p{L})kh\s*ồng(?!\p{L})/giu, (m) => (m[0] === 'K' ? 'Không' : 'không'));
  out = out.replace(/(?<!\p{L})đề\s+c\s+ương(?!\p{L})/giu, (m) => (m[0] === 'Đ' ? 'Đề cương' : 'đề cương'));
  out = out.replace(/(?<!\p{L})cu\s*ai\s*k\s*Ã(?!\p{L})/giu, 'cuối kỳ');
  out = out.replace(/(?<!\p{L})cuai\s*ky(?!\p{L})/giu, 'cuối kỳ');
  return out;
}

/**
 * Thử giải mã lại chuỗi Latin-1 bị hiểu nhầm thành UTF-8 (an toàn cả trên browser và Node).
 */
export function repairMojibakeUtf8(raw: string): string {
  if (!raw || !MOJIBAKE_PATTERN.test(raw)) return raw;
  try {
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) {
      const code = raw.charCodeAt(i);
      if (code > 255) return raw;
      bytes[i] = code;
    }
    const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    if (!decoded.includes('\uFFFD')) {
      return decoded;
    }
    return raw;
  } catch {
    return raw;
  }
}

/**
 * Chuẩn hóa tên tệp tiếng Việt về Unicode NFC và khắc phục lỗi bảng mã.
 */
export function normalizeVietnameseFilename(rawName: string): string {
  if (!rawName) return 'tai_lieu.txt';
  let name = repairMojibakeUtf8(rawName).normalize('NFC');
  name = applyExactOcrFixes(name);
  // Xóa ký tự điều khiển và ký tự thay thế lạ
  name = name
    .replace(/[\u0000-\u001F\u007F\uFFFD]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
  // Loại bỏ khoảng trắng thừa trước phần mở rộng
  name = name.replace(/\s+\.(docx|pdf|txt|png|jpe?g|webp)$/i, '.$1');
  return name.normalize('NFC');
}

/**
 * Chuẩn hóa nội dung văn bản tiếng Việt:
 * - Sửa mojibake (nếu có)
 * - Đưa về Unicode NFC
 * - Nối dấu tổ hợp bị tách rời bởi khoảng trắng
 * - Xóa khoảng trắng thừa giữa các âm tiết bị PDF cắt vụn
 */
export function normalizeVietnameseText(rawText: string): string {
  if (!rawText) return '';
  let text = repairMojibakeUtf8(rawText).normalize('NFC');
  // Sửa dấu câu/ký tự vô hình từ PDF
  text = text
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  // Nối dấu tiếng Việt bị tách rời trước khi xử lý khoảng trắng
  text = text.replace(/\s+([\u0300-\u036f]+)/g, '$1');
  text = text.normalize('NFC');

  // Sửa cụm từ vỡ dấu / tách âm tiết phổ biến từ PDF
  text = applyExactOcrFixes(text);
  for (const [pattern, replacement] of COMMON_BROKEN_SYLLABLES) {
    text = text.replace(pattern, replacement);
  }

  // Làm sạch khoảng trắng thừa trong từng dòng (giữ nguyên xuống dòng đoạn)
  text = text
    .split('\n')
    .map((line) =>
      line
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\s+([,.;:!?])/g, '$1')
        .trimEnd()
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return text.normalize('NFC');
}

/**
 * Tạo tiêu đề hồ sơ sạch từ tên tệp tải lên.
 */
export function buildCleanTitleFromFilename(fileName: string): string {
  const normalized = normalizeVietnameseFilename(fileName);
  const withoutExt = normalized.replace(/\.(docx|pdf|txt)$/i, '');
  const spaced = withoutExt.replace(/[_-]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  return normalizeVietnameseText(spaced);
}

// --- Phát hiện & tách cấu trúc gốc theo Phần / Bài / Câu / Chương ---
const HEADING_LINE_REGEX =
  /^(?:(?:\[(?:Trang|Đoạn)\s+\d+\]\s*)?)(?<heading>(?:PHẦN|Phần|CHƯƠNG|Chương|BÀI|Bài|CÂU|Câu|MỤC|Mục|CHỦ ĐỀ|Chủ đề|CHUYÊN ĐỀ|Chuyên đề|PHỤ LỤC|Phụ lục)\s+(?:[IVXLC]+|\d+)(?:[.:)\-–—\s].*)?|[IVXLC]{1,5}\.\s+\S.{2,}|[A-Z]\.\s+\S.{2,}|\d{1,2}\.\s+[A-ZĐÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠ-Ỹ].{2,})$/u;

const NON_OUTLINE_KEYWORDS = [
  'đề thi',
  'đề kiểm tra',
  'bài tập',
  'câu hỏi',
  'trắc nghiệm',
  'tự luận',
  'đáp án',
  'giáo án',
  'phiếu học tập',
  'kiểm tra giữa kỳ',
  'kiểm tra cuối kỳ',
  'bài kiểm tra',
  'học phần',
  'môn học',
  'điểm số',
  'thời gian làm bài',
  'thang điểm',
  'hướng dẫn chấm',
  'phần i',
  'phần ii',
  'bài 1',
  'câu 1',
];

function stripSourceHeaderLines(text: string): string {
  return text
    .replace(/^=== NGUỒN:.*===\s*$/gm, '')
    .replace(/^\[Trang\s+\d+\]\s*$/gm, '')
    .replace(/^\[Đoạn\s+\d+\]\s*/gm, '')
    .trim();
}

/**
 * Tách nội dung tệp gốc thành danh sách các Phần / Bài / Câu nguyên vẹn.
 */
export function parseOriginalSections(rawText: string): OriginalSectionItem[] {
  const cleaned = stripSourceHeaderLines(normalizeVietnameseText(rawText));
  if (!cleaned) return [];

  const lines = cleaned.split('\n');
  const sections: OriginalSectionItem[] = [];
  let currentTitle = '';
  let currentBody: string[] = [];

  const flush = () => {
    const body = currentBody.join('\n').trim();
    if (!currentTitle && !body) return;
    sections.push({
      id: `orig-sec-${sections.length + 1}`,
      order: sections.length + 1,
      title: (currentTitle || `Phần ${sections.length + 1}`).slice(0, 155),
      content: body,
    });
    currentTitle = '';
    currentBody = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (currentBody.length > 0 && currentBody[currentBody.length - 1] !== '') {
        currentBody.push('');
      }
      continue;
    }

    const match = HEADING_LINE_REGEX.exec(line);
    const candidateHeading = match?.groups?.heading?.trim() || '';
    const isRealHeading =
      Boolean(candidateHeading) &&
      candidateHeading.length <= 130 &&
      !/[.!?]$/.test(candidateHeading.replace(/^(?:PHẦN|Phần|CHƯƠNG|Chương|BÀI|Bài|CÂU|Câu)\s+(?:[IVXLC]+|\d+)[.:]?\s*/u, ''));

    if (isRealHeading) {
      // Nếu phần mở đầu chỉ có thông tin chung ngắn, giữ làm Phần mở đầu
      flush();
      currentTitle = candidateHeading.replace(/[:\-–—]+$/, '').trim();
    } else {
      currentBody.push(line);
    }
  }
  flush();

  // Trường hợp tài liệu không có tiêu đề rõ ràng: tách theo các đoạn văn dài thành từng Phần
  if (sections.length <= 1 && cleaned.length > 180) {
    const blocks = cleaned
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter((b) => b.length > 0);
    if (blocks.length >= 2) {
      return blocks.slice(0, 30).map((block, idx) => {
        const firstLine = block.split('\n')[0].trim();
        const shortTitle =
          firstLine.length <= 80 && block.includes('\n')
            ? firstLine
            : `Phần ${idx + 1}`;
        const body =
          shortTitle === firstLine && block.includes('\n')
            ? block.slice(firstLine.length).trim()
            : block;
        return {
          id: `orig-sec-${idx + 1}`,
          order: idx + 1,
          title: shortTitle,
          content: body || block,
        };
      });
    }
  }

  return sections.slice(0, 40);
}

/**
 * Kiểm tra xem tệp nguồn nạp vào có không khớp với biểu mẫu đang chọn (ví dụ biểu mẫu 6 mục dự án) hay không.
 */
export function detectDocumentStructureMismatch(params: {
  sourceText: string;
  templateName: string;
  templateSectionTitles: string[];
}): StructureMismatchAnalysis {
  const cleanSource = stripSourceHeaderLines(normalizeVietnameseText(params.sourceText));
  if (cleanSource.length < 40) {
    return { isMismatch: false, reason: '', detectedSections: [], overlapScore: 1 };
  }

  const lowerSource = cleanSource.toLowerCase();
  const detectedSections = parseOriginalSections(cleanSource);

  // Đếm từ khóa khớp với tiêu đề các mục của biểu mẫu
  const templateWords = new Set(
    params.templateSectionTitles
      .join(' ')
      .toLowerCase()
      .split(/[\s,.;:/()\-–—]+/)
      .filter((w) => w.length >= 4)
  );

  let matchedWords = 0;
  for (const w of templateWords) {
    if (lowerSource.includes(w)) matchedWords += 1;
  }
  const overlapScore =
    templateWords.size > 0 ? matchedWords / Math.max(1, Math.min(templateWords.size, 12)) : 0;

  // Đếm từ khóa đặc trưng của bài tập / đề thi / giáo án
  const matchedNonOutline = NON_OUTLINE_KEYWORDS.filter((kw) => lowerSource.includes(kw));

  const isProjectTemplate = /đề cương|dự án|chuyển đổi số|kế hoạch/i.test(params.templateName);

  const hasAcademicPattern =
    matchedNonOutline.length >= 2 ||
    (isProjectTemplate &&
      detectedSections.some((s) => /^(?:CÂU|Câu|BÀI|Bài|PHẦN|Phần)\s+(?:[IVXLC]+|\d+)/u.test(s.title)));

  if (hasAcademicPattern && overlapScore < 0.45) {
    const sampleTags = matchedNonOutline.slice(0, 3).join(', ');
    return {
      isMismatch: true,
      reason: `Tệp nguồn có cấu trúc riêng (${detectedSections.length} Phần / Bài / Câu${
        sampleTags ? `, chứa "${sampleTags}"` : ''
      }) không khớp với biểu mẫu "${params.templateName}".`,
      detectedSections,
      overlapScore,
    };
  }

  if (detectedSections.length >= 3 && overlapScore < 0.2 && isProjectTemplate) {
    return {
      isMismatch: true,
      reason: `Phát hiện ${detectedSections.length} mục/phần riêng trong tài liệu gốc nhưng ít trùng khớp với biểu mẫu "${params.templateName}".`,
      detectedSections,
      overlapScore,
    };
  }

  return {
    isMismatch: false,
    reason: '',
    detectedSections,
    overlapScore,
  };
}
