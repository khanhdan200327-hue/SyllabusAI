import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type {
  StandardFormBlock,
  StandardFormTemplate,
  StandardFormValues,
  StandardTableDef,
} from '../data/standardTemplates35.ts';
import { createInitialFormValues } from '../data/standardTemplates35.ts';
import type { StampAndSignatureConfig } from './OfficialStampSvg.tsx';
import { InternalCircularStamp, STAMP_SIZE_PX } from './InternalCircularStamp.tsx';
import {
  computeBmiVietnamese,
  formatQuantityWithWords,
  isBmiLabel,
  isClinicalSafetyTemplate,
  isQuantityWithWordsLabel,
  stripVnSimple,
} from './MedicalQuickEntryTools.tsx';
import {
  DeferExamTwoPageSheet,
  StudentConfirmSheet,
  SV_A4_HEIGHT,
  SV_PAGE_GAP,
} from './StudentSpecialFormPages.tsx';
import {
  ScoreBarChartCertificateSheet,
  ScoreBoxesCertificateSheet,
} from './CertificateFormPages.tsx';
import {
  analyzeTableAutoCalc,
  formatSmartNumber,
  isSummaryTableRow,
} from '../utils/tableAutoCalc.ts';

export const A4_LOGICAL_WIDTH = 794;
export const A4_LOGICAL_MIN_HEIGHT = 1123;
const RULE_COLOR = '#111111';
const FONT_FAMILY = '"Times New Roman", "Liberation Serif", Georgia, serif';

export function stripDuplicateLabelPrefix(label: string, value: string): string {
  const cleanVal = (value ?? '').trim();
  const cleanLabel = (label ?? '').replace(/\s*[:：-]+\s*$/, '').trim();
  if (!cleanVal || !cleanLabel) return cleanVal;
  const escaped = cleanLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`^${escaped}\\s*[:：-]?\\s*`, 'i');
  let out = cleanVal;
  while (re.test(out)) {
    const next = out.replace(re, '').trim();
    if (next === out) break;
    out = next;
  }
  return out;
}

export interface StandardFormSheetProps {
  template: StandardFormTemplate;
  values?: StandardFormValues;
  /** Optional ref directly to the unscaled 794px A4 sheet DOM node (for exact PDF cloning) */
  sheetRef?: React.RefObject<HTMLDivElement | null>;
  stampConfig?: StampAndSignatureConfig;
  coverDataUrl?: string;
  /** Optional exact single scale factor override (prevents double-scaling inside zoom viewports) */
  scaleOverride?: number;
  /** Reports the unscaled natural sheet height in px whenever content changes */
  onNaturalHeightChange?: (height: number) => void;
  /** Optional handler when image files are dropped onto Page 2 evidence frame of DHT-SV-01 */
  onDropEvidenceFiles?: (files: File[]) => void;
  onClick?: () => void;
  className?: string;
}

/**
 * Single unified A4 renderer (fixed 794px width, min-height 1123px, padding 40px 48px)
 * scaled uniformly via ResizeObserver to fit ANY container width with ZERO clipping
 * and ZERO differences between Step 2 cards, Pre-Export Editor, and PDF export.
 */
