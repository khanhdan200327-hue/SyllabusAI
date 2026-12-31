import {
  AlignmentType,
  BorderStyle,
  Document,
  HorizontalPositionRelativeFrom,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  TextWrappingType,
  VerticalAlign,
  VerticalPositionRelativeFrom,
  WidthType,
} from 'docx';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import type {
  StandardFormStampConfig,
  StandardFormTemplate,
  StandardFormValues,
  StandardTableDef,
} from '../data/standardTemplates35.ts';
import {
  dataUrlToUint8Array,
  renderStampToPngDataUrl,
  STAMP_SIZE_PX,
} from '../components/InternalCircularStamp.tsx';
import { stripDuplicateLabelPrefix } from '../components/StandardFormSheet.tsx';
import {
  computeBmiVietnamese,
  formatQuantityWithWords,
  isBmiLabel,
  isClinicalSafetyTemplate,
  isQuantityWithWordsLabel,
  stripVnSimple,
} from '../components/MedicalQuickEntryTools.tsx';
import {
  CERTIFICATE_DISCLAIMER,
  getDefaultInternalEvalCode,
  getTodayDdMmYyyy,
  SYLLABUSAI_LAB_BRAND,
  SYLLABUSAI_LAB_ORG_NAME,
} from '../data/certificateTemplates2.ts';
import {
  analyzeTableAutoCalc,
  computeCardScoresSummary,
  formatSmartNumber,
  isSummaryTableRow,
} from './tableAutoCalc.ts';
import {
  buildScoreBarChartSvgString,
  buildSlLogoSvgString,
  getRealSkillRows,
} from '../components/CertificateFormPages.tsx';

const FONT = 'Times New Roman';
const COLOR = '111111';
const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

const THIN_BORDER = { style: BorderStyle.SINGLE, size: 4, color: COLOR };
const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const CELL_BORDERS = { top: THIN_BORDER, bottom: THIN_BORDER, left: THIN_BORDER, right: THIN_BORDER };
const NO_CELL_BORDERS = { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER };

function sanitizeFilename(name: string): string {
  const cleaned = (name || 'Bieu_Mau')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_\-\s]/g, '')
    .trim()
    .replace(/\s+/g, '_');
  return cleaned || 'Bieu_Mau';
}

function makeHorizontalRuleParagraph(widthPercent = 36): Paragraph {
  const chars = Math.max(8, Math.round((widthPercent / 100) * 32));
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 40, after: 60 },
    children: [new TextRun({ text: '─'.repeat(chars), font: FONT, size: 16, color: COLOR })],
  });
}

function makeTableDocx(tbl: StandardTableDef, rows: string[][]): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = [];
  if (tbl.title) {
    out.push(
      new Paragraph({
        spacing: { before: 120, after: 60 },
        children: [
          new TextRun({
            text: tbl.title.toUpperCase(),
            font: FONT,
            size: tbl.ultraCompact ? 18 : 20,
            bold: true,
            color: COLOR,
          }),
        ],
      })
    );
  }

  const colCount = tbl.columns.length;
  const fontSizeHalfPt = tbl.ultraCompact ? 12 : tbl.compact ? 15 : 18;
  const cellMargin = tbl.ultraCompact
    ? { top: 45, bottom: 45, left: 25, right: 25 }
    : { top: 75, bottom: 75, left: 65, right: 65 };

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: tbl.columns.map(
      (col, ci) =>
        new TableCell({
          borders: CELL_BORDERS,
          verticalAlign: VerticalAlign.CENTER,
          margins: cellMargin,
          width: tbl.colWidths?.[ci]
            ? { size: parseFloat(tbl.colWidths[ci]), type: WidthType.PERCENTAGE }
            : { size: Number((100 / colCount).toFixed(2)), type: WidthType.PERCENTAGE },
          shading: { fill: 'F6F6F6' },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 0, after: 0, line: 260 },
              children: [new TextRun({ text: col, font: FONT, size: fontSizeHalfPt, bold: true, color: COLOR })],
            }),
          ],
        })
    ),
  });

  const calc = analyzeTableAutoCalc(tbl, rows);
  const displayRows =
    calc.mode !== 'none' ? rows.filter((r) => !isSummaryTableRow(r)) : rows;

  const bodyRows = displayRows.map(
    (r) =>
      new TableRow({
        cantSplit: true,
        children: tbl.columns.map((col, ci) => {
          let cellVal = (r[ci] ?? '').trim();
          if (isQuantityWithWordsLabel(col) && cellVal) {
            cellVal = formatQuantityWithWords(cellVal);
          } else if (isBmiLabel(col) && !cellVal) {
            const wIdx = tbl.columns.findIndex((c) => /\bcan nang\b/.test(stripVnSimple(c)));
            const hIdx = tbl.columns.findIndex((c) => /\bchieu cao\b/.test(stripVnSimple(c)));
            if (wIdx !== -1 && hIdx !== -1) {
              cellVal = computeBmiVietnamese(r[wIdx] || '', r[hIdx] || '');
            }
          }
          return new TableCell({
            borders: CELL_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: cellMargin,
            width: tbl.colWidths?.[ci]
              ? { size: parseFloat(tbl.colWidths[ci]), type: WidthType.PERCENTAGE }
              : { size: Number((100 / colCount).toFixed(2)), type: WidthType.PERCENTAGE },
            children: [
              new Paragraph({
                alignment: ci === 0 || isBmiLabel(col) ? AlignmentType.CENTER : AlignmentType.LEFT,
                spacing: { before: 0, after: 0, line: 265 },
                children: [new TextRun({ text: cellVal || ' ', font: FONT, size: fontSizeHalfPt, color: COLOR })],
              }),
            ],
          });
        }),
      })
  );

  const sumCols = Object.keys(calc.colTotals)
    .map(Number)
    .sort((a, b) => a - b);
  const firstSumColIdx = sumCols.length > 0 ? sumCols[0] : -1;
  const footerRows: TableRow[] = [];

  if (calc.mode !== 'none' && firstSumColIdx !== -1) {
    const totalCells: TableCell[] = [];
    if (firstSumColIdx > 0) {
      totalCells.push(
        new TableCell({
          columnSpan: firstSumColIdx,
          borders: CELL_BORDERS,
          verticalAlign: VerticalAlign.CENTER,
          margins: cellMargin,
          shading: { fill: 'F6F6F6' },
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              spacing: { before: 0, after: 0, line: 260 },
              children: [
                new TextRun({
                  text: calc.totalLabel,
                  font: FONT,
                  size: fontSizeHalfPt,
                  bold: true,
                  color: COLOR,
                }),
              ],
            }),
          ],
        })
      );
    }
    for (let ci = firstSumColIdx; ci < colCount; ci++) {
      const ct = calc.colTotals[ci];
      const cellVal =
        ct && ct.count > 0
          ? ci === calc.weightColIndex
            ? `${ct.formattedSum}%`
            : ct.formattedSum
          : ' ';
      totalCells.push(
        new TableCell({
          borders: CELL_BORDERS,
          verticalAlign: VerticalAlign.CENTER,
          margins: cellMargin,
          shading: { fill: 'F6F6F6' },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 0, after: 0, line: 260 },
              children: [
                new TextRun({
                  text: cellVal,
                  font: FONT,
                  size: fontSizeHalfPt,
                  bold: true,
                  color: COLOR,
                }),
              ],
            }),
          ],
        })
      );
    }
    footerRows.push(new TableRow({ cantSplit: true, children: totalCells }));

    if (calc.mode === 'score') {
      const avgCells: TableCell[] = [];
      if (firstSumColIdx > 0) {
        avgCells.push(
          new TableCell({
            columnSpan: firstSumColIdx,
            borders: CELL_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: cellMargin,
            shading: { fill: 'FAFAFA' },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 0, after: 0, line: 260 },
                children: [
                  new TextRun({
                    text: 'Trung bình',
                    font: FONT,
                    size: fontSizeHalfPt,
                    bold: true,
                    color: COLOR,
                  }),
                ],
              }),
            ],
          })
        );
      }
      for (let ci = firstSumColIdx; ci < colCount; ci++) {
        const ct = calc.colTotals[ci];
        const isWeight = ci === calc.weightColIndex;
        const cellVal =
          isWeight && calc.weightedScore !== null
            ? `QĐ: ${formatSmartNumber(calc.weightedScore, 2)}`
            : !isWeight && ct?.formattedAverage
            ? ct.formattedAverage
            : ' ';
        avgCells.push(
          new TableCell({
            borders: CELL_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: cellMargin,
            shading: { fill: 'FAFAFA' },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0, line: 260 },
                children: [
                  new TextRun({
                    text: cellVal,
                    font: FONT,
                    size: fontSizeHalfPt,
                    bold: true,
                    color: COLOR,
                  }),
                ],
              }),
            ],
          })
        );
      }
      footerRows.push(new TableRow({ cantSplit: true, children: avgCells }));
    }
  }

  out.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [headerRow, ...bodyRows, ...footerRows],
    })
  );

  return out;
}

/**
 * Generates .docx strictly by iterating template.blocks in exact top-to-bottom order
 * — 100% parity with <StandardFormSheet>.
 */
