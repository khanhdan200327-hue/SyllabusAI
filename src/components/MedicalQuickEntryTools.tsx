import React, { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, CalendarClock, Check, ChevronDown, ChevronUp, Mic, MicOff, Plus, ShieldAlert, X } from 'lucide-react';
import type { StandardFormTemplate } from '../data/standardTemplates135.ts';
import {
  autoPunctuateSpeech,
  type AutoPunctuateResult,
} from '../utils/proofreadText.ts';

export const DOCTOR_PRESETS_KEY = 'doctor_saved_presets';

export const MEDICAL_ROUTE_CHIPS = [
  'Uống',
  'Bôi ngoài da',
  'Nhỏ mắt / mũi',
  'Ngậm',
  'Khí dung',
  'Theo chỉ định riêng',
] as const;

export const MEDICAL_DURATION_CHIPS = [
  '3 ngày',
  '5 ngày',
  '7 ngày',
  '10 ngày',
  '14 ngày',
  '30 ngày',
] as const;

export const MEDICAL_ADVICE_CHIPS = [
  'Theo dõi nhiệt độ và triệu chứng tại nhà',
  'Tái khám đúng hẹn',
  'Đi khám ngay nếu sốt cao không hạ, khó thở hoặc dấu hiệu bất thường',
  'Báo ngay cho bác sĩ nếu có biểu hiện dị ứng',
] as const;

export const MEDICAL_FOLLOWUP_DAY_CHIPS = [
  'Sau 3 ngày',
  'Sau 5 ngày',
  'Sau 7 ngày',
] as const;

export const MEDICAL_FOLLOWUP_WARNING_CHIP = 'Khi có dấu hiệu bất thường' as const;

export const MEDICAL_FOLLOWUP_CHIPS = [
  ...MEDICAL_FOLLOWUP_DAY_CHIPS,
  MEDICAL_FOLLOWUP_WARNING_CHIP,
] as const;

export function parseFollowUpChips(raw: string): {
  activeDay: string | null;
  hasWarning: boolean;
} {
  const s = (raw || '').normalize('NFC');
  const norm = stripVnSimple(s);
  let activeDay: string | null = null;
  for (const d of MEDICAL_FOLLOWUP_DAY_CHIPS) {
    const re = new RegExp(`\\b${stripVnSimple(d)}\\b`);
    if (re.test(norm)) {
      activeDay = d;
      break;
    }
  }
  const hasWarning = norm.includes(stripVnSimple(MEDICAL_FOLLOWUP_WARNING_CHIP));
  return { activeDay, hasWarning };
}

export function applyFollowUpDayChip(raw: string, dayChip: string): string {
  const current = (raw || '').normalize('NFC').trim();
  const { hasWarning } = parseFollowUpChips(current);
  // Strip any existing "Sau X ngày" segment while preserving warning / custom text
  let rest = current
    .replace(/sau\s+\d+\s*ngày/gi, '')
    .replace(/khi\s+có\s+dấu\s+hiệu\s+bất\s+thường/gi, '')
    .replace(/^[;\s.,]+|[;\s.,]+$/g, '')
    .replace(/\s*;\s*;+\s*/g, '; ')
    .trim();

  const parts: string[] = [dayChip];
  if (rest) parts.push(rest);
  if (hasWarning) parts.push(MEDICAL_FOLLOWUP_WARNING_CHIP);
  return parts.join('; ');
}

export function toggleFollowUpWarningChip(raw: string): string {
  const current = (raw || '').normalize('NFC').trim();
  const { activeDay, hasWarning } = parseFollowUpChips(current);
  const rest = current
    .replace(/sau\s+\d+\s*ngày/gi, '')
    .replace(/khi\s+có\s+dấu\s+hiệu\s+bất\s+thường/gi, '')
    .replace(/^[;\s.,]+|[;\s.,]+$/g, '')
    .replace(/\s*;\s*;+\s*/g, '; ')
    .trim();

  const parts: string[] = [];
  if (activeDay) parts.push(activeDay);
  if (rest) parts.push(rest);
  if (!hasWarning) parts.push(MEDICAL_FOLLOWUP_WARNING_CHIP);
  return parts.join('; ');
}

export interface DoctorSavedPreset {
  id: string;
  name: string;
  tableKey: string;
  columns: string[];
  row: string[];
  adviceText?: string;
  createdAt: string;
}

