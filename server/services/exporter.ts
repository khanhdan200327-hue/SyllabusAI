import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  HorizontalPositionRelativeFrom,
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
  TextWrappingType,
  VerticalPositionRelativeFrom,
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
  style?: string;
  docType?: string;
  domain?: string;
  accentColor?: string;
  organization?: string;
  superiorOrg?: string;
  docNumber?: string;
  recipientLine?: string;
  location?: string;
  dateLabel?: string;
  signer?: string;
  signerFullName?: string;
  stampImageDataUrl?: string;
  stampOffsetX?: number;
  signatureImageDataUrl?: string;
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

const SERIF_FONT_CANDIDATES = {
  regular: [
    '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf',
  ],
  bold: [
    '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',
  ],
  italic: [
    '/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf',
  ],
  boldItalic: [
    '/usr/share/fonts/truetype/liberation/LiberationSerif-BoldItalic.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf',
  ],
};

function formatAdminSubject(rawTitle: string): string {
  const cleaned = (rawTitle || '').normalize('NFC').trim();
  if (!cleaned) return '';
  const letters = cleaned.replace(/[^A-Za-zÀ-ỹ]/g, '');
  const upperCount = cleaned.replace(/[^A-ZÀ-Ỹ]/g, '').length;
  if (letters.length > 4 && upperCount / letters.length > 0.8) {
    const lower = cleaned.toLocaleLowerCase('vi-VN');
    return lower.charAt(0).toLocaleUpperCase('vi-VN') + lower.slice(1);
  }
  return cleaned;
}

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
  return `${base || 'SyllabusAI_DeCuong'}.${ext}`;
}

const CELL_BORDER = {
  top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
};

const NO_BORDER = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

function makeCellBorders(color: string, size = 4) {
  return {
    top: { style: BorderStyle.SINGLE, size, color },
    bottom: { style: BorderStyle.SINGLE, size, color },
    left: { style: BorderStyle.SINGLE, size, color },
    right: { style: BorderStyle.SINGLE, size, color },
  };
}

function resolveDefaultAccentHex(style?: string): string {
  switch (style) {
    case 'Học thuật':
      return '7A121D';
    case 'Doanh nghiệp gọn':
      return '0F2942';
    case 'Chuyên sâu có bảng':
      return '1E293B';
    case 'Cộng đồng dễ hiểu':
      return '0F766E';
    case 'Song ngữ Việt – Anh':
      return '312E81';
    default:
      return '991B1B';
  }
}

function resolveAccentHex(payload: ExportDocumentPayload): string {
  const cleaned = (payload.accentColor || '').replace('#', '').trim().toUpperCase();
  if (/^[0-9A-F]{6}$/.test(cleaned)) return cleaned;
  return resolveDefaultAccentHex(payload.style);
}

function buildSectionParagraphs(
  lines: string[],
  opts: { font: string; size?: number; color?: string; after?: number }
): Paragraph[] {
  if (lines.length === 0) {
    return [
      new Paragraph({
        spacing: { after: opts.after ?? 80 },
        children: [
          new TextRun({
            text: '(Chưa nhập nội dung chi tiết)',
            italics: true,
            size: opts.size ?? 21,
            color: '64748B',
            font: opts.font,
          }),
        ],
      }),
    ];
  }
  return lines.map((line) => {
    const isBullet = /^[-*•]\s+/.test(line);
    return new Paragraph({
      spacing: { after: opts.after ?? 80, line: 290 },
      indent: isBullet ? { left: 320 } : undefined,
      children: [
        new TextRun({
          text: isBullet ? `• ${line.replace(/^[-*•]\s+/, '')}` : line,
          size: opts.size ?? 21,
          color: opts.color ?? '1E293B',
          font: opts.font,
        }),
      ],
    });
  });
}