export const StandardFormSheet: React.FC<StandardFormSheetProps> = ({
  template,
  values,
  sheetRef,
  stampConfig,
  coverDataUrl,
  scaleOverride,
  onNaturalHeightChange,
  onDropEvidenceFiles,
  onClick,
  className = '',
}) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(A4_LOGICAL_WIDTH);
  const [naturalHeight, setNaturalHeight] = useState<number>(A4_LOGICAL_MIN_HEIGHT);

  const v = values ?? createInitialFormValues(template);

  const assignInnerRef = (node: HTMLDivElement | null) => {
    innerRef.current = node;
    if (sheetRef) {
      (sheetRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
    }
  };

  useLayoutEffect(() => {
    const outer = outerRef.current;
    if (!outer) return;

    const updateSize = () => {
      const w = outer.getBoundingClientRect().width;
      if (w > 0) setContainerWidth(w);
      const inner = innerRef.current;
      if (inner) {
        const h = Math.max(A4_LOGICAL_MIN_HEIGHT, inner.offsetHeight);
        setNaturalHeight(h);
        onNaturalHeightChange?.(h);
      }
    };

    updateSize();
    const ro = new ResizeObserver(() => {
      updateSize();
    });
    if (scaleOverride === undefined) {
      ro.observe(outer);
    }
    if (innerRef.current) ro.observe(innerRef.current);

    return () => {
      ro.disconnect();
    };
  }, [scaleOverride, onNaturalHeightChange]);

  useEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const h = Math.max(A4_LOGICAL_MIN_HEIGHT, inner.offsetHeight);
    if (h !== naturalHeight) {
      setNaturalHeight(h);
      onNaturalHeightChange?.(h);
    }
  }, [template, v, coverDataUrl, naturalHeight, onNaturalHeightChange]);

  const scale =
    scaleOverride !== undefined
      ? scaleOverride
      : containerWidth > 0
      ? containerWidth / A4_LOGICAL_WIDTH
      : 1;
  const scaledWidth = Math.round(A4_LOGICAL_WIDTH * scale);
  const scaledHeight = Math.round(naturalHeight * scale);

  const effectiveTitle = (v.titleOverride || template.title).trim();
  const superiorOrg = (v.superiorOrg ?? template.customHeader?.leftTop ?? '').trim();
  const orgName = (v.orgName ?? template.customHeader?.leftMain ?? '').trim();
  const orgSubLine = (v.orgSubLine ?? template.customHeader?.leftSub ?? '').trim();
  const docNumber = (v.docNumber ?? template.docNumberLabel ?? '').trim();
  const locationDate = (v.locationDate ?? template.locationDateDefault ?? '').trim();
  const recipient = (v.recipient || template.recipientDefault || '').trim();

  const renderRule = (widthPercent: string, marginTopPx = 4, marginBottomPx = 4) => (
    <div
      style={{
        width: widthPercent,
        height: '1px',
        backgroundColor: RULE_COLOR,
        marginTop: `${marginTopPx}px`,
        marginBottom: `${marginBottomPx}px`,
        marginLeft: 'auto',
        marginRight: 'auto',
      }}
    />
  );

  const renderTableBlock = (tbl: StandardTableDef) => {
    const rows = v.tables[tbl.key] || [];
    const colCount = tbl.columns.length;
    const fontSizePx = tbl.ultraCompact ? 9.5 : tbl.compact ? 10.5 : 12;
    const padCss = tbl.ultraCompact ? '4px 3px' : tbl.compact ? '5px 5px' : '6px 8px';
    const calc = analyzeTableAutoCalc(tbl, rows);
    const displayRows =
      calc.mode !== 'none' ? rows.filter((r) => !isSummaryTableRow(r)) : rows;
    const sumCols = Object.keys(calc.colTotals)
      .map(Number)
      .sort((a, b) => a - b);
    const firstSumColIdx = sumCols.length > 0 ? sumCols[0] : -1;
    const showAutoFooter = calc.mode !== 'none' && firstSumColIdx !== -1;

    return (
      <div style={{ marginTop: '8px', marginBottom: '10px', overflow: 'visible' }}>
        {tbl.title && (
          <div
            data-pdf-header-line="true"
            style={{
              fontWeight: 700,
              fontSize: '13px',
              lineHeight: 1.45,
              marginBottom: '5px',
              textTransform: 'uppercase',
              overflow: 'visible',
            }}
          >
            {tbl.title}
          </div>
        )}
        <table
          data-standard-table="true"
          style={{
            tableLayout: 'fixed',
            width: '100%',
            borderCollapse: 'separate',
            borderSpacing: 0,
            fontSize: `${fontSizePx}px`,
            lineHeight: 1.4,
            backgroundColor: '#ffffff',
          }}
        >
          <thead>
            <tr>
              {tbl.columns.map((col, ci) => (
                <th
                  key={ci}
                  style={{
                    width: tbl.colWidths?.[ci] ?? `${(100 / colCount).toFixed(2)}%`,
                    borderTop: '1px solid #111111',
                    borderRight: '1px solid #111111',
                    borderBottom: '1px solid #111111',
                    borderLeft: ci === 0 ? '1px solid #111111' : 'none',
                    verticalAlign: 'middle',
                    textAlign: 'center',
                    fontWeight: 700,
                    lineHeight: 1.4,
                    padding: padCss,
                    height: 'auto',
                    backgroundColor: '#f6f6f6',
                    color: '#111111',
                    wordBreak: 'break-word',
                    overflowWrap: 'anywhere',
                    overflow: 'visible',
                  }}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayRows.map((row, ri) => (
              <tr key={ri}>
                {tbl.columns.map((col, ci) => {
                  let val = (row[ci] ?? '').trim();
                  if (isQuantityWithWordsLabel(col) && val) {
                    val = formatQuantityWithWords(val);
                  } else if (isBmiLabel(col) && !val) {
                    const wIdx = tbl.columns.findIndex((c) => /\bcan nang\b/.test(stripVnSimple(c)));
                    const hIdx = tbl.columns.findIndex((c) => /\bchieu cao\b/.test(stripVnSimple(c)));
                    if (wIdx !== -1 && hIdx !== -1) {
                      val = computeBmiVietnamese(row[wIdx] || '', row[hIdx] || '');
                    }
                  }
                  return (
                    <td
                      key={ci}
                      style={{
                        width: tbl.colWidths?.[ci] ?? `${(100 / colCount).toFixed(2)}%`,
                        borderRight: '1px solid #111111',
                        borderBottom: '1px solid #111111',
                        borderLeft: ci === 0 ? '1px solid #111111' : 'none',
                        verticalAlign: 'middle',
                        textAlign: ci === 0 || isBmiLabel(col) ? 'center' : 'left',
                        lineHeight: 1.4,
                        padding: padCss,
                        height: 'auto',
                        minHeight: '28px',
                        color: '#111111',
                        wordBreak: 'break-word',
                        overflowWrap: 'anywhere',
                        overflow: 'visible',
                        fontWeight: isBmiLabel(col) && val ? 600 : 400,
                      }}
                    >
                      {val || '\u00A0'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          {showAutoFooter && (
            <tfoot>
              <tr>
                {firstSumColIdx > 0 && (
                  <td
                    colSpan={firstSumColIdx}
                    style={{
                      borderRight: '1px solid #111111',
                      borderBottom: '1px solid #111111',
                      borderLeft: '1px solid #111111',
                      verticalAlign: 'middle',
                      textAlign: 'right',
                      fontWeight: 700,
                      padding: padCss,
                      backgroundColor: '#f6f6f6',
                      color: '#111111',
                    }}
                  >
                    {calc.totalLabel}
                  </td>
                )}
                {tbl.columns.slice(firstSumColIdx).map((_, offset) => {
                  const ci = firstSumColIdx + offset;
                  const ct = calc.colTotals[ci];
                  const cellVal =
                    ct && ct.count > 0
                      ? ci === calc.weightColIndex
                        ? `${ct.formattedSum}%`
                        : ct.formattedSum
                      : '';
                  return (
                    <td
                      key={ci}
                      style={{
                        borderRight: '1px solid #111111',
                        borderBottom: '1px solid #111111',
                        borderLeft: ci === 0 ? '1px solid #111111' : 'none',
                        verticalAlign: 'middle',
                        textAlign: 'center',
                        fontWeight: 700,
                        padding: padCss,
                        backgroundColor: '#f6f6f6',
                        color: '#111111',
                        wordBreak: 'break-word',
                      }}
                    >
                      {cellVal || '\u00A0'}
                    </td>
                  );
                })}
              </tr>
              {calc.mode === 'score' && (
                <tr>
                  {firstSumColIdx > 0 && (
                    <td
                      colSpan={firstSumColIdx}
                      style={{
                        borderRight: '1px solid #111111',
                        borderBottom: '1px solid #111111',
                        borderLeft: '1px solid #111111',
                        verticalAlign: 'middle',
                        textAlign: 'right',
                        fontWeight: 700,
                        padding: padCss,
                        backgroundColor: '#fafafa',
                        color: '#111111',
                      }}
                    >
                      Trung bình
                    </td>
                  )}
                  {tbl.columns.slice(firstSumColIdx).map((_, offset) => {
                    const ci = firstSumColIdx + offset;
                    const ct = calc.colTotals[ci];
                    const isWeight = ci === calc.weightColIndex;
                    const cellVal =
                      isWeight && calc.weightedScore !== null
                        ? `QĐ: ${formatSmartNumber(calc.weightedScore, 2)}`
                        : !isWeight && ct?.formattedAverage
                        ? ct.formattedAverage
                        : '';
                    return (
                      <td
                        key={ci}
                        style={{
                          borderRight: '1px solid #111111',
                          borderBottom: '1px solid #111111',
                          borderLeft: ci === 0 ? '1px solid #111111' : 'none',
                          verticalAlign: 'middle',
                          textAlign: 'center',
                          fontWeight: 700,
                          padding: padCss,
                          backgroundColor: '#fafafa',
                          color: '#111111',
                          wordBreak: 'break-word',
                        }}
                      >
                        {cellVal || '\u00A0'}
                      </td>
                    );
                  })}
                </tr>
              )}
            </tfoot>
          )}
        </table>

        {tbl.footerSummaryLabels && tbl.footerSummaryLabels.length > 0 && (
          <div
            style={{
              marginTop: '6px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: '3px',
              fontSize: '12.5px',
              lineHeight: 1.45,
            }}
          >
            {tbl.footerSummaryLabels.map((lbl) => {
              const rawSummary = v.footerSummary[`${tbl.key}:${lbl}`] || '';
              const normLbl = stripVnSimple(lbl);
              const autoFallback =
                !rawSummary.trim() && normLbl.includes('bang chu') && calc.amountInWords
                  ? calc.amountInWords
                  : !rawSummary.trim() && normLbl.includes('tong tien') && calc.amountTotal !== null
                  ? formatSmartNumber(calc.amountTotal, 0)
                  : '';
              const sVal = stripDuplicateLabelPrefix(lbl, rawSummary || autoFallback);
              return (
                <div
                  key={lbl}
                  style={{
                    display: 'flex',
                    gap: '10px',
                    minWidth: '280px',
                    justifyContent: 'space-between',
                  }}
                >
                  <strong>{lbl}:</strong>
                  <span>{sVal || '........................'}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderBlock = (blk: StandardFormBlock) => {
    switch (blk.type) {
      case 'national-header': {
        if (!template.hasNationalHeader) return null;
        if (blk.mode === 'split') {
          return (
            <div
              key={blk.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '5fr 7fr',
                gap: '16px',
                alignItems: 'start',
                marginBottom: '12px',
                overflow: 'visible',
              }}
            >
              <div style={{ textAlign: 'center', overflow: 'visible' }}>
                {superiorOrg && (
                  <div
                    data-pdf-header-line="true"
                    style={{
                      textTransform: 'uppercase',
                      fontSize: '12.5px',
                      lineHeight: 1.5,
                      paddingTop: '2px',
                      paddingBottom: '2px',
                      overflow: 'visible',
                    }}
                  >
                    {superiorOrg}
                  </div>
                )}
                <div
                  data-pdf-header-line="true"
                  style={{
                    textTransform: 'uppercase',
                    fontWeight: 700,
                    fontSize: '13px',
                    lineHeight: 1.5,
                    paddingTop: '2px',
                    paddingBottom: '2px',
                    overflow: 'visible',
                  }}
                >
                  {orgName || 'TÊN CƠ QUAN / ĐƠN VỊ'}
                </div>
                {renderRule('38%', 4, 4)}
                {blk.showDocNumber && docNumber && (
                  <div
                    data-pdf-header-line="true"
                    style={{ fontSize: '13px', lineHeight: 1.5, overflow: 'visible' }}
                  >
                    {docNumber}
                  </div>
                )}
              </div>

              <div style={{ textAlign: 'center', overflow: 'visible' }}>
                <div
                  data-pdf-header-line="true"
                  style={{
                    textTransform: 'uppercase',
                    fontWeight: 700,
                    fontSize: '13px',
                    lineHeight: 1.5,
                    paddingTop: '2px',
                    paddingBottom: '2px',
                    overflow: 'visible',
                  }}
                >
                  CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                </div>
                <div style={{ display: 'inline-block', overflow: 'visible' }}>
                  <div
                    data-pdf-header-line="true"
                    style={{
                      fontWeight: 700,
                      fontSize: '13.5px',
                      lineHeight: 1.5,
                      paddingTop: '2px',
                      paddingBottom: '2px',
                      overflow: 'visible',
                    }}
                  >
                    Độc lập - Tự do - Hạnh phúc
                  </div>
                  {renderRule('100%', 4, 0)}
                </div>
                {blk.showLocationDate && locationDate && (
                  <div
                    data-pdf-header-line="true"
                    data-pdf-italic-right="true"
                    style={{
                      fontStyle: 'italic',
                      textAlign: 'right',
                      fontSize: '13px',
                      lineHeight: 1.5,
                      marginTop: '10px',
                      paddingTop: '2px',
                      paddingBottom: '2px',
                      paddingRight: '6px',
                      overflow: 'visible',
                    }}
                  >
                    {locationDate}
                  </div>
                )}
              </div>
            </div>
          );
        }

        // centered national-header
        return (
          <div key={blk.id} style={{ textAlign: 'center', marginBottom: '12px', overflow: 'visible' }}>
            <div
              data-pdf-header-line="true"
              style={{
                textTransform: 'uppercase',
                fontWeight: 700,
                fontSize: '13.5px',
                lineHeight: 1.5,
                paddingTop: '2px',
                paddingBottom: '2px',
                overflow: 'visible',
              }}
            >
              CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
            </div>
            <div style={{ display: 'inline-block', overflow: 'visible' }}>
              <div
                data-pdf-header-line="true"
                style={{
                  fontWeight: 700,
                  fontSize: '14px',
                  lineHeight: 1.5,
                  paddingTop: '2px',
                  paddingBottom: '2px',
                  overflow: 'visible',
                }}
              >
                Độc lập - Tự do - Hạnh phúc
              </div>
              {renderRule('100%', 4, 4)}
            </div>
            {blk.showDocNumber && docNumber && (
              <div style={{ fontSize: '13px', lineHeight: 1.45, marginTop: '2px' }}>{docNumber}</div>
            )}
            {blk.showLocationDate && locationDate && (
              <div
                data-pdf-header-line="true"
                data-pdf-italic-right="true"
                style={{
                  fontStyle: 'italic',
                  textAlign: 'right',
                  fontSize: '13px',
                  lineHeight: 1.5,
                  marginTop: '6px',
                  paddingRight: '6px',
                  overflow: 'visible',
                }}
              >
                {locationDate}
              </div>
            )}
          </div>
        );
      }

      case 'org-header': {
        if (blk.centeredTop || blk.centeredMain) {
          return (
            <div key={blk.id} style={{ textAlign: 'center', marginBottom: '12px', overflow: 'visible' }}>
              {blk.centeredTop && (
                <div
                  data-pdf-header-line="true"
                  style={{
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    fontSize: '15px',
                    lineHeight: 1.5,
                    paddingTop: '2px',
                    paddingBottom: '2px',
                    overflow: 'visible',
                  }}
                >
                  {blk.centeredTop}
                </div>
              )}
              {blk.centeredMain && (
                <div
                  data-pdf-header-line="true"
                  style={{ fontWeight: 700, fontSize: '13.5px', lineHeight: 1.45 }}
                >
                  {blk.centeredMain}
                </div>
              )}
              {renderRule('35%', 4, 4)}
              {blk.centeredSub && (
                <div style={{ fontSize: '12.5px', fontStyle: 'italic', lineHeight: 1.4 }}>
                  {blk.centeredSub}
                </div>
              )}
            </div>
          );
        }

        return (
          <div
            key={blk.id}
            style={{
              display: 'grid',
              gridTemplateColumns: blk.showFormBoxRight ? '6fr 6fr' : '7fr 5fr',
              gap: '16px',
              alignItems: 'start',
              marginBottom: '12px',
              paddingBottom: '8px',
              borderBottom: '1px solid #111111',
              overflow: 'visible',
            }}
          >
            <div style={{ textAlign: 'left', overflow: 'visible' }}>
              {(superiorOrg || blk.leftTop) && (
                <div
                  data-pdf-header-line="true"
                  style={{ fontWeight: 700, fontSize: '13px', lineHeight: 1.45, overflow: 'visible' }}
                >
                  {superiorOrg || blk.leftTop}
                </div>
              )}
              {(orgName || blk.leftMain) && (
                <div
                  data-pdf-header-line="true"
                  style={{
                    fontWeight: blk.showFormBoxRight ? 400 : 700,
                    fontSize: '13px',
                    lineHeight: 1.45,
                    overflow: 'visible',
                  }}
                >
                  {orgName || blk.leftMain}
                </div>
              )}
              {(orgSubLine || blk.leftSub) && (
                <div style={{ fontSize: '12px', lineHeight: 1.45 }}>{orgSubLine || blk.leftSub}</div>
              )}
            </div>

            <div
              style={{
                textAlign: blk.showFormBoxRight ? 'left' : 'right',
                fontSize: '12px',
                lineHeight: 1.45,
                border: blk.showFormBoxRight ? '1px solid #111111' : 'none',
                padding: blk.showFormBoxRight ? '6px 10px' : '0',
                overflow: 'visible',
              }}
            >
              {blk.rightTop && (
                <div style={{ fontWeight: 700, textAlign: blk.showFormBoxRight ? 'center' : 'right' }}>
                  {blk.rightTop}
                </div>
              )}
              {(blk.rightLines || []).map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          </div>
        );
      }

      case 'title':
        return (
          <div key={blk.id} style={{ overflow: 'visible' }}>
            <div style={{ textAlign: 'center', marginTop: '8px', marginBottom: '10px', overflow: 'visible' }}>
              <div
                data-pdf-header-line="true"
                style={{
                  textTransform: 'uppercase',
                  fontWeight: 700,
                  fontSize: '20px',
                  lineHeight: 1.45,
                  paddingTop: '2px',
                  paddingBottom: '2px',
                  letterSpacing: '0.015em',
                  overflow: 'visible',
                }}
              >
                {effectiveTitle}
              </div>
              {blk.subtitle && (
                <div
                  data-pdf-header-line="true"
                  style={{
                    fontStyle: 'italic',
                    fontWeight: 600,
                    fontSize: '14px',
                    lineHeight: 1.45,
                    marginTop: '2px',
                  }}
                >
                  {blk.subtitle}
                </div>
              )}
              {renderRule('34%', 4, 4)}
            </div>

            {blk.showLocationDateBelow && locationDate && (
              <div
                data-pdf-header-line="true"
                data-pdf-italic-right="true"
                style={{
                  fontStyle: 'italic',
                  textAlign: 'right',
                  fontSize: '12.5px',
                  lineHeight: 1.45,
                  marginBottom: '8px',
                  paddingRight: '6px',
                  overflow: 'visible',
                }}
              >
                {locationDate}
              </div>
            )}

            {blk.recipientLabel && (
              <div
                style={{
                  fontSize: '14px',
                  lineHeight: 1.46,
                  marginBottom: '8px',
                  textAlign: blk.recipientCentered ? 'center' : 'left',
                  overflow: 'visible',
                }}
              >
                <strong style={{ fontStyle: blk.recipientItalic ? 'italic' : 'normal' }}>
                  {blk.recipientLabel}{' '}
                </strong>
                <span>{stripDuplicateLabelPrefix(blk.recipientLabel, recipient)}</span>
              </div>
            )}
          </div>
        );

      case 'fields-row': {
        const isTwoCol = blk.fields.length === 2;
        return (
          <div
            key={blk.id}
            style={{
              display: 'grid',
              gridTemplateColumns: isTwoCol ? '1fr 1fr' : '1fr',
              columnGap: '20px',
              marginBottom: '6px',
              fontSize: '14px',
              lineHeight: 1.46,
              overflow: 'visible',
            }}
          >
            {blk.fields.map((f) => {
              const val = stripDuplicateLabelPrefix(f.label, v.fields[f.key] ?? '');
              const fallbackDots = f.dottedWhenEmpty
                ? isTwoCol
                  ? '........................'
                  : '................................................................'
                : '';
              return (
                <div key={f.key} style={{ overflow: 'visible', wordBreak: 'break-word' }}>
                  <span
                    style={{
                      fontWeight: f.boldLabel ? 700 : 600,
                      fontStyle: f.italicLabel ? 'italic' : 'normal',
                    }}
                  >
                    {f.label}:{' '}
                  </span>
                  <span style={{ whiteSpace: 'pre-wrap' }}>
                    {val || fallbackDots}
                    {f.unitSuffix ? ` ${f.unitSuffix}` : ''}
                  </span>
                </div>
              );
            })}
          </div>
        );
      }

      case 'checkbox-row': {
        const cb = blk.checkbox;
        const selected = v.checkboxes[cb.key] || [];
        return (
          <div
            key={blk.id}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '18px',
              fontSize: '13.5px',
              lineHeight: 1.5,
              marginTop: '6px',
              marginBottom: '8px',
              overflow: 'visible',
            }}
          >
            {cb.label && <strong>{cb.label}:</strong>}
            {cb.options.map((opt) => {
              const checked = selected.includes(opt);
              return (
                <span
                  key={opt}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' }}
                >
                  <span
                    style={{
                      fontFamily: '"DejaVu Sans", "Segoe UI Symbol", Arial, sans-serif',
                      fontSize: '15px',
                      lineHeight: 1,
                    }}
                  >
                    {checked ? '☑' : '□'}
                  </span>
                  <span>{opt}</span>
                </span>
              );
            })}
          </div>
        );
      }

      case 'section-heading':
        return (
          <div
            key={blk.id}
            style={{
              fontWeight: blk.bold ? 700 : 600,
              fontStyle: blk.italic ? 'italic' : 'normal',
              textAlign: blk.centered ? 'center' : 'left',
              fontSize: '14px',
              lineHeight: 1.46,
              marginTop: '9px',
              marginBottom: '3px',
              overflow: 'visible',
            }}
          >
            {blk.heading}
          </div>
        );

      case 'dots-lines': {
        const val = (v.sections[blk.key] ?? '').trim();
        if (val) {
          return (
            <div
              key={blk.id}
              style={{
                whiteSpace: 'pre-wrap',
                textAlign: 'justify',
                fontSize: '13.5px',
                lineHeight: 1.52,
                paddingLeft: '12px',
                marginBottom: '6px',
                overflow: 'visible',
              }}
            >
              {val}
            </div>
          );
        }
        return (
          <div key={blk.id} style={{ marginBottom: '5px', overflow: 'visible' }}>
            {Array.from({ length: blk.lines }).map((_, idx) => (
              <div
                key={idx}
                style={{
                  height: '19px',
                  borderBottom: '1px dotted #666666',
                  width: '100%',
                }}
              />
            ))}
          </div>
        );
      }

      case 'table':
        return <React.Fragment key={blk.id}>{renderTableBlock(blk.table)}</React.Fragment>;

      case 'note':
        return (
          <div
            key={blk.id}
            style={{
              fontSize: '11.5px',
              fontStyle: 'italic',
              color: '#333333',
              lineHeight: 1.45,
              marginTop: '10px',
              paddingTop: '6px',
              borderTop: '1px dotted #999999',
              overflow: 'visible',
            }}
          >
            {blk.text}
          </div>
        );

      case 'signatures': {
        const activeStamp = v.stamp;
        const showStamp = Boolean(activeStamp && activeStamp.enabled);

        if (blk.layout === 'recipients-and-signer') {
          const recipLines = (v.recipientsText || '')
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
          const rightSigner = blk.signers[1] || blk.signers[0];
          return (
            <div
              key={blk.id}
              data-pdf-footer="true"
              style={{
                display: 'grid',
                gridTemplateColumns: '5fr 7fr',
                gap: '16px',
                alignItems: 'start',
                marginTop: '24px',
                paddingBottom: '24px',
                breakInside: 'avoid',
                pageBreakInside: 'avoid',
                overflow: 'visible',
              }}
            >
              <div style={{ fontSize: '12px', lineHeight: 1.45, textAlign: 'left' }}>
                <div style={{ fontWeight: 700, fontStyle: 'italic' }}>Nơi nhận:</div>
                {(recipLines.length > 0 ? recipLines : blk.defaultRecipients || ['Như trên;', 'Lưu: VT.']).map(
                  (line, i) => (
                    <div key={i}>- {line.replace(/^-\s*/, '')}</div>
                  )
                )}
              </div>

              <div style={{ textAlign: 'center', position: 'relative', minHeight: '118px', overflow: 'visible' }}>
                {showStamp && activeStamp && (
                  <InternalCircularStamp
                    stamp={activeStamp}
                    style={{
                      top: `${-12 + (activeStamp.offsetY || 0)}px`,
                      left: `calc(50% - ${Math.round(STAMP_SIZE_PX * 0.85)}px + ${activeStamp.offsetX || 0}px)`,
                      zIndex: 2,
                    }}
                  />
                )}
                <div style={{ position: 'relative', zIndex: 1 }}>
                  <div style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '13.5px' }}>
                    {rightSigner.title}
                  </div>
                  {rightSigner.note && (
                    <div style={{ fontStyle: 'italic', fontSize: '11.5px', color: '#333333' }}>
                      {rightSigner.note}
                    </div>
                  )}
                  <div
                    style={{
                      height: '62px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {stampConfig?.customSignatureDataUrl && (
                      <img
                        src={stampConfig.customSignatureDataUrl}
                        alt="Chữ ký"
                        style={{ maxHeight: '100%', maxWidth: '140px', objectFit: 'contain' }}
                      />
                    )}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
                    {v.signerNames[1] || stampConfig?.signerFullName || ''}
                  </div>
                </div>
              </div>
            </div>
          );
        }

        const colCount = Math.max(1, blk.signers.length);
        const singleRight = colCount === 1;
        const lastIdx = blk.signers.length - 1;
        const stampLeftOffsetPx =
          colCount >= 5 ? 78 : colCount === 4 ? 86 : colCount === 3 ? 96 : Math.round(STAMP_SIZE_PX * 0.85);
        return (
          <div
            key={blk.id}
            data-pdf-footer="true"
            style={{
              display: 'grid',
              gridTemplateColumns: singleRight ? '1fr 1fr' : `repeat(${colCount}, minmax(0, 1fr))`,
              gap: colCount >= 5 ? '6px' : '12px',
              alignItems: 'start',
              marginTop: '24px',
              paddingBottom: '24px',
              breakInside: 'avoid',
              pageBreakInside: 'avoid',
              overflow: 'visible',
            }}
          >
            {singleRight && <div />}
            {blk.signers.map((sig, idx) => {
              const isLastSigner = idx === lastIdx;
              return (
                <div
                  key={`${sig.title}-${idx}`}
                  style={{ textAlign: 'center', position: 'relative', minHeight: '108px', overflow: 'visible' }}
                >
                  {showStamp && isLastSigner && activeStamp && (
                    <InternalCircularStamp
                      stamp={activeStamp}
                      style={{
                        top: `${-12 + (activeStamp.offsetY || 0)}px`,
                        left: `calc(50% - ${stampLeftOffsetPx}px + ${activeStamp.offsetX || 0}px)`,
                        zIndex: 2,
                      }}
                    />
                  )}
                  <div style={{ position: 'relative', zIndex: 1 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        fontSize: colCount >= 5 ? '10.5px' : colCount === 4 ? '11.5px' : '13px',
                        lineHeight: 1.35,
                        wordBreak: 'break-word',
                      }}
                    >
                      {sig.title}
                    </div>
                    {sig.note && (
                      <div
                        style={{
                          fontStyle: 'italic',
                          fontSize: colCount >= 5 ? '9.5px' : '11px',
                          color: '#333333',
                          lineHeight: 1.3,
                        }}
                      >
                        {sig.note}
                      </div>
                    )}
                    <div style={{ height: '58px' }} />
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: colCount >= 5 ? '10.5px' : '12.5px',
                      }}
                    >
                      {v.signerNames[idx] || ''}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      default:
        return null;
    }
  };

  // Separate trailing signatures block so it sits cleanly at the bottom of the A4 page
  const sigBlock = template.blocks.find((b) => b.type === 'signatures');
  const bodyBlocks = template.blocks.filter((b) => b.type !== 'signatures');

  const clinical = v.clinicalSafety;
  const showClinicalSafety = isClinicalSafetyTemplate(template) && Boolean(clinical);
  const showPregnancy = (v.checkboxes['gender'] || []).includes('Nữ');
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
  const rxHeight = template.id === 'std-05' ? (clinical?.heightCm || '').trim() : '';
  const rxBmi =
    template.id === 'std-05'
      ? computeBmiVietnamese(v.fields['weight'] || '', rxHeight)
      : '';

  const isDeferExam = template.specialLayout === 'defer-exam';
  const isStudentConfirm = template.specialLayout === 'student-confirm';
  const isScoreBoxes = template.specialLayout === 'score-boxes';
  const isScoreBarChart = template.specialLayout === 'score-bar-chart';
  const effectiveNaturalHeight = isDeferExam
    ? Math.max(SV_A4_HEIGHT * 2 + SV_PAGE_GAP, naturalHeight)
    : naturalHeight;
  const effectiveScaledHeight = Math.round(effectiveNaturalHeight * scale);

  return (
    <div
      ref={outerRef}
      onClick={onClick}
      className={`relative ${isDeferExam ? 'bg-transparent' : 'bg-white'} ${
        scaleOverride !== undefined
          ? 'overflow-visible'
          : 'overflow-hidden w-full border border-slate-300 shadow-sm'
      } ${className}`}
      style={{
        width: scaleOverride !== undefined ? `${scaledWidth}px` : undefined,
        height: `${isDeferExam && scaleOverride === undefined ? Math.round(SV_A4_HEIGHT * scale) : effectiveScaledHeight}px`,
        boxSizing: 'border-box',
      }}
    >
      {isStudentConfirm ? (
        <div
          ref={assignInnerRef}
          data-a4-logical-sheet="true"
          style={{
            width: `${A4_LOGICAL_WIDTH}px`,
            minHeight: `${A4_LOGICAL_MIN_HEIGHT}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            position: 'absolute',
            top: 0,
            left: 0,
            overflow: 'visible',
          }}
        >
          <StudentConfirmSheet
            template={template}
            values={v}
            stampConfig={stampConfig}
          />
        </div>
      ) : isScoreBoxes ? (
        <div
          ref={assignInnerRef}
          data-a4-logical-sheet="true"
          style={{
            width: `${A4_LOGICAL_WIDTH}px`,
            minHeight: `${A4_LOGICAL_MIN_HEIGHT}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            position: 'absolute',
            top: 0,
            left: 0,
            overflow: 'visible',
          }}
        >
          <ScoreBoxesCertificateSheet template={template} values={v} />
        </div>
      ) : isScoreBarChart ? (
        <div
          ref={assignInnerRef}
          data-a4-logical-sheet="true"
          style={{
            width: `${A4_LOGICAL_WIDTH}px`,
            minHeight: `${A4_LOGICAL_MIN_HEIGHT}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            position: 'absolute',
            top: 0,
            left: 0,
            overflow: 'visible',
          }}
        >
          <ScoreBarChartCertificateSheet template={template} values={v} />
        </div>
      ) : isDeferExam ? (
        <div
          ref={assignInnerRef}
          data-a4-logical-sheet="true"
          data-a4-multipage="true"
          style={{
            width: `${A4_LOGICAL_WIDTH}px`,
            minHeight: `${SV_A4_HEIGHT * 2 + SV_PAGE_GAP}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            position: 'absolute',
            top: 0,
            left: 0,
            overflow: 'visible',
          }}
        >
          <DeferExamTwoPageSheet
            template={template}
            values={v}
            stampConfig={stampConfig}
            onDropEvidenceFiles={onDropEvidenceFiles}
          />
        </div>
      ) : (
      <div
        ref={assignInnerRef}
        data-a4-logical-sheet="true"
        style={{
          width: `${A4_LOGICAL_WIDTH}px`,
          minHeight: `${A4_LOGICAL_MIN_HEIGHT}px`,
          padding: '40px 48px',
          boxSizing: 'border-box',
          backgroundColor: '#ffffff',
          color: '#111111',
          fontFamily: FONT_FAMILY,
          lineHeight: 1.45,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          position: 'absolute',
          top: 0,
          left: 0,
          overflow: 'visible',
        }}
      >
        <div style={{ overflow: 'visible' }}>
          {coverDataUrl && (
            <div style={{ marginBottom: '12px', overflow: 'hidden', borderRadius: '2px' }}>
              <img
                src={coverDataUrl}
                alt="Ảnh bìa"
                style={{ width: '100%', height: '120px', objectFit: 'cover', display: 'block' }}
              />
            </div>
          )}
          {bodyBlocks.map((blk) => (
            <React.Fragment key={blk.id}>
              {renderBlock(blk)}
              {blk.type === 'checkbox-row' && showClinicalSafety && clinical && (
                <div
                  style={{
                    border: '1px solid #444444',
                    backgroundColor: '#ffffff',
                    padding: '6px 10px',
                    marginTop: '4px',
                    marginBottom: '8px',
                    fontSize: '12px',
                    lineHeight: 1.42,
                    color: '#111111',
                  }}
                >
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      columnGap: '16px',
                      rowGap: '3px',
                    }}
                  >
                    <div>
                      <strong>Tiền sử dị ứng:</strong>{' '}
                      <span
                        style={{
                          fontWeight: clinical.allergyStatus === 'has_allergy' ? 700 : 400,
                          color: clinical.allergyStatus === 'has_allergy' ? '#b91c1c' : '#111111',
                        }}
                      >
                        {allergyText}
                      </span>
                    </div>
                    {showPregnancy && (
                      <div>
                        <strong>Thai kỳ / cho con bú:</strong>{' '}
                        <span>{pregnancyLabelMap[clinical.pregnancyStatus] || 'Không áp dụng'}</span>
                      </div>
                    )}
                    <div>
                      <strong>Mã ICD-10:</strong>{' '}
                      <span>{(clinical.icd10 || '').trim() || '................'}</span>
                    </div>
                    {template.id === 'std-05' && (rxHeight || rxBmi) ? (
                      <div>
                        <strong>Chiều cao / BMI:</strong>{' '}
                        <span>
                          {rxHeight ? `${rxHeight} cm` : '—'}
                          {rxBmi ? ` · BMI: ${rxBmi} kg/m²` : ''}
                        </span>
                      </div>
                    ) : (
                      <div />
                    )}
                  </div>
                  <div style={{ marginTop: '3px' }}>
                    <strong>Bệnh nền &amp; thuốc đang dùng kèm:</strong>{' '}
                    <span>{(clinical.comorbidities || '').trim() || '................................................................'}</span>
                  </div>
                </div>
              )}
            </React.Fragment>
          ))}
        </div>

        {sigBlock && renderBlock(sigBlock)}
      </div>
      )}
    </div>
  );
};
