import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import fs from 'node:fs';
import PDFDocument from 'pdfkit';
import type { SectionCitation } from '../../src/types.ts';

export interface ExportDocumentPayload {
  docCode?: string;
  title: string;
  templateName: string;
  statusLabel: string;
  versionLabel: string;
  modelUsed?: string;
  createdByName?: string;
  approvedByName?: string;
  updatedByName?: string;
  updatedAtFormatted: string;
  sourceFileName?: string;
  sourceFiles?: string[];
  coverImage?: {
    dataUrl: string;
    aspect?: '16:9' | 'a4';
    overlayOpacity?: number;
  };
  sections: Array<{
    order: number;
    title: string;
    content: string;
    status: 'filled' | 'missing' | 'edited';
    missingHint?: string;
    missingQuestions?: string[];
    citations?: SectionCitation[];
  }>;
}

function decodeCoverImageDataUrl(
  dataUrl?: string
): { buffer: Buffer; type: 'png' | 'jpg' } | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  try {
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) return null;
    return { buffer, type: match[1] === 'png' ? 'png' : 'jpg' };
  } catch {
    return null;
  }
}

const SECTION_STATUS_LABELS: Record<string, string> = {
  filled: 'Đã điền từ nguồn',
  missing: 'Cần bổ sung thông tin',
  edited: 'Đã chỉnh sửa thủ công',
};

const FONT_CANDIDATES = {
  regular: [
    '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
  ],
  bold: [
    '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
  ],
};

function resolveFontPath(list: string[]): string | null {
  for (const candidate of list) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function safeParagraphs(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function normalizeCitationForExport(raw: SectionCitation): {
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

function getSourceSummary(payload: ExportDocumentPayload): string {
  if (payload.sourceFiles && payload.sourceFiles.length > 0) {
    return payload.sourceFiles.join(', ');
  }
  return payload.sourceFileName || 'Văn bản dán trực tiếp';
}

export function sanitizeExportFilename(title: string, ext: 'docx' | 'pdf'): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_\-\s]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 72);
  return `${base || 'DocuFlow_DeCuong'}.${ext}`;
}

const CELL_BORDER = {
  top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
};

