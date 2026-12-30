export type UserRole = 'admin' | 'editor' | 'viewer';
export type UserStatus = 'active' | 'locked';
export type TemplateStatus = 'draft' | 'active' | 'archived';
export type DocumentStatus = 'draft' | 'review' | 'approved' | 'archived';
export type SourceType = 'text' | 'docx' | 'pdf' | 'txt' | 'multi';
export type SectionFillStatus = 'filled' | 'missing' | 'edited';
export type LlmProvider = 'gemini' | 'openai' | 'anthropic' | 'openai_compatible';
export type RewriteStyle = 'concise' | 'formal' | 'bullets' | 'expand';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  department?: string;
  createdAt?: unknown;
  createdBy: string;
  updatedAt?: unknown;
  updatedBy: string;
}

export interface TemplateRecord {
  id: string;
  name: string;
  description: string;
  category: string;
  status: TemplateStatus;
  version: number;
  sectionCount: number;
  createdAt?: unknown;
  createdBy: string;
  createdByName?: string;
  updatedAt?: unknown;
  updatedBy: string;
  updatedByName?: string;
}

export interface TemplateSectionRecord {
  id: string;
  title: string;
  order: number;
  promptGuide: string;
  isRequired: boolean;
  suggestedMaxLength: number;
  createdAt?: unknown;
  createdBy: string;
  updatedAt?: unknown;
  updatedBy: string;
}

export interface SectionCitation {
  sentence?: string;
  source_excerpt?: string;
  source_location?: string;
  source_label?: string;
  // Backward-compatible legacy fields
  location?: string;
  quote?: string;
}

export interface DocumentRecord {
  id: string;
  docCode?: string;
  title: string;
  templateId: string;
  templateName: string;
  status: DocumentStatus;
  sourceType: SourceType;
  sourceFileName?: string;
  sourceFiles?: string[];
  sourceExcerpt?: string;
  modelUsed?: string;
  currentVersion: number;
  filledCount: number;
  missingCount: number;
  totalSections: number;
  missingSectionTitles?: string[];
  totalTokens?: number;
  processingMs?: number;
  reviewRequestedAt?: string;
  approvedAt?: string;
  approvedByName?: string;
  createdAt?: unknown;
  createdBy: string;
  createdByName?: string;
  updatedAt?: unknown;
  updatedBy: string;
  updatedByName?: string;
}

export interface DocumentSectionRecord {
  id: string;
  order: number;
  title: string;
  content: string;
  status: SectionFillStatus;
  missingHint?: string;
  missingQuestions?: string[];
  citations?: SectionCitation[];
  isRequired?: boolean;
  suggestedMaxLength?: number;
  updatedAt?: unknown;
  updatedBy: string;
  updatedByName?: string;
}

export interface VersionSectionSnapshot {
  id: string;
  order: number;
  title: string;
  content: string;
  status: SectionFillStatus;
  missingHint?: string;
  missingQuestions?: string[];
  citations?: SectionCitation[];
}

export interface DocumentVersionRecord {
  id: string;
  versionNumber: number;
  label: string;
  changeNote: string;
  sourceAction: 'ai_autofill' | 'manual_save' | 'ai_rewrite' | 'rollback' | 'status_change';
  modelUsed?: string;
  sectionsSnapshot: VersionSectionSnapshot[];
  createdAt?: unknown;
  createdBy: string;
  createdByName?: string;
}

export interface AuditLogRecord {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  entityName?: string;
  actorId: string;
  actorEmail: string;
  actorName?: string;
  actorRole: UserRole;
  details: string;
  modelName?: string;
  processingMs?: number;
  tokenCount?: number;
  createdAt?: unknown;
}

export interface LlmConfigRecord {
  id: string;
  provider: LlmProvider;
  displayName: string;
  modelName: string;
  endpointUrl?: string;
  isEnabled: boolean;
  isDefault: boolean;
  updatedAt?: unknown;
  updatedBy: string;
}

export interface ProviderStatus {
  provider: LlmProvider;
  label: string;
  configured: boolean;
  defaultModel: string;
  models: string[];
  note: string;
}

export interface ExtractedSource {
  sourceType: SourceType;
  fileName: string;
  fileSizeBytes: number;
  totalUnits: number;
  unitLabel: string;
  charCount: number;
  text: string;
}

export interface AutofillResponse {
  modelUsed: string;
  provider: LlmProvider;
  processingMs: number;
  tokenCount: number;
  sections: Array<{
    sectionId: string;
    order: number;
    title: string;
    status: 'filled' | 'missing';
    content: string;
    missingHint: string;
    missingQuestions: string[];
    citations: SectionCitation[];
  }>;
}

export type BatchSaveMode = 'new_copy' | 'overwrite';

export interface BatchUpdateSectionInput {
  id: string;
  order: number;
  title: string;
  promptGuide: string;
  isRequired: boolean;
  suggestedMaxLength: number;
  currentContent: string;
}

export interface BatchUpdateSectionResult {
  sectionId: string;
  order: number;
  title: string;
  changed: boolean;
  needsReview: boolean;
  changeSummary: string;
  status: 'filled' | 'missing';
  content: string;
  missingHint: string;
  missingQuestions: string[];
  citations: SectionCitation[];
}

export interface BatchUpdateResponse {
  modelUsed: string;
  provider: LlmProvider;
  processingMs: number;
  tokenCount: number;
  documentSummary: string;
  sections: BatchUpdateSectionResult[];
}