async function generateTemplateDocxBuffer(payload: ExportDocumentPayload): Promise<Buffer> {
  const style = (payload.style || 'Hành chính chuẩn').trim();
  const accentHex = resolveAccentHex(payload);
  const docType = (payload.docType || 'VĂN BẢN').trim();
  const domain = (payload.domain || 'Hành chính – Pháp lý').trim();
  const org = (payload.organization || domain).trim();
  const location = (payload.location || 'TP. Hồ Chí Minh').trim();
  const dateLabel = (payload.dateLabel || payload.updatedAtFormatted || '').trim();
  const placeAndDate = dateLabel ? `${location}, ${dateLabel}` : location;
  const signer = (payload.signer || 'THỦ TRƯỞNG ĐƠN VỊ').trim();
  const docCode = payload.docCode || 'VB-2026';
  const sortedSections = [...payload.sections].sort((a, b) => a.order - b.order);
  const fontBody =
    style === 'Hành chính chuẩn' || style === 'Học thuật' ? 'Times New Roman' : 'Arial';

  const coverDecoded = decodeCoverImageDataUrl(payload.coverImage?.dataUrl);
  const coverIsA4 = payload.coverImage?.aspect === 'a4';
  const coverParagraphs: Paragraph[] = coverDecoded
    ? [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 80, after: 180 },
          children: [
            new ImageRun({
              type: coverDecoded.type,
              data: coverDecoded.buffer,
              transformation: coverIsA4
                ? { width: 260, height: 180 }
                : { width: 480, height: 180 },
            }),
          ],
        }),
      ]
    : [];

  const children: Array<Paragraph | Table> = [];

  if (style === 'Hành chính chuẩn') {
    const superiorOrg = (payload.superiorOrg || '').normalize('NFC').trim();
    const docNum = (payload.docNumber || docCode).normalize('NFC').trim();
    const recipientLine = (payload.recipientLine || '').normalize('NFC').trim();
    const adminSubject = formatAdminSubject(payload.title);
    const signerFullName = (payload.signerFullName || payload.approvedByName || '').normalize('NFC').trim();
    const stampDecoded = decodeCoverImageDataUrl(payload.stampImageDataUrl);
    const signatureDecoded = decodeCoverImageDataUrl(payload.signatureImageDataUrl);
    const stampOffsetEmu = Math.round(((payload.stampOffsetX ?? -24) - 22) * 9525);

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: NO_BORDER,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 43, type: WidthType.PERCENTAGE },
                borders: NO_BORDER,
                margins: { top: 0, bottom: 0, left: 0, right: 60 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 20, line: 280 },
                    children: [
                      new TextRun({
                        text: (superiorOrg || domain).toUpperCase(),
                        size: 22,
                        color: '000000',
                        font: fontBody,
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 20, line: 280 },
                    children: [
                      new TextRun({
                        text: org.toUpperCase(),
                        bold: true,
                        size: 22,
                        color: '000000',
                        font: fontBody,
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 80, line: 180 },
                    children: [
                      new TextRun({
                        text: '──────────',
                        size: 16,
                        color: '000000',
                        font: fontBody,
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 40 },
                    children: [
                      new TextRun({
                        text: `Số: ${docNum}`,
                        size: 22,
                        color: '000000',
                        font: fontBody,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 57, type: WidthType.PERCENTAGE },
                borders: NO_BORDER,
                margins: { top: 0, bottom: 0, left: 60, right: 0 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 20, line: 280 },
                    children: [
                      new TextRun({
                        text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM',
                        bold: true,
                        size: 22,
                        color: '000000',
                        font: fontBody,
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 20, line: 280 },
                    children: [
                      new TextRun({
                        text: 'Độc lập - Tự do - Hạnh phúc',
                        bold: true,
                        size: 24,
                        color: '111111',
                        font: fontBody,
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 120, line: 160 },
                    children: [
                      new TextRun({
                        text: '────────────────────────',
                        size: 16,
                        color: '111111',
                        font: fontBody,
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { after: 40 },
                    children: [
                      new TextRun({
                        text: placeAndDate,
                        italics: true,
                        size: 22,
                        color: '000000',
                        font: fontBody,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      ...coverParagraphs,
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 320, after: 60, line: 348 },
        children: [
          new TextRun({
            text: docType.toUpperCase(),
            bold: true,
            size: 28,
            color: '000000',
            font: fontBody,
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 20, line: 348 },
        children: [
          new TextRun({
            text: adminSubject || payload.title,
            bold: true,
            size: 26,
            color: '111111',
            font: fontBody,
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 220, line: 160 },
        children: [
          new TextRun({
            text: '─'.repeat(Math.min(46, Math.max(14, Math.round((adminSubject || payload.title).length * 0.78)))),
            size: 16,
            color: '111111',
            font: fontBody,
          }),
        ],
      }),
      ...(recipientLine
        ? [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 200, line: 348 },
              children: [
                new TextRun({
                  text: 'Kính gửi: ',
                  bold: true,
                  italics: true,
                  size: 24,
                  color: '000000',
                  font: fontBody,
                }),
                new TextRun({
                  text: recipientLine,
                  size: 24,
                  color: '000000',
                  font: fontBody,
                }),
              ],
            }),
          ]
        : [])
    );

    for (const sec of sortedSections) {
      if (sec.title.trim()) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 140, after: 40, line: 348 },
            children: [
              new TextRun({
                text: sec.title.normalize('NFC'),
                bold: true,
                size: 26,
                color: '111111',
                font: fontBody,
              }),
            ],
          })
        );
      }
      const lines = safeParagraphs(sec.content || '');
      if (lines.length === 0) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 80, line: 348 },
            indent: { firstLine: 567 },
            children: [
              new TextRun({
                text: '(Chưa nhập nội dung chi tiết)',
                italics: true,
                size: 25,
                color: '475569',
                font: fontBody,
              }),
            ],
          })
        );
      } else {
        for (const line of lines) {
          children.push(
            new Paragraph({
              alignment: AlignmentType.JUSTIFIED,
              spacing: { after: 90, line: 348 },
              indent: { firstLine: 567 },
              children: [
                new TextRun({
                  text: line.normalize('NFC'),
                  size: 26,
                  color: '000000',
                  font: fontBody,
                }),
              ],
            })
          );
        }
      }
    }

    const sigRuns: Array<TextRun | ImageRun> = [];
    if (stampDecoded) {
      sigRuns.push(
        new ImageRun({
          type: stampDecoded.type,
          data: stampDecoded.buffer,
          transformation: { width: 112, height: 112 },
          floating: {
            horizontalPosition: {
              relative: HorizontalPositionRelativeFrom.COLUMN,
              offset: stampOffsetEmu,
            },
            verticalPosition: {
              relative: VerticalPositionRelativeFrom.PARAGRAPH,
              offset: -280000,
            },
            wrap: {
              type: TextWrappingType.NONE,
            },
            behindDocument: false,
            allowOverlap: true,
          },
        })
      );
    }
    if (signatureDecoded) {
      sigRuns.push(
        new ImageRun({
          type: signatureDecoded.type,
          data: signatureDecoded.buffer,
          transformation: { width: 130, height: 58 },
        })
      );
    }

    children.push(
      new Paragraph({ spacing: { before: 320 }, children: [] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: NO_BORDER,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 44, type: WidthType.PERCENTAGE },
                borders: NO_BORDER,
                children: [
                  new Paragraph({
                    spacing: { after: 20 },
                    children: [
                      new TextRun({ text: 'Nơi nhận:', bold: true, italics: true, size: 22, color: '000000', font: fontBody }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { after: 10 },
                    children: [new TextRun({ text: '- Như trên;', size: 20, color: '000000', font: fontBody })],
                  }),
                  new Paragraph({
                    spacing: { after: 10 },
                    children: [new TextRun({ text: '- Ban Giám đốc / Lãnh đạo;', size: 20, color: '000000', font: fontBody })],
                  }),
                  new Paragraph({
                    spacing: { after: 10 },
                    children: [new TextRun({ text: '- Đơn vị phối hợp thực hiện;', size: 20, color: '000000', font: fontBody })],
                  }),
                  new Paragraph({
                    children: [new TextRun({ text: '- Lưu: VT, HS.', size: 20, color: '000000', font: fontBody })],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 56, type: WidthType.PERCENTAGE },
                borders: NO_BORDER,
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 20 },
                    children: [
                      new TextRun({ text: signer.toUpperCase(), bold: true, size: 24, color: '000000', font: fontBody }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 120 },
                    children: [
                      new TextRun({
                        text: '(Ký, ghi rõ họ tên và đóng dấu)',
                        italics: true,
                        size: 20,
                        color: '333333',
                        font: fontBody,
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: signatureDecoded ? 40 : 420, after: signatureDecoded ? 80 : 380 },
                    children: sigRuns.length > 0 ? sigRuns : [new TextRun({ text: '' })],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({
                        text: signerFullName,
                        bold: true,
                        size: 24,
                        color: '000000',
                        font: fontBody,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );
  } else if (style === 'Học thuật') {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 120, after: 40 },
        children: [
          new TextRun({
            text: org.toUpperCase(),
            bold: true,
            size: 22,
            color: accentHex,
            font: fontBody,
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 180 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: accentHex } },
        children: [
          new TextRun({
            text: 'ĐỀ CƯƠNG & BÁO CÁO HỌC THUẬT',
            bold: true,
            size: 20,
            color: '475569',
            font: fontBody,
          }),
        ],
      }),
      ...coverParagraphs,
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 220, after: 120 },
        children: [
          new TextRun({
            text: payload.title.toUpperCase(),
            bold: true,
            size: 36,
            color: accentHex,
            font: fontBody,
          }),
        ],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          ['Chuyên ngành / Lĩnh vực', domain],
          ['Loại tài liệu', docType],
          ['Cơ quan / Đơn vị', org],
          ['Người hướng dẫn / Ký duyệt', signer],
        ].map(
          ([k, v]) =>
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 36, type: WidthType.PERCENTAGE },
                  shading: { type: ShadingType.CLEAR, fill: 'FEF2F2' },
                  borders: makeCellBorders(accentHex, 4),
                  margins: { top: 80, bottom: 80, left: 120, right: 120 },
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: k, bold: true, size: 20, color: accentHex, font: fontBody })],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: 64, type: WidthType.PERCENTAGE },
                  borders: makeCellBorders(accentHex, 4),
                  margins: { top: 80, bottom: 80, left: 120, right: 120 },
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: v, size: 20, color: '0F172A', font: fontBody })],
                    }),
                  ],
                }),
              ],
            })
        ),
      })
    );

    for (const sec of sortedSections) {
      children.push(
        new Paragraph({
          spacing: { before: 220, after: 80 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: accentHex } },
          children: [
            new TextRun({
              text: sec.title,
              bold: true,
              size: 25,
              color: accentHex,
              font: fontBody,
            }),
          ],
        }),
        ...buildSectionParagraphs(safeParagraphs(sec.content || ''), { font: fontBody, size: 22 })
      );
    }

    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 340, after: 60 },
        border: { top: { style: BorderStyle.SINGLE, size: 6, color: accentHex } },
        children: [
          new TextRun({
            text: placeAndDate.toUpperCase(),
            bold: true,
            size: 20,
            color: '334155',
            font: fontBody,
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: signer,
            italics: true,
            size: 20,
            color: accentHex,
            font: fontBody,
          }),
        ],
      })
    );
  } else if (style === 'Doanh nghiệp gọn') {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: NO_BORDER,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 100, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: accentHex },
                borders: NO_BORDER,
                margins: { top: 260, bottom: 260, left: 260, right: 260 },
                children: [
                  new Paragraph({
                    spacing: { after: 60 },
                    children: [
                      new TextRun({
                        text: `${org.toUpperCase()}  ·  EXECUTIVE`,
                        bold: true,
                        size: 18,
                        color: 'E0F2FE',
                        font: fontBody,
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { after: 60 },
                    children: [
                      new TextRun({
                        text: payload.title.toUpperCase(),
                        bold: true,
                        size: 34,
                        color: 'FFFFFF',
                        font: fontBody,
                      }),
                    ],
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: `${docType} · ${domain}`,
                        italics: true,
                        size: 19,
                        color: 'E2E8F0',
                        font: fontBody,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { after: 140 }, children: [] }),
      ...coverParagraphs,
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' },
                borders: {
                  ...makeCellBorders('CBD5E1', 4),
                  left: { style: BorderStyle.SINGLE, size: 20, color: accentHex },
                },
                margins: { top: 90, bottom: 90, left: 150, right: 120 },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: 'LĨNH VỰC: ', bold: true, size: 18, color: '64748B', font: fontBody }), new TextRun({ text: domain, bold: true, size: 19, color: accentHex, font: fontBody })],
                  }),
                  new Paragraph({
                    children: [new TextRun({ text: 'NGƯỜI CHỦ TRÌ: ', bold: true, size: 18, color: '64748B', font: fontBody }), new TextRun({ text: signer, size: 19, color: '0F172A', font: fontBody })],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' },
                borders: makeCellBorders('CBD5E1', 4),
                margins: { top: 90, bottom: 90, left: 150, right: 120 },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: 'MÃ HỒ SƠ: ', bold: true, size: 18, color: '64748B', font: fontBody }), new TextRun({ text: docCode, size: 19, color: '0F172A', font: fontBody })],
                  }),
                  new Paragraph({
                    children: [new TextRun({ text: 'NGÀY BAN HÀNH: ', bold: true, size: 18, color: '64748B', font: fontBody }), new TextRun({ text: placeAndDate, size: 19, color: '0F172A', font: fontBody })],
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );

    for (const sec of sortedSections) {
      children.push(
        new Paragraph({
          spacing: { before: 220, after: 80 },
          indent: { left: 80 },
          border: { left: { style: BorderStyle.SINGLE, size: 20, color: accentHex } },
          children: [
            new TextRun({
              text: `  ${sec.title}`,
              bold: true,
              size: 24,
              color: accentHex,
              font: fontBody,
            }),
          ],
        }),
        ...buildSectionParagraphs(safeParagraphs(sec.content || ''), { font: fontBody, size: 21 })
      );
    }

    children.push(
      new Paragraph({
        spacing: { before: 280 },
        border: { top: { style: BorderStyle.SINGLE, size: 6, color: accentHex } },
        alignment: AlignmentType.RIGHT,
        children: [
          new TextRun({ text: `${signer.toUpperCase()}  ·  ${placeAndDate}`, bold: true, size: 19, color: accentHex, font: fontBody }),
        ],
      })
    );
  } else if (style === 'Chuyên sâu có bảng') {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: NO_BORDER,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 78, type: WidthType.PERCENTAGE },
                borders: {
                  ...NO_BORDER,
                  bottom: { style: BorderStyle.SINGLE, size: 14, color: accentHex },
                },
                margins: { bottom: 90 },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: `TECHNICAL SPECIFICATION  ·  ${domain.toUpperCase()}`,
                        bold: true,
                        size: 18,
                        color: accentHex,
                        font: fontBody,
                      }),
                    ],
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: payload.title.toUpperCase(),
                        bold: true,
                        size: 30,
                        color: '0F172A',
                        font: fontBody,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 22, type: WidthType.PERCENTAGE },
                borders: makeCellBorders(accentHex, 8),
                margins: { top: 60, bottom: 60, left: 80, right: 80 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new TextRun({ text: 'VER 2.6', bold: true, size: 19, color: accentHex, font: fontBody })],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new TextRun({ text: 'REV-OK', size: 17, color: '475569', font: fontBody })],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { after: 140 }, children: [] }),
      ...coverParagraphs,
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              ['ĐƠN VỊ BAN HÀNH', org],
              ['LOẠI TÀI LIỆU', docType],
              ['SỐ HẠNG MỤC', `${sortedSections.length} mục`],
            ].map(
              ([lbl, val]) =>
                new TableCell({
                  width: { size: 33, type: WidthType.PERCENTAGE },
                  shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
                  borders: makeCellBorders('CBD5E1', 4),
                  margins: { top: 80, bottom: 80, left: 100, right: 100 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [new TextRun({ text: lbl, bold: true, size: 16, color: '64748B', font: fontBody })],
                    }),
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [new TextRun({ text: val, bold: true, size: 19, color: accentHex, font: fontBody })],
                    }),
                  ],
                })
            ),
          }),
        ],
      }),
      new Paragraph({ spacing: { before: 160, after: 80 }, children: [] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              ['STT', 8],
              ['Hạng mục / Tiêu đề mục', 28],
              ['Nội dung chi tiết', 50],
              ['Trạng thái', 14],
            ].map(
              ([text, width]) =>
                new TableCell({
                  width: { size: Number(width), type: WidthType.PERCENTAGE },
                  shading: { type: ShadingType.CLEAR, fill: accentHex },
                  borders: makeCellBorders('94A3B8', 4),
                  margins: { top: 90, bottom: 90, left: 100, right: 100 },
                  children: [
                    new Paragraph({
                      alignment: text === 'STT' || text === 'Trạng thái' ? AlignmentType.CENTER : AlignmentType.LEFT,
                      children: [new TextRun({ text: String(text), bold: true, size: 18, color: 'FFFFFF', font: fontBody })],
                    }),
                  ],
                })
            ),
          }),
          ...sortedSections.map(
            (sec, idx) =>
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 8, type: WidthType.PERCENTAGE },
                    shading: { type: ShadingType.CLEAR, fill: idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF' },
                    borders: makeCellBorders('CBD5E1', 4),
                    margins: { top: 80, bottom: 80, left: 80, right: 80 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [new TextRun({ text: String(idx + 1).padStart(2, '0'), bold: true, size: 19, color: accentHex, font: fontBody })],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 28, type: WidthType.PERCENTAGE },
                    shading: { type: ShadingType.CLEAR, fill: idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF' },
                    borders: makeCellBorders('CBD5E1', 4),
                    margins: { top: 80, bottom: 80, left: 100, right: 100 },
                    children: [
                      new Paragraph({
                        children: [new TextRun({ text: sec.title, bold: true, size: 19, color: '0F172A', font: fontBody })],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    shading: { type: ShadingType.CLEAR, fill: idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF' },
                    borders: makeCellBorders('CBD5E1', 4),
                    margins: { top: 80, bottom: 80, left: 100, right: 100 },
                    children: buildSectionParagraphs(safeParagraphs(sec.content || ''), {
                      font: fontBody,
                      size: 19,
                      after: 40,
                    }),
                  }),
                  new TableCell({
                    width: { size: 14, type: WidthType.PERCENTAGE },
                    shading: { type: ShadingType.CLEAR, fill: idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF' },
                    borders: makeCellBorders('CBD5E1', 4),
                    margins: { top: 80, bottom: 80, left: 80, right: 80 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [new TextRun({ text: 'ĐÃ DUYỆT', bold: true, size: 17, color: '047857', font: fontBody })],
                      }),
                    ],
                  }),
                ],
              })
          ),
        ],
      }),
      new Paragraph({
        spacing: { before: 240 },
        border: { top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' } },
        alignment: AlignmentType.RIGHT,
        children: [
          new TextRun({ text: `${signer}  ·  ${placeAndDate}`, bold: true, size: 18, color: '475569', font: fontBody }),
        ],
      })
    );
  } else if (style === 'Cộng đồng dễ hiểu') {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: NO_BORDER,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 100, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: accentHex },
                borders: NO_BORDER,
                margins: { top: 240, bottom: 240, left: 260, right: 260 },
                children: [
                  new Paragraph({
                    spacing: { after: 50 },
                    children: [new TextRun({ text: org.toUpperCase(), bold: true, size: 19, color: 'CCFBF1', font: fontBody })],
                  }),
                  new Paragraph({
                    spacing: { after: 50 },
                    children: [new TextRun({ text: payload.title.toUpperCase(), bold: true, size: 32, color: 'FFFFFF', font: fontBody })],
                  }),
                  new Paragraph({
                    children: [new TextRun({ text: 'Hướng dẫn cộng đồng · Rõ ràng · Dễ hiểu · Minh bạch', italics: true, size: 18, color: 'E6FFFA', font: fontBody })],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { after: 140 }, children: [] }),
      ...coverParagraphs
    );

    for (const sec of sortedSections) {
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  shading: { type: ShadingType.CLEAR, fill: 'F0FDF4' },
                  borders: {
                    ...makeCellBorders('BBF7D0', 4),
                    left: { style: BorderStyle.SINGLE, size: 18, color: accentHex },
                  },
                  margins: { top: 110, bottom: 110, left: 160, right: 140 },
                  children: [
                    new Paragraph({
                      spacing: { after: 50 },
                      children: [new TextRun({ text: sec.title, bold: true, size: 22, color: accentHex, font: fontBody })],
                    }),
                    ...buildSectionParagraphs(safeParagraphs(sec.content || ''), { font: fontBody, size: 20, after: 40 }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new Paragraph({ spacing: { after: 100 }, children: [] })
      );
    }

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 100, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: 'FFFBEB' },
                borders: makeCellBorders('FCD34D', 6),
                margins: { top: 100, bottom: 100, left: 150, right: 150 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new TextRun({ text: 'THÔNG ĐIỆP Ý NGHĨA', bold: true, size: 19, color: '92400E', font: fontBody })],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new TextRun({ text: '"Mỗi hành động sẻ chia hôm nay là sự sống và niềm hy vọng cho ngày mai."', italics: true, size: 19, color: '78350F', font: fontBody })],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 240 },
        children: [
          new TextRun({ text: `${placeAndDate.toUpperCase()}  ·  ${signer}`, bold: true, size: 19, color: accentHex, font: fontBody }),
        ],
      })
    );
  } else {
    // Song ngữ Việt – Anh
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 30 },
        children: [
          new TextRun({
            text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM / SOCIALIST REPUBLIC OF VIETNAM',
            bold: true,
            size: 19,
            color: accentHex,
            font: fontBody,
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 160 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 10, color: accentHex } },
        children: [
          new TextRun({
            text: 'Độc lập - Tự do - Hạnh phúc / Independence - Freedom - Happiness',
            italics: true,
            size: 18,
            color: '475569',
            font: fontBody,
          }),
        ],
      }),
      ...coverParagraphs,
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 80, after: 160 },
        children: [
          new TextRun({
            text: payload.title.toUpperCase(),
            bold: true,
            size: 30,
            color: accentHex,
            font: fontBody,
          }),
        ],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: accentHex },
                borders: makeCellBorders(accentHex, 4),
                margins: { top: 90, bottom: 90, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: 'BẢN TIẾNG VIỆT', bold: true, size: 19, color: 'FFFFFF', font: fontBody })],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: accentHex },
                borders: makeCellBorders(accentHex, 4),
                margins: { top: 90, bottom: 90, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: 'ENGLISH VERSION', bold: true, size: 19, color: 'FFFFFF', font: fontBody })],
                  }),
                ],
              }),
            ],
          }),
          new TableRow({
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: 'EEF2FF' },
                borders: makeCellBorders('C7D2FE', 4),
                margins: { top: 80, bottom: 80, left: 120, right: 120 },
                children: [
                  new Paragraph({ children: [new TextRun({ text: `Cơ quan: ${org}`, size: 18, font: fontBody })] }),
                  new Paragraph({ children: [new TextRun({ text: `Đại diện: ${signer}`, size: 18, font: fontBody })] }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: 'EEF2FF' },
                borders: makeCellBorders('C7D2FE', 4),
                margins: { top: 80, bottom: 80, left: 120, right: 120 },
                children: [
                  new Paragraph({ children: [new TextRun({ text: `Organization: ${org}`, size: 18, font: fontBody })] }),
                  new Paragraph({ children: [new TextRun({ text: `Authorized Officer: ${signer}`, size: 18, font: fontBody })] }),
                ],
              }),
            ],
          }),
          ...sortedSections.map((sec) => {
            const titleParts = sec.title.split(' / ');
            const viTitle = titleParts[0]?.trim() || sec.title;
            const enTitle = titleParts[1]?.trim() || `Section ${sec.order}`;
            const contentLines = safeParagraphs(sec.content || '');
            return new TableRow({
              children: [
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: {
                    ...makeCellBorders('CBD5E1', 4),
                    right: { style: BorderStyle.SINGLE, size: 8, color: accentHex },
                  },
                  margins: { top: 90, bottom: 90, left: 120, right: 120 },
                  children: [
                    new Paragraph({
                      spacing: { after: 50 },
                      children: [new TextRun({ text: viTitle, bold: true, size: 20, color: accentHex, font: fontBody })],
                    }),
                    ...buildSectionParagraphs(contentLines, { font: fontBody, size: 19, after: 40 }),
                  ],
                }),
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: makeCellBorders('CBD5E1', 4),
                  margins: { top: 90, bottom: 90, left: 120, right: 120 },
                  children: [
                    new Paragraph({
                      spacing: { after: 50 },
                      children: [new TextRun({ text: enTitle, bold: true, size: 20, color: accentHex, font: fontBody })],
                    }),
                    ...buildSectionParagraphs(contentLines, { font: fontBody, size: 19, after: 40 }),
                  ],
                }),
              ],
            });
          }),
        ],
      }),
      new Paragraph({
        spacing: { before: 240 },
        border: { top: { style: BorderStyle.SINGLE, size: 6, color: accentHex } },
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ text: `${placeAndDate.toUpperCase()}  |  OFFICIAL BILINGUAL EDITION`, bold: true, size: 18, color: accentHex, font: fontBody }),
        ],
      })
    );
  }

  const pageBorders =
    style === 'Học thuật'
      ? {
          pageBorderTop: { style: BorderStyle.DOUBLE, size: 18, space: 24, color: accentHex },
          pageBorderBottom: { style: BorderStyle.DOUBLE, size: 18, space: 24, color: accentHex },
          pageBorderLeft: { style: BorderStyle.DOUBLE, size: 18, space: 24, color: accentHex },
          pageBorderRight: { style: BorderStyle.DOUBLE, size: 18, space: 24, color: accentHex },
        }
      : undefined;

  const doc = new Document({
    creator: org,
    title: payload.title,
    sections: [
      {
        properties: {
          page: {
            margin:
              style === 'Hành chính chuẩn'
                ? { top: 1134, right: 850, bottom: 1134, left: 1701 }
                : { top: 880, right: 860, bottom: 880, left: 860 },
            borders: pageBorders,
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                border:
                  style === 'Hành chính chuẩn'
                    ? undefined
                    : { top: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' } },
                children: [
                  new TextRun({
                    text: style === 'Hành chính chuẩn' ? '' : `${payload.title}  ·  Trang `,
                    size: 16,
                    color: '64748B',
                    font: fontBody,
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '64748B', font: fontBody }),
                  new TextRun({
                    text: style === 'Hành chính chuẩn' ? '' : ' / ',
                    size: 16,
                    color: '64748B',
                    font: fontBody,
                  }),
                  ...(style === 'Hành chính chuẩn'
                    ? []
                    : [new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: '64748B', font: fontBody })]),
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

export async function generateDocxBuffer(payload: ExportDocumentPayload): Promise<Buffer> {
  if (payload.style) {
    return generateTemplateDocxBuffer(payload);
  }
  const docCode = payload.docCode || 'DF-CHUA-CAP-MA';
  const sourceSummary = getSourceSummary(payload);
  const sortedSections = [...payload.sections].sort((a, b) => a.order - b.order);
  const rawAccent = (payload.accentColor || '#0f2942').replace('#', '').trim();
  const accentHex = rawAccent.length === 6 ? rawAccent : '0F2942';
  const style = payload.style || 'Hành chính chuẩn';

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
            shading: { type: ShadingType.CLEAR, fill: accentHex },
            borders: CELL_BORDER,
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [new Paragraph({ children: [new TextRun({ text: 'STT', bold: true, size: 20, color: 'FFFFFF', font: 'Arial' })] })],
          }),
          new TableCell({
            width: { size: 58, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: accentHex },
            borders: CELL_BORDER,
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [new Paragraph({ children: [new TextRun({ text: 'Tên mục cố định', bold: true, size: 20, color: 'FFFFFF', font: 'Arial' })] })],
          }),
          new TableCell({
            width: { size: 30, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: accentHex },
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
    ...(style === 'Hành chính chuẩn'
      ? [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 45, type: WidthType.PERCENTAGE },
                    borders: {
                      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                    },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: (payload.organization || 'CƠ QUAN / ĐƠN VỊ BAN HÀNH').toUpperCase(),
                            bold: true,
                            size: 19,
                            color: '0F172A',
                            font: 'Arial',
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: `Số: ${docCode}`,
                            italics: true,
                            size: 18,
                            color: '475569',
                            font: 'Arial',
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 55, type: WidthType.PERCENTAGE },
                    borders: {
                      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                    },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM',
                            bold: true,
                            size: 19,
                            color: '0F172A',
                            font: 'Arial',
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: 'Độc lập - Tự do - Hạnh phúc',
                            bold: true,
                            size: 19,
                            color: '0F172A',
                            font: 'Arial',
                            underline: {},
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: `${payload.location || 'Hà Nội'}, ${payload.dateLabel || 'ngày ... tháng ... năm ...'}`,
                            italics: true,
                            size: 18,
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
          }),
        ]
      : []),
    new Paragraph({
      spacing: { before: coverDecoded ? 120 : 800, after: 140 },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: 'SYLLABUSAI',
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
        top: { style: BorderStyle.SINGLE, size: 16, color: accentHex },
        bottom: { style: BorderStyle.SINGLE, size: 16, color: accentHex },
      },
      children: [
        new TextRun({
          text: payload.title,
          bold: true,
          size: 40,
          color: accentHex,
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
          text: `Xuất bản bởi SyllabusAI  ·  Cập nhật lúc ${payload.updatedAtFormatted}`,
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

  children.push(
    new Paragraph({ spacing: { before: 360 }, children: [] }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 45, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: 'Nơi nhận:', bold: true, italics: true, size: 19, font: 'Arial' }),
                  ],
                }),
                new Paragraph({
                  children: [
                    new TextRun({ text: '- Ban Lãnh đạo / Cơ quan chủ quản;', size: 18, font: 'Arial' }),
                  ],
                }),
                new Paragraph({
                  children: [
                    new TextRun({ text: '- Các bộ phận phối hợp thực hiện;', size: 18, font: 'Arial' }),
                  ],
                }),
                new Paragraph({
                  children: [
                    new TextRun({ text: '- Lưu: Văn thư, Hồ sơ.', size: 18, font: 'Arial' }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 55, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: (payload.signer || 'THỦ TRƯỞNG ĐƠN VỊ / CHỦ TRÌ').toUpperCase(),
                      bold: true,
                      size: 20,
                      color: '0F172A',
                      font: 'Arial',
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: '(Ký, ghi rõ họ tên và đóng dấu)',
                      italics: true,
                      size: 18,
                      color: '64748B',
                      font: 'Arial',
                    }),
                  ],
                }),
                new Paragraph({ spacing: { before: 600 }, children: [] }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: payload.approvedByName || payload.signer || 'Nguyễn Văn A',
                      bold: true,
                      size: 20,
                      color: '0F172A',
                      font: 'Arial',
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  const doc = new Document({
    creator: 'SyllabusAI',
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
                    text: 'SyllabusAI  ·  Trang ',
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

async function generateTemplatePdfBuffer(payload: ExportDocumentPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 48, bottom: 52, left: 48, right: 48 },
      bufferPages: true,
      info: { Title: payload.title, Author: payload.organization || 'SyllabusAI' },
    });

    const style = (payload.style || 'Hành chính chuẩn').trim();
    const isAdminStyle = style === 'Hành chính chuẩn';
    const regularFont = resolveFontPath(isAdminStyle ? SERIF_FONT_CANDIDATES.regular : FONT_CANDIDATES.regular);
    const boldFont = resolveFontPath(isAdminStyle ? SERIF_FONT_CANDIDATES.bold : FONT_CANDIDATES.bold);
    const italicFont = resolveFontPath(isAdminStyle ? SERIF_FONT_CANDIDATES.italic : FONT_CANDIDATES.regular);
    const boldItalicFont = resolveFontPath(isAdminStyle ? SERIF_FONT_CANDIDATES.boldItalic : FONT_CANDIDATES.bold);
    if (regularFont) doc.registerFont('VNRegular', regularFont);
    if (boldFont) doc.registerFont('VNBold', boldFont);
    if (italicFont) doc.registerFont('VNItalic', italicFont);
    if (boldItalicFont) doc.registerFont('VNBoldItalic', boldItalicFont);

    const fReg = regularFont ? 'VNRegular' : isAdminStyle ? 'Times-Roman' : 'Helvetica';
    const fBold = boldFont ? 'VNBold' : isAdminStyle ? 'Times-Bold' : 'Helvetica-Bold';
    const fItalic = italicFont ? 'VNItalic' : isAdminStyle ? 'Times-Italic' : 'Helvetica-Oblique';
    const fBoldItalic = boldItalicFont ? 'VNBoldItalic' : isAdminStyle ? 'Times-BoldItalic' : 'Helvetica-BoldOblique';

    if (isAdminStyle) {
      doc.page.margins.left = 72; // ~25.4mm
      doc.page.margins.right = 48; // ~17mm
      doc.page.margins.top = 56;
      doc.page.margins.bottom = 56;
    }

    const accent = `#${resolveAccentHex(payload)}`;
    const org = (payload.organization || payload.domain || 'CƠ QUAN BAN HÀNH').normalize('NFC').trim();
    const superiorOrg = (payload.superiorOrg || '').normalize('NFC').trim();
    const docNum = (payload.docNumber || payload.docCode || 'VB-2026').normalize('NFC').trim();
    const recipientLine = (payload.recipientLine || '').normalize('NFC').trim();
    const location = (payload.location || 'TP. Hồ Chí Minh').normalize('NFC').trim();
    const dateLabel = (payload.dateLabel || payload.updatedAtFormatted || '').normalize('NFC').trim();
    const placeAndDate = dateLabel ? `${location}, ${dateLabel}` : location;
    const signer = (payload.signer || 'THỦ TRƯỞNG ĐƠN VỊ').normalize('NFC').trim();
    const signerFullName = (payload.signerFullName || payload.approvedByName || '').normalize('NFC').trim();
    const domain = (payload.domain || '').normalize('NFC').trim();
    const docType = (payload.docType || 'VĂN BẢN').normalize('NFC').trim();
    const sortedSections = [...payload.sections].sort((a, b) => a.order - b.order);
    const left = doc.page.margins.left;
    const boxW = doc.page.width - left - doc.page.margins.right;

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    if (style === 'Học thuật') {
      doc.save();
      doc.rect(24, 24, doc.page.width - 48, doc.page.height - 48).lineWidth(3).strokeColor(accent).stroke();
      doc.rect(30, 30, doc.page.width - 60, doc.page.height - 60).lineWidth(1).strokeColor(accent).stroke();
      doc.restore();
      doc.y = 58;
      doc.fillColor(accent).font(fBold).fontSize(11).text(org.toUpperCase(), { align: 'center' });
      doc.fillColor('#475569').font(fReg).fontSize(9.5).text('ĐỀ CƯƠNG & BÁO CÁO HỌC THUẬT', { align: 'center' });
      doc.moveDown(1);
      doc.fillColor(accent).font(fBold).fontSize(17).text(payload.title.toUpperCase(), { align: 'center', lineGap: 4 });
      doc.moveDown(0.8);
    } else if (style === 'Doanh nghiệp gọn' || style === 'Cộng đồng dễ hiểu') {
      doc.rect(0, 0, doc.page.width, 96).fill(accent);
      doc.fillColor('#E0F2FE').font(fBold).fontSize(9).text(org.toUpperCase(), left, 24, { width: boxW });
      doc.fillColor('#FFFFFF').font(fBold).fontSize(16).text(payload.title.toUpperCase(), left, 40, { width: boxW, lineGap: 2 });
      doc.fillColor('#E2E8F0').font(fReg).fontSize(9).text(`${docType}${domain ? ` · ${domain}` : ''}`, left, 72, { width: boxW });
      doc.y = 114;
    } else if (style === 'Chuyên sâu có bảng') {
      doc.fillColor(accent).font(fBold).fontSize(9).text(`TECHNICAL SPECIFICATION · ${domain.toUpperCase()}`, left, 44, { width: boxW - 70 });
      doc.fillColor('#0F172A').font(fBold).fontSize(15).text(payload.title.toUpperCase(), left, 58, { width: boxW - 70 });
      doc.rect(left + boxW - 64, 44, 64, 34).lineWidth(1.2).strokeColor(accent).stroke();
      doc.fillColor(accent).font(fBold).fontSize(8.5).text('VER 2.6', left + boxW - 64, 51, { width: 64, align: 'center' });
      doc.fillColor('#475569').font(fReg).fontSize(7.5).text('REV-OK', left + boxW - 64, 63, { width: 64, align: 'center' });
      doc.moveTo(left, 90).lineTo(left + boxW, 90).lineWidth(2).strokeColor(accent).stroke();
      doc.y = 104;
    } else if (style === 'Song ngữ Việt – Anh') {
      doc.fillColor(accent).font(fBold).fontSize(9.5).text('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM / SOCIALIST REPUBLIC OF VIETNAM', { align: 'center' });
      doc.fillColor('#475569').font(fReg).fontSize(8.5).text('Độc lập - Tự do - Hạnh phúc / Independence - Freedom - Happiness', { align: 'center' });
      doc.moveTo(left, doc.y + 4).lineTo(left + boxW, doc.y + 4).lineWidth(1.5).strokeColor(accent).stroke();
      doc.moveDown(0.8);
      doc.fillColor(accent).font(fBold).fontSize(15).text(payload.title.toUpperCase(), { align: 'center' });
      doc.moveDown(0.6);
    } else {
      // Hành chính chuẩn (Nghị định 30/2020/NĐ-CP)
      const colLeftW = boxW * 0.43;
      const colRightX = left + colLeftW;
      const colRightW = boxW - colLeftW;
      const headerTop = 52;

      doc.fillColor('#000000').font(fReg).fontSize(10.5);
      doc.text((superiorOrg || domain).toUpperCase(), left, headerTop, { width: colLeftW, align: 'center' });
      doc.font(fBold).fontSize(10.5).text(org.toUpperCase(), left, doc.y + 1, { width: colLeftW, align: 'center' });
      const leftRuleY = doc.y + 4;
      const leftRuleW = colLeftW * 0.34;
      const leftRuleX = left + (colLeftW - leftRuleW) / 2;
      doc.moveTo(leftRuleX, leftRuleY).lineTo(leftRuleX + leftRuleW, leftRuleY).lineWidth(0.75).strokeColor('#111111').stroke();
      doc.font(fReg).fontSize(10.5).text(`Số: ${docNum}`, left, leftRuleY + 6, { width: colLeftW, align: 'center' });
      const leftEndY = doc.y;

      doc.font(fBold).fontSize(10.5).text('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', colRightX, headerTop, { width: colRightW, align: 'center' });
      const motto = 'Độc lập - Tự do - Hạnh phúc';
      const mottoY = doc.y + 1;
      doc.font(fBold).fontSize(11.5).text(motto, colRightX, mottoY, { width: colRightW, align: 'center' });
      const mottoW = doc.widthOfString(motto);
      const mottoRuleX = colRightX + (colRightW - mottoW) / 2;
      const mottoRuleY = doc.y + 4;
      doc.moveTo(mottoRuleX, mottoRuleY).lineTo(mottoRuleX + mottoW, mottoRuleY).lineWidth(0.75).strokeColor('#111111').stroke();
      doc.font(fItalic).fontSize(10.5).text(placeAndDate, colRightX, mottoRuleY + 8, { width: colRightW, align: 'right' });
      const rightEndY = doc.y;

      doc.y = Math.max(leftEndY, rightEndY) + 20;

      const adminSubject = formatAdminSubject(payload.title);
      doc.fillColor('#111111').font(fBold).fontSize(14).text(docType.toUpperCase(), left, doc.y, { width: boxW, align: 'center', lineGap: 3 });
      let titleRuleW = boxW * 0.3;
      if (adminSubject) {
        doc.font(fBold).fontSize(12.5).text(adminSubject, left, doc.y + 2, { width: boxW, align: 'center', lineGap: 3 });
        titleRuleW = Math.min(boxW * 0.95, doc.widthOfString(adminSubject));
      }
      const titleRuleY = doc.y + 4;
      doc.moveTo(left + (boxW - titleRuleW) / 2, titleRuleY).lineTo(left + (boxW + titleRuleW) / 2, titleRuleY).lineWidth(0.75).strokeColor('#111111').stroke();
      doc.y = titleRuleY + 14;

      if (recipientLine) {
        doc.font(fBoldItalic).fontSize(11.5).text('Kính gửi: ', left, doc.y, { width: boxW, align: 'center', continued: true });
        doc.font(fReg).fontSize(11.5).text(recipientLine, { width: boxW });
        doc.moveDown(0.7);
      }
    }

    const pdfCover = decodeCoverImageDataUrl(payload.coverImage?.dataUrl);
    if (pdfCover) {
      try {
        const imgY = doc.y;
        doc.image(pdfCover.buffer, left + 40, imgY, { fit: [boxW - 80, 120], align: 'center' });
        doc.y = imgY + 130;
      } catch {
        // ignore cover decode failure
      }
    }

    for (const sec of sortedSections) {
      if (doc.y > doc.page.height - 120) doc.addPage();
      if (isAdminStyle) {
        if (sec.title.trim()) {
          doc.fillColor('#111111').font(fBold).fontSize(12).text(sec.title.normalize('NFC'), left, doc.y, {
            width: boxW,
            indent: 0,
            align: 'left',
            lineGap: 4,
          });
        }
        const lines = safeParagraphs(sec.content || '(Chưa nhập nội dung)');
        for (const line of lines) {
          doc.fillColor('#000000').font(fReg).fontSize(12).text(line.normalize('NFC'), left, doc.y + 2, {
            width: boxW,
            indent: 28,
            align: 'justify',
            lineGap: 4,
          });
          doc.moveDown(0.25);
        }
        doc.moveDown(0.35);
      } else {
        doc.fillColor(accent).font(fBold).fontSize(11.5).text(sec.title, left, doc.y, { width: boxW });
        doc.moveTo(left, doc.y + 2).lineTo(left + boxW, doc.y + 2).lineWidth(0.6).strokeColor('#CBD5E1').stroke();
        doc.moveDown(0.35);
        const lines = safeParagraphs(sec.content || '(Chưa nhập nội dung)');
        for (const line of lines) {
          doc.fillColor('#1E293B').font(fReg).fontSize(10).text(line, left, doc.y, { width: boxW, lineGap: 2 });
          doc.moveDown(0.2);
        }
        doc.moveDown(0.45);
      }
    }

    if (doc.y > doc.page.height - 150) doc.addPage();
    doc.moveDown(1.2);
    const footerY = doc.y;
    const stampDecoded = decodeCoverImageDataUrl(payload.stampImageDataUrl);
    const signatureDecoded = decodeCoverImageDataUrl(payload.signatureImageDataUrl);

    if (isAdminStyle) {
      const colLeftW = boxW * 0.44;
      const colRightX = left + colLeftW;
      const colRightW = boxW - colLeftW;

      doc.fillColor('#000000').font(fBoldItalic).fontSize(10.5).text('Nơi nhận:', left, footerY, { width: colLeftW });
      doc.font(fReg).fontSize(9.5).text('- Như trên;\n- Ban Giám đốc / Lãnh đạo;\n- Đơn vị phối hợp thực hiện;\n- Lưu: VT, HS.', left, doc.y + 2, { width: colLeftW, lineGap: 2 });

      doc.fillColor('#000000').font(fBold).fontSize(11.5).text(signer.toUpperCase(), colRightX, footerY, { width: colRightW, align: 'center' });
      doc.fillColor('#333333').font(fItalic).fontSize(9.5).text('(Ký, ghi rõ họ tên và đóng dấu)', colRightX, doc.y + 1, { width: colRightW, align: 'center' });

      const sigAreaY = doc.y + 6;
      if (signatureDecoded) {
        try {
          doc.image(signatureDecoded.buffer, colRightX + colRightW / 2 - 55, sigAreaY, { fit: [110, 52], align: 'center', valign: 'center' });
        } catch {
          // ignore signature decode failure
        }
      }
      if (stampDecoded) {
        try {
          const stampSize = 86;
          const offsetShift = (payload.stampOffsetX ?? -24) * 0.85;
          const stampX = colRightX + colRightW / 2 - 74 + offsetShift;
          doc.image(stampDecoded.buffer, stampX, sigAreaY - 22, { width: stampSize, height: stampSize });
        } catch {
          // ignore stamp decode failure
        }
      }
      if (signerFullName) {
        doc.fillColor('#000000').font(fBold).fontSize(11.5).text(signerFullName, colRightX, sigAreaY + 58, { width: colRightW, align: 'center' });
      }
    } else {
      doc.fillColor('#0F172A').font(fBold).fontSize(10).text(signer.toUpperCase(), left + boxW * 0.5, footerY, { width: boxW * 0.5, align: 'center' });
      doc.fillColor('#64748B').font(fReg).fontSize(8.5).text('(Ký, ghi rõ họ tên và đóng dấu)', left + boxW * 0.5, doc.y + 2, { width: boxW * 0.5, align: 'center' });
      if (signerFullName) {
        doc.fillColor('#0F172A').font(fBold).fontSize(10).text(signerFullName, left + boxW * 0.5, doc.y + 46, { width: boxW * 0.5, align: 'center' });
      }
    }
    doc.end();
  });
}

export async function generatePdfBuffer(payload: ExportDocumentPayload): Promise<Buffer> {
  if (payload.style) {
    return generateTemplatePdfBuffer(payload);
  }
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 58, bottom: 56, left: 48, right: 48 },
      bufferPages: true,
      info: { Title: payload.title, Author: 'SyllabusAI' },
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
      .text('SYLLABUSAI', { align: 'center', characterSpacing: 2 });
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
        .text(`SyllabusAI  ·  Trang ${i + 1} / ${range.count}`, doc.page.margins.left, footerY, {
          align: 'center',
          width: boxW,
          lineBreak: false,
        });
    }

    doc.end();
  });
}
