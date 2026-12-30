import mammoth from 'mammoth';
import path from 'node:path';
import { PDFParse } from 'pdf-parse';
import {
  normalizeVietnameseFilename,
  normalizeVietnameseText,
} from '../../src/lib/vietnameseText.ts';
import type { ExtractedSource } from '../../src/types.ts';

const DEFAULT_MAX_UPLOAD_MB = 15;
const MAX_EXTRACTED_CHARS = 120000;

export function getMaxUploadBytes(): number {
  const raw = Number(process.env.MAX_UPLOAD_MB || DEFAULT_MAX_UPLOAD_MB);
  const mb = Number.isFinite(raw) && raw > 0 && raw <= 50 ? raw : DEFAULT_MAX_UPLOAD_MB;
  return mb * 1024 * 1024;
}

const DOCX_MIME_ALLOWLIST = new Set([
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream', // fallback when OS sends generic binary mime, verified by magic bytes
]);

const PDF_MIME_ALLOWLIST = new Set([
  'application/pdf',
  'application/x-pdf',
  'application/octet-stream',
]);

function hasZipMagicBytes(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) &&
    (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08)
  );
}

function hasPdfMagicBytes(buffer: Buffer): boolean {
  return (
    buffer.length >= 5 &&
    buffer[0] === 0x25 && // %
    buffer[1] === 0x50 && // P
    buffer[2] === 0x44 && // D
    buffer[3] === 0x46 && // F
    buffer[4] === 0x2d // -
  );
}

/**
 * Làm sạch chuỗi trích xuất, chuẩn hóa Unicode NFC, nối dấu tách rời và xóa khoảng trắng thừa.
 */
function sanitizeExtractedText(raw: string): string {
  const cleaned = normalizeVietnameseText(
    raw
      .replace(/\u0000/g, '')
      .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );

  if (cleaned.length > MAX_EXTRACTED_CHARS) {
    return `${cleaned.slice(0, MAX_EXTRACTED_CHARS)}\n\n[Đã rút gọn phần vượt quá ${MAX_EXTRACTED_CHARS} ký tự]`;
  }
  return cleaned;
}

function formatWithParagraphMarkers(rawText: string): { text: string; count: number } {
  const normalized = sanitizeExtractedText(rawText);
  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const numbered = paragraphs.map((p, idx) => `[Đoạn ${idx + 1}] ${p}`);
  return {
    text: numbered.join('\n\n'),
    count: paragraphs.length,
  };
}

export async function extractTextFromUploadedFile(file: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): Promise<ExtractedSource> {
  const maxBytes = getMaxUploadBytes();
  if (file.size <= 0 || file.buffer.length <= 0) {
    throw new Error('Tệp tải lên đang trống.');
  }
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`Dung lượng tệp vượt quá giới hạn cho phép (${mb} MB).`);
  }

  const normalizedOriginal = normalizeVietnameseFilename(path.basename(file.originalname));
  const safeName = normalizedOriginal
    .replace(/[^\p{L}\p{N}.\s\-()]/gu, '_')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .normalize('NFC');
  const ext = path.extname(safeName).toLowerCase();

  if (ext === '.docx') {
    if (!DOCX_MIME_ALLOWLIST.has(file.mimetype)) {
      throw new Error('MIME type của tệp .docx không hợp lệ.');
    }
    if (!hasZipMagicBytes(file.buffer)) {
      throw new Error('Tệp không đúng định dạng Microsoft Word (.docx) hợp lệ.');
    }

    const result = await mammoth.extractRawText({ buffer: file.buffer });
    const raw = (result.value || '').trim();
    if (!raw) {
      throw new Error('Không tìm thấy văn bản khả dụng trong tệp .docx này.');
    }

    const formatted = formatWithParagraphMarkers(raw);
    return {
      sourceType: 'docx',
      fileName: safeName,
      fileSizeBytes: file.size,
      totalUnits: formatted.count,
      unitLabel: 'đoạn văn',
      charCount: formatted.text.length,
      text: formatted.text,
    };
  }

  if (ext === '.pdf') {
    if (!PDF_MIME_ALLOWLIST.has(file.mimetype)) {
      throw new Error('MIME type của tệp .pdf không hợp lệ.');
    }
    if (!hasPdfMagicBytes(file.buffer)) {
      throw new Error('Tệp không đúng định dạng PDF hợp lệ.');
    }

    const parser = new PDFParse({ data: file.buffer });
    try {
      const parsed = await parser.getText();
      const pages = parsed.pages ?? [];
      let formattedText = '';
      let pageCount = parsed.total || pages.length || 1;

      if (pages.length > 0) {
        formattedText = pages
          .map((page, idx) => {
            const pText = (page.text || '').trim();
            return pText ? `[Trang ${page.num ?? idx + 1}]\n${pText}` : '';
          })
          .filter(Boolean)
          .join('\n\n');
      } else {
        formattedText = (parsed.text || '').trim();
      }

      const cleaned = sanitizeExtractedText(formattedText);
      if (!cleaned) {
        throw new Error(
          'Không thể trích xuất văn bản từ tệp PDF (tệp có thể là ảnh quét chưa qua OCR).'
        );
      }

      return {
        sourceType: 'pdf',
        fileName: safeName,
        fileSizeBytes: file.size,
        totalUnits: pageCount,
        unitLabel: 'trang',
        charCount: cleaned.length,
        text: cleaned,
      };
    } finally {
      await parser.destroy().catch(() => {});
    }
  }

  if (ext === '.txt') {
    const allowedTxt = new Set(['text/plain', 'application/octet-stream', 'text/markdown']);
    if (file.mimetype && !allowedTxt.has(file.mimetype)) {
      throw new Error('MIME type của tệp .txt không hợp lệ.');
    }
    // Reject obvious binary files containing null bytes
    if (file.buffer.subarray(0, 4096).includes(0)) {
      throw new Error('Tệp .txt chứa dữ liệu nhị phân không hợp lệ.');
    }
    const raw = file.buffer.toString('utf8').trim();
    if (!raw) {
      throw new Error('Không tìm thấy văn bản khả dụng trong tệp .txt này.');
    }
    const formatted = formatWithParagraphMarkers(raw);
    return {
      sourceType: 'txt',
      fileName: safeName,
      fileSizeBytes: file.size,
      totalUnits: formatted.count,
      unitLabel: 'đoạn văn',
      charCount: formatted.text.length,
      text: formatted.text,
    };
  }

  throw new Error('Chỉ hỗ trợ tệp định dạng .docx, .pdf hoặc .txt.');
}
