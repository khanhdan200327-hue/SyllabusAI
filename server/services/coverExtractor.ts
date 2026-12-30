import JSZip from 'jszip';
import mammoth from 'mammoth';
import path from 'node:path';
import { PDFParse } from 'pdf-parse';
import {
  normalizeVietnameseFilename,
  normalizeVietnameseText,
} from '../../src/lib/vietnameseText.ts';
import { getMaxUploadBytes } from './fileExtractor.ts';

export interface ExtractedCoverResponse {
  sourceType: 'pdf' | 'docx';
  fileName: string;
  pageCount: number;
  coverText: string;
  bodyText: string;
  embeddedImageDataUrl: string | null;
  embeddedImageMime: string | null;
  suggestedTitle: string;
  suggestedYear: string;
}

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
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  );
}

function cleanText(raw: string): string {
  return normalizeVietnameseText(
    raw
      .replace(/\u0000/g, '')
      .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}

function inferYear(text: string): string {
  const m = text.match(/\b(202[0-9]|203[0-5])\b/);
  return m ? m[1] : String(new Date().getFullYear());
}

function inferSuggestedTitle(coverText: string, fileName: string): string {
  const lines = coverText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length >= 6 && l.length <= 140);
  if (lines.length > 0) {
    // Chọn dòng tiêu đề nổi bật nhất (ưu tiên dòng đầu hoặc dòng có chữ hoa)
    const best = lines.find((l) => !/^trang\s+\d+/i.test(l) && !/^mục\s+lục/i.test(l)) || lines[0];
    return best.slice(0, 120);
  }
  return fileName.replace(/\.(docx|pdf)$/i, '').replace(/[_-]+/g, ' ').trim();
}

function mimeFromImageExt(ext: string): string | null {
  const low = ext.toLowerCase();
  if (low === '.png') return 'image/png';
  if (low === '.jpg' || low === '.jpeg') return 'image/jpeg';
  if (low === '.webp') return 'image/webp';
  return null;
}