export async function generateDocxBuffer(payload: ExportDocumentPayload): Promise<Buffer> {
  const docCode = payload.docCode || 'DF-CHUA-CAP-MA';
  const sourceSummary = getSourceSummary(payload);
  const sortedSections = [...payload.sections].sort((a, b) => a.order - b.order);

  // Collect all citations for the Appendix table
  const citationRows: Array<{
    sectionTitle: string;
    badge: string;
    sentence: string;
    excerpt: string;
    sourceAndLoc: string;
  }> = [];
  for (const sec of sortedSections) {
    (sec.citations || []).forEach((raw, idx) => {
      const c = normalizeCitationForExport(raw);
      citationRows.push({
        sectionTitle: `${sec.order}. ${sec.title}`,
        badge: `[Nguồn ${idx + 1}]`,
        sentence: c.sentence || '—',
        excerpt: c.excerpt ? `"${c.excerpt}"` : '—',
        sourceAndLoc: c.sourceLabel ? `${c.sourceLabel} (${c.location})` : c.location,
      });
    });
  }

  // Cover Page Metadata Table
  const coverMeta: Array<[string, string]> = [
    ['Mã tài liệu', docCode],
    ['Biểu mẫu áp dụng', payload.templateName],
    ['Phiên bản & Trạng thái', `${payload.versionLabel}  ·  ${payload.statusLabel}`],
    ['Người lập', payload.createdByName || payload.updatedByName || '—'],
    ['Người duyệt', payload.approvedByName || 'Chưa phê duyệt'],
    ['Thời gian cập nhật cuối', payload.updatedAtFormatted],
    ['Tài liệu nguồn đính kèm', sourceSummary],
    ['Mô hình xử lý', payload.modelUsed || 'Chưa chạy AI'],
  ];

  const metaTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: coverMeta.map(
      ([label, value]) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 34, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
              borders: CELL_BORDER,
              margins: { top: 110, bottom: 110, left: 150, right: 150 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: label, bold: true, size: 20, color: '1E293B', font: 'Arial' }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 66, type: WidthType.PERCENTAGE },
              borders: CELL_BORDER,
              margins: { top: 110, bottom: 110, left: 150, right: 150 },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: value, size: 20, color: '0F172A', font: 'Arial' })],
                }),
              ],
            }),
          ],
        })
    ),
  });

  // Table of Contents table
  const tocTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          new TableCell({
            width: { size: 12, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: '0F2942' },
            borders: CELL_BORDER,
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [new Paragraph({ children: [new TextRun({ text: 'STT', bold: true, size: 20, color: 'FFFFFF', font: 'Arial' })] })],
          }),
          new TableCell({
            width: { size: 58, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: '0F2942' },
            borders: CELL_BORDER,
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [new Paragraph({ children: [new TextRun({ text: 'Tên mục cố định', bold: true, size: 20, color: 'FFFFFF', font: 'Arial' })] })],
          }),
          new TableCell({
            width: { size: 30, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: '0F2942' },
            borders: CELL_BORDER,
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [new Paragraph({ children: [new TextRun({ text: 'Trạng thái nội dung', bold: true, size: 20, color: 'FFFFFF', font: 'Arial' })] })],
          }),
        ],
      }),
      ...sortedSections.map(
        (sec) =>
          new TableRow({
            children: [
              new TableCell({
                borders: CELL_BORDER,
                margins: { top: 90, bottom: 90, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: String(sec.order), size: 20, color: '0F2942', bold: true, font: 'Arial' })],
                  }),
                ],
              }),
              new TableCell({
                borders: CELL_BORDER,
                margins: { top: 90, bottom: 90, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: sec.title, size: 20, color: '0F172A', font: 'Arial' })],
                  }),
                ],
              }),
              new TableCell({
                borders: CELL_BORDER,
                margins: { top: 90, bottom: 90, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: SECTION_STATUS_LABELS[sec.status] || sec.status,
                        size: 19,
                        color: sec.status === 'missing' ? 'B45309' : '0F766E',
                        font: 'Arial',
                      }),
                    ],
                  }),
                ],
              }),
            ],
          })
      ),
      new TableRow({
        children: [
          new TableCell({
            borders: CELL_BORDER,
            margins: { top: 90, bottom: 90, left: 120, right: 120 },
            children: [
              new Paragraph({
                children: [new TextRun({ text: 'PL', size: 20, color: '0F2942', bold: true, font: 'Arial' })],
              }),
            ],
          }),
          new TableCell({
            borders: CELL_BORDER,
            margins: { top: 90, bottom: 90, left: 120, right: 120 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: 'Phụ lục: Bảng trích dẫn nguồn đối chiếu',
                    size: 20,
                    color: '0F172A',
                    font: 'Arial',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            borders: CELL_BORDER,
            margins: { top: 90, bottom: 90, left: 120, right: 120 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: `${citationRows.length} trích dẫn`,
                    size: 19,
                    color: '475569',
                    font: 'Arial',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const coverDecoded = decodeCoverImageDataUrl(payload.coverImage?.dataUrl);
  const coverIsA4 = payload.coverImage?.aspect === 'a4';

  const children: Array<Paragraph | Table> = [
    // === COVER PAGE ===
    ...(coverDecoded
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 260 },
            children: [
              new ImageRun({
                type: coverDecoded.type,
                data: coverDecoded.buffer,
                transformation: coverIsA4
                  ? { width: 320, height: 420 }
                  : { width: 540, height: 304 },
              }),
            ],
          }),
        ]
      : []),
    new Paragraph({
      spacing: { before: coverDecoded ? 120 : 800, after: 140 },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: 'DOCUFLOW ENTERPRISE',
          bold: true,
          size: 24,
          color: '0F9D81',
          font: 'Arial',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 320 },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: 'HỒ SƠ ĐỀ CƯƠNG DOANH NGHIỆP',
          bold: true,
          size: 22,
          color: '475569',
          font: 'Arial',
        }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { before: 200, after: 220 },
      border: {
        top: { style: BorderStyle.SINGLE, size: 16, color: '0F2942' },
        bottom: { style: BorderStyle.SINGLE, size: 16, color: '0F2942' },
      },
      children: [
        new TextRun({
          text: payload.title,
          bold: true,
          size: 40,
          color: '0F2942',
          font: 'Arial',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 480 },
      children: [
        new TextRun({
          text: `Mã tài liệu: ${docCode}   |   Phiên bản: ${payload.versionLabel}   |   ${payload.statusLabel}`,
          size: 20,
          color: '334155',
          font: 'Arial',
        }),
      ],
    }),
    metaTable,
    new Paragraph({
      spacing: { before: 900 },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `Xuất bản bởi DocuFlow Enterprise  ·  Cập nhật lúc ${payload.updatedAtFormatted}`,
          italics: true,
          size: 18,
          color: '64748B',
          font: 'Arial',
        }),
      ],
    }),

    // === PAGE 2: TABLE OF CONTENTS ===
    new Paragraph({ children: [new PageBreak()] }),
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 180 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 10, color: '0F2942' } },
      children: [
        new TextRun({
          text: 'MỤC LỤC CÁC MỤC CỐ ĐỊNH',
          bold: true,
          size: 28,
          color: '0F2942',
          font: 'Arial',
        }),
      ],
    }),
    tocTable,

    // === BODY SECTIONS ===
    new Paragraph({ children: [new PageBreak()] }),
  ];

  for (const sec of sortedSections) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 80 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' } },
        children: [
          new TextRun({
            text: `${sec.order}. ${sec.title}`,
            bold: true,
            size: 26,
            color: '0F2942',
            font: 'Arial',
          }),
        ],
      })
    );

    children.push(
      new Paragraph({
        spacing: { after: 90 },
        children: [
          new TextRun({
            text: `Trạng thái: ${SECTION_STATUS_LABELS[sec.status] || sec.status}`,
            italics: true,
            size: 18,
            color: sec.status === 'missing' ? 'B45309' : '64748B',
            font: 'Arial',
          }),
        ],
      })
    );

    const lines = safeParagraphs(sec.content || '');
    if (lines.length === 0) {
      children.push(
        new Paragraph({
          spacing: { after: 90 },
          children: [
            new TextRun({
              text: '[Cần bổ sung thông tin]',
              bold: true,
              size: 21,
              color: 'B45309',
              font: 'Arial',
            }),
          ],
        })
      );
    } else {
      for (const line of lines) {
        const isBullet = /^[-*•]\s+/.test(line);
        children.push(
          new Paragraph({
            spacing: { after: 85, line: 300 },
            indent: isBullet ? { left: 360 } : undefined,
            children: [
              new TextRun({
                text: isBullet ? `• ${line.replace(/^[-*•]\s+/, '')}` : line,
                size: 21,
                color: line.startsWith('[Cần bổ sung thông tin]') ? '92400E' : '1E293B',
                font: 'Arial',
              }),
            ],
          })
        );
      }
    }

    if (sec.status === 'missing' && (sec.missingHint || (sec.missingQuestions && sec.missingQuestions.length > 0))) {
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 40 },
          shading: { type: ShadingType.CLEAR, fill: 'FEF3C7' },
          children: [
            new TextRun({
              text: sec.missingHint ? `Cần xác nhận: ${sec.missingHint}` : 'Câu hỏi cần làm rõ với phòng ban liên quan:',
              bold: true,
              size: 19,
              color: '92400E',
              font: 'Arial',
            }),
          ],
        })
      );
      for (const q of sec.missingQuestions || []) {
        children.push(
          new Paragraph({
            spacing: { after: 35 },
            indent: { left: 320 },
            shading: { type: ShadingType.CLEAR, fill: 'FFFBEB' },
            children: [
              new TextRun({
                text: `• ${q}`,
                italics: true,
                size: 19,
                color: '92400E',
                font: 'Arial',
              }),
            ],
          })
        );
      }
    }

    if (sec.citations && sec.citations.length > 0) {
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 60 },
          children: [
            new TextRun({
              text: `Tham chiếu nguồn: ${sec.citations
                .map((_, idx) => `[Nguồn ${idx + 1}]`)
                .join(' ')} (xem chi tiết tại Phụ lục cuối tài liệu)`,
              italics: true,
              size: 17,
              color: '475569',
              font: 'Arial',
            }),
          ],
        })
      );
    }
  }

  // === APPENDIX: CITATION TRACEABILITY TABLE ===
  children.push(new Paragraph({ children: [new PageBreak()] }));
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 140 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 10, color: '0F2942' } },
      children: [
        new TextRun({
          text: 'PHỤ LỤC: BẢNG TRÍCH DẪN NGUỒN ĐỐI CHIẾU',
          bold: true,
          size: 26,
          color: '0F2942',
          font: 'Arial',
        }),
      ],
    })
  );

  if (citationRows.length === 0) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: 'Chưa có trích dẫn nguồn đối chiếu nào được ghi nhận cho phiên bản này.',
            italics: true,
            size: 20,
            color: '64748B',
            font: 'Arial',
          }),
        ],
      })
    );
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              ['Mục', 16],
              ['Nhãn', 11],
              ['Câu trong đề cương', 25],
              ['Đoạn trích nguyên văn', 28],
              ['Tệp & Vị trí', 20],
            ].map(
              ([h, w]) =>
                new TableCell({
                  width: { size: Number(w), type: WidthType.PERCENTAGE },
                  shading: { type: ShadingType.CLEAR, fill: '0F2942' },
                  borders: CELL_BORDER,
                  margins: { top: 90, bottom: 90, left: 90, right: 90 },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({ text: String(h), bold: true, size: 17, color: 'FFFFFF', font: 'Arial' }),
                      ],
                    }),
                  ],
                })
            ),
          }),
          ...citationRows.map(
            (r) =>
              new TableRow({
                children: [
                  [r.sectionTitle, false, '0F172A'],
                  [r.badge, true, '0F2942'],
                  [r.sentence, false, '1E293B'],
                  [r.excerpt, true, '334155'],
                  [r.sourceAndLoc, false, '475569'],
                ].map(
                  ([text, emphasis, color], ci) =>
                    new TableCell({
                      borders: CELL_BORDER,
                      margins: { top: 80, bottom: 80, left: 90, right: 90 },
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: String(text),
                              bold: ci === 1 && Boolean(emphasis),
                              italics: ci === 3 && Boolean(emphasis),
                              size: 16,
                              color: String(color),
                              font: 'Arial',
                            }),
                          ],
                        }),
                      ],
                    })
                ),
              })
          ),
        ],
      })
    );
  }

  const doc = new Document({
    creator: 'DocuFlow Enterprise',
    title: payload.title,
    sections: [
      {
        properties: {
          titlePage: true,
          page: { margin: { top: 960, right: 900, bottom: 960, left: 900 } },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' } },
                children: [
                  new TextRun({
                    text: `${docCode}  ·  ${payload.title}  (${payload.versionLabel})`,
                    size: 16,
                    color: '64748B',
                    font: 'Arial',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                border: { top: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' } },
                children: [
                  new TextRun({
                    text: 'DocuFlow Enterprise  ·  Trang ',
                    size: 16,
                    color: '64748B',
                    font: 'Arial',
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '64748B', font: 'Arial' }),
                  new TextRun({ text: ' / ', size: 16, color: '64748B', font: 'Arial' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: '64748B', font: 'Arial' }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}

export async function generatePdfBuffer(payload: ExportDocumentPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 58, bottom: 56, left: 48, right: 48 },
      bufferPages: true,
      info: { Title: payload.title, Author: 'DocuFlow Enterprise' },
    });

    const regularFont = resolveFontPath(FONT_CANDIDATES.regular);
    const boldFont = resolveFontPath(FONT_CANDIDATES.bold);
    if (regularFont) doc.registerFont('VNRegular', regularFont);
    if (boldFont) doc.registerFont('VNBold', boldFont);

    const fReg = regularFont ? 'VNRegular' : 'Helvetica';
    const fBold = boldFont ? 'VNBold' : 'Helvetica-Bold';
    const docCode = payload.docCode || 'DF-CHUA-CAP-MA';
    const sourceSummary = getSourceSummary(payload);
    const boxW = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const sortedSections = [...payload.sections].sort((a, b) => a.order - b.order);

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // === PAGE 1: COVER PAGE ===
    doc.rect(0, 0, doc.page.width, 10).fill('#0F2942');
    const pdfCover = decodeCoverImageDataUrl(payload.coverImage?.dataUrl);
    if (pdfCover) {
      const isA4Cover = payload.coverImage?.aspect === 'a4';
      const maxCoverW = isA4Cover ? Math.min(boxW, 300) : boxW;
      const maxCoverH = isA4Cover ? 340 : 230;
      const coverX = doc.page.margins.left + (boxW - maxCoverW) / 2;
      const coverY = 36;
      try {
        doc.image(pdfCover.buffer, coverX, coverY, {
          fit: [maxCoverW, maxCoverH],
          align: 'center',
          valign: 'center',
        });
        const opacity = Math.min(60, Math.max(0, payload.coverImage?.overlayOpacity ?? 0)) / 100;
        if (opacity > 0) {
          doc.save();
          doc.fillOpacity(opacity).rect(coverX, coverY, maxCoverW, maxCoverH).fill('#000000');
          doc.restore();
        }
        doc.y = coverY + maxCoverH + 22;
      } catch {
        doc.moveDown(4);
      }
    } else {
      doc.moveDown(4);
    }
    doc
      .fillColor('#0F9D81')
      .font(fBold)
      .fontSize(12)
      .text('DOCUFLOW ENTERPRISE', { align: 'center', characterSpacing: 2 });
    doc.moveDown(0.5);
    doc
      .fillColor('#64748B')
      .font(fBold)
      .fontSize(10.5)
      .text('HỒ SƠ ĐỀ CƯƠNG DOANH NGHIỆP', { align: 'center' });
    doc.moveDown(2.2);

    const lineY1 = doc.y;
    doc
      .strokeColor('#0F2942')
      .lineWidth(2)
      .moveTo(doc.page.margins.left + 20, lineY1)
      .lineTo(doc.page.width - doc.page.margins.right - 20, lineY1)
      .stroke();
    doc.moveDown(1.2);

    doc
      .fillColor('#0F2942')
      .font(fBold)
      .fontSize(22)
      .text(payload.title, { align: 'center', lineGap: 5 });
    doc.moveDown(1.2);

    const lineY2 = doc.y;
    doc
      .strokeColor('#0F2942')
      .lineWidth(2)
      .moveTo(doc.page.margins.left + 20, lineY2)
      .lineTo(doc.page.width - doc.page.margins.right - 20, lineY2)
      .stroke();
    doc.moveDown(1);

    doc
      .fillColor('#334155')
      .font(fReg)
      .fontSize(10)
      .text(`Mã tài liệu: ${docCode}   |   Phiên bản: ${payload.versionLabel}   |   ${payload.statusLabel}`, {
        align: 'center',
      });
    doc.moveDown(3);

    const coverRows: Array<[string, string]> = [
      ['Biểu mẫu áp dụng', payload.templateName],
      ['Người lập', payload.createdByName || payload.updatedByName || '—'],
      ['Người duyệt', payload.approvedByName || 'Chưa phê duyệt'],
      ['Thời gian cập nhật cuối', payload.updatedAtFormatted],
      ['Tài liệu nguồn', sourceSummary],
      ['Mô hình xử lý', payload.modelUsed || 'Chưa chạy AI'],
    ];

    const tableTop = doc.y;
    const rowH = 26;
    doc.save();
    doc.rect(doc.page.margins.left, tableTop, boxW, coverRows.length * rowH).fill('#F8FAFC');
    doc
      .rect(doc.page.margins.left, tableTop, boxW, coverRows.length * rowH)
      .strokeColor('#CBD5E1')
      .lineWidth(0.7)
      .stroke();
    doc.restore();

    let cy = tableTop;
    for (const [k, v] of coverRows) {
      doc
        .fillColor('#F1F5F9')
        .rect(doc.page.margins.left, cy, 155, rowH)
        .fill();
      doc
        .strokeColor('#CBD5E1')
        .lineWidth(0.5)
        .moveTo(doc.page.margins.left, cy + rowH)
        .lineTo(doc.page.margins.left + boxW, cy + rowH)
        .stroke();
      doc
        .fillColor('#1E293B')
        .font(fBold)
        .fontSize(9)
        .text(k, doc.page.margins.left + 10, cy + 8, { width: 138, lineBreak: false });
      doc
        .fillColor('#0F172A')
        .font(fReg)
        .fontSize(9)
        .text(v, doc.page.margins.left + 165, cy + 8, { width: boxW - 175, ellipsis: true, lineBreak: false });
      cy += rowH;
    }

    // === PAGE 2: TABLE OF CONTENTS ===
    doc.addPage();
    doc.fillColor('#0F2942').font(fBold).fontSize(15).text('MỤC LỤC CÁC MỤC CỐ ĐỊNH');
    doc
      .strokeColor('#0F2942')
      .lineWidth(1.2)
      .moveTo(doc.page.margins.left, doc.y + 4)
      .lineTo(doc.page.margins.left + boxW, doc.y + 4)
      .stroke();
    doc.moveDown(1);

    let tocY = doc.y;
    const drawTocRow = (stt: string, name: string, status: string, isHeader = false) => {
      if (isHeader) {
        doc.rect(doc.page.margins.left, tocY, boxW, 24).fill('#0F2942');
      } else {
        doc
          .strokeColor('#E2E8F0')
          .lineWidth(0.5)
          .rect(doc.page.margins.left, tocY, boxW, 24)
          .stroke();
      }
      doc
        .fillColor(isHeader ? '#FFFFFF' : '#0F2942')
        .font(fBold)
        .fontSize(9)
        .text(stt, doc.page.margins.left + 10, tocY + 7, { width: 40, lineBreak: false });
      doc
        .fillColor(isHeader ? '#FFFFFF' : '#0F172A')
        .font(isHeader ? fBold : fReg)
        .fontSize(9)
        .text(name, doc.page.margins.left + 58, tocY + 7, { width: boxW - 210, ellipsis: true, lineBreak: false });
      doc
        .fillColor(isHeader ? '#FFFFFF' : '#475569')
        .font(isHeader ? fBold : fReg)
        .fontSize(8.5)
        .text(status, doc.page.margins.left + boxW - 140, tocY + 7, { width: 130, align: 'right', lineBreak: false });
      tocY += 24;
    };

    drawTocRow('STT', 'Tên mục cố định', 'Trạng thái', true);
    for (const sec of sortedSections) {
      drawTocRow(String(sec.order), sec.title, SECTION_STATUS_LABELS[sec.status] || sec.status);
    }

    const totalCitations = sortedSections.reduce((acc, s) => acc + (s.citations?.length || 0), 0);
    drawTocRow('PL', 'Phụ lục: Bảng trích dẫn nguồn đối chiếu', `${totalCitations} trích dẫn`);

    // === BODY SECTIONS ===
    doc.addPage();
    for (const sec of sortedSections) {
      if (doc.y > doc.page.height - 150) {
        doc.addPage();
      }
      doc
        .fillColor('#0F2942')
        .font(fBold)
        .fontSize(12.5)
        .text(`${sec.order}. ${sec.title}`, { lineGap: 2 });
      doc
        .strokeColor('#CBD5E1')
        .lineWidth(0.6)
        .moveTo(doc.page.margins.left, doc.y + 2)
        .lineTo(doc.page.width - doc.page.margins.right, doc.y + 2)
        .stroke();
      doc.moveDown(0.4);
      doc
        .fillColor(sec.status === 'missing' ? '#B45309' : '#64748B')
        .font(fReg)
        .fontSize(8.5)
        .text(`Trạng thái: ${SECTION_STATUS_LABELS[sec.status] || sec.status}`);
      doc.moveDown(0.3);

      const lines = safeParagraphs(sec.content || '[Cần bổ sung thông tin]');
      for (const line of lines) {
        const isBullet = /^[-*•]\s+/.test(line);
        const text = isBullet ? `•  ${line.replace(/^[-*•]\s+/, '')}` : line;
        doc
          .fillColor(line.startsWith('[Cần bổ sung thông tin]') ? '#92400E' : '#1E293B')
          .font(fReg)
          .fontSize(9.5)
          .text(text, { indent: isBullet ? 12 : 0, lineGap: 3 });
        doc.moveDown(0.2);
      }

      if (sec.status === 'missing' && (sec.missingHint || (sec.missingQuestions && sec.missingQuestions.length > 0))) {
        doc.moveDown(0.2);
        if (sec.missingHint) {
          doc
            .fillColor('#92400E')
            .font(fBold)
            .fontSize(8.5)
            .text('Cần xác nhận: ', { continued: true })
            .font(fReg)
            .text(sec.missingHint, { lineGap: 2 });
        }
        for (const q of sec.missingQuestions || []) {
          doc
            .fillColor('#92400E')
            .font(fReg)
            .fontSize(8.5)
            .text(`• ${q}`, { indent: 12, lineGap: 1.5 });
        }
        doc.moveDown(0.2);
      }

      if (sec.citations && sec.citations.length > 0) {
        doc
          .fillColor('#475569')
          .font(fReg)
          .fontSize(8)
          .text(
            `Tham chiếu: ${sec.citations.map((_, i) => `[Nguồn ${i + 1}]`).join(' ')} (chi tiết tại Phụ lục).`
          );
      }

      doc.moveDown(0.8);
    }

    // === APPENDIX PAGE: CITATION TABLE ===
    doc.addPage();
    doc.fillColor('#0F2942').font(fBold).fontSize(14).text('PHỤ LỤC: BẢNG TRÍCH DẪN NGUỒN ĐỐI CHIẾU');
    doc
      .strokeColor('#0F2942')
      .lineWidth(1.2)
      .moveTo(doc.page.margins.left, doc.y + 4)
      .lineTo(doc.page.margins.left + boxW, doc.y + 4)
      .stroke();
    doc.moveDown(0.8);

    if (totalCitations === 0) {
      doc
        .fillColor('#64748B')
        .font(fReg)
        .fontSize(9.5)
        .text('Chưa có trích dẫn nguồn đối chiếu nào được ghi nhận.');
    } else {
      for (const sec of sortedSections) {
        (sec.citations || []).forEach((raw, idx) => {
          const c = normalizeCitationForExport(raw);
          if (doc.y > doc.page.height - 120) {
            doc.addPage();
          }
          const cardStartY = doc.y;
          doc
            .fillColor('#0F2942')
            .font(fBold)
            .fontSize(8.5)
            .text(`${sec.order}. ${sec.title}  —  [Nguồn ${idx + 1}]  ·  ${c.sourceLabel ? `${c.sourceLabel} (${c.location})` : c.location}`);
          if (c.sentence) {
            doc
              .fillColor('#1E293B')
              .font(fReg)
              .fontSize(8.5)
              .text(`Câu: ${c.sentence}`, { indent: 8, lineGap: 1.5 });
          }
          doc
            .fillColor('#475569')
            .font(fReg)
            .fontSize(8)
            .text(`Trích nguyên văn: "${c.excerpt}"`, { indent: 8, lineGap: 1.5 });
          doc
            .strokeColor('#E2E8F0')
            .lineWidth(0.5)
            .moveTo(doc.page.margins.left, doc.y + 4)
            .lineTo(doc.page.margins.left + boxW, doc.y + 4)
            .stroke();
          doc.y = Math.max(doc.y + 8, cardStartY + 32);
        });
      }
    }

    // === RUNNING HEADERS & FOOTERS (skip cover page header) ===
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      if (i > 0) {
        doc
          .fillColor('#64748B')
          .font(fReg)
          .fontSize(7.5)
          .text(`${docCode}  ·  ${payload.title} (${payload.versionLabel})`, doc.page.margins.left, 24, {
            align: 'right',
            width: boxW,
            lineBreak: false,
          });
        doc
          .strokeColor('#E2E8F0')
          .lineWidth(0.5)
          .moveTo(doc.page.margins.left, 36)
          .lineTo(doc.page.margins.left + boxW, 36)
          .stroke();
      }

      const footerY = doc.page.height - 34;
      doc
        .strokeColor('#E2E8F0')
        .lineWidth(0.5)
        .moveTo(doc.page.margins.left, footerY - 6)
        .lineTo(doc.page.margins.left + boxW, footerY - 6)
        .stroke();
      doc
        .fillColor('#64748B')
        .font(fReg)
        .fontSize(8)
        .text(`DocuFlow Enterprise  ·  Trang ${i + 1} / ${range.count}`, doc.page.margins.left, footerY, {
          align: 'center',
          width: boxW,
          lineBreak: false,
        });
    }

    doc.end();
  });
}