export async function exportStandardFormToDocx(
  template: StandardFormTemplate,
  values: StandardFormValues
): Promise<void> {
  const children: (Paragraph | Table)[] = [];
  const effectiveTitle = (values.titleOverride || template.title).trim();
  const superiorOrg = (values.superiorOrg ?? template.customHeader?.leftTop ?? '').trim();
  const orgName = (values.orgName ?? template.customHeader?.leftMain ?? '').trim();
  const orgSubLine = (values.orgSubLine ?? template.customHeader?.leftSub ?? '').trim();
  const docNumber = (values.docNumber ?? template.docNumberLabel ?? '').trim();
  const locationDate = (values.locationDate ?? template.locationDateDefault ?? '').trim();
  const recipient = (values.recipient || template.recipientDefault || '').trim();
  let stampPngBytes: Uint8Array | null = null;
  if (values.stamp?.enabled) {
    try {
      const pngUrl = await renderStampToPngDataUrl(values.stamp, {
        scale: 2,
        bakeTransform: true,
      });
      if (pngUrl) stampPngBytes = dataUrlToUint8Array(pngUrl);
    } catch {
      stampPngBytes = null;
    }
  }

  const makeFloatingStampRun = (offsetXPx: number): ImageRun | null => {
    if (!stampPngBytes) return null;
    const emuPerPx = 9525;
    return new ImageRun({
      type: 'png',
      data: stampPngBytes,
      transformation: { width: 112, height: 112 },
      floating: {
        horizontalPosition: {
          relative: HorizontalPositionRelativeFrom.COLUMN,
          offset: Math.round(offsetXPx * emuPerPx),
        },
        verticalPosition: {
          relative: VerticalPositionRelativeFrom.PARAGRAPH,
          offset: -114300,
        },
        allowOverlap: true,
        behindDocument: true,
        wrap: { type: TextWrappingType.NONE },
      },
    });
  };

  const clinical = values.clinicalSafety;
  const showClinicalSafety = isClinicalSafetyTemplate(template) && Boolean(clinical);
  const showPregnancy = (values.checkboxes['gender'] || []).includes('Nữ');
  const pregnancyLabelMap: Record<string, string> = {
    na: 'Không áp dụng',
    no: 'Không',
    pregnant: 'Đang mang thai',
    breastfeeding: 'Đang cho con bú',
  };
  const allergyText =
    clinical?.allergyStatus === 'has_allergy'
      ? clinical.allergyDetail?.trim() || 'Có ghi nhận dị ứng'
      : 'Chưa ghi nhận';

  const getImageDims = (dataUrl: string): Promise<{ width: number; height: number; type: 'png' | 'jpg' }> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const mime = dataUrl.slice(5, dataUrl.indexOf(';')).toLowerCase();
        resolve({
          width: img.naturalWidth || 600,
          height: img.naturalHeight || 400,
          type: mime.includes('png') ? 'png' : 'jpg',
        });
      };
      img.onerror = () => resolve({ width: 600, height: 400, type: 'png' });
      img.src = dataUrl;
    });

  const convertDataUrlToPngBytes = async (
    dataUrl: string
  ): Promise<{ bytes: Uint8Array; width: number; height: number } | null> => {
    try {
      const dims = await getImageDims(dataUrl);
      if (dataUrl.startsWith('data:image/webp')) {
        const img = new Image();
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej(new Error('decode'));
          img.src = dataUrl;
        });
        const c = document.createElement('canvas');
        c.width = dims.width;
        c.height = dims.height;
        const ctx = c.getContext('2d');
        if (!ctx) return null;
        ctx.drawImage(img, 0, 0);
        const pngUrl = c.toDataURL('image/png');
        return { bytes: dataUrlToUint8Array(pngUrl), width: dims.width, height: dims.height };
      }
      return { bytes: dataUrlToUint8Array(dataUrl), width: dims.width, height: dims.height };
    } catch {
      return null;
    }
  };

  if (template.specialLayout === 'student-confirm') {
    const f1 = (values.fields['footerLine1'] || '').trim() || 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG] – [Địa chỉ]';
    const f2 = (values.fields['footerLine2'] || '').trim() || 'ĐT: [Số điện thoại] – Website: [Tên miền]';
    const svLines: [string, string, string][] = [
      ['Chứng nhận sinh viên', values.fields['studentName'] || '', '........................................................................'],
      ['MSSV', values.fields['studentId'] || '', '........................................................................................'],
    ];
    const stampRun = makeFloatingStampRun(24);
    const svChildren: (Paragraph | Table)[] = [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 42, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: (superiorOrg || '[CƠ QUAN CHỦ QUẢN]').toUpperCase(), font: FONT, size: 20, color: COLOR })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: (orgName || 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG]').toUpperCase(), font: FONT, size: 20, bold: true, color: COLOR })] }),
                  makeHorizontalRuleParagraph(33),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 30, after: 0 }, children: [new TextRun({ text: docNumber || 'Số: …… /GXN-[VIẾT TẮT]', font: FONT, size: 20, color: COLOR })] }),
                ],
              }),
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 58, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', font: FONT, size: 20, bold: true, color: COLOR })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'Độc lập - Tự do - Hạnh phúc', font: FONT, size: 21, bold: true, color: COLOR })] }),
                  makeHorizontalRuleParagraph(58),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 360, after: 60 }, children: [new TextRun({ text: effectiveTitle.toUpperCase(), font: FONT, size: 32, bold: true, color: COLOR })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 40 }, children: [new TextRun({ text: (template.subtitle || orgName || 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG]').toUpperCase(), font: FONT, size: 22, bold: true, color: COLOR })] }),
      makeHorizontalRuleParagraph(30),
      new Paragraph({ spacing: { before: 200, after: 0 }, children: [] }),
      ...svLines.map(([lbl, val, dots]) =>
        new Paragraph({
          spacing: { before: 40, after: 80, line: 420 },
          children: [
            new TextRun({ text: `${lbl}: `, font: FONT, size: 22, color: COLOR }),
            new TextRun({ text: val.trim() || dots, font: FONT, size: 22, color: COLOR }),
          ],
        })
      ),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    spacing: { before: 40, after: 80, line: 420 },
                    children: [
                      new TextRun({ text: 'Sinh ngày: ', font: FONT, size: 22, color: COLOR }),
                      new TextRun({ text: (values.fields['birthDate'] || '').trim() || '...........................', font: FONT, size: 22, color: COLOR }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    spacing: { before: 40, after: 80, line: 420 },
                    children: [
                      new TextRun({ text: 'tại: ', font: FONT, size: 22, color: COLOR }),
                      new TextRun({ text: (values.fields['birthPlace'] || '').trim() || '..................................', font: FONT, size: 22, color: COLOR }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      ...(
        [
          ['Địa chỉ thường trú', values.fields['address'] || '', '..............................................................................'],
          ['Là sinh viên bậc', values.fields['studyLevel'] || '', '................................................................................'],
          ['Hiện đang học lớp', values.fields['className'] || '', '..............................................................................'],
          ['Khóa học', values.fields['cohort'] || '', '.......................................................................................'],
          ['Mục đích cấp', values.fields['purpose'] || '', '...................................................................................'],
        ] as [string, string, string][]
      ).map(([lbl, val, dots]) =>
        new Paragraph({
          spacing: { before: 40, after: 80, line: 420 },
          children: [
            new TextRun({ text: `${lbl}: `, font: FONT, size: 22, color: COLOR }),
            new TextRun({ text: val.trim() || dots, font: FONT, size: 22, color: COLOR }),
          ],
        })
      ),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({ borders: NO_CELL_BORDERS, width: { size: 42, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [] })] }),
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 58, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 420, after: 120 }, children: [new TextRun({ text: locationDate, font: FONT, size: 21, italics: true, color: COLOR })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [...(stampRun ? [stampRun] : []), new TextRun({ text: 'KT. HIỆU TRƯỞNG', font: FONT, size: 21, bold: true, color: COLOR })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 760 }, children: [new TextRun({ text: 'PHÓ HIỆU TRƯỞNG', font: FONT, size: 21, bold: true, color: COLOR })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: [new TextRun({ text: values.signerNames[0] || '', font: FONT, size: 21, bold: true, color: COLOR })] }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({
        spacing: { before: 900, after: 60 },
        border: { top: THIN_BORDER },
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: f1, font: FONT, size: 18, color: '222222' })],
      }),
      new Paragraph({
        spacing: { before: 0, after: 0 },
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: f2, font: FONT, size: 18, color: '222222' })],
      }),
    ];

    const doc = new Document({
      creator: 'SyllabusAI',
      title: effectiveTitle,
      sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 820, bottom: 720, left: 960, right: 900 } } }, children: svChildren }],
    });
    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeFilename(effectiveTitle)}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }

  if (template.specialLayout === 'defer-exam') {
    const stampRun = makeFloatingStampRun(24);
    const makePairRow = (l1: string, v1: string, l2: string, v2: string) =>
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    spacing: { before: 35, after: 65, line: 380 },
                    children: [
                      new TextRun({ text: `${l1}: `, font: FONT, size: 21, color: COLOR }),
                      new TextRun({ text: v1.trim() || '............................', font: FONT, size: 21, color: COLOR }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    spacing: { before: 35, after: 65, line: 380 },
                    children: [
                      new TextRun({ text: `${l2}: `, font: FONT, size: 21, color: COLOR }),
                      new TextRun({ text: v2.trim() || '..............................', font: FONT, size: 21, color: COLOR }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      });

    const dhtChildren: (Paragraph | Table)[] = [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 46, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: (superiorOrg || 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG]').toUpperCase(), font: FONT, size: 19, color: COLOR })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: (orgName || 'HỘI ĐỒNG THI KẾT THÚC HỌC PHẦN').toUpperCase(), font: FONT, size: 19, bold: true, color: COLOR })] }),
                  makeHorizontalRuleParagraph(35),
                ],
              }),
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 54, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', font: FONT, size: 19, bold: true, color: COLOR })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'Độc lập - Tự do - Hạnh phúc', font: FONT, size: 20, bold: true, color: COLOR })] }),
                  makeHorizontalRuleParagraph(58),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 280, after: 40 }, children: [new TextRun({ text: effectiveTitle.toUpperCase(), font: FONT, size: 30, bold: true, color: COLOR })] }),
      makeHorizontalRuleParagraph(26),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 220 }, children: [new TextRun({ text: 'Kính gửi: ', font: FONT, size: 21, bold: true, color: COLOR }), new TextRun({ text: recipient || '[Đơn vị khảo thí / đào tạo]', font: FONT, size: 21, color: COLOR })] }),
      new Paragraph({ spacing: { before: 35, after: 65, line: 380 }, children: [new TextRun({ text: 'Họ và tên: ', font: FONT, size: 21, color: COLOR }), new TextRun({ text: (values.fields['fullName'] || '').trim() || '..................................................................................', font: FONT, size: 21, color: COLOR })] }),
      new Paragraph({ spacing: { before: 35, after: 65, line: 380 }, children: [new TextRun({ text: 'Mã số sinh viên: ', font: FONT, size: 21, color: COLOR }), new TextRun({ text: (values.fields['studentId'] || '').trim() || '............................................................................', font: FONT, size: 21, color: COLOR })] }),
      makePairRow('Số điện thoại', values.fields['phone'] || '', 'Email', values.fields['email'] || ''),
      new Paragraph({ spacing: { before: 35, after: 65, line: 380 }, children: [new TextRun({ text: 'Tên học phần: ', font: FONT, size: 21, color: COLOR }), new TextRun({ text: (values.fields['courseName'] || '').trim() || '...............................................................................', font: FONT, size: 21, color: COLOR })] }),
      new Paragraph({ spacing: { before: 35, after: 65, line: 380 }, children: [new TextRun({ text: 'Mã học phần: ', font: FONT, size: 21, color: COLOR }), new TextRun({ text: (values.fields['courseCode'] || '').trim() || '................................................................................', font: FONT, size: 21, color: COLOR })] }),
      makePairRow('Học kỳ', values.fields['semester'] || '', 'Năm học', values.fields['academicYear'] || ''),
      makePairRow('Ngày thi', values.fields['examDate'] || '', 'Giờ thi', values.fields['examTime'] || ''),
      makePairRow('Phòng thi', values.fields['examRoom'] || '', 'Lần thi', values.fields['examAttempt'] || ''),
      new Paragraph({ spacing: { before: 120, after: 30 }, children: [new TextRun({ text: 'Lý do hoãn thi:', font: FONT, size: 21, bold: true, color: COLOR })] }),
      ...((values.sections['reason'] || '').trim()
        ? (values.sections['reason'] || '').trim().split('\n').map((l) => new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { before: 20, after: 40, line: 320 }, children: [new TextRun({ text: l, font: FONT, size: 21, color: COLOR })] }))
        : [
            new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: '................................................................................................', font: FONT, size: 19, color: '666666' })] }),
            new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: '................................................................................................', font: FONT, size: 19, color: '666666' })] }),
          ]),
      new Paragraph({ spacing: { before: 100, after: 30 }, children: [new TextRun({ text: 'Minh chứng kèm theo:', font: FONT, size: 21, bold: true, color: COLOR })] }),
      ...((values.sections['evidenceList'] || '').trim()
        ? (values.sections['evidenceList'] || '').trim().split('\n').map((l) => new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { before: 20, after: 40, line: 320 }, children: [new TextRun({ text: l, font: FONT, size: 21, color: COLOR })] }))
        : [
            new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: '................................................................................................', font: FONT, size: 19, color: '666666' })] }),
            new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: '................................................................................................', font: FONT, size: 19, color: '666666' })] }),
          ]),
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { before: 220, after: 200, line: 340 },
        children: [
          new TextRun({
            text: 'Em xin cam đoan những thông tin kê khai và minh chứng đính kèm trong đơn là hoàn toàn đúng sự thật. Nếu có sai sót, em xin hoàn toàn chịu trách nhiệm trước Hội đồng thi và Nhà trường.',
            font: FONT,
            size: 21,
            italics: true,
            color: COLOR,
          }),
        ],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({ borders: NO_CELL_BORDERS, width: { size: 50, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [] })] }),
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 80 }, children: [new TextRun({ text: locationDate, font: FONT, size: 20, italics: true, color: COLOR })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [...(stampRun ? [stampRun] : []), new TextRun({ text: 'NGƯỜI LÀM ĐƠN', font: FONT, size: 21, bold: true, color: COLOR })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 640 }, children: [new TextRun({ text: '(Ký, ghi rõ họ tên)', font: FONT, size: 18, italics: true, color: '333333' })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: [new TextRun({ text: values.signerNames[0] || '', font: FONT, size: 21, bold: true, color: COLOR })] }),
                ],
              }),
            ],
          }),
        ],
      }),
      // Page 2
      new Paragraph({ children: [new PageBreak()] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 40 }, children: [new TextRun({ text: 'HƯỚNG DẪN HỒ SƠ HOÃN THI', font: FONT, size: 26, bold: true, color: COLOR })] }),
      makeHorizontalRuleParagraph(34),
      new Paragraph({ spacing: { before: 120, after: 80, line: 340 }, children: [new TextRun({ text: '1. Tham gia công tác do nhà trường đề cử: ', font: FONT, size: 21, bold: true, color: COLOR }), new TextRun({ text: 'Đính kèm quyết định cử đi công tác, giấy xác nhận của đơn vị chủ trì hoặc văn bản điều động có thời gian trùng lịch thi.', font: FONT, size: 21, color: COLOR })] }),
      new Paragraph({ spacing: { before: 40, after: 80, line: 340 }, children: [new TextRun({ text: '2. Vấn đề sức khỏe có hồ sơ y tế: ', font: FONT, size: 21, bold: true, color: COLOR }), new TextRun({ text: 'Đính kèm giấy khám bệnh, đơn thuốc, giấy nghỉ ốm hoặc giấy ra viện do cơ sở y tế hợp lệ cấp có thời gian khớp ngày thi.', font: FONT, size: 21, color: COLOR })] }),
      new Paragraph({ spacing: { before: 40, after: 180, line: 340 }, children: [new TextRun({ text: '3. Gia đình có tang: ', font: FONT, size: 21, bold: true, color: COLOR }), new TextRun({ text: 'Đính kèm giấy tờ xác nhận theo quy định của địa phương hoặc giấy tờ liên quan thể hiện thời gian phát sinh sự việc trùng lịch thi.', font: FONT, size: 21, color: COLOR })] }),
    ];

    const evidenceCellChildren: Paragraph[] = [];
    const evList = values.evidenceImages || [];
    if (evList.length === 0) {
      evidenceCellChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 2800, after: 2800 },
          children: [new TextRun({ text: '[Chèn minh chứng tại đây]', font: FONT, size: 22, bold: true, color: '555555' })],
        })
      );
    } else {
      const maxW = evList.length === 1 ? 520 : 420;
      const maxH = evList.length === 1 ? 560 : 280;
      for (let i = 0; i < evList.length; i += 1) {
        const item = evList[i];
        const converted = await convertDataUrlToPngBytes(item.dataUrl);
        if (!converted) continue;
        const ratio = Math.min(maxW / converted.width, maxH / converted.height, 1);
        const w = Math.max(80, Math.round(converted.width * ratio));
        const h = Math.max(60, Math.round(converted.height * ratio));
        evidenceCellChildren.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 40 },
            children: [
              new ImageRun({
                type: 'png',
                data: converted.bytes,
                transformation: { width: w, height: h },
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 140 },
            children: [new TextRun({ text: `Minh chứng ${i + 1}: ${item.name}`, font: FONT, size: 17, italics: true, color: '444444' })],
          })
        );
      }
      if (evidenceCellChildren.length === 0) {
        evidenceCellChildren.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 2400, after: 2400 },
            children: [new TextRun({ text: '[Chèn minh chứng tại đây]', font: FONT, size: 22, color: '555555' })],
          })
        );
      }
    }

    dhtChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                borders: CELL_BORDERS,
                margins: { top: 180, bottom: 180, left: 180, right: 180 },
                children: evidenceCellChildren,
              }),
            ],
          }),
        ],
      })
    );

    const doc = new Document({
      creator: 'SyllabusAI',
      title: effectiveTitle,
      sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 760, bottom: 720, left: 920, right: 860 } } }, children: dhtChildren }],
    });
    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeFilename(effectiveTitle)}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }

  const rasterizeSvgToPngBytes = async (
    svgMarkup: string,
    widthPx: number,
    heightPx: number
  ): Promise<Uint8Array | null> => {
    try {
      const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('svg'));
        img.src = svgUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = widthPx;
      canvas.height = heightPx;
      const ctx = canvas.getContext('2d');
      let out: Uint8Array | null = null;
      if (ctx) {
        ctx.drawImage(img, 0, 0, widthPx, heightPx);
        out = dataUrlToUint8Array(canvas.toDataURL('image/png'));
      }
      URL.revokeObjectURL(svgUrl);
      return out;
    } catch {
      return null;
    }
  };

  if (template.specialLayout === 'score-boxes') {
    const ccOrg = (values.orgName || template.customHeader?.leftTop || SYLLABUSAI_LAB_ORG_NAME).trim();
    const ccType = (values.fields['examType'] || '[ĐẦU VÀO / GIỮA KHÓA / CUỐI KHÓA]').trim();
    const reportRef = (values.fields['reportRef'] || getDefaultInternalEvalCode()).trim();
    const issueDate = (values.fields['issueDate'] || getTodayDdMmYyyy()).trim();
    const slLogoBytes = await rasterizeSvgToPngBytes(buildSlLogoSvgString(96), 96, 96);

    const SLATE_BORDER = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' };
    const TEAL_BORDER = { style: BorderStyle.SINGLE, size: 6, color: '99F6E4' };
    const TEAL_STRONG_BORDER = { style: BorderStyle.SINGLE, size: 8, color: '0F766E' };
    const LAB_CELL_BORDERS = { top: SLATE_BORDER, bottom: SLATE_BORDER, left: SLATE_BORDER, right: SLATE_BORDER };
    const TEAL_CARD_BORDERS = { top: TEAL_BORDER, bottom: TEAL_BORDER, left: TEAL_BORDER, right: TEAL_BORDER };
    const TEAL_HI_BORDERS = { top: TEAL_STRONG_BORDER, bottom: TEAL_STRONG_BORDER, left: TEAL_STRONG_BORDER, right: TEAL_STRONG_BORDER };

    const infoCell = (lbl: string, val: string, placeholder: string) =>
      new TableCell({
        borders: LAB_CELL_BORDERS,
        shading: { fill: 'FFFFFF' },
        width: { size: 50, type: WidthType.PERCENTAGE },
        margins: { top: 80, bottom: 80, left: 110, right: 110 },
        children: [
          new Paragraph({
            spacing: { before: 0, after: 30 },
            children: [new TextRun({ text: lbl.toUpperCase(), font: 'Arial', size: 15, bold: true, color: '475569' })],
          }),
          new Paragraph({
            spacing: { before: 0, after: 0 },
            children: [
              new TextRun({
                text: (val || '').trim() || placeholder,
                font: 'Arial',
                size: 19,
                bold: Boolean((val || '').trim()),
                color: (val || '').trim() ? '1E293B' : '64748B',
              }),
            ],
          }),
        ],
      });

    const cardSummary = computeCardScoresSummary(values);
    const scores: Array<[string, string, boolean]> = [
      ['Nghe', values.fields['listening'] || '', false],
      ['Đọc', values.fields['reading'] || '', false],
      ['Viết', values.fields['writing'] || '', false],
      ['Nói', values.fields['speaking'] || '', false],
      ['Điểm TB', (values.fields['overall'] || '').trim() || cardSummary.formattedAverage, true],
      ['Mức tham chiếu', values.fields['refLevel'] || '', true],
    ];
    const stampRun = makeFloatingStampRun(10);

    const ccChildren: (Paragraph | Table)[] = [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: NO_BORDER, bottom: SLATE_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                borders: {
                  top: NO_BORDER,
                  bottom: NO_BORDER,
                  right: NO_BORDER,
                  left: { style: BorderStyle.SINGLE, size: 30, color: '0F766E' },
                },
                width: { size: 66, type: WidthType.PERCENTAGE },
                verticalAlign: VerticalAlign.CENTER,
                margins: { top: 40, bottom: 100, left: 160, right: 120 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 30 },
                    children: [
                      ...(slLogoBytes
                        ? [
                            new ImageRun({
                              type: 'png',
                              data: slLogoBytes,
                              transformation: { width: 32, height: 32 },
                            }),
                            new TextRun({ text: '   ', font: 'Arial', size: 18 }),
                          ]
                        : []),
                      new TextRun({ text: ccOrg, font: 'Arial', size: 16, bold: true, color: '0F766E' }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [new TextRun({ text: 'PHIẾU BÁO ĐIỂM NỘI BỘ', font: 'Arial', size: 28, bold: true, color: '1E293B' })],
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: `${SYLLABUSAI_LAB_BRAND} · Mã phiếu: ${reportRef}`, font: 'Arial', size: 16, color: '64748B' })],
                  }),
                ],
              }),
              new TableCell({
                borders: TEAL_HI_BORDERS,
                shading: { fill: 'F0FDFA' },
                width: { size: 34, type: WidthType.PERCENTAGE },
                verticalAlign: VerticalAlign.CENTER,
                margins: { top: 80, bottom: 80, left: 100, right: 100 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 30 },
                    children: [new TextRun({ text: 'KỲ ĐÁNH GIÁ', font: 'Arial', size: 14, bold: true, color: '0F766E' })],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: ccType, font: 'Arial', size: 18, bold: true, color: '1E293B' })],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { before: 200, after: 70 }, children: [new TextRun({ text: 'THÔNG TIN HỌC VIÊN', font: 'Arial', size: 18, bold: true, color: '1E293B' })] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({ cantSplit: true, children: [infoCell('Họ và tên', values.fields['studentName'] || '', '[Họ và tên học viên]'), infoCell('Mã học viên', values.fields['studentCode'] || '', '[Mã học viên nội bộ]')] }),
          new TableRow({ cantSplit: true, children: [infoCell('Lớp / Khóa', values.fields['classCohort'] || '', '[Tên lớp / Khóa học]'), infoCell('Ngày đánh giá', values.fields['testDate'] || '', '[DD/MM/YYYY]')] }),
          new TableRow({ cantSplit: true, children: [infoCell('Địa điểm', values.fields['venue'] || '', '[Phòng học / Trực tuyến]'), infoCell('Ngôn ngữ chính', values.fields['firstLanguage'] || '', '[Tiếng Việt / Khác]')] }),
        ],
      }),
      new Paragraph({ spacing: { before: 220, after: 70 }, children: [new TextRun({ text: 'KẾT QUẢ ĐÁNH GIÁ NĂNG LỰC', font: 'Arial', size: 18, bold: true, color: '1E293B' })] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            cantSplit: true,
            children: scores.map(([lbl, val, hi]) =>
              new TableCell({
                borders: hi ? TEAL_HI_BORDERS : TEAL_CARD_BORDERS,
                shading: { fill: 'F0FDFA' },
                width: { size: 16.66, type: WidthType.PERCENTAGE },
                verticalAlign: VerticalAlign.CENTER,
                margins: { top: 140, bottom: 140, left: 40, right: 40 },
                children: [
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 70 }, children: [new TextRun({ text: lbl, font: 'Arial', size: 16, bold: true, color: '0F766E' })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: [new TextRun({ text: val.trim() || '—', font: 'Arial', size: lbl === 'Mức tham chiếu' ? 19 : 28, bold: true, color: '1E293B' })] }),
                ],
              })
            ),
          }),
        ],
      }),
      ...(cardSummary.count > 0
        ? [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 120, after: 40 },
              shading: { fill: 'F1F5F9' },
              children: [
                new TextRun({
                  text: `Tổng điểm (${cardSummary.count} kỹ năng): `,
                  font: 'Arial',
                  size: 18,
                  bold: true,
                  color: '1E293B',
                }),
                new TextRun({
                  text: cardSummary.formattedTotal,
                  font: 'Arial',
                  size: 18,
                  bold: true,
                  color: '0F766E',
                }),
                new TextRun({
                  text: '    |    Điểm trung bình: ',
                  font: 'Arial',
                  size: 18,
                  bold: true,
                  color: '1E293B',
                }),
                new TextRun({
                  text: cardSummary.formattedAverage,
                  font: 'Arial',
                  size: 18,
                  bold: true,
                  color: '0F766E',
                }),
              ],
            }),
          ]
        : []),
      new Paragraph({ spacing: { before: 200, after: 0 }, children: [] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                borders: LAB_CELL_BORDERS,
                width: { size: 65, type: WidthType.PERCENTAGE },
                margins: { top: 100, bottom: 100, left: 120, right: 120 },
                children: [
                  new Paragraph({ spacing: { before: 0, after: 60 }, children: [new TextRun({ text: 'NHẬN XÉT CỦA GIẢNG VIÊN', font: 'Arial', size: 16, bold: true, color: '1E293B' })] }),
                  new Paragraph({ spacing: { before: 0, after: 900 }, children: [new TextRun({ text: (values.sections['comments'] || '').trim() || '................................................................................', font: 'Arial', size: 19, color: '1E293B' })] }),
                ],
              }),
              new TableCell({
                borders: LAB_CELL_BORDERS,
                shading: { fill: 'F8FAFC' },
                width: { size: 35, type: WidthType.PERCENTAGE },
                margins: { top: 100, bottom: 100, left: 100, right: 100 },
                children: [
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 40 }, children: [...(stampRun ? [stampRun] : []), new TextRun({ text: 'XÁC NHẬN NỘI BỘ', font: 'Arial', size: 16, bold: true, color: '1E293B' })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 40 }, children: [new TextRun({ text: `Ngày lập phiếu: ${issueDate}`, font: 'Arial', size: 15, italics: true, color: '64748B' })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 720 }, children: [new TextRun({ text: '(Khung xác nhận nội bộ)', font: 'Arial', size: 15, italics: true, color: '64748B' })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: [new TextRun({ text: values.signerNames[0] || '', font: 'Arial', size: 18, bold: true, color: '1E293B' })] }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 700, after: 0 },
        border: { top: SLATE_BORDER },
        children: [new TextRun({ text: CERTIFICATE_DISCLAIMER, font: 'Arial', size: 16, italics: true, color: '475569' })],
      }),
    ];

    const doc = new Document({
      creator: 'SyllabusAI',
      title: effectiveTitle,
      sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 760, bottom: 680, left: 820, right: 820 } } }, children: ccChildren }],
    });
    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeFilename(effectiveTitle)}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }

  if (template.specialLayout === 'score-bar-chart') {
    const ccOrg = (values.orgName || template.customHeader?.leftTop || SYLLABUSAI_LAB_ORG_NAME).trim();
    const subtitle = (
      values.fields['levelSubtitle'] ||
      template.subtitle ||
      `Tổng hợp kết quả rèn luyện kỹ năng — ${SYLLABUSAI_LAB_BRAND}`
    ).trim();
    const reportRef = (values.fields['reportRef'] || getDefaultInternalEvalCode()).trim();
    const issuedDate = (values.fields['issuedDate'] || getTodayDdMmYyyy()).trim();
    const rows = getRealSkillRows(values.tables['skillScores']);

    const slLogoBytes = await rasterizeSvgToPngBytes(buildSlLogoSvgString(96), 96, 96);
    const chartPngBytes = await rasterizeSvgToPngBytes(buildScoreBarChartSvgString(rows), 680, 504);

    const SLATE_BORDER = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' };
    const TEAL_LINE_BORDER = { style: BorderStyle.SINGLE, size: 6, color: '0F766E' };
    const LAB_CELL_BORDERS = { top: SLATE_BORDER, bottom: SLATE_BORDER, left: SLATE_BORDER, right: SLATE_BORDER };

    const infoCell = (lbl: string, val: string, ph: string) =>
      new TableCell({
        borders: LAB_CELL_BORDERS,
        shading: { fill: 'FFFFFF' },
        width: { size: 33.33, type: WidthType.PERCENTAGE },
        margins: { top: 80, bottom: 80, left: 100, right: 100 },
        children: [
          new Paragraph({ spacing: { before: 0, after: 30 }, children: [new TextRun({ text: lbl.toUpperCase(), font: 'Arial', size: 15, bold: true, color: '475569' })] }),
          new Paragraph({ spacing: { before: 0, after: 0 }, children: [new TextRun({ text: val.trim() || ph, font: 'Arial', size: 19, bold: Boolean(val.trim()), color: val.trim() ? '1E293B' : '64748B' })] }),
        ],
      });

    const skillTableDef =
      template.tables.find((t) => t.key === 'skillScores') || {
        key: 'skillScores',
        columns: ['Kỹ năng', 'Điểm', 'Mức đạt'],
        defaultRowCount: 5,
      };
    const skillCalc = analyzeTableAutoCalc(skillTableDef, rows);

    const skillTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          cantSplit: true,
          children: [
            new TableCell({ borders: { top: TEAL_LINE_BORDER, bottom: TEAL_LINE_BORDER, left: SLATE_BORDER, right: SLATE_BORDER }, shading: { fill: 'F0FDFA' }, width: { size: 50, type: WidthType.PERCENTAGE }, margins: { top: 90, bottom: 90, left: 90, right: 90 }, children: [new Paragraph({ children: [new TextRun({ text: 'Kỹ năng', font: 'Arial', size: 18, bold: true, color: '0F766E' })] })] }),
            new TableCell({ borders: { top: TEAL_LINE_BORDER, bottom: TEAL_LINE_BORDER, left: SLATE_BORDER, right: SLATE_BORDER }, shading: { fill: 'F0FDFA' }, width: { size: 24, type: WidthType.PERCENTAGE }, margins: { top: 90, bottom: 90, left: 60, right: 60 }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Điểm', font: 'Arial', size: 18, bold: true, color: '0F766E' })] })] }),
            new TableCell({ borders: { top: TEAL_LINE_BORDER, bottom: TEAL_LINE_BORDER, left: SLATE_BORDER, right: SLATE_BORDER }, shading: { fill: 'F0FDFA' }, width: { size: 26, type: WidthType.PERCENTAGE }, margins: { top: 90, bottom: 90, left: 60, right: 60 }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Mức đạt', font: 'Arial', size: 18, bold: true, color: '0F766E' })] })] }),
          ],
        }),
        ...rows.map(
          (r) =>
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({ borders: LAB_CELL_BORDERS, shading: { fill: 'FFFFFF' }, margins: { top: 90, bottom: 90, left: 90, right: 90 }, children: [new Paragraph({ children: [new TextRun({ text: r[0] || ' ', font: 'Arial', size: 18, color: '1E293B' })] })] }),
                new TableCell({ borders: LAB_CELL_BORDERS, shading: { fill: 'FFFFFF' }, margins: { top: 90, bottom: 90, left: 60, right: 60 }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: (r[1] || '').trim() || '—', font: 'Arial', size: 18, bold: true, color: '1E293B' })] })] }),
                new TableCell({ borders: LAB_CELL_BORDERS, shading: { fill: 'FFFFFF' }, margins: { top: 90, bottom: 90, left: 60, right: 60 }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: (r[2] || '').trim() || '—', font: 'Arial', size: 18, bold: true, color: '0F766E' })] })] }),
              ],
            })
        ),
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({ borders: LAB_CELL_BORDERS, shading: { fill: 'F0FDFA' }, margins: { top: 80, bottom: 80, left: 90, right: 90 }, children: [new Paragraph({ children: [new TextRun({ text: 'Tổng điểm', font: 'Arial', size: 18, bold: true, color: '0F766E' })] })] }),
            new TableCell({ borders: LAB_CELL_BORDERS, shading: { fill: 'F0FDFA' }, margins: { top: 80, bottom: 80, left: 60, right: 60 }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: skillCalc.scoreTotal !== null ? formatSmartNumber(skillCalc.scoreTotal, 2) : '—', font: 'Arial', size: 18, bold: true, color: '1E293B' })] })] }),
            new TableCell({ borders: LAB_CELL_BORDERS, shading: { fill: 'F0FDFA' }, margins: { top: 80, bottom: 80, left: 60, right: 60 }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: skillCalc.scoreCount > 0 ? `${skillCalc.scoreCount} kỹ năng` : '—', font: 'Arial', size: 16, bold: true, color: '0F766E' })] })] }),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({ borders: LAB_CELL_BORDERS, shading: { fill: 'F1F5F9' }, margins: { top: 80, bottom: 80, left: 90, right: 90 }, children: [new Paragraph({ children: [new TextRun({ text: 'Trung bình', font: 'Arial', size: 18, bold: true, color: '1E293B' })] })] }),
            new TableCell({ borders: LAB_CELL_BORDERS, shading: { fill: 'F1F5F9' }, margins: { top: 80, bottom: 80, left: 60, right: 60 }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: skillCalc.scoreAverage !== null ? formatSmartNumber(skillCalc.scoreAverage, 2) : '—', font: 'Arial', size: 18, bold: true, color: '0F766E' })] })] }),
            new TableCell({ borders: LAB_CELL_BORDERS, shading: { fill: 'F1F5F9' }, margins: { top: 80, bottom: 80, left: 60, right: 60 }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: '—', font: 'Arial', size: 18, color: '64748B' })] })] }),
          ],
        }),
      ],
    });

    const stampRun = makeFloatingStampRun(10);
    const barChildren: (Paragraph | Table)[] = [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: SLATE_BORDER, bottom: SLATE_BORDER, left: SLATE_BORDER, right: SLATE_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                borders: NO_CELL_BORDERS,
                shading: { fill: 'F1F5F9' },
                width: { size: 80, type: WidthType.PERCENTAGE },
                verticalAlign: VerticalAlign.CENTER,
                margins: { top: 140, bottom: 140, left: 160, right: 120 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 30 },
                    children: [
                      ...(slLogoBytes
                        ? [
                            new ImageRun({
                              type: 'png',
                              data: slLogoBytes,
                              transformation: { width: 34, height: 34 },
                            }),
                            new TextRun({ text: '   ', font: 'Arial', size: 18 }),
                          ]
                        : []),
                      new TextRun({ text: ccOrg, font: 'Arial', size: 18, bold: true, color: '0F766E' }),
                    ],
                  }),
                  new Paragraph({ spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'PHIẾU BÁO ĐIỂM NỘI BỘ', font: 'Arial', size: 28, bold: true, color: '1E293B' })] }),
                  new Paragraph({ spacing: { before: 0, after: 0 }, children: [new TextRun({ text: subtitle, font: 'Arial', size: 17, color: '475569' })] }),
                ],
              }),
              new TableCell({
                borders: { top: { style: BorderStyle.DASHED, size: 4, color: '64748B' }, bottom: { style: BorderStyle.DASHED, size: 4, color: '64748B' }, left: { style: BorderStyle.DASHED, size: 4, color: '64748B' }, right: { style: BorderStyle.DASHED, size: 4, color: '64748B' } },
                shading: { fill: 'FFFFFF' },
                width: { size: 20, type: WidthType.PERCENTAGE },
                verticalAlign: VerticalAlign.CENTER,
                margins: { top: 80, bottom: 80, left: 60, right: 60 },
                children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Khung mã QR nội bộ (tùy chọn)', font: 'Arial', size: 13, color: '64748B' })] })],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { before: 220, after: 0 }, children: [] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              infoCell('Học viên', values.fields['studentName'] || '', '[Họ và tên học viên]'),
              infoCell('Ngày kiểm tra', values.fields['testDate'] || '', '[DD/MM/YYYY]'),
              infoCell('Mã lượt thi', values.fields['attemptCode'] || '', '[Mã lượt kiểm tra]'),
            ],
          }),
          new TableRow({
            cantSplit: true,
            children: [
              infoCell('Phòng / Lớp', values.fields['roomClass'] || '', '[Phòng học / Lớp]'),
              infoCell('Đề tham chiếu', values.fields['refPaper'] || '', '[Mã đề nội bộ]'),
              infoCell('Mã phiếu nội bộ', reportRef, 'SL-EVAL-YYYY-XXXX'),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { before: 260, after: 90 }, children: [new TextRun({ text: 'KẾT QUẢ ĐÁNH GIÁ THEO TỪNG KỸ NĂNG', font: 'Arial', size: 18, bold: true, color: '1E293B' })] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 48, type: WidthType.PERCENTAGE },
                verticalAlign: VerticalAlign.CENTER,
                margins: { top: 0, bottom: 0, left: 0, right: 120 },
                children: [skillTable],
              }),
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 52, type: WidthType.PERCENTAGE },
                verticalAlign: VerticalAlign.CENTER,
                children: chartPngBytes
                  ? [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new ImageRun({
                            type: 'png',
                            data: chartPngBytes,
                            transformation: { width: 320, height: 237 },
                          }),
                        ],
                      }),
                    ]
                  : [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: '[Biểu đồ cột kỹ năng]', font: 'Arial', size: 17, italics: true, color: '64748B' })] })],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { before: 380, after: 0 }, children: [] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: { style: BorderStyle.SINGLE, size: 6, color: '99F6E4' }, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 33.33, type: WidthType.PERCENTAGE },
                margins: { top: 140, bottom: 60, left: 0, right: 80 },
                children: [
                  new Paragraph({ spacing: { before: 0, after: 520 }, children: [new TextRun({ text: 'GIẢNG VIÊN CHẤM', font: 'Arial', size: 15, bold: true, color: '0F766E' })] }),
                  new Paragraph({ children: [new TextRun({ text: values.fields['examinerName'] || values.signerNames[0] || '[Họ tên giảng viên]', font: 'Arial', size: 19, bold: true, color: '1E293B' })] }),
                ],
              }),
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 33.33, type: WidthType.PERCENTAGE },
                margins: { top: 140, bottom: 60, left: 80, right: 80 },
                children: [
                  new Paragraph({ spacing: { before: 0, after: 520 }, children: [...(stampRun ? [stampRun] : []), new TextRun({ text: 'NGÀY LẬP PHIẾU', font: 'Arial', size: 15, bold: true, color: '0F766E' })] }),
                  new Paragraph({ children: [new TextRun({ text: issuedDate, font: 'Arial', size: 19, bold: true, color: '1E293B' })] }),
                ],
              }),
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 33.34, type: WidthType.PERCENTAGE },
                margins: { top: 140, bottom: 60, left: 80, right: 0 },
                children: [
                  new Paragraph({ spacing: { before: 0, after: 520 }, children: [new TextRun({ text: 'MÃ HỌC PHẦN', font: 'Arial', size: 15, bold: true, color: '0F766E' })] }),
                  new Paragraph({ children: [new TextRun({ text: values.fields['courseCode'] || '[Mã học phần nội bộ]', font: 'Arial', size: 19, bold: true, color: '1E293B' })] }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 640, after: 0 },
        border: { top: SLATE_BORDER },
        children: [new TextRun({ text: CERTIFICATE_DISCLAIMER, font: 'Arial', size: 16, italics: true, color: '475569' })],
      }),
    ];

    const doc = new Document({
      creator: 'SyllabusAI',
      title: effectiveTitle,
      sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 760, bottom: 680, left: 820, right: 820 } } }, children: barChildren }],
    });
    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeFilename(effectiveTitle)}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }

  for (const blk of template.blocks) {
    switch (blk.type) {
      case 'national-header': {
        if (!template.hasNationalHeader) break;
        if (blk.mode === 'split') {
          children.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
              rows: [
                new TableRow({
                  cantSplit: true,
                  children: [
                    new TableCell({
                      borders: NO_CELL_BORDERS,
                      width: { size: 42, type: WidthType.PERCENTAGE },
                      children: [
                        ...(superiorOrg
                          ? [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: superiorOrg.toUpperCase(), font: FONT, size: 20, color: COLOR })] })]
                          : []),
                        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: (orgName || 'TÊN CƠ QUAN / ĐƠN VỊ').toUpperCase(), font: FONT, size: 20, bold: true, color: COLOR })] }),
                        makeHorizontalRuleParagraph(38),
                        ...(blk.showDocNumber && docNumber
                          ? [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 20, after: 0 }, children: [new TextRun({ text: docNumber, font: FONT, size: 20, color: COLOR })] })]
                          : []),
                      ],
                    }),
                    new TableCell({
                      borders: NO_CELL_BORDERS,
                      width: { size: 58, type: WidthType.PERCENTAGE },
                      children: [
                        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', font: FONT, size: 20, bold: true, color: COLOR })] }),
                        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'Độc lập - Tự do - Hạnh phúc', font: FONT, size: 21, bold: true, color: COLOR })] }),
                        makeHorizontalRuleParagraph(58),
                        ...(blk.showLocationDate && locationDate
                          ? [new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { before: 80, after: 0 }, children: [new TextRun({ text: locationDate, font: FONT, size: 20, italics: true, color: COLOR })] })]
                          : []),
                      ],
                    }),
                  ],
                }),
              ],
            })
          );
        } else {
          children.push(
            new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', font: FONT, size: 22, bold: true, color: COLOR })] }),
            new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: 'Độc lập - Tự do - Hạnh phúc', font: FONT, size: 22, bold: true, color: COLOR })] }),
            makeHorizontalRuleParagraph(44)
          );
          if (blk.showDocNumber && docNumber) {
            children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 20, after: 20 }, children: [new TextRun({ text: docNumber, font: FONT, size: 20, color: COLOR })] }));
          }
          if (blk.showLocationDate && locationDate) {
            children.push(new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { before: 60, after: 40 }, children: [new TextRun({ text: locationDate, font: FONT, size: 20, italics: true, color: COLOR })] }));
          }
        }
        break;
      }

      case 'org-header': {
        if (blk.centeredTop || blk.centeredMain) {
          if (blk.centeredTop) {
            children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: blk.centeredTop, font: FONT, size: 24, bold: true, color: COLOR })] }));
          }
          if (blk.centeredMain) {
            children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: blk.centeredMain, font: FONT, size: 20, bold: true, color: COLOR })] }));
          }
          children.push(makeHorizontalRuleParagraph(35));
          if (blk.centeredSub) {
            children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 60 }, children: [new TextRun({ text: blk.centeredSub, font: FONT, size: 19, italics: true, color: COLOR })] }));
          }
        } else {
          children.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: { top: NO_BORDER, bottom: THIN_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
              rows: [
                new TableRow({
                  cantSplit: true,
                  children: [
                    new TableCell({
                      borders: NO_CELL_BORDERS,
                      width: { size: blk.showFormBoxRight ? 52 : 58, type: WidthType.PERCENTAGE },
                      margins: { top: 0, bottom: 70, left: 0, right: 60 },
                      children: [
                        ...(superiorOrg || blk.leftTop ? [new Paragraph({ spacing: { before: 0, after: 20 }, children: [new TextRun({ text: superiorOrg || blk.leftTop || '', font: FONT, size: 19, bold: true, color: COLOR })] })] : []),
                        ...(orgName || blk.leftMain ? [new Paragraph({ spacing: { before: 0, after: 20 }, children: [new TextRun({ text: orgName || blk.leftMain || '', font: FONT, size: 19, bold: !blk.showFormBoxRight, color: COLOR })] })] : []),
                        ...(orgSubLine || blk.leftSub ? [new Paragraph({ spacing: { before: 0, after: 0 }, children: [new TextRun({ text: orgSubLine || blk.leftSub || '', font: FONT, size: 18, color: COLOR })] })] : []),
                      ],
                    }),
                    new TableCell({
                      borders: blk.showFormBoxRight ? CELL_BORDERS : NO_CELL_BORDERS,
                      width: { size: blk.showFormBoxRight ? 48 : 42, type: WidthType.PERCENTAGE },
                      margins: blk.showFormBoxRight ? { top: 60, bottom: 60, left: 80, right: 80 } : { top: 0, bottom: 70, left: 60, right: 0 },
                      children: [
                        ...(blk.rightTop ? [new Paragraph({ alignment: blk.showFormBoxRight ? AlignmentType.CENTER : AlignmentType.RIGHT, spacing: { before: 0, after: 20 }, children: [new TextRun({ text: blk.rightTop, font: FONT, size: 18, bold: true, color: COLOR })] })] : []),
                        ...(blk.rightLines || []).map((line) => new Paragraph({ alignment: blk.showFormBoxRight ? AlignmentType.LEFT : AlignmentType.RIGHT, spacing: { before: 0, after: 15 }, children: [new TextRun({ text: line, font: FONT, size: 18, color: COLOR })] })),
                      ],
                    }),
                  ],
                }),
              ],
            })
          );
        }
        break;
      }

      case 'title': {
        children.push(
          new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 160, after: 40 }, children: [new TextRun({ text: effectiveTitle.toUpperCase(), font: FONT, size: 28, bold: true, color: COLOR })] })
        );
        if (blk.subtitle) {
          children.push(
            new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 30 }, children: [new TextRun({ text: blk.subtitle, font: FONT, size: 20, bold: true, italics: true, color: COLOR })] })
          );
        }
        children.push(makeHorizontalRuleParagraph(34));
        if (blk.showLocationDateBelow && locationDate) {
          children.push(
            new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { before: 40, after: 70 }, children: [new TextRun({ text: locationDate, font: FONT, size: 20, italics: true, color: COLOR })] })
          );
        }
        if (blk.recipientLabel) {
          const cleanRecipient = stripDuplicateLabelPrefix(blk.recipientLabel, recipient);
          children.push(
            new Paragraph({
              alignment: blk.recipientCentered ? AlignmentType.CENTER : AlignmentType.LEFT,
              spacing: { before: 40, after: 90 },
              children: [
                new TextRun({ text: `${blk.recipientLabel} `, font: FONT, size: 21, bold: true, italics: Boolean(blk.recipientItalic), color: COLOR }),
                new TextRun({ text: cleanRecipient, font: FONT, size: 21, color: COLOR }),
              ],
            })
          );
        }
        break;
      }

      case 'fields-row': {
        if (blk.fields.length === 2) {
          children.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
              rows: [
                new TableRow({
                  cantSplit: true,
                  children: blk.fields.map((f) => {
                    const val = stripDuplicateLabelPrefix(f.label, values.fields[f.key] ?? '');
                    const fallback = f.dottedWhenEmpty ? '........................' : '';
                    return new TableCell({
                      borders: NO_CELL_BORDERS,
                      width: { size: 50, type: WidthType.PERCENTAGE },
                      margins: { top: 20, bottom: 30, left: 0, right: 60 },
                      children: [
                        new Paragraph({
                          spacing: { before: 0, after: 0, line: 270 },
                          children: [
                            new TextRun({ text: `${f.label}: `, font: FONT, size: 20, bold: f.boldLabel ?? true, italics: Boolean(f.italicLabel), color: COLOR }),
                            new TextRun({ text: `${val || fallback}${f.unitSuffix ? ` ${f.unitSuffix}` : ''}`, font: FONT, size: 20, color: COLOR }),
                          ],
                        }),
                      ],
                    });
                  }),
                }),
              ],
            })
          );
        } else {
          for (const f of blk.fields) {
            const val = stripDuplicateLabelPrefix(f.label, values.fields[f.key] ?? '');
            const fallback = f.dottedWhenEmpty ? '................................................................' : '';
            children.push(
              new Paragraph({
                spacing: { before: 25, after: 35, line: 275 },
                children: [
                  new TextRun({ text: `${f.label}: `, font: FONT, size: 20, bold: f.boldLabel ?? true, italics: Boolean(f.italicLabel), color: COLOR }),
                  new TextRun({ text: `${val || fallback}${f.unitSuffix ? ` ${f.unitSuffix}` : ''}`, font: FONT, size: 20, color: COLOR }),
                ],
              })
            );
          }
        }
        break;
      }

      case 'checkbox-row': {
        const cb = blk.checkbox;
        const sel = values.checkboxes[cb.key] || [];
        const line = cb.options.map((opt) => `${sel.includes(opt) ? '☑' : '□'} ${opt}`).join('     ');
        children.push(
          new Paragraph({
            spacing: { before: 60, after: 80 },
            children: [
              ...(cb.label ? [new TextRun({ text: `${cb.label}:   `, font: FONT, size: 20, bold: true, color: COLOR })] : []),
              new TextRun({ text: line, font: FONT, size: 20, color: COLOR }),
            ],
          })
        );
        if (showClinicalSafety && clinical) {
          const rxHeight = template.id === 'std-05' ? (clinical.heightCm || '').trim() : '';
          const rxBmi =
            template.id === 'std-05'
              ? computeBmiVietnamese(values.fields['weight'] || '', rxHeight)
              : '';
          children.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  cantSplit: true,
                  children: [
                    new TableCell({
                      borders: CELL_BORDERS,
                      shading: { fill: 'FFFFFF' },
                      margins: { top: 60, bottom: 60, left: 100, right: 100 },
                      children: [
                        new Paragraph({
                          spacing: { before: 0, after: 20 },
                          children: [
                            new TextRun({ text: 'Tiền sử dị ứng: ', font: FONT, size: 18, bold: true, color: COLOR }),
                            new TextRun({
                              text: allergyText,
                              font: FONT,
                              size: 18,
                              bold: clinical.allergyStatus === 'has_allergy',
                              color: clinical.allergyStatus === 'has_allergy' ? 'B91C1C' : COLOR,
                            }),
                            ...(showPregnancy
                              ? [
                                  new TextRun({ text: '    |    Thai kỳ / cho con bú: ', font: FONT, size: 18, bold: true, color: COLOR }),
                                  new TextRun({ text: pregnancyLabelMap[clinical.pregnancyStatus] || 'Không áp dụng', font: FONT, size: 18, color: COLOR }),
                                ]
                              : []),
                          ],
                        }),
                        new Paragraph({
                          spacing: { before: 0, after: 20 },
                          children: [
                            new TextRun({ text: 'Mã ICD-10: ', font: FONT, size: 18, bold: true, color: COLOR }),
                            new TextRun({ text: (clinical.icd10 || '').trim() || '................', font: FONT, size: 18, color: COLOR }),
                            ...(template.id === 'std-05' && (rxHeight || rxBmi)
                              ? [
                                  new TextRun({ text: '    |    Chiều cao / BMI: ', font: FONT, size: 18, bold: true, color: COLOR }),
                                  new TextRun({
                                    text: `${rxHeight ? `${rxHeight} cm` : '—'}${rxBmi ? ` · BMI: ${rxBmi} kg/m²` : ''}`,
                                    font: FONT,
                                    size: 18,
                                    color: COLOR,
                                  }),
                                ]
                              : []),
                          ],
                        }),
                        new Paragraph({
                          spacing: { before: 0, after: 0 },
                          children: [
                            new TextRun({ text: 'Bệnh nền & thuốc đang dùng kèm: ', font: FONT, size: 18, bold: true, color: COLOR }),
                            new TextRun({
                              text: (clinical.comorbidities || '').trim() || '................................................',
                              font: FONT,
                              size: 18,
                              color: COLOR,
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
          children.push(new Paragraph({ spacing: { before: 0, after: 60 }, children: [] }));
        }
        break;
      }

      case 'section-heading': {
        children.push(
          new Paragraph({
            alignment: blk.centered ? AlignmentType.CENTER : AlignmentType.LEFT,
            spacing: { before: 100, after: 35 },
            children: [new TextRun({ text: blk.heading, font: FONT, size: 21, bold: Boolean(blk.bold), italics: Boolean(blk.italic), color: COLOR })],
          })
        );
        break;
      }

      case 'dots-lines': {
        const val = (values.sections[blk.key] ?? '').trim();
        if (val) {
          val.split('\n').forEach((line) => {
            children.push(
              new Paragraph({
                alignment: AlignmentType.JUSTIFIED,
                spacing: { before: 20, after: 35, line: 285 },
                indent: { left: 160 },
                children: [new TextRun({ text: line, font: FONT, size: 20, color: COLOR })],
              })
            );
          });
        } else {
          for (let i = 0; i < blk.lines; i++) {
            children.push(
              new Paragraph({
                spacing: { before: 40, after: 40 },
                children: [new TextRun({ text: '................................................................................................', font: FONT, size: 18, color: '666666' })],
              })
            );
          }
        }
        break;
      }

      case 'table': {
        const tbl = blk.table;
        const rows = values.tables[tbl.key] || [];
        const tblCalc = analyzeTableAutoCalc(tbl, rows);
        children.push(...makeTableDocx(tbl, rows));
        if (tbl.footerSummaryLabels && tbl.footerSummaryLabels.length > 0) {
          for (const lbl of tbl.footerSummaryLabels) {
            const rawSummary = values.footerSummary[`${tbl.key}:${lbl}`] || '';
            const normLbl = stripVnSimple(lbl);
            const autoFallback =
              !rawSummary.trim() && normLbl.includes('bang chu') && tblCalc.amountInWords
                ? tblCalc.amountInWords
                : !rawSummary.trim() && normLbl.includes('tong tien') && tblCalc.amountTotal !== null
                ? formatSmartNumber(tblCalc.amountTotal, 0)
                : '';
            const sVal = stripDuplicateLabelPrefix(lbl, rawSummary || autoFallback);
            children.push(
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 35, after: 20 },
                children: [
                  new TextRun({ text: `${lbl}: `, font: FONT, size: 19, bold: true, color: COLOR }),
                  new TextRun({ text: sVal || '........................', font: FONT, size: 19, color: COLOR }),
                ],
              })
            );
          }
        }
        break;
      }

      case 'note': {
        children.push(
          new Paragraph({
            spacing: { before: 120, after: 60 },
            children: [new TextRun({ text: blk.text, font: FONT, size: 17, italics: true, color: '333333' })],
          })
        );
        break;
      }

      case 'signatures': {
        children.push(new Paragraph({ spacing: { before: 180, after: 0 }, children: [] }));
        if (blk.layout === 'recipients-and-signer') {
          const recipLines = (values.recipientsText || '')
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
          const rightSig = blk.signers[1] || blk.signers[0];
          const stampRun = makeFloatingStampRun(24);
          children.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
              rows: [
                new TableRow({
                  cantSplit: true,
                  children: [
                    new TableCell({
                      borders: NO_CELL_BORDERS,
                      width: { size: 44, type: WidthType.PERCENTAGE },
                      children: [
                        new Paragraph({ spacing: { before: 0, after: 30 }, children: [new TextRun({ text: 'Nơi nhận:', font: FONT, size: 19, bold: true, italics: true, color: COLOR })] }),
                        ...(recipLines.length > 0 ? recipLines : blk.defaultRecipients || ['Như trên;', 'Lưu: VT.']).map(
                          (l) => new Paragraph({ spacing: { before: 0, after: 20 }, children: [new TextRun({ text: `- ${l.replace(/^-\s*/, '')}`, font: FONT, size: 18, color: COLOR })] })
                        ),
                      ],
                    }),
                    new TableCell({
                      borders: NO_CELL_BORDERS,
                      width: { size: 56, type: WidthType.PERCENTAGE },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          spacing: { before: 0, after: 20 },
                          children: [
                            ...(stampRun ? [stampRun] : []),
                            new TextRun({ text: rightSig.title.toUpperCase(), font: FONT, size: 20, bold: true, color: COLOR }),
                          ],
                        }),
                        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 560 }, children: [new TextRun({ text: rightSig.note || '', font: FONT, size: 18, italics: true, color: '333333' })] }),
                        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: [new TextRun({ text: values.signerNames[1] || '', font: FONT, size: 20, bold: true, color: COLOR })] }),
                      ],
                    }),
                  ],
                }),
              ],
            })
          );
        } else {
          const colCount = blk.signers.length;
          const singleRight = colCount === 1;
          const lastIdx = colCount - 1;
          const stampOffsetX = colCount >= 5 ? -10 : colCount === 4 ? -4 : colCount === 3 ? 6 : 22;
          const sigCells = blk.signers.map((sig, idx) => {
            const stampRun = idx === lastIdx ? makeFloatingStampRun(stampOffsetX) : null;
            return new TableCell({
              borders: NO_CELL_BORDERS,
              width: { size: singleRight ? 50 : Math.floor(100 / colCount), type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 20 },
                  children: [
                    ...(stampRun ? [stampRun] : []),
                    new TextRun({ text: sig.title.toUpperCase(), font: FONT, size: colCount >= 5 ? 16 : colCount === 4 ? 17 : 19, bold: true, color: COLOR }),
                  ],
                }),
                new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 520 }, children: [new TextRun({ text: sig.note || '', font: FONT, size: colCount >= 5 ? 15 : 17, italics: true, color: '333333' })] }),
                new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: [new TextRun({ text: values.signerNames[idx] || '', font: FONT, size: colCount >= 5 ? 16 : 19, bold: true, color: COLOR })] }),
              ],
            });
          });
          if (singleRight) {
            sigCells.unshift(
              new TableCell({
                borders: NO_CELL_BORDERS,
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [new Paragraph({ children: [] })],
              })
            );
          }
          children.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
              rows: [new TableRow({ cantSplit: true, children: sigCells })],
            })
          );
        }
        break;
      }
    }
  }

  const doc = new Document({
    creator: 'SyllabusAI',
    title: effectiveTitle,
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 820, bottom: 820, left: 860, right: 780 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sanitizeFilename(effectiveTitle)}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Captures the EXACT unscaled 794px A4 sheet clone with transform: none,
 * separate borders per th/td, vertical-align: middle, and fits cleanly onto 1 A4 page.
 */
export async function exportStandardFormElementToPdf(
  logicalSheetEl: HTMLElement,
  filenameTitle: string,
  stamp?: StandardFormStampConfig
): Promise<void> {
  let host: HTMLDivElement | null = null;

  const normalizeCssColor = (() => {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    const ctx = c.getContext('2d');
    return (val: string): string => {
      if (!val || (!val.includes('oklch') && !val.includes('oklab') && !val.includes('color-mix'))) return val;
      if (!ctx) return 'rgb(17, 17, 17)';
      try {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = '#111111';
        ctx.fillStyle = val;
        const resolved = ctx.fillStyle;
        if (typeof resolved === 'string' && !resolved.includes('oklch') && !resolved.includes('oklab')) return resolved;
        ctx.fillRect(0, 0, 1, 1);
        const d = ctx.getImageData(0, 0, 1, 1).data;
        return `rgba(${d[0]}, ${d[1]}, ${d[2]}, ${(d[3] / 255).toFixed(3)})`;
      } catch {
        return 'rgb(17, 17, 17)';
      }
    };
  })();

  const colorProps = [
    'color', 'background-color', 'border-top-color', 'border-right-color',
    'border-bottom-color', 'border-left-color', 'outline-color',
    'text-decoration-color', 'fill', 'stroke',
  ];

  try {
    host = document.createElement('div');
    host.style.cssText = [
      'position: fixed',
      'left: -10000px',
      'top: 0',
      `width: ${A4_WIDTH_PX}px`,
      `min-height: ${A4_HEIGHT_PX}px`,
      'margin: 0',
      'padding: 0',
      'box-sizing: border-box',
      'background-color: #ffffff',
      'overflow: visible',
      'z-index: -1',
    ].join(';');

    // Replace inline SVG stamps helper
    const replaceSvgStamps = async (root: HTMLElement) => {
      if (!stamp?.enabled || stamp.customPng) return;
      const svgStamps = root.querySelectorAll<SVGElement>('[data-internal-stamp-svg="true"]');
      if (svgStamps.length === 0) return;
      try {
        const pngUrl = await renderStampToPngDataUrl(stamp, {
          scale: 2,
          bakeTransform: false,
        });
        if (pngUrl) {
          svgStamps.forEach((svgEl) => {
            const imgEl = document.createElement('img');
            imgEl.src = pngUrl;
            imgEl.alt = 'Con dấu nội bộ';
            imgEl.style.width = `${STAMP_SIZE_PX}px`;
            imgEl.style.height = `${STAMP_SIZE_PX}px`;
            imgEl.style.display = 'block';
            imgEl.style.objectFit = 'contain';
            svgEl.replaceWith(imgEl);
          });
        }
      } catch {
        // Keep inline SVG fallback if canvas rasterization fails
      }
    };

    const sanitizeClonedColors = (clonedDoc: globalThis.Document, clonedEl: HTMLElement) => {
      const win = clonedDoc.defaultView;
      if (!win) return;
      const nodes = [clonedEl, ...Array.from(clonedEl.querySelectorAll<HTMLElement>('*'))];
      for (const node of nodes) {
        const cs = win.getComputedStyle(node);
        for (const prop of colorProps) {
          const val = cs.getPropertyValue(prop);
          if (val && (val.includes('oklch') || val.includes('oklab') || val.includes('color-mix'))) {
            node.style.setProperty(prop, normalizeCssColor(val), 'important');
          }
        }
      }
      Array.from(clonedDoc.querySelectorAll('style')).forEach((st) => {
        const t = st.textContent || '';
        if (t.includes('oklch(') || t.includes('oklab(')) {
          st.textContent = t
            .replace(/oklch\([^)]*\)/g, 'rgb(17, 17, 17)')
            .replace(/oklab\([^)]*\)/g, 'rgb(17, 17, 17)');
        }
      });
    };

    const explicitPages = Array.from(logicalSheetEl.querySelectorAll<HTMLElement>('[data-a4-page]'));
    if (explicitPages.length > 0) {
      document.body.appendChild(host);
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      pdf.setProperties({
        title: filenameTitle,
        author: 'SyllabusAI',
        creator: 'SyllabusAI',
      });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();

      for (let i = 0; i < explicitPages.length; i += 1) {
        const pageClone = explicitPages[i].cloneNode(true) as HTMLElement;
        pageClone.style.position = 'relative';
        pageClone.style.top = '0';
        pageClone.style.left = '0';
        pageClone.style.transform = 'none';
        pageClone.style.width = `${A4_WIDTH_PX}px`;
        pageClone.style.minHeight = `${A4_HEIGHT_PX}px`;
        pageClone.style.borderTop = 'none';
        pageClone.style.boxSizing = 'border-box';
        pageClone.style.overflow = 'visible';
        pageClone.style.backgroundColor = '#ffffff';
        pageClone.querySelectorAll<HTMLElement>('[data-pdf-header-line="true"]').forEach((el) => {
          el.style.paddingTop = '2px';
          el.style.paddingBottom = '2px';
          el.style.overflow = 'visible';
        });
        await replaceSvgStamps(pageClone);
        host.innerHTML = '';
        host.appendChild(pageClone);
        const capH = Math.max(A4_HEIGHT_PX, Math.ceil(pageClone.scrollHeight));
        host.style.height = `${capH}px`;

        const canvas = await html2canvas(pageClone, {
          width: A4_WIDTH_PX,
          height: capH,
          windowWidth: A4_WIDTH_PX,
          scrollX: 0,
          scrollY: 0,
          scale: 2,
          useCORS: true,
          logging: false,
          backgroundColor: '#ffffff',
          onclone: sanitizeClonedColors,
        });

        const imgData = canvas.toDataURL('image/jpeg', 0.96);
        let drawW = pageW;
        let drawH = (canvas.height * drawW) / canvas.width;
        if (drawH > pageH) {
          drawH = pageH;
          drawW = (canvas.width * drawH) / canvas.height;
        }
        const posX = (pageW - drawW) / 2;
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'JPEG', posX, 0, drawW, drawH);
      }

      pdf.save(`${sanitizeFilename(filenameTitle)}.pdf`);
      return;
    }

    // Clone the EXACT 794px logical sheet node and clear only its preview scale transform
    const clone = logicalSheetEl.cloneNode(true) as HTMLElement;
    clone.style.position = 'relative';
    clone.style.top = '0';
    clone.style.left = '0';
    clone.style.transform = 'none';
    clone.style.width = `${A4_WIDTH_PX}px`;
    clone.style.minHeight = `${A4_HEIGHT_PX}px`;
    clone.style.padding = '40px 48px';
    clone.style.boxSizing = 'border-box';
    clone.style.overflow = 'visible';
    clone.style.backgroundColor = '#ffffff';

    clone.querySelectorAll<HTMLTableElement>('table').forEach((table) => {
      table.style.setProperty('table-layout', 'fixed', 'important');
      table.style.setProperty('width', '100%', 'important');
      table.style.setProperty('border-collapse', 'separate', 'important');
      table.style.setProperty('border-spacing', '0', 'important');
      const rows = Array.from(table.querySelectorAll<HTMLTableRowElement>('tr'));
      rows.forEach((tr, ri) => {
        const cells = Array.from(tr.querySelectorAll<HTMLTableCellElement>('th, td'));
        cells.forEach((cell, ci) => {
          cell.style.setProperty('border-top', ri === 0 ? '1px solid #111111' : 'none', 'important');
          cell.style.setProperty('border-right', '1px solid #111111', 'important');
          cell.style.setProperty('border-bottom', '1px solid #111111', 'important');
          cell.style.setProperty('border-left', ci === 0 ? '1px solid #111111' : 'none', 'important');
          cell.style.setProperty('vertical-align', 'middle', 'important');
          cell.style.setProperty('line-height', '1.4', 'important');
          cell.style.setProperty('word-break', 'break-word', 'important');
          cell.style.setProperty('overflow', 'visible', 'important');
        });
      });
    });

    clone.querySelectorAll<HTMLElement>('[data-pdf-header-line="true"]').forEach((el) => {
      el.style.lineHeight = '1.5';
      el.style.paddingTop = '2px';
      el.style.paddingBottom = '2px';
      el.style.overflow = 'visible';
    });
    clone.querySelectorAll<HTMLElement>('[data-pdf-italic-right="true"]').forEach((el) => {
      el.style.paddingRight = '6px';
      el.style.overflow = 'visible';
    });
    clone.querySelectorAll<HTMLElement>('[data-pdf-footer="true"]').forEach((footer) => {
      footer.style.setProperty('break-inside', 'avoid', 'important');
      footer.style.setProperty('page-break-inside', 'avoid', 'important');
      footer.style.setProperty('padding-bottom', '24px', 'important');
    });

    await replaceSvgStamps(clone);

    host.appendChild(clone);
    document.body.appendChild(host);

    if (document.fonts?.ready) {
      await document.fonts.ready;
    }

    const captureHeight = Math.max(A4_HEIGHT_PX, Math.ceil(clone.scrollHeight));
    host.style.height = `${captureHeight}px`;

    const canvas = await html2canvas(clone, {
      width: A4_WIDTH_PX,
      height: captureHeight,
      windowWidth: A4_WIDTH_PX,
      scrollX: 0,
      scrollY: 0,
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      onclone: sanitizeClonedColors,
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.96);
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    pdf.setProperties({
      title: filenameTitle,
      author: 'SyllabusAI',
      creator: 'SyllabusAI',
    });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    let drawW = pageW;
    let drawH = (canvas.height * drawW) / canvas.width;
    if (drawH > pageH) {
      drawH = pageH;
      drawW = (canvas.width * drawH) / canvas.height;
    }
    const posX = (pageW - drawW) / 2;
    pdf.addImage(imgData, 'JPEG', posX, 0, drawW, drawH);
    pdf.save(`${sanitizeFilename(filenameTitle)}.pdf`);
  } finally {
    if (host && host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
}