function xmlDecodeEntities(xml: string): string {
  return xml
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function extractPlainTextFromWordXml(xmlChunk: string): string {
  // Chèn xuống dòng tại mỗi thẻ đoạn văn </w:p> và ngắt dòng <w:br/>
  const withBreaks = xmlChunk
    .replace(/<w:br\b[^>]*\/>/gi, '\n')
    .replace(/<\/w:p>/gi, '\n')
    .replace(/<\/w:tr>/gi, '\n')
    .replace(/<\/w:tc>/gi, '  ')
    .replace(/<[^>]+>/g, '');
  return cleanText(xmlDecodeEntities(withBreaks));
}

export async function extractCoverAndBodyFromFile(file: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): Promise<ExtractedCoverResponse> {
  const maxBytes = getMaxUploadBytes();
  if (file.size <= 0 || file.buffer.length <= 0) {
    throw new Error('Tệp tải lên đang trống.');
  }
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`Dung lượng tệp vượt quá giới hạn cho phép (${mb} MB).`);
  }

  const safeName = normalizeVietnameseFilename(path.basename(file.originalname))
    .replace(/[^\p{L}\p{N}.\s\-()]/gu, '_')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .normalize('NFC');
  const ext = path.extname(safeName).toLowerCase();

  if (ext === '.pdf') {
    if (!hasPdfMagicBytes(file.buffer)) {
      throw new Error('Tệp không đúng định dạng PDF hợp lệ.');
    }

    const parser = new PDFParse({ data: file.buffer });
    try {
      const parsed = await parser.getText();
      const pages = parsed.pages ?? [];
      const pageCount = parsed.total || pages.length || 1;

      let coverText = '';
      let bodyText = '';

      if (pages.length > 0) {
        coverText = cleanText(pages[0]?.text || '');
        if (pages.length > 1) {
          bodyText = cleanText(
            pages
              .slice(1)
              .map((page, idx) => {
                const pText = (page.text || '').trim();
                return pText ? `[Trang ${page.num ?? idx + 2}]\n${pText}` : '';
              })
              .filter(Boolean)
              .join('\n\n')
          );
        }
      } else {
        const allText = cleanText(parsed.text || '');
        coverText = allText.slice(0, 900);
        bodyText = allText.length > 900 ? allText.slice(900).trim() : '';
      }

      return {
        sourceType: 'pdf',
        fileName: safeName,
        pageCount,
        coverText,
        bodyText,
        embeddedImageDataUrl: null,
        embeddedImageMime: null,
        suggestedTitle: inferSuggestedTitle(coverText, safeName),
        suggestedYear: inferYear(`${coverText} ${safeName}`),
      };
    } finally {
      await parser.destroy().catch(() => {});
    }
  }

  if (ext === '.docx') {
    if (!hasZipMagicBytes(file.buffer)) {
      throw new Error('Tệp không đúng định dạng Microsoft Word (.docx) hợp lệ.');
    }

    const zip = await JSZip.loadAsync(file.buffer);

    // 1. Tìm ảnh bìa nhúng lớn nhất trong word/media/*
    let bestImageDataUrl: string | null = null;
    let bestImageMime: string | null = null;
    let bestImageSize = 0;

    const mediaEntries = Object.keys(zip.files).filter((k) =>
      k.toLowerCase().startsWith('word/media/')
    );

    for (const entryName of mediaEntries) {
      const entry = zip.files[entryName];
      if (!entry || entry.dir) continue;
      const mime = mimeFromImageExt(path.extname(entryName));
      if (!mime) continue;
      const imgBuf = await entry.async('nodebuffer');
      // Bỏ qua icon nhỏ (< 4KB) và ảnh quá lớn (> 7MB)
      if (imgBuf.length < 4096 || imgBuf.length > 7 * 1024 * 1024) continue;
      if (imgBuf.length > bestImageSize) {
        bestImageSize = imgBuf.length;
        bestImageMime = mime;
        bestImageDataUrl = `data:${mime};base64,${imgBuf.toString('base64')}`;
      }
    }

    // 2. Tách trang 1 (bìa) và nội dung từ trang 2 trở đi dựa trên ngắt trang XML
    let coverText = '';
    let bodyText = '';
    let pageCount = 1;

    const docXmlEntry = zip.file('word/document.xml');
    if (docXmlEntry) {
      const xml = await docXmlEntry.async('text');
      const breakMarkerRegex = /<w:br\b[^>]*w:type="page"[^>]*\/?>|<w:lastRenderedPageBreak\b[^>]*\/?>/i;
      const match = breakMarkerRegex.exec(xml);
      if (match && match.index > 0) {
        const part1 = xml.slice(0, match.index);
        const part2 = xml.slice(match.index + match[0].length);
        coverText = extractPlainTextFromWordXml(part1);
        bodyText = extractPlainTextFromWordXml(part2);
        const extraBreaks = (part2.match(/<w:br\b[^>]*w:type="page"[^>]*\/?>|<w:lastRenderedPageBreak\b[^>]*\/?>/gi) || []).length;
        pageCount = 2 + extraBreaks;
      }
    }

    // Dự phòng nếu tệp .docx không có thẻ ngắt trang tường minh
    if (!bodyText) {
      const fullRes = await mammoth.extractRawText({ buffer: file.buffer });
      const fullText = cleanText(fullRes.value || '');
      const paragraphs = fullText.split(/\n{2,}/).filter(Boolean);
      if (paragraphs.length > 3) {
        coverText = paragraphs.slice(0, 3).join('\n\n');
        bodyText = paragraphs.slice(3).join('\n\n');
        pageCount = 2;
      } else {
        coverText = fullText;
        bodyText = '';
        pageCount = 1;
      }
    }

    return {
      sourceType: 'docx',
      fileName: safeName,
      pageCount,
      coverText,
      bodyText,
      embeddedImageDataUrl: bestImageDataUrl,
      embeddedImageMime: bestImageMime,
      suggestedTitle: inferSuggestedTitle(coverText, safeName),
      suggestedYear: inferYear(`${coverText} ${safeName}`),
    };
  }

  throw new Error('Tính năng tách trang bìa chỉ hỗ trợ tệp Word (.docx) hoặc PDF (.pdf).');
}
