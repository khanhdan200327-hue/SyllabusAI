import type { StandardFormTemplate } from './standardTemplates35.ts';
import {
  createInitialFormValues,
  STANDARD_DOMAIN_SHORT_LABELS,
  STANDARD_DOMAINS_11,
} from './standardTemplates35.ts';
import {
  getStandardTemplateBadgeCode,
  STANDARD_TEMPLATES_135,
} from './standardTemplates135.ts';
import { ADDON_TEMPLATES_200 } from './addonTemplates200.ts';
import {
  BM_GV_TEMPLATES_10,
  EDUCATION_LEVEL_TAGS,
  GV_MULTILEVEL_TEMPLATES_100,
  type EducationLevelTag,
} from './educationTemplates110.ts';
import {
  isStudentTemplate,
  STUDENT_CATEGORY_KEY,
  STUDENT_TEMPLATE_IDS,
  STUDENT_TEMPLATES_2,
} from './studentTemplates2.ts';
import {
  CERTIFICATE_CATEGORY_KEY,
  CERTIFICATE_DISCLAIMER,
  CERTIFICATE_TEMPLATE_IDS,
  CERTIFICATE_TEMPLATES_2,
  isCertificateTemplate,
} from './certificateTemplates2.ts';

export type { EducationLevelTag };
export {
  CERTIFICATE_CATEGORY_KEY,
  CERTIFICATE_DISCLAIMER,
  CERTIFICATE_TEMPLATE_IDS,
  CERTIFICATE_TEMPLATES_2,
  createInitialFormValues,
  EDUCATION_LEVEL_TAGS,
  getStandardTemplateBadgeCode,
  isCertificateTemplate,
  isStudentTemplate,
  STANDARD_DOMAIN_SHORT_LABELS,
  STANDARD_DOMAINS_11,
  STUDENT_CATEGORY_KEY,
  STUDENT_TEMPLATE_IDS,
  STUDENT_TEMPLATES_2,
};

export const EDU_DOMAIN_ID = STANDARD_DOMAINS_11[2];

/** Display-ordered domain list with Giáo dục - Đào tạo prioritized right after #Tất cả. */
export const PRIORITIZED_STANDARD_DOMAINS: readonly string[] = [
  EDU_DOMAIN_ID,
  ...STANDARD_DOMAINS_11.filter((d) => d !== EDU_DOMAIN_ID),
];