export function stripVnSimple(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function isMedicalTemplate(tpl: StandardFormTemplate): boolean {
  if (!tpl) return false;
  if (['std-05', 'std-06', 'std-07'].includes(tpl.id)) return true;
  if (tpl.code && /^0(1[1-9]|20)$/.test(tpl.code.trim())) return true;
  const dom = stripVnSimple(tpl.domain || '');
  return dom.includes('y te') || dom.includes('cham soc suc khoe');
}

export function isClinicalSafetyTemplate(tpl: StandardFormTemplate): boolean {
  return Boolean(tpl && (tpl.id === 'std-05' || tpl.id === 'std-06'));
}

export function isBmiLabel(label: string): boolean {
  return /\bbmi\b/.test(stripVnSimple(label));
}

export function isQuantityWithWordsLabel(label: string): boolean {
  const n = stripVnSimple(label);
  return /\bso luong\b/.test(n) && (n.includes('chu') || n.includes('so &'));
}

export function parseFlexibleNumber(raw: string): number | null {
  const cleaned = (raw || '').trim().replace(',', '.').replace(/[^0-9.-]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function computeBmiVietnamese(weightRaw: string, heightCmRaw: string): string {
  const w = parseFlexibleNumber(weightRaw);
  const hCm = parseFlexibleNumber(heightCmRaw);
  if (!w || !hCm || hCm < 30) return '';
  const hM = hCm / 100;
  const bmi = w / (hM * hM);
  if (!Number.isFinite(bmi) || bmi <= 0 || bmi > 200) return '';
  return bmi.toFixed(1).replace('.', ',');
}

function parseLabDecimal(raw: string): number | null {
  const s = (raw || '').trim().replace(',', '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/**
 * Compute lab warning flag ('L' | 'H' | '') from numeric Result & "min - max" (or "min – max") Reference Range.
 * Returns null if either input cannot be parsed as numeric / min-max range so manual flags (e.g. '*') stay intact.
 */
export function computeLabWarningFlag(
  resultRaw: string,
  referenceRangeRaw: string
): 'L' | 'H' | '' | null {
  const resTrim = (resultRaw || '').trim();
  const refTrim = (referenceRangeRaw || '').trim();
  if (!resTrim || !refTrim) return null;

  const resMatch = resTrim.match(/^(-?\d+(?:[.,]\d+)?)(?:\s+[^\d/\s].*)?$/);
  if (!resMatch) return null;
  const value = parseLabDecimal(resMatch[1]);
  if (value === null) return null;

  const rangeMatch = refTrim.match(
    /^(-?\d+(?:[.,]\d+)?)\s*[-–—~]\s*(-?\d+(?:[.,]\d+)?)(?:\s+.*)?$/
  );
  if (!rangeMatch) return null;
  const min = parseLabDecimal(rangeMatch[1]);
  const max = parseLabDecimal(rangeMatch[2]);
  if (min === null || max === null || min > max) return null;

  if (value < min) return 'L';
  if (value > max) return 'H';
  return '';
}

const VN_DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

function readThreeDigitsVn(n: number, showZeroHundred: boolean): string {
  const hundreds = Math.floor(n / 100);
  const tens = Math.floor((n % 100) / 10);
  const units = n % 10;
  const parts: string[] = [];

  if (hundreds > 0 || showZeroHundred) {
    parts.push(`${VN_DIGITS[hundreds]} trăm`);
  }
  if (tens === 0) {
    if (units > 0) {
      if (hundreds > 0 || showZeroHundred) parts.push('linh');
      parts.push(VN_DIGITS[units]);
    }
  } else if (tens === 1) {
    parts.push('mười');
    if (units === 5) parts.push('lăm');
    else if (units > 0) parts.push(VN_DIGITS[units]);
  } else {
    parts.push(`${VN_DIGITS[tens]} mươi`);
    if (units === 1) parts.push('mốt');
    else if (units === 4) parts.push('tư');
    else if (units === 5) parts.push('lăm');
    else if (units > 0) parts.push(VN_DIGITS[units]);
  }
  return parts.join(' ');
}

export function numberToVietnameseWords(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '';
  const intPart = Math.floor(value);
  if (intPart === 0) return 'không';
  if (intPart >= 1000000) return '';
  const thousands = Math.floor(intPart / 1000);
  const rem = intPart % 1000;
  const parts: string[] = [];
  if (thousands > 0) {
    parts.push(`${readThreeDigitsVn(thousands, false)} nghìn`);
  }
  if (rem > 0) {
    parts.push(readThreeDigitsVn(rem, thousands > 0));
  }
  const fracStr = String(value).includes('.') ? String(value).split('.')[1] : '';
  if (fracStr && Number(fracStr) > 0) {
    const fracWords = fracStr
      .split('')
      .map((ch) => VN_DIGITS[Number(ch)] || '')
      .filter(Boolean)
      .join(' ');
    if (fracWords) return `${parts.join(' ')} phẩy ${fracWords}`;
  }
  return parts.join(' ');
}

export function formatQuantityWithWords(raw: string): string {
  const s = (raw || '').trim();
  if (!s) return '';
  if (s.includes('(') && s.includes(')')) return s;
  const match = s.match(/^(\d+(?:[.,]\d+)?)/);
  if (!match) return s;
  const numStr = match[1];
  const rest = s.slice(numStr.length).trim();
  const parsed = Number(numStr.replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed < 0 || parsed >= 1000000) return s;
  const words = numberToVietnameseWords(parsed);
  if (!words) return s;
  return `${numStr}${rest ? ` ${rest}` : ''} (${words})`;
}

export function getMedicalAuditKey(templateId: string): string {
  return `medical_audit_log_${templateId}`;
}

export function formatAuditTimestamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function loadLocalAuditLog<T>(templateId: string): T[] {
  try {
    const raw = window.localStorage.getItem(getMedicalAuditKey(templateId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalAuditLog<T>(templateId: string, log: T[]): void {
  try {
    window.localStorage.setItem(getMedicalAuditKey(templateId), JSON.stringify(log.slice(0, 120)));
  } catch {
    // ignore storage errors
  }
}

export function isDiagnosisOrAdviceLabel(label: string): boolean {
  const n = stripVnSimple(label);
  return /(chan doan|loi dan|dan do|huong xu tri|ket luan|ghi chu bac si|huong dan)/.test(n);
}

export function isAdviceLabel(label: string): boolean {
  const n = stripVnSimple(label);
  return /\bloi dan\b/.test(n);
}

export function isFollowUpLabel(label: string): boolean {
  const n = stripVnSimple(label);
  return /\bhen tai kham\b/.test(n);
}

function getDoctorPresetsStorageKey(userId?: string): string {
  const clean = (userId || '').trim();
  return clean ? `${DOCTOR_PRESETS_KEY}_${clean}` : DOCTOR_PRESETS_KEY;
}

export function loadDoctorPresets(userId?: string): DoctorSavedPreset[] {
  try {
    const key = getDoctorPresetsStorageKey(userId);
    const raw = window.localStorage.getItem(key) ?? (userId ? window.localStorage.getItem(DOCTOR_PRESETS_KEY) : null);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DoctorSavedPreset =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        Array.isArray(item.row)
    );
  } catch {
    return [];
  }
}

export function saveDoctorPresets(presets: DoctorSavedPreset[], userId?: string): void {
  try {
    window.localStorage.setItem(getDoctorPresetsStorageKey(userId), JSON.stringify(presets));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Strict column matcher for usage/route ("Cách dùng" / legacy "Đường dùng") — never falls back to another column.
 */
export function findRouteColumnIndex(columns: string[]): number {
  return columns.findIndex((c) => /\b(cach dung|duong dung)\b/.test(stripVnSimple(c)));
}

const ROUTE_CHIP_BY_NORM = new Map<string, string>(
  MEDICAL_ROUTE_CHIPS.map((chip) => [stripVnSimple(chip), chip])
);

function extractUsageRouteAndBaseText(raw: string): {
  baseText: string;
  activeChip: string | null;
  matchedCount: number;
} {
  const clean = (raw || '').normalize('NFC').trim();
  if (!clean) return { baseText: '', activeChip: null, matchedCount: 0 };

  const segments = clean
    .split(/\s*[—–]\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  const remainingParts: string[] = [];
  const matchedChips: string[] = [];

  for (const seg of segments) {
    const exactMatch = ROUTE_CHIP_BY_NORM.get(stripVnSimple(seg));
    if (exactMatch) {
      matchedChips.push(exactMatch);
      continue;
    }

    // Also strip trailing or leading ", <chip>" / "; <chip>" / "- <chip>" if user typed dosage + chip
    let piece = seg;
    for (const chip of MEDICAL_ROUTE_CHIPS) {
      const escaped = chip.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const trailRe = new RegExp(`(?:^|[,;\\-]\\s*)${escaped}$`, 'i');
      const leadRe = new RegExp(`^${escaped}\\s*[,;\\-]\\s*`, 'i');
      if (trailRe.test(piece)) {
        matchedChips.push(chip);
        piece = piece.replace(trailRe, '').replace(/[,;\-\s]+$/g, '').trim();
      } else if (leadRe.test(piece)) {
        matchedChips.push(chip);
        piece = piece.replace(leadRe, '').replace(/^[,;\-\s]+/g, '').trim();
      }
    }
    if (piece) remainingParts.push(piece);
  }

  return {
    baseText: remainingParts.join(' — ').trim(),
    activeChip: matchedChips.length > 0 ? matchedChips[matchedChips.length - 1] : null,
    matchedCount: matchedChips.length,
  };
}

/**
 * Returns the currently selected "Cách dùng" chip in a cell, or null if none is active.
 */
export function getActiveUsageRouteChip(cellValue: string): string | null {
  return extractUsageRouteAndBaseText(cellValue).activeChip;
}

/**
 * Single-select radio behavior for "Cách dùng":
 * - Clicking a different chip REPLACES any previous "Cách dùng" value while preserving custom dosage text.
 * - Clicking the already-active chip toggles it off cleanly.
 */
export function applyUsageRouteChip(cellValue: string, clickedChip: string): string {
  const { baseText, activeChip, matchedCount } = extractUsageRouteAndBaseText(cellValue);
  if (activeChip === clickedChip && matchedCount === 1) {
    return baseText;
  }
  return baseText ? `${baseText} — ${clickedChip}` : clickedChip;
}

/**
 * Strict column matcher for duration ("Số ngày") — never falls back to another column.
 */
export function findDurationColumnIndex(columns: string[]): number {
  return columns.findIndex((c) => /\bso ngay\b/.test(stripVnSimple(c)));
}

export type NumericStepperSpec =
  | {
      kind: 'number';
      step: number;
      defaultVal: number;
      min: number;
      max: number;
      decimals: number;
      useComma: boolean;
    }
  | {
      kind: 'bp';
      step: number;
      defaultSys: number;
      defaultDia: number;
      minSys: number;
      maxSys: number;
      minDia: number;
      maxDia: number;
    };

export function getNumericStepperSpec(label: string): NumericStepperSpec | null {
  const n = stripVnSimple(label).replace(/₂/g, '2');
  if (!n) return null;

  if (/\bmach\b/.test(n)) {
    return { kind: 'number', step: 1, defaultVal: 75, min: 30, max: 220, decimals: 0, useComma: false };
  }
  if (/\bnhiet do\b/.test(n)) {
    return { kind: 'number', step: 0.1, defaultVal: 37.0, min: 34.0, max: 43.0, decimals: 1, useComma: true };
  }
  if (/\bhuyet ap\b/.test(n)) {
    return { kind: 'bp', step: 5, defaultSys: 120, defaultDia: 80, minSys: 50, maxSys: 260, minDia: 30, maxDia: 160 };
  }
  if (/\bnhip tho\b/.test(n)) {
    return { kind: 'number', step: 1, defaultVal: 18, min: 6, max: 60, decimals: 0, useComma: false };
  }
  if (/\bspo2\b/.test(n)) {
    return { kind: 'number', step: 1, defaultVal: 98, min: 50, max: 100, decimals: 0, useComma: false };
  }
  if (/\bcan nang\b/.test(n)) {
    return { kind: 'number', step: 0.5, defaultVal: 60.0, min: 1.0, max: 250.0, decimals: 1, useComma: true };
  }
  if (/\bchieu cao\b/.test(n)) {
    return { kind: 'number', step: 0.5, defaultVal: 165.0, min: 40.0, max: 250.0, decimals: 1, useComma: true };
  }
  if (/\bso luong\b/.test(n)) {
    return { kind: 'number', step: 1, defaultVal: 1, min: 0, max: 9999, decimals: 0, useComma: true };
  }
  if (/\bso ngay\b/.test(n)) {
    return { kind: 'number', step: 1, defaultVal: 5, min: 1, max: 365, decimals: 0, useComma: false };
  }
  if (/^tuoi\b/.test(n) && !/(ngay sinh|dob|gioi tinh|gender|\/)/.test(n)) {
    return { kind: 'number', step: 1, defaultVal: 30, min: 0, max: 130, decimals: 0, useComma: false };
  }
  return null;
}

function formatNumberWithSpec(val: number, decimals: number, useComma: boolean, preserveDot = false): string {
  const fixed = val.toFixed(decimals);
  if (decimals === 0) return fixed;
  if (useComma && !preserveDot) return fixed.replace('.', ',');
  return fixed;
}

export function stepNumericValue(raw: string, spec: NumericStepperSpec, direction: 1 | -1): string {
  const trimmed = (raw || '').trim();

  if (spec.kind === 'bp') {
    if (!trimmed) return `${spec.defaultSys}/${spec.defaultDia}`;
    if (trimmed.includes('/')) {
      const [sysPart, diaPart] = trimmed.split('/');
      const parsedSys = Number((sysPart || '').replace(',', '.').replace(/[^0-9.-]/g, ''));
      const parsedDia = Number((diaPart || '').replace(',', '.').replace(/[^0-9.-]/g, ''));
      const baseSys = Number.isFinite(parsedSys) && parsedSys > 0 ? parsedSys : spec.defaultSys;
      const baseDia = Number.isFinite(parsedDia) && parsedDia > 0 ? parsedDia : spec.defaultDia;
      const nextSys = Math.min(spec.maxSys, Math.max(spec.minSys, Math.round(baseSys + direction * spec.step)));
      const nextDia = Math.min(spec.maxDia, Math.max(spec.minDia, Math.round(baseDia + direction * spec.step)));
      return `${nextSys}/${nextDia}`;
    }
    const onlySys = Number(trimmed.replace(',', '.').replace(/[^0-9.-]/g, ''));
    const baseSys = Number.isFinite(onlySys) && onlySys > 0 ? onlySys : spec.defaultSys;
    const nextSys = Math.min(spec.maxSys, Math.max(spec.minSys, Math.round(baseSys + direction * spec.step)));
    return String(nextSys);
  }

  if (!trimmed) {
    return formatNumberWithSpec(spec.defaultVal, spec.decimals, spec.useComma, false);
  }

  const hasComma = trimmed.includes(',');
  const hasDot = trimmed.includes('.');
  const parsed = Number(trimmed.replace(',', '.').replace(/[^0-9.-]/g, ''));
  const base = Number.isFinite(parsed) ? parsed : spec.defaultVal;
  const rawNext = base + direction * spec.step;
  const clamped = Math.min(spec.max, Math.max(spec.min, rawNext));
  const rounded = Number(clamped.toFixed(Math.max(spec.decimals, 2)));
  const useComma = spec.useComma ? (hasDot && !hasComma ? false : true) : hasComma;
  const decimals = spec.decimals > 0 || (rounded % 1 !== 0) ? Math.max(spec.decimals, 1) : 0;
  return formatNumberWithSpec(rounded, decimals, useComma, false);
}

export interface NumericStepperInputProps {
  value: string;
  spec: NumericStepperSpec;
  onChange: (next: string) => void;
  onFocus?: () => void;
  onArrowNavigate?: (
    dir: 'up' | 'down' | 'left' | 'right',
    e: React.KeyboardEvent<HTMLInputElement>
  ) => void;
  gridRow?: number;
  gridCol?: number;
  placeholder?: string;
  className?: string;
  compact?: boolean;
  ariaLabel?: string;
}

export const NumericStepperInput: React.FC<NumericStepperInputProps> = ({
  value,
  spec,
  onChange,
  onFocus,
  onArrowNavigate,
  gridRow,
  gridCol,
  placeholder,
  className = '',
  compact = false,
  ariaLabel,
}) => {
  const step = (dir: 1 | -1) => {
    onChange(stepNumericValue(value, spec, dir));
  };

  return (
    <div className="flex w-full items-stretch gap-0.5">
      <input
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        data-grid-row={gridRow}
        data-grid-col={gridCol}
        value={value}
        placeholder={placeholder}
        onFocus={onFocus}
        onChange={(e) => onChange(e.target.value.normalize('NFC'))}
        onKeyDown={(e) => {
          if (e.altKey && e.key === 'ArrowUp') {
            onArrowNavigate?.('up', e);
          } else if (e.altKey && e.key === 'ArrowDown') {
            onArrowNavigate?.('down', e);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            step(1);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            step(-1);
          } else if (e.key === 'ArrowLeft') {
            onArrowNavigate?.('left', e);
          } else if (e.key === 'ArrowRight') {
            onArrowNavigate?.('right', e);
          }
        }}
        className={
          className ||
          'w-full min-w-[38px] bg-transparent px-1.5 py-1 focus:outline-none focus:bg-sky-50 dark:focus:bg-slate-800 tabular-nums'
        }
      />
      <div
        className={`flex shrink-0 flex-col justify-center overflow-hidden rounded border border-slate-300/80 dark:border-slate-600/80 bg-slate-50 dark:bg-slate-800/90 ${
          compact ? 'w-4' : 'w-5'
        }`}
      >
        <button
          type="button"
          tabIndex={-1}
          title="Tăng"
          aria-label="Tăng giá trị"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => step(1)}
          className="flex flex-1 items-center justify-center border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300 transition-colors"
        >
          <ChevronUp className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} strokeWidth={2.4} />
        </button>
        <button
          type="button"
          tabIndex={-1}
          title="Giảm"
          aria-label="Giảm giá trị"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => step(-1)}
          className="flex flex-1 items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300 transition-colors"
        >
          <ChevronDown className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
};

interface SpeechRecognitionResultEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

function getSpeechCtor(): (new () => SpeechRecognitionInstanceLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export interface InlineMicButtonProps {
  fieldId: string;
  activeMicId: string | null;
  setActiveMicId: (id: string | null) => void;
  lang?: string;
  onTranscript: (text: string, meta?: AutoPunctuateResult) => void;
  onFinalize?: () => void;
  onError?: (msg: string) => void;
  size?: 'xs' | 'sm';
  title?: string;
}

export const InlineMicButton: React.FC<InlineMicButtonProps> = ({
  fieldId,
  activeMicId,
  setActiveMicId,
  lang = 'vi-VN',
  onTranscript,
  onFinalize,
  onError,
  size = 'sm',
  title = 'Đọc giọng nói điền trực tiếp vào ô này',
}) => {
  const recRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const lastSpeechActivityAtRef = useRef<number>(0);
  const lastInterimTextRef = useRef<string>('');
  const pendingPauseGapRef = useRef<number>(0);
  const finalizedCountRef = useRef<number>(0);
  const onFinalizeRef = useRef(onFinalize);
  const onTranscriptRef = useRef(onTranscript);
  const isListening = activeMicId === fieldId;

  const resetTracking = () => {
    lastSpeechActivityAtRef.current = 0;
    lastInterimTextRef.current = '';
    pendingPauseGapRef.current = 0;
    finalizedCountRef.current = 0;
  };

  useEffect(() => {
    onFinalizeRef.current = onFinalize;
  }, [onFinalize]);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    if (!isListening && recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // ignore
      }
      recRef.current = null;
      resetTracking();
    }
  }, [isListening]);

  useEffect(() => {
    return () => {
      if (recRef.current) {
        try {
          recRef.current.abort();
        } catch {
          // ignore
        }
        recRef.current = null;
      }
    };
  }, []);

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isListening) {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      recRef.current = null;
      resetTracking();
      setActiveMicId(null);
      onFinalizeRef.current?.();
      return;
    }

    const Ctor = getSpeechCtor();
    if (!Ctor) {
      onError?.('Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói (SpeechRecognition).');
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = lang || 'vi-VN';
      rec.continuous = true;
      rec.interimResults = true;
      resetTracking();

      rec.onresult = (ev) => {
        const now = Date.now();
        const startIdx = finalizedCountRef.current;

        // Track speech pauses via interim text changes
        let currentInterim = '';
        for (let i = startIdx; i < ev.results.length; i += 1) {
          const item = ev.results[i];
          if (!item || item.isFinal) continue;
          const t = (item[0]?.transcript || '').normalize('NFC').trim();
          if (t) currentInterim += `${currentInterim ? ' ' : ''}${t}`;
        }
        if (currentInterim && currentInterim !== lastInterimTextRef.current) {
          if (lastSpeechActivityAtRef.current > 0) {
            const gap = now - lastSpeechActivityAtRef.current;
            if (gap >= 450 && gap > pendingPauseGapRef.current) {
              pendingPauseGapRef.current = gap;
            }
          }
          lastInterimTextRef.current = currentInterim;
          lastSpeechActivityAtRef.current = now;
        }

        // Emit newly finalized segments with measured pause gap
        for (let i = startIdx; i < ev.results.length; i += 1) {
          const item = ev.results[i];
          if (!item || !item.isFinal) continue;
          const raw = (item[0]?.transcript || '').normalize('NFC').trim();
          finalizedCountRef.current = i + 1;
          if (!raw) continue;

          const gapSinceLast =
            lastSpeechActivityAtRef.current > 0 ? now - lastSpeechActivityAtRef.current : 0;
          const effectiveGapMs = Math.max(pendingPauseGapRef.current, gapSinceLast);
          pendingPauseGapRef.current = 0;
          lastInterimTextRef.current = '';
          lastSpeechActivityAtRef.current = now;

          const punctuated = autoPunctuateSpeech(raw, rec.lang, effectiveGapMs);
          if (punctuated.text) {
            onTranscriptRef.current(punctuated.text, punctuated);
          }
        }
      };
      rec.onerror = (ev) => {
        if (ev?.error === 'not-allowed') {
          onError?.('Vui lòng cấp quyền truy cập micro cho trình duyệt để đọc vào ô.');
        } else if (ev?.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
          onError?.(`Không nhận diện được giọng nói (${ev.error}).`);
        }
        resetTracking();
        setActiveMicId(null);
      };
      rec.onend = () => {
        recRef.current = null;
        resetTracking();
        setActiveMicId(null);
        onFinalizeRef.current?.();
      };
      recRef.current = rec;
      setActiveMicId(fieldId);
      rec.start();
    } catch {
      setActiveMicId(null);
      onError?.('Không thể khởi động micro. Vui lòng kiểm tra quyền truy cập thiết bị.');
    }
  };

  const btnSize = size === 'xs' ? 'h-5 w-5' : 'h-7 w-7';
  const iconSize = size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5';

  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={handleToggle}
      title={isListening ? 'Đang nghe — bấm để dừng' : title}
      aria-label={isListening ? 'Dừng ghi âm' : title}
      className={`inline-flex shrink-0 items-center justify-center rounded-md border transition-colors ${btnSize} ${
        isListening
          ? 'border-red-500 bg-red-500 text-white animate-pulse'
          : 'border-slate-300/80 dark:border-white/15 bg-white/80 dark:bg-slate-800/80 text-slate-500 dark:text-slate-300 hover:text-emerald-600 hover:border-emerald-400 dark:hover:text-emerald-300'
      }`}
    >
      {isListening ? <MicOff className={iconSize} /> : <Mic className={iconSize} />}
    </button>
  );
};

export interface MedicalFollowUpChipGroupProps {
  followUpText: string;
  disabled?: boolean;
  onApplyDay: (dayChip: string) => void;
  onToggleWarning: () => void;
}

export const MedicalFollowUpChipGroup: React.FC<MedicalFollowUpChipGroupProps> = ({
  followUpText,
  disabled = false,
  onApplyDay,
  onToggleWarning,
}) => {
  const { activeDay, hasWarning } = parseFollowUpChips(followUpText);
  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 mb-2 ${
        disabled ? 'opacity-60 pointer-events-none' : ''
      }`}
    >
      {MEDICAL_FOLLOWUP_DAY_CHIPS.map((chip) => {
        const isSelected = activeDay === chip;
        return (
          <button
            key={chip}
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onClick={() => onApplyDay(chip)}
            className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              isSelected
                ? 'bg-teal-500 border-teal-300 text-slate-950 font-semibold shadow-xs'
                : 'bg-teal-50 border-teal-400 text-teal-800 hover:bg-teal-100 dark:bg-teal-500/15 dark:border-teal-400/50 dark:text-teal-200 dark:hover:bg-teal-500/25'
            }`}
          >
            {chip}
          </button>
        );
      })}
      <span className="mx-0.5 h-4 w-px bg-teal-300/70 dark:bg-teal-500/35" aria-hidden="true" />
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        aria-pressed={hasWarning}
        onClick={onToggleWarning}
        className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
          hasWarning
            ? 'bg-teal-500 border-teal-300 text-slate-950 font-semibold shadow-xs'
            : 'bg-teal-50 border-teal-400 text-teal-800 hover:bg-teal-100 dark:bg-teal-500/15 dark:border-teal-400/50 dark:text-teal-200 dark:hover:bg-teal-500/25'
        }`}
      >
        {hasWarning ? '✓ ' : '+ '}
        {MEDICAL_FOLLOWUP_WARNING_CHIP}
      </button>
    </div>
  );
};

export interface MedicalQuickChipBarProps {
  tableTitle: string;
  tableKey: string;
  columns: string[];
  activeRowIndex: number;
  activeRouteChip?: string | null;
  activeDurationChip?: string | null;
  presets: DoctorSavedPreset[];
  showRouteChips: boolean;
  showDurationChips: boolean;
  showAdviceChips: boolean;
  onApplyRoute: (label: string) => void;
  onApplyDuration: (label: string) => void;
  onApplyAdvice: (text: string) => void;
  disabled?: boolean;
  onApplyPreset: (preset: DoctorSavedPreset) => void;
  onDeletePreset: (presetId: string) => void;
  onSavePreset: (name: string) => void;
}

export const MedicalQuickChipBar: React.FC<MedicalQuickChipBarProps> = ({
  tableTitle,
  activeRowIndex,
  activeRouteChip = null,
  activeDurationChip = null,
  presets,
  showRouteChips,
  showDurationChips,
  showAdviceChips,
  disabled = false,
  onApplyRoute,
  onApplyDuration,
  onApplyAdvice,
  onApplyPreset,
  onDeletePreset,
  onSavePreset,
}) => {
  const [savingOpen, setSavingOpen] = useState(false);
  const [presetName, setPresetName] = useState('');

  const handleConfirmSave = () => {
    const clean = presetName.normalize('NFC').trim();
    if (!clean) return;
    onSavePreset(clean);
    setPresetName('');
    setSavingOpen(false);
  };

  return (
    <div
      className={`space-y-2.5 rounded-xl border border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/25 p-3 ${
        disabled ? 'opacity-60 pointer-events-none' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-900 dark:text-emerald-200">
          <ShieldAlert className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            Nhập nhanh cho nhân viên y tế — đang áp dụng vào <strong>dòng {activeRowIndex + 1}</strong> ({tableTitle})
          </span>
        </div>
      </div>

      {/* Cách dùng — chọn đơn (radio): bấm chọn mới sẽ thay thế hoàn toàn lựa chọn cũ */}
      {showRouteChips && (
        <div className="space-y-1">
          <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            Cách dùng
          </div>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Cách dùng">
            {MEDICAL_ROUTE_CHIPS.map((chip) => {
              const isSelected = activeRouteChip === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={-1}
                  disabled={disabled}
                  onClick={() => onApplyRoute(chip)}
                  className={`rounded-md border px-2 py-1 text-[11px] transition-colors ${
                    isSelected
                      ? 'bg-teal-600 border-teal-600 text-white font-semibold shadow-xs dark:bg-teal-500 dark:border-teal-300 dark:text-slate-950'
                      : 'border-sky-300/80 dark:border-sky-500/35 bg-white dark:bg-slate-900/75 font-medium text-sky-900 dark:text-sky-200 hover:bg-sky-50 dark:hover:bg-sky-900/40'
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Số ngày — chỉ hiện khi bảng có cột khớp /số ngày/i */}
      {showDurationChips && (
        <div className="space-y-1">
          <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            Số ngày
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MEDICAL_DURATION_CHIPS.map((chip) => {
              const isSelected = activeDurationChip === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  tabIndex={-1}
                  disabled={disabled}
                  onClick={() => onApplyDuration(chip)}
                  className={`rounded-md border px-2 py-1 text-[11px] transition-colors ${
                    isSelected
                      ? 'bg-teal-600 border-teal-600 text-white font-semibold shadow-xs dark:bg-teal-500 dark:border-teal-300 dark:text-slate-950'
                      : 'border-indigo-300/80 dark:border-indigo-500/35 bg-white dark:bg-slate-900/75 font-medium text-indigo-900 dark:text-indigo-200 hover:bg-indigo-50 dark:hover:bg-indigo-900/40'
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Lời dặn chung — chỉ hiện khi biểu mẫu thật sự có trường khớp /lời dặn/i */}
      {showAdviceChips && (
        <div className="space-y-1">
          <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            Lời dặn chung
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MEDICAL_ADVICE_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                tabIndex={-1}
                disabled={disabled}
                onClick={() => onApplyAdvice(chip)}
                className="rounded-md border border-amber-300/80 dark:border-amber-500/35 bg-white dark:bg-slate-900/75 px-2 py-1 text-left text-[11px] font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-900/40 transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mẫu nhập sẵn của bác sĩ (lưu cục bộ doctor_saved_presets) */}
      <div className="space-y-1.5 border-t border-emerald-500/20 pt-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
            Mẫu nhập sẵn của bác sĩ ({presets.length})
          </div>
          {!savingOpen && (
            <button
              type="button"
              tabIndex={-1}
              disabled={disabled}
              onClick={() => setSavingOpen(true)}
              className="inline-flex items-center gap-1 rounded-md border border-emerald-600/40 bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 transition-colors"
            >
              <Plus className="h-3 w-3" />
              <span>Lưu dòng hiện tại thành mẫu riêng</span>
            </button>
          )}
        </div>

        {savingOpen && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-white dark:bg-slate-900 p-2">
            <BookmarkPlus className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleConfirmSave();
                } else if (e.key === 'Escape') {
                  setSavingOpen(false);
                }
              }}
              placeholder="Đặt tên mẫu của bạn (lưu riêng trên máy này)..."
              className="flex-1 min-w-[160px] rounded border border-slate-300 dark:border-slate-600 bg-transparent px-2 py-1 text-[11px] focus:outline-none focus:border-emerald-500"
              autoFocus
            />
            <button
              type="button"
              onClick={handleConfirmSave}
              disabled={!presetName.trim()}
              className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-45"
            >
              <Check className="h-3 w-3" />
              Lưu
            </button>
            <button
              type="button"
              onClick={() => {
                setSavingOpen(false);
                setPresetName('');
              }}
              className="inline-flex items-center justify-center rounded border border-slate-300 dark:border-slate-600 p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {presets.length === 0 ? (
          <p className="text-[11px] italic text-slate-500 dark:text-slate-400">
            Danh sách trống. Bác sĩ tự nhập nội dung dòng hiện tại rồi bấm &ldquo;+ Lưu dòng hiện tại thành mẫu riêng&rdquo; để dùng lại nhanh.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <div
                key={p.id}
                className="inline-flex items-center rounded-md border border-emerald-400/50 bg-white dark:bg-slate-900/80 overflow-hidden"
              >
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => onApplyPreset(p)}
                  title="Bấm để chèn mẫu này vào bảng"
                  className="px-2 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-900/40 transition-colors"
                >
                  {p.name}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => onDeletePreset(p.id)}
                  title="Xóa mẫu riêng này"
                  className="border-l border-emerald-200 dark:border-emerald-700/60 px-1.5 py-1 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const AGE_QUICK_MILESTONES = [
  '< 1 tuổi',
  '1',
  '5',
  '10',
  '15',
  '18',
  '20',
  '25',
  '30',
  '35',
  '40',
  '50',
  '60',
  '70',
  '80+',
] as const;

const CURRENT_REF_YEAR = 2026;
const BIRTH_YEARS = Array.from({ length: 101 }, (_, idx) => CURRENT_REF_YEAR - idx);

function parseInitialAgeFromText(raw: string): number {
  const s = (raw || '').trim();
  if (!s) return 30;
  if (s.includes('< 1') || s.includes('<1')) return 0;
  const m = s.match(/(\d{1,3})/);
  if (!m) return 30;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return 30;
  if (n > 1900 && n <= CURRENT_REF_YEAR) return Math.min(100, Math.max(0, CURRENT_REF_YEAR - n));
  return Math.min(100, Math.max(0, n));
}

export interface AgeQuickPickerPopoverProps {
  value: string;
  disabled?: boolean;
  onSelect: (formattedAge: string) => void;
}

export const AgeQuickPickerPopover: React.FC<AgeQuickPickerPopoverProps> = ({
  value,
  disabled = false,
  onSelect,
}) => {
  const [open, setOpen] = useState(false);
  const [sliderAge, setSliderAge] = useState<number>(() => parseInitialAgeFromText(value));
  const [selectedBirthYear, setSelectedBirthYear] = useState<string>('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setSliderAge(parseInitialAgeFromText(value));
    const onDocMouseDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, value]);

  const applyMilestone = (chip: string) => {
    if (chip === '< 1 tuổi') {
      setSliderAge(0);
      setSelectedBirthYear(String(CURRENT_REF_YEAR));
      onSelect('< 1 tuổi');
    } else if (chip === '80+') {
      setSliderAge(80);
      setSelectedBirthYear(String(CURRENT_REF_YEAR - 80));
      onSelect('80+ tuổi');
    } else {
      const n = Number(chip);
      setSliderAge(n);
      setSelectedBirthYear(String(CURRENT_REF_YEAR - n));
      onSelect(`${n} tuổi`);
    }
    setOpen(false);
  };

  const applyBirthYear = (yearStr: string) => {
    setSelectedBirthYear(yearStr);
    if (!yearStr) return;
    const yr = Number(yearStr);
    if (!Number.isFinite(yr)) return;
    const age = Math.max(0, CURRENT_REF_YEAR - yr);
    setSliderAge(Math.min(100, age));
    onSelect(age === 0 ? `< 1 tuổi (${yr})` : `${age} tuổi (${yr})`);
  };

  return (
    <div ref={wrapperRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 hover:border-emerald-400 hover:text-emerald-800 dark:hover:bg-slate-700 dark:hover:text-emerald-300 transition-colors disabled:opacity-50"
      >
        <CalendarClock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
        <span>Chọn tuổi</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Chọn nhanh tuổi hoặc năm sinh"
          className="absolute right-0 top-full z-30 mt-1.5 w-[290px] sm:w-[310px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-2xl ring-1 ring-slate-900/10 dark:ring-white/10 space-y-3 text-slate-900 dark:text-slate-100"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
              Chọn nhanh tuổi / năm sinh
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Mốc tuổi nhanh
            </div>
            <div className="grid grid-cols-5 gap-1">
              {AGE_QUICK_MILESTONES.map((chip) => {
                const isActive =
                  (chip === '< 1 tuổi' && value.trim().startsWith('< 1')) ||
                  (chip === '80+' && value.trim().startsWith('80+')) ||
                  value.trim() === `${chip} tuổi` ||
                  value.trim().startsWith(`${chip} tuổi (`);
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => applyMilestone(chip)}
                    className={`rounded-md border px-1 py-1 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 hover:border-emerald-400 dark:hover:bg-slate-700'
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-2.5">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Thanh kéo tuổi (0–100)
              </span>
              <span className="rounded bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {sliderAge === 0 ? '< 1 tuổi' : `${sliderAge} tuổi`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={sliderAge}
              onChange={(e) => {
                const n = Number(e.target.value);
                setSliderAge(n);
                onSelect(n === 0 ? '< 1 tuổi' : `${n} tuổi`);
              }}
              className="w-full accent-emerald-600"
            />
          </div>

          <div className="space-y-1 border-t border-slate-100 dark:border-slate-800 pt-2.5">
            <label className="block text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">
              Hoặc chọn năm sinh (tự tính theo năm {CURRENT_REF_YEAR})
            </label>
            <select
              value={selectedBirthYear}
              onChange={(e) => {
                applyBirthYear(e.target.value);
                if (e.target.value) setOpen(false);
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none tabular-nums"
            >
              <option value="">-- Chọn năm sinh ({CURRENT_REF_YEAR - 100}–{CURRENT_REF_YEAR}) --</option>
              {BIRTH_YEARS.map((yr) => (
                <option key={yr} value={String(yr)}>
                  {yr} ({CURRENT_REF_YEAR - yr === 0 ? '< 1 tuổi' : `${CURRENT_REF_YEAR - yr} tuổi`})
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
