import React from 'react';
import type {
  StandardFormTemplate,
  StandardFormValues,
} from '../data/standardTemplates35.ts';
import {
  CERTIFICATE_DISCLAIMER,
  getDefaultInternalEvalCode,
  getTodayDdMmYyyy,
  SYLLABUSAI_LAB_BRAND,
  SYLLABUSAI_LAB_ORG_NAME,
} from '../data/certificateTemplates2.ts';
import { InternalCircularStamp, STAMP_SIZE_PX } from './InternalCircularStamp.tsx';
import {
  analyzeTableAutoCalc,
  computeCardScoresSummary,
  formatSmartNumber,
  isSummaryRowLabel,
  parseScoreNumber,
} from '../utils/tableAutoCalc.ts';

export const CC_A4_WIDTH = 794;
export const CC_A4_HEIGHT = 1123;
const FONT_SANS = 'Arial, Helvetica, sans-serif';
const TEAL_PRIMARY = '#0f766e';
const TEAL_SOFT_BORDER = '#99f6e4';
const TEAL_SOFT_BG = '#f0fdfa';
const SLATE_DARK = '#1e293b';
const SLATE_HEADER_BG = '#f1f5f9';

/**
 * Simple geometric teal hexagon SVG emblem with letters "SL" for SyllabusAI Language Lab.
 */