function normSig(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Exact structural key used inside per-domain deduplication:
 * [hasNationalHeader ? 1 : 0, layoutKind, normalize(fieldLabels.join("|")), normalize(tableColumns.join("|")), signers.length].join("::")
 */
export function computeFormStructKey(tpl: StandardFormTemplate): string {
  const layoutKind = tpl.specialLayout || 'standard';
  const fieldLabels = (tpl.fields || []).map((f) => f.label).join('|');
  const tableColumns = (tpl.tables || []).flatMap((t) => t.columns).join('|');
  return [
    tpl.hasNationalHeader ? 1 : 0,
    layoutKind,
    normSig(fieldLabels),
    normSig(tableColumns),
    (tpl.signers || []).length,
  ].join('::');
}

/** Backward-compatible alias for any callers importing computeFormSignature */
export const computeFormSignature = computeFormStructKey;

function getRepresentativePriority(tpl: StandardFormTemplate): number {
  const code = tpl.code || '';
  const totalCols = tpl.tables.reduce((acc, t) => acc + t.columns.length, 0);
  const sectionCount = (tpl.sections || []).length;
  const fieldCount = tpl.fields.length;
  const cbCount = tpl.checkboxes.length;
  const tableCount = tpl.tables.length;

  let bonus = 0;
  // Prioritize special student/certificate layouts, BM-GV-01..10, and GV-001..100
  if (/^(GXN-SV-|DHT-SV-|CC-NN-)/i.test(code)) bonus += 240;
  else if (/^BM-GV-/i.test(code)) bonus += 120;
  else if (/^GV-/i.test(code)) bonus += 80;
  else if (
    tpl.id.startsWith('std-') &&
    !tpl.id.startsWith('std-addon-') &&
    !tpl.id.startsWith('std-sup-')
  ) {
    bonus += 30;
  }

  return (
    bonus +
    tableCount * 10 +
    totalCols * 4 +
    sectionCount * 3 +
    cbCount * 2 +
    fieldCount +
    Math.min(12, Math.floor(tpl.title.length / 8))
  );
}

/**
 * Per-domain deduplication: groups templates strictly by `domain` (never merges across
 * two different domains), deduplicates identical `structKey` entries within each domain,
 * merges duplicate titles into `aliases`, and reports `removedCountByDomain`.
 */
export function deduplicateByDomain(rawTemplates: StandardFormTemplate[]): {
  unified: StandardFormTemplate[];
  rawCount: number;
  mergedCount: number;
  removedCountByDomain: Record<string, number>;
} {
  const byDomain = new Map<string, StandardFormTemplate[]>();
  for (const tpl of rawTemplates) {
    const bucket = byDomain.get(tpl.domain);
    if (bucket) bucket.push(tpl);
    else byDomain.set(tpl.domain, [tpl]);
  }

  const unified: StandardFormTemplate[] = [];
  const removedCountByDomain: Record<string, number> = {};
  let mergedCount = 0;

  for (const [domain, domainTemplates] of byDomain.entries()) {
    const structGroups = new Map<string, StandardFormTemplate[]>();
    for (const tpl of domainTemplates) {
      const sk = computeFormStructKey(tpl);
      const bucket = structGroups.get(sk);
      if (bucket) bucket.push(tpl);
      else structGroups.set(sk, [tpl]);
    }

    let domainRemoved = 0;
    for (const bucket of structGroups.values()) {
      if (bucket.length === 1) {
        const single = bucket[0];
        unified.push({
          ...single,
          aliases: single.aliases ? Array.from(new Set(single.aliases)) : [],
        });
        continue;
      }

      const sorted = [...bucket].sort(
        (a, b) => getRepresentativePriority(b) - getRepresentativePriority(a)
      );
      const rep = sorted[0];
      const repNormTitle = normSig(rep.title);
      const aliasSet = new Set<string>(rep.aliases || []);
      const keywordSet = new Set<string>(rep.keywords || []);
      let educationLevel = rep.educationLevel;

      for (let i = 1; i < sorted.length; i += 1) {
        const dup = sorted[i];
        domainRemoved += 1;
        mergedCount += 1;

        if (normSig(dup.title) !== repNormTitle && dup.title.trim()) {
          aliasSet.add(dup.title.trim());
        }
        for (const a of dup.aliases || []) {
          if (normSig(a) !== repNormTitle && a.trim()) {
            aliasSet.add(a.trim());
          }
        }
        if (dup.code && dup.code !== rep.code) {
          keywordSet.add(dup.code.toLowerCase());
        }
        for (const kw of dup.keywords || []) {
          keywordSet.add(kw);
        }
        if (!educationLevel && dup.educationLevel) {
          educationLevel = dup.educationLevel;
        }
      }

      unified.push({
        ...rep,
        aliases: Array.from(aliasSet),
        keywords: Array.from(keywordSet),
        ...(educationLevel ? { educationLevel } : {}),
      });
    }

    if (domainRemoved > 0) {
      removedCountByDomain[domain] = domainRemoved;
    }
  }

  return {
    unified,
    rawCount: rawTemplates.length,
    mergedCount,
    removedCountByDomain,
  };
}

const RAW_COMBINED_POOL: StandardFormTemplate[] = [
  ...STUDENT_TEMPLATES_2,
  ...CERTIFICATE_TEMPLATES_2,
  ...STANDARD_TEMPLATES_135,
  ...ADDON_TEMPLATES_200,
  ...BM_GV_TEMPLATES_10,
  ...GV_MULTILEVEL_TEMPLATES_100,
];

const DEDUP_RESULT = deduplicateByDomain(RAW_COMBINED_POOL);

export const UNIFIED_TEMPLATES: StandardFormTemplate[] = [...DEDUP_RESULT.unified].sort((a, b) => {
  const rank = (t: StandardFormTemplate) => {
    if (t.specialLayout === 'student-confirm' || t.specialLayout === 'defer-exam') return 0;
    if (t.specialLayout === 'score-boxes' || t.specialLayout === 'score-bar-chart') return 1;
    if (t.domain === EDU_DOMAIN_ID) return 2;
    return 3;
  };
  return rank(a) - rank(b);
});
export const UNIFIED_RAW_TOTAL_COUNT: number = DEDUP_RESULT.rawCount;
export const UNIFIED_DEDUP_MERGED_COUNT: number = DEDUP_RESULT.mergedCount;
export const UNIFIED_REMOVED_BY_DOMAIN: Record<string, number> =
  DEDUP_RESULT.removedCountByDomain;

export function getUnifiedTemplateById(id: string): StandardFormTemplate | undefined {
  return UNIFIED_TEMPLATES.find((t) => t.id === id);
}

/**
 * Accent-insensitive unified filter supporting domain, student category, certificate category,
 * education sub-level, code, title, merged aliases, field labels, and table column names.
 */
export function filterUnifiedTemplates(
  templates: StandardFormTemplate[],
  opts: { domain?: string; educationLevel?: string; keyword?: string }
): StandardFormTemplate[] {
  const dom = opts.domain && opts.domain !== 'ALL' ? opts.domain : '';
  const eduLvl =
    opts.educationLevel && opts.educationLevel !== 'ALL' ? opts.educationLevel : '';
  const kw = normSig(opts.keyword || '');

  return templates.filter((tpl) => {
    if (dom === STUDENT_CATEGORY_KEY) {
      if (!isStudentTemplate(tpl)) return false;
    } else if (dom === CERTIFICATE_CATEGORY_KEY) {
      if (!isCertificateTemplate(tpl)) return false;
    } else if (dom && tpl.domain !== dom) {
      return false;
    }
    if (eduLvl && dom === EDU_DOMAIN_ID) {
      if ((tpl.educationLevel || '') !== eduLvl) return false;
    }
    if (!kw) return true;

    const displayNum = tpl.code || String(tpl.number).padStart(2, '0');
    const hay = normSig(
      [
        tpl.code || '',
        `#${displayNum}`,
        displayNum,
        tpl.title,
        tpl.subtitle || '',
        tpl.domain,
        tpl.domainTag,
        `#${tpl.domainTag}`,
        isCertificateTemplate(tpl) ? 'chung chi #chung chi' : '',
        isStudentTemplate(tpl) ? 'sinh vien danh cho sinh vien' : '',
        tpl.educationLevel || '',
        tpl.educationLevel ? `#${tpl.educationLevel}` : '',
        tpl.description,
        tpl.keywords.join(' '),
        (tpl.aliases || []).join(' '),
        tpl.fields.map((f) => f.label).join(' '),
        tpl.tables.map((t) => `${t.title || ''} ${t.columns.join(' ')}`).join(' '),
      ].join(' ')
    );
    const words = kw.split(/\s+/).filter(Boolean);
    return words.every((w) => hay.includes(w));
  });
}

/**
 * When a user searches by an alias of a deduplicated template, return that matched alias
 * so the editor can pre-fill the requested title automatically.
 */
export function matchRequestedAliasTitle(
  tpl: StandardFormTemplate,
  searchQuery: string
): string | undefined {
  const kw = normSig(searchQuery || '');
  if (!kw || !tpl.aliases || tpl.aliases.length === 0) return undefined;
  const titleNorm = normSig(tpl.title);
  if (titleNorm.includes(kw)) return undefined;
  const words = kw.split(/\s+/).filter(Boolean);
  const found = tpl.aliases.find((alias) => {
    const aNorm = normSig(alias);
    return words.every((w) => aNorm.includes(w));
  });
  return found ? found.toUpperCase() : undefined;
}