export function buildSlLogoSvgString(size = 44): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">
    <polygon points="24,2 44,13.5 44,34.5 24,46 4,34.5 4,13.5" fill="${TEAL_PRIMARY}" />
    <polygon points="24,6 40.5,15.5 40.5,32.5 24,42 7.5,32.5 7.5,15.5" fill="none" stroke="#99f6e4" stroke-width="1.2" opacity="0.65" />
    <text x="24" y="29.5" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="bold" fill="#ffffff" letter-spacing="0.5">SL</text>
  </svg>`;
}

const SlHexLogo: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    aria-label="Biểu trưng SL"
    style={{ display: 'block', flexShrink: 0 }}
  >
    <polygon points="24,2 44,13.5 44,34.5 24,46 4,34.5 4,13.5" fill={TEAL_PRIMARY} />
    <polygon
      points="24,6 40.5,15.5 40.5,32.5 24,42 7.5,32.5 7.5,15.5"
      fill="none"
      stroke={TEAL_SOFT_BORDER}
      strokeWidth={1.2}
      opacity={0.65}
    />
    <text
      x="24"
      y="29.5"
      textAnchor="middle"
      fontFamily={FONT_SANS}
      fontSize="16"
      fontWeight="700"
      fill="#ffffff"
      letterSpacing="0.5"
    >
      SL
    </text>
  </svg>
);

/**
 * Convert a skill row's numeric score or level label into a normalized 0..100 bar percentage.
 * Supports 0..10, 0..100, 0..200 numeric inputs as well as internal/reference level tags.
 */
export function resolveSkillBarPercent(scoreRaw: string, levelRaw: string): {
  pct: number;
  label: string;
} {
  const lvlClean = (levelRaw || '').trim().toUpperCase();
  const scoreClean = (scoreRaw || '').trim().replace(',', '.');

  const levelMap: Record<string, number> = {
    'M1': 20,
    'M2': 40,
    'M3': 60,
    'M4': 80,
    'M5': 100,
    'CƠ BẢN': 32,
    'CO BAN': 32,
    'TRUNG CẤP': 64,
    'TRUNG CAP': 64,
    'NÂNG CAO': 92,
    'NANG CAO': 92,
    'XUẤT SẮC': 100,
    'XUAT SAC': 100,
    A0: 15,
    A1: 30,
    A2: 45,
    B1: 62,
    B2: 78,
    C1: 90,
    C2: 100,
  };

  const num = parseScoreNumber(scoreRaw || '');
  if (num !== null && num > 0) {
    let pct = 0;
    if (num <= 10) pct = (num / 10) * 100;
    else if (num <= 20) pct = (num / 20) * 100;
    else if (num <= 100) pct = num;
    else if (num <= 200) pct = (num / 200) * 100;
    else pct = 100;
    return {
      pct: Math.max(5, Math.min(100, Math.round(pct))),
      label: scoreRaw.trim(),
    };
  }

  if (levelMap[lvlClean] !== undefined) {
    return { pct: levelMap[lvlClean], label: (levelRaw || '').trim() };
  }

  const upperScore = scoreClean.toUpperCase();
  if (levelMap[upperScore] !== undefined) {
    return { pct: levelMap[upperScore], label: scoreRaw.trim() };
  }

  return { pct: 0, label: scoreRaw.trim() || levelRaw.trim() || '—' };
}

const DEFAULT_SKILL_ROWS: string[][] = [
  ['Nghe', '', ''],
  ['Đọc', '', ''],
  ['Viết', '', ''],
  ['Nói', '', ''],
  ['Từ vựng & Ngữ pháp', '', ''],
];

function shortenSkillBarLabel(raw: string, fallbackIndex: number): string {
  const clean = (raw || '').trim();
  if (!clean) return `KN ${fallbackIndex + 1}`;
  const norm = clean
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
  if (norm.includes('tu vung') && norm.includes('ngu phap')) return 'TV&NP';
  return clean.length > 10 ? `${clean.slice(0, 9)}…` : clean;
}

export function getRealSkillRows(rows?: string[][]): string[][] {
  const source = rows && rows.length > 0 ? rows : DEFAULT_SKILL_ROWS;
  const filtered = source.filter((r) => !isSummaryRowLabel(r[0]));
  return filtered.length > 0 ? filtered : DEFAULT_SKILL_ROWS;
}

export function buildScoreBarChartSvgString(rows: string[][]): string {
  const dataRows = getRealSkillRows(rows);
  const skills = dataRows.map((row, idx) => ({
    short: shortenSkillBarLabel(row[0] || '', idx),
    row,
  }));
  const width = 340;
  const height = 252;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const stepX = plotW / Math.max(1, skills.length);
  const barW = Math.min(44, Math.max(14, Math.floor(stepX * 0.56)));

  const gridLines = [20, 40, 60, 80, 100].map((v) => {
    const y = Math.round(padTop + plotH * (1 - v / 100));
    return `<line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="#cbd5e1" stroke-dasharray="3 3" stroke-width="1" />
      <text x="${padLeft - 6}" y="${y + 3}" text-anchor="end" font-size="9" fill="#475569" font-family="Arial, Helvetica, sans-serif">${v}%</text>`;
  });

  const bars = skills.map((sk, idx) => {
    const { pct, label } = resolveSkillBarPercent(sk.row[1] || '', sk.row[2] || '');
    const barH = pct > 0 ? Math.max(5, Math.round((pct / 100) * plotH)) : 0;
    const x = Math.round(padLeft + idx * stepX + (stepX - barW) / 2);
    const y = padTop + plotH - barH;
    const escLabel = label.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const escShort = sk.short.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `${
      barH > 0
        ? `<rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="4" fill="${TEAL_PRIMARY}" />
           <text x="${x + barW / 2}" y="${Math.max(12, y - 5)}" text-anchor="middle" font-size="9.5" font-weight="bold" fill="${SLATE_DARK}" font-family="Arial, Helvetica, sans-serif">${escLabel}</text>`
        : `<rect x="${x}" y="${padTop + plotH - 3}" width="${barW}" height="3" rx="1.5" fill="#cbd5e1" />`
    }
    <text x="${x + barW / 2}" y="${padTop + plotH + 16}" text-anchor="middle" font-size="9.5" font-weight="normal" fill="${SLATE_DARK}" font-family="Arial, Helvetica, sans-serif">${escShort}</text>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect x="0" y="0" width="${width}" height="${height}" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1" />
    ${gridLines.join('')}
    <line x1="${padLeft}" y1="${padTop}" x2="${padLeft}" y2="${padTop + plotH}" stroke="${SLATE_DARK}" stroke-width="1.2" />
    <line x1="${padLeft}" y1="${padTop + plotH}" x2="${width - padRight}" y2="${padTop + plotH}" stroke="${SLATE_DARK}" stroke-width="1.2" />
    ${bars.join('')}
    <text x="${width / 2}" y="${height - 10}" text-anchor="middle" font-size="9" fill="#64748b" font-family="Arial, Helvetica, sans-serif">Biểu đồ cột tự co giãn theo điểm nhập — ${SYLLABUSAI_LAB_BRAND}</text>
  </svg>`;
}

const LabInfoCell: React.FC<{ label: string; value?: string; placeholder?: string }> = ({
  label,
  value,
  placeholder = '',
}) => {
  const clean = (value ?? '').trim();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
      <div
        style={{
          fontSize: '10px',
          fontWeight: 700,
          color: '#475569',
          textTransform: 'uppercase',
          letterSpacing: '0.03em',
        }}
      >
        {label}
      </div>
      <div
        style={{
          border: '1px solid #cbd5e1',
          borderRadius: '6px',
          backgroundColor: '#ffffff',
          padding: '8px 10px',
          minHeight: '36px',
          display: 'flex',
          alignItems: 'center',
          fontSize: '13px',
          fontWeight: clean ? 600 : 400,
          color: clean ? SLATE_DARK : '#64748b',
          wordBreak: 'break-word',
          boxSizing: 'border-box',
        }}
      >
        {clean || placeholder || '\u00A0'}
      </div>
    </div>
  );
};

export interface CertificateSheetProps {
  template: StandardFormTemplate;
  values: StandardFormValues;
}

/**
 * CC-NN-01 — SyllabusAI Language Lab independent internal score card (6 horizontal teal cards).
 */
export const ScoreBoxesCertificateSheet: React.FC<CertificateSheetProps> = ({
  template,
  values,
}) => {
  const orgName = (values.orgName || template.customHeader?.leftTop || SYLLABUSAI_LAB_ORG_NAME).trim();
  const examType = (values.fields['examType'] || '[ĐẦU VÀO / GIỮA KHÓA / CUỐI KHÓA]').trim();
  const reportRef = (values.fields['reportRef'] || getDefaultInternalEvalCode()).trim();
  const issueDate = (values.fields['issueDate'] || getTodayDdMmYyyy()).trim();
  const activeStamp = values.stamp;
  const showStamp = Boolean(activeStamp && activeStamp.enabled);

  const cardSummary = computeCardScoresSummary(values);
  const scoreItems: Array<{ label: string; value: string; highlight?: boolean }> = [
    { label: 'Nghe', value: values.fields['listening'] || '' },
    { label: 'Đọc', value: values.fields['reading'] || '' },
    { label: 'Viết', value: values.fields['writing'] || '' },
    { label: 'Nói', value: values.fields['speaking'] || '' },
    {
      label: 'Điểm TB',
      value: (values.fields['overall'] || '').trim() || cardSummary.formattedAverage,
      highlight: true,
    },
    { label: 'Mức tham chiếu', value: values.fields['refLevel'] || '', highlight: true },
  ];

  return (
    <div
      data-a4-page="1"
      style={{
        width: `${CC_A4_WIDTH}px`,
        minHeight: `${CC_A4_HEIGHT}px`,
        padding: '44px 48px',
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        color: SLATE_DARK,
        fontFamily: FONT_SANS,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
        {/* Header: 5px vertical teal bar left + SL logo + title + period badge right */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            borderLeft: `5px solid ${TEAL_PRIMARY}`,
            paddingLeft: '16px',
            paddingTop: '4px',
            paddingBottom: '4px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <SlHexLogo size={46} />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  color: TEAL_PRIMARY,
                  letterSpacing: '0.04em',
                }}
              >
                {orgName}
              </div>
              <div
                data-pdf-header-line="true"
                style={{
                  fontSize: '21px',
                  fontWeight: 800,
                  color: SLATE_DARK,
                  lineHeight: 1.25,
                  marginTop: '2px',
                  textTransform: 'uppercase',
                }}
              >
                PHIẾU BÁO ĐIỂM NỘI BỘ
              </div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                {SYLLABUSAI_LAB_BRAND} · Mã phiếu: <strong>{reportRef}</strong>
              </div>
            </div>
          </div>

          <div
            style={{
              border: `1.5px solid ${TEAL_PRIMARY}`,
              borderRadius: '8px',
              backgroundColor: TEAL_SOFT_BG,
              padding: '10px 14px',
              textAlign: 'center',
              flexShrink: 0,
              maxWidth: '240px',
            }}
          >
            <div
              style={{
                fontSize: '9.5px',
                fontWeight: 700,
                color: TEAL_PRIMARY,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Kỳ đánh giá
            </div>
            <div
              style={{
                fontSize: '11.5px',
                fontWeight: 700,
                color: SLATE_DARK,
                marginTop: '3px',
                wordBreak: 'break-word',
              }}
            >
              {examType}
            </div>
          </div>
        </div>

        <div style={{ height: '1px', width: '100%', backgroundColor: '#e2e8f0' }} />

        {/* Compact 2-column Learner Info Grid */}
        <div
          style={{
            border: '1px solid #cbd5e1',
            borderRadius: '10px',
            backgroundColor: '#f8fafc',
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div
            style={{
              fontSize: '11.5px',
              fontWeight: 800,
              color: SLATE_DARK,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
            }}
          >
            Thông tin học viên
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px' }}>
            <LabInfoCell
              label="Họ và tên"
              value={values.fields['studentName']}
              placeholder="[Họ và tên học viên]"
            />
            <LabInfoCell
              label="Mã học viên"
              value={values.fields['studentCode']}
              placeholder="[Mã học viên nội bộ]"
            />
            <LabInfoCell
              label="Lớp / Khóa"
              value={values.fields['classCohort']}
              placeholder="[Tên lớp / Khóa học]"
            />
            <LabInfoCell
              label="Ngày đánh giá"
              value={values.fields['testDate']}
              placeholder="[DD/MM/YYYY]"
            />
            <LabInfoCell
              label="Địa điểm"
              value={values.fields['venue']}
              placeholder="[Phòng học / Trực tuyến]"
            />
            <LabInfoCell
              label="Ngôn ngữ chính"
              value={values.fields['firstLanguage']}
              placeholder="[Tiếng Việt / Khác]"
            />
          </div>
        </div>

        {/* 6 Horizontal Rounded Score Cards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div
            style={{
              fontSize: '11.5px',
              fontWeight: 800,
              color: SLATE_DARK,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
            }}
          >
            Kết quả đánh giá năng lực
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '10px' }}>
            {scoreItems.map((item) => (
              <div
                key={item.label}
                style={{
                  border: `1.5px solid ${item.highlight ? TEAL_PRIMARY : TEAL_SOFT_BORDER}`,
                  borderRadius: '8px',
                  backgroundColor: TEAL_SOFT_BG,
                  padding: '12px 8px',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: '98px',
                  boxSizing: 'border-box',
                }}
              >
                <div
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    color: TEAL_PRIMARY,
                    lineHeight: 1.25,
                  }}
                >
                  {item.label}
                </div>
                <div
                  style={{
                    fontSize: item.label === 'Mức tham chiếu' ? '13.5px' : '22px',
                    fontWeight: 800,
                    color: SLATE_DARK,
                    lineHeight: 1.2,
                    wordBreak: 'break-word',
                  }}
                >
                  {(item.value || '').trim() || '—'}
                </div>
              </div>
            ))}
          </div>
          {cardSummary.count > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                borderRadius: '8px',
                border: `1px solid ${TEAL_SOFT_BORDER}`,
                backgroundColor: SLATE_HEADER_BG,
                padding: '8px 14px',
                fontSize: '12px',
                color: SLATE_DARK,
              }}
            >
              <span>
                <strong>Tổng điểm ({cardSummary.count} kỹ năng):</strong>{' '}
                <strong style={{ color: TEAL_PRIMARY }}>{cardSummary.formattedTotal}</strong>
              </span>
              <span>
                <strong>Điểm trung bình:</strong>{' '}
                <strong style={{ color: TEAL_PRIMARY }}>{cardSummary.formattedAverage}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Bottom 65% Comments / 35% Internal Verification */}
        <div style={{ display: 'grid', gridTemplateColumns: '65fr 35fr', gap: '16px', marginTop: '6px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div
              style={{
                fontSize: '11px',
                fontWeight: 800,
                color: SLATE_DARK,
                textTransform: 'uppercase',
                letterSpacing: '0.03em',
              }}
            >
              Nhận xét của giảng viên
            </div>
            <div
              style={{
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                minHeight: '170px',
                padding: '12px 14px',
                fontSize: '13px',
                lineHeight: 1.6,
                whiteSpace: 'pre-wrap',
                color: SLATE_DARK,
                backgroundColor: '#ffffff',
                boxSizing: 'border-box',
              }}
            >
              {(values.sections['comments'] || '').trim() ||
                '................................................................................................\n................................................................................................'}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div
              style={{
                fontSize: '11px',
                fontWeight: 800,
                color: SLATE_DARK,
                textTransform: 'uppercase',
                letterSpacing: '0.03em',
              }}
            >
              Xác nhận nội bộ
            </div>
            <div
              style={{
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                minHeight: '170px',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'space-between',
                position: 'relative',
                backgroundColor: '#f8fafc',
                boxSizing: 'border-box',
              }}
            >
              {showStamp && activeStamp && (
                <InternalCircularStamp
                  stamp={activeStamp}
                  style={{
                    top: `${16 + (activeStamp.offsetY || 0)}px`,
                    left: `calc(50% - ${Math.round(STAMP_SIZE_PX * 0.5)}px + ${activeStamp.offsetX || 0}px)`,
                    zIndex: 2,
                  }}
                />
              )}
              <div style={{ fontSize: '10.5px', fontStyle: 'italic', color: '#64748b', textAlign: 'center' }}>
                Ngày lập phiếu: {issueDate}
              </div>
              <div style={{ fontSize: '10.5px', fontStyle: 'italic', color: '#64748b', textAlign: 'center' }}>
                (Khung xác nhận nội bộ)
              </div>
              <div
                style={{
                  fontSize: '12.5px',
                  fontWeight: 700,
                  color: SLATE_DARK,
                  position: 'relative',
                  zIndex: 1,
                  textAlign: 'center',
                }}
              >
                {values.signerNames[0] || ''}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Fixed Disclaimer Footer */}
      <div style={{ marginTop: 'auto', paddingTop: '18px' }}>
        <div style={{ height: '1px', width: '100%', backgroundColor: '#cbd5e1', marginBottom: '8px' }} />
        <div
          style={{
            textAlign: 'center',
            fontSize: '10.5px',
            fontStyle: 'italic',
            color: '#475569',
            lineHeight: 1.45,
          }}
        >
          {CERTIFICATE_DISCLAIMER}
        </div>
      </div>
    </div>
  );
};

/**
 * CC-NN-02 — SyllabusAI Language Lab independent internal report with table + live teal SVG bar chart.
 */
export const ScoreBarChartCertificateSheet: React.FC<CertificateSheetProps> = ({
  template,
  values,
}) => {
  const orgName = (values.orgName || template.customHeader?.leftTop || SYLLABUSAI_LAB_ORG_NAME).trim();
  const subtitle = (
    values.fields['levelSubtitle'] ||
    template.subtitle ||
    `Tổng hợp kết quả rèn luyện kỹ năng — ${SYLLABUSAI_LAB_BRAND}`
  ).trim();
  const reportRef = (values.fields['reportRef'] || getDefaultInternalEvalCode()).trim();
  const issuedDate = (values.fields['issuedDate'] || getTodayDdMmYyyy()).trim();

  const tableRows = getRealSkillRows(values.tables['skillScores']);
  const skillTableDef =
    template.tables.find((t) => t.key === 'skillScores') || {
      key: 'skillScores',
      columns: ['Kỹ năng', 'Điểm', 'Mức đạt'],
      defaultRowCount: 5,
    };
  const skillCalc = analyzeTableAutoCalc(skillTableDef, tableRows);
  const activeStamp = values.stamp;
  const showStamp = Boolean(activeStamp && activeStamp.enabled);

  const skills = tableRows.map((row, idx) => ({
    key: `${idx}-${row[0] || ''}`,
    short: shortenSkillBarLabel(row[0] || '', idx),
    row,
  }));

  const chartW = 340;
  const chartH = 252;
  const padL = 36;
  const padR = 14;
  const padT = 24;
  const padB = 42;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const stepX = plotW / Math.max(1, skills.length);
  const barW = Math.min(44, Math.max(14, Math.floor(stepX * 0.56)));

  return (
    <div
      data-a4-page="1"
      style={{
        width: `${CC_A4_WIDTH}px`,
        minHeight: `${CC_A4_HEIGHT}px`,
        padding: '44px 48px',
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        color: SLATE_DARK,
        fontFamily: FONT_SANS,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
        {/* Header: Light slate rounded banner with SL logo left + optional blank QR frame right */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            backgroundColor: SLATE_HEADER_BG,
            border: '1px solid #cbd5e1',
            borderRadius: '10px',
            padding: '16px 20px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
            <SlHexLogo size={50} />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '12.5px',
                  fontWeight: 800,
                  color: TEAL_PRIMARY,
                  letterSpacing: '0.03em',
                }}
              >
                {orgName}
              </div>
              <div
                data-pdf-header-line="true"
                style={{
                  fontSize: '19px',
                  fontWeight: 800,
                  color: SLATE_DARK,
                  lineHeight: 1.25,
                  marginTop: '2px',
                  textTransform: 'uppercase',
                }}
              >
                PHIẾU BÁO ĐIỂM NỘI BỘ
              </div>
              <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>
                {subtitle}
              </div>
            </div>
          </div>

          <div
            style={{
              width: '78px',
              height: '78px',
              borderRadius: '8px',
              border: '1.5px dashed #64748b',
              backgroundColor: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              fontSize: '9px',
              color: '#64748b',
              padding: '6px',
              boxSizing: 'border-box',
              flexShrink: 0,
              lineHeight: 1.3,
            }}
          >
            Khung mã QR nội bộ (tùy chọn)
          </div>
        </div>

        {/* 2 rows x 3 columns learner/test info grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '12px',
            padding: '16px',
            borderRadius: '10px',
            border: '1px solid #cbd5e1',
            backgroundColor: '#f8fafc',
          }}
        >
          <LabInfoCell
            label="Học viên"
            value={values.fields['studentName']}
            placeholder="[Họ và tên học viên]"
          />
          <LabInfoCell
            label="Ngày kiểm tra"
            value={values.fields['testDate']}
            placeholder="[DD/MM/YYYY]"
          />
          <LabInfoCell
            label="Mã lượt thi"
            value={values.fields['attemptCode']}
            placeholder="[Mã lượt kiểm tra]"
          />
          <LabInfoCell
            label="Phòng / Lớp"
            value={values.fields['roomClass']}
            placeholder="[Phòng học / Lớp]"
          />
          <LabInfoCell
            label="Đề tham chiếu"
            value={values.fields['refPaper']}
            placeholder="[Mã đề nội bộ]"
          />
          <LabInfoCell
            label="Mã phiếu nội bộ"
            value={reportRef}
            placeholder="SL-EVAL-YYYY-XXXX"
          />
        </div>

        {/* 2-column body: Score table left + Live teal SVG bar chart right */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div
            style={{
              fontSize: '12px',
              fontWeight: 800,
              textTransform: 'uppercase',
              color: SLATE_DARK,
              letterSpacing: '0.03em',
            }}
          >
            Kết quả đánh giá theo từng kỹ năng
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '16px', alignItems: 'stretch' }}>
            {/* Left: Component Score Table */}
            <table
              data-standard-table="true"
              style={{
                width: '100%',
                borderCollapse: 'separate',
                borderSpacing: 0,
                tableLayout: 'fixed',
                fontSize: '12.5px',
              }}
            >
              <thead>
                <tr>
                  <th
                    style={{
                      width: '50%',
                      borderTop: `1.5px solid ${TEAL_PRIMARY}`,
                      borderRight: '1px solid #cbd5e1',
                      borderBottom: `1.5px solid ${TEAL_PRIMARY}`,
                      borderLeft: '1px solid #cbd5e1',
                      backgroundColor: TEAL_SOFT_BG,
                      color: TEAL_PRIMARY,
                      padding: '9px 10px',
                      textAlign: 'left',
                      fontWeight: 700,
                    }}
                  >
                    Kỹ năng
                  </th>
                  <th
                    style={{
                      width: '24%',
                      borderTop: `1.5px solid ${TEAL_PRIMARY}`,
                      borderRight: '1px solid #cbd5e1',
                      borderBottom: `1.5px solid ${TEAL_PRIMARY}`,
                      backgroundColor: TEAL_SOFT_BG,
                      color: TEAL_PRIMARY,
                      padding: '9px 6px',
                      textAlign: 'center',
                      fontWeight: 700,
                    }}
                  >
                    Điểm
                  </th>
                  <th
                    style={{
                      width: '26%',
                      borderTop: `1.5px solid ${TEAL_PRIMARY}`,
                      borderRight: '1px solid #cbd5e1',
                      borderBottom: `1.5px solid ${TEAL_PRIMARY}`,
                      backgroundColor: TEAL_SOFT_BG,
                      color: TEAL_PRIMARY,
                      padding: '9px 6px',
                      textAlign: 'center',
                      fontWeight: 700,
                    }}
                  >
                    Mức đạt
                  </th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row, ri) => (
                  <tr key={ri}>
                    <td
                      style={{
                        borderRight: '1px solid #cbd5e1',
                        borderBottom: '1px solid #cbd5e1',
                        borderLeft: '1px solid #cbd5e1',
                        padding: '9px 10px',
                        fontWeight: 500,
                        backgroundColor: '#ffffff',
                        color: SLATE_DARK,
                      }}
                    >
                      {row[0] || '\u00A0'}
                    </td>
                    <td
                      style={{
                        borderRight: '1px solid #cbd5e1',
                        borderBottom: '1px solid #cbd5e1',
                        padding: '9px 6px',
                        textAlign: 'center',
                        fontWeight: 600,
                        backgroundColor: '#ffffff',
                        color: SLATE_DARK,
                      }}
                    >
                      {(row[1] || '').trim() || '—'}
                    </td>
                    <td
                      style={{
                        borderRight: '1px solid #cbd5e1',
                        borderBottom: '1px solid #cbd5e1',
                        padding: '9px 6px',
                        textAlign: 'center',
                        fontWeight: 700,
                        color: TEAL_PRIMARY,
                        backgroundColor: '#ffffff',
                      }}
                    >
                      {(row[2] || '').trim() || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td
                    style={{
                      borderRight: '1px solid #cbd5e1',
                      borderBottom: '1px solid #cbd5e1',
                      borderLeft: '1px solid #cbd5e1',
                      padding: '8px 10px',
                      fontWeight: 800,
                      backgroundColor: TEAL_SOFT_BG,
                      color: TEAL_PRIMARY,
                    }}
                  >
                    Tổng điểm
                  </td>
                  <td
                    style={{
                      borderRight: '1px solid #cbd5e1',
                      borderBottom: '1px solid #cbd5e1',
                      padding: '8px 6px',
                      textAlign: 'center',
                      fontWeight: 800,
                      backgroundColor: TEAL_SOFT_BG,
                      color: SLATE_DARK,
                    }}
                  >
                    {skillCalc.scoreTotal !== null ? formatSmartNumber(skillCalc.scoreTotal, 2) : '—'}
                  </td>
                  <td
                    style={{
                      borderRight: '1px solid #cbd5e1',
                      borderBottom: '1px solid #cbd5e1',
                      padding: '8px 6px',
                      textAlign: 'center',
                      fontWeight: 700,
                      fontSize: '11px',
                      backgroundColor: TEAL_SOFT_BG,
                      color: TEAL_PRIMARY,
                    }}
                  >
                    {skillCalc.scoreCount > 0 ? `${skillCalc.scoreCount} kỹ năng` : '—'}
                  </td>
                </tr>
                <tr>
                  <td
                    style={{
                      borderRight: '1px solid #cbd5e1',
                      borderBottom: '1px solid #cbd5e1',
                      borderLeft: '1px solid #cbd5e1',
                      padding: '8px 10px',
                      fontWeight: 800,
                      backgroundColor: SLATE_HEADER_BG,
                      color: SLATE_DARK,
                    }}
                  >
                    Trung bình
                  </td>
                  <td
                    style={{
                      borderRight: '1px solid #cbd5e1',
                      borderBottom: '1px solid #cbd5e1',
                      padding: '8px 6px',
                      textAlign: 'center',
                      fontWeight: 800,
                      backgroundColor: SLATE_HEADER_BG,
                      color: TEAL_PRIMARY,
                    }}
                  >
                    {skillCalc.scoreAverage !== null
                      ? formatSmartNumber(skillCalc.scoreAverage, 2)
                      : '—'}
                  </td>
                  <td
                    style={{
                      borderRight: '1px solid #cbd5e1',
                      borderBottom: '1px solid #cbd5e1',
                      padding: '8px 6px',
                      textAlign: 'center',
                      fontWeight: 600,
                      backgroundColor: SLATE_HEADER_BG,
                      color: '#64748b',
                    }}
                  >
                    —
                  </td>
                </tr>
              </tfoot>
            </table>

            {/* Right: Live Teal SVG Bar Chart */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg
                width={chartW}
                height={chartH}
                viewBox={`0 0 ${chartW} ${chartH}`}
                style={{
                  display: 'block',
                  backgroundColor: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                }}
              >
                {[20, 40, 60, 80, 100].map((v) => {
                  const y = Math.round(padT + plotH * (1 - v / 100));
                  return (
                    <g key={v}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={chartW - padR}
                        y2={y}
                        stroke="#cbd5e1"
                        strokeDasharray="3 3"
                        strokeWidth={1}
                      />
                      <text x={padL - 6} y={y + 3} textAnchor="end" fontSize={9} fill="#475569">
                        {v}%
                      </text>
                    </g>
                  );
                })}
                <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={SLATE_DARK} strokeWidth={1.2} />
                <line x1={padL} y1={padT + plotH} x2={chartW - padR} y2={padT + plotH} stroke={SLATE_DARK} strokeWidth={1.2} />
                {skills.map((sk, idx) => {
                  const { pct, label } = resolveSkillBarPercent(sk.row[1] || '', sk.row[2] || '');
                  const barH = pct > 0 ? Math.max(5, Math.round((pct / 100) * plotH)) : 0;
                  const x = Math.round(padL + idx * stepX + (stepX - barW) / 2);
                  const y = padT + plotH - barH;
                  return (
                    <g key={sk.key}>
                      {barH > 0 ? (
                        <>
                          <rect
                            x={x}
                            y={y}
                            width={barW}
                            height={barH}
                            rx={4}
                            fill={TEAL_PRIMARY}
                          />
                          <text
                            x={x + barW / 2}
                            y={Math.max(12, y - 5)}
                            textAnchor="middle"
                            fontSize={9.5}
                            fontWeight={700}
                            fill={SLATE_DARK}
                          >
                            {label}
                          </text>
                        </>
                      ) : (
                        <rect
                          x={x}
                          y={padT + plotH - 3}
                          width={barW}
                          height={3}
                          rx={1.5}
                          fill="#cbd5e1"
                        />
                      )}
                      <text
                        x={x + barW / 2}
                        y={padT + plotH + 16}
                        textAnchor="middle"
                        fontSize={9.5}
                        fontWeight={400}
                        fill={SLATE_DARK}
                      >
                        {sk.short}
                      </text>
                    </g>
                  );
                })}
                <text x={chartW / 2} y={chartH - 10} textAnchor="middle" fontSize={9} fill="#64748b">
                  Biểu đồ cột tự co giãn theo điểm nhập — {SYLLABUSAI_LAB_BRAND}
                </text>
              </svg>
            </div>
          </div>
        </div>

        {/* 3-column footer: Giảng viên chấm | Ngày lập phiếu | Mã học phần */}
        <div
          data-pdf-footer="true"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '14px',
            marginTop: '34px',
            paddingTop: '16px',
            borderTop: `1.5px solid ${TEAL_SOFT_BORDER}`,
            position: 'relative',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              minHeight: '92px',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: TEAL_PRIMARY, textTransform: 'uppercase' }}>
              Giảng viên chấm
            </div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: SLATE_DARK }}>
              {values.fields['examinerName'] || values.signerNames[0] || '[Họ tên giảng viên]'}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              minHeight: '92px',
              justifyContent: 'space-between',
              position: 'relative',
            }}
          >
            {showStamp && activeStamp && (
              <InternalCircularStamp
                stamp={activeStamp}
                style={{
                  top: `${-16 + (activeStamp.offsetY || 0)}px`,
                  left: `calc(50% - ${Math.round(STAMP_SIZE_PX * 0.5)}px + ${activeStamp.offsetX || 0}px)`,
                  zIndex: 2,
                }}
              />
            )}
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: TEAL_PRIMARY, textTransform: 'uppercase' }}>
              Ngày lập phiếu
            </div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: SLATE_DARK, position: 'relative', zIndex: 1 }}>
              {issuedDate}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              minHeight: '92px',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: TEAL_PRIMARY, textTransform: 'uppercase' }}>
              Mã học phần
            </div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: SLATE_DARK }}>
              {values.fields['courseCode'] || '[Mã học phần nội bộ]'}
            </div>
          </div>
        </div>
      </div>

      {/* Fixed Disclaimer Footer */}
      <div style={{ marginTop: 'auto', paddingTop: '18px' }}>
        <div style={{ height: '1px', width: '100%', backgroundColor: '#cbd5e1', marginBottom: '8px' }} />
        <div
          style={{
            textAlign: 'center',
            fontSize: '10.5px',
            fontStyle: 'italic',
            color: '#475569',
            lineHeight: 1.45,
          }}
        >
          {CERTIFICATE_DISCLAIMER}
        </div>
      </div>
    </div>
  );
};
