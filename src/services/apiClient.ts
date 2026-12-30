import { getAuthHeaders } from '../lib/firebase.ts';
import type {
  AutofillResponse,
  BatchUpdateResponse,
  BatchUpdateSectionInput,
  ExtractedSource,
  LlmProvider,
  ProviderStatus,
  RewriteStyle,
  SectionCitation,
} from '../types.ts';

async function parseErrorResponse(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error || `Yêu cầu thất bại (HTTP ${res.status}).`;
  } catch {
    return `Yêu cầu thất bại (HTTP ${res.status}).`;
  }
}

export async function fetchLlmProviderStatus(): Promise<{
  providers: ProviderStatus[];
  maxUploadMb: number;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/llm/status', { headers });
  if (!res.ok) throw new Error(await parseErrorResponse(res));
  return (await res.json()) as { providers: ProviderStatus[]; maxUploadMb: number };
}

export async function extractUploadedFile(file: File): Promise<ExtractedSource> {
  const headers = await getAuthHeaders();
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch('/api/files/extract', {
    method: 'POST',
    headers,
    body: formData,
  });
  if (!res.ok) throw new Error(await parseErrorResponse(res));
  return (await res.json()) as ExtractedSource;
}

export async function requestAutofill(payload: {
  provider: LlmProvider;
  model: string;
  templateName: string;
  sections: Array<{
    id: string;
    order: number;
    title: string;
    promptGuide: string;
    isRequired: boolean;
    suggestedMaxLength: number;
  }>;
  sourceText: string;
}): Promise<AutofillResponse> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/documents/autofill', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseErrorResponse(res));
  return (await res.json()) as AutofillResponse;
}

export async function requestBatchCycleUpdate(payload: {
  provider: LlmProvider;
  model: string;
  documentTitle: string;
  templateName: string;
  isTemplateOnly: boolean;
  oldCycle: string;
  newCycle: string;
  sections: BatchUpdateSectionInput[];
  sourceText: string;
}): Promise<BatchUpdateResponse> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/documents/batch-cycle-update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseErrorResponse(res));
  return (await res.json()) as BatchUpdateResponse;
}

export async function requestRewriteSection(payload: {
  provider: LlmProvider;
  model: string;
  sectionTitle: string;
  currentContent: string;
  style: RewriteStyle;
  sourceExcerpt: string;
}): Promise<{
  content: string;
  modelUsed: string;
  processingMs: number;
  tokenCount: number;
}> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/documents/rewrite-section', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseErrorResponse(res));
  return (await res.json()) as {
    content: string;
    modelUsed: string;
    processingMs: number;
    tokenCount: number;
  };
}

export async function downloadDocumentExport(
  format: 'docx' | 'pdf',
  payload: {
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
): Promise<void> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`/api/documents/export/${format}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseErrorResponse(res));

  const blob = await res.blob();
  const cd = res.headers.get('Content-Disposition') || '';
  const match = cd.match(/filename="([^"]+)"/);
  const filename = match?.[1] || `DocuFlow_DeCuong.${format}`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export interface ParsedTemplateResponse {
  name: string;
  category: string;
  description: string;
  sourceFileName: string;
  sourceUnits: number;
  unitLabel: string;
  modelUsed: string;
  processingMs: number;
  tokenCount: number;
  sections: Array<{
    order: number;
    title: string;
    promptGuide: string;
    isRequired: boolean;
    suggestedMaxLength: number;
  }>;
}

export async function parseTemplateFromFile(file: File): Promise<ParsedTemplateResponse> {
  const headers = await getAuthHeaders();
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch('/api/templates/parse-from-file', {
    method: 'POST',
    headers,
    body: formData,
  });
  if (!res.ok) throw new Error(await parseErrorResponse(res));
  return (await res.json()) as ParsedTemplateResponse;
}

export interface SupportChatMessagePayload {
  role: 'user' | 'assistant';
  content: string;
}

export async function sendSupportChatMessage(payload: {
  message: string;
  history: SupportChatMessagePayload[];
  currentTab?: string;
}): Promise<{ reply: string; modelUsed: string }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/support/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseErrorResponse(res));
  return (await res.json()) as { reply: string; modelUsed: string };
}

export interface ExtractedCoverApiResponse {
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

export async function extractCoverFromUploadedFile(
  file: File
): Promise<ExtractedCoverApiResponse> {
  const headers = await getAuthHeaders();
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch('/api/files/extract-cover', {
    method: 'POST',
    headers,
    body: formData,
  });
  if (!res.ok) throw new Error(await parseErrorResponse(res));
  return (await res.json()) as ExtractedCoverApiResponse;
}

export interface DraftAssistantSourceLink {
  url: string;
  title: string;
}

export interface DraftAssistantReplacement {
  oldValue: string;
  newValue: string;
  scope?: 'all' | 'selected';
}

export interface DraftAssistantAutoFill {
  insertText?: string;
  oldCycle?: string;
  newCycle?: string;
  cycleOld?: string;
  cycleNew?: string;
  title?: string;
  suggestedTitle?: string;
  sections?: Record<string, string>;
  sectionUpdates?: Record<string, string>;
  replacements?: DraftAssistantReplacement[];
  fieldUpdates?: Array<{
    oldValue: string;
    newValue: string;
    scope?: 'all' | 'selected';
  }>;
  autoRunUpdate?: boolean;
}

export interface DraftAssistantResponse {
  reply: string;
  modelUsed: string;
  usedSearchGrounding: boolean;
  sources: DraftAssistantSourceLink[];
  autoFill: DraftAssistantAutoFill | null;
}

export type DraftAssistantLanguageCode =
  | 'vi-VN'
  | 'en-US'
  | 'en-GB'
  | 'ja-JP'
  | 'ko-KR'
  | 'zh-CN'
  | 'fr-FR';

function createLinkedAbortController(
  externalSignal: AbortSignal | undefined,
  timeoutMs: number
): { controller: AbortController; cleanup: () => void; didTimeout: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;
  const onExternalAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  return {
    controller,
    didTimeout: () => timedOut,
    cleanup: () => {
      window.clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}

export async function sendDraftAssistantMessage(
  payload: {
    message: string;
    history: SupportChatMessagePayload[];
    contextSummary?: string;
    useSearchGrounding?: boolean;
    model?: string;
    fromVoice?: boolean;
    language?: DraftAssistantLanguageCode;
  },
  timeoutMs = 25000,
  signal?: AbortSignal
): Promise<DraftAssistantResponse> {
  const authHeaders = await getAuthHeaders();
  const { controller, cleanup, didTimeout } = createLinkedAbortController(signal, timeoutMs);
  try {
    const res = await fetch('/api/assistant/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      const msg = await parseErrorResponse(res);
      throw new Error(`HTTP ${res.status} / ${msg}`);
    }
    return (await res.json()) as DraftAssistantResponse;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (didTimeout()) {
        throw new Error(`Quá ${Math.round(timeoutMs / 1000)} giây chờ phản hồi từ AI.`);
      }
      throw err;
    }
    throw err;
  } finally {
    cleanup();
  }
}

export interface DraftAssistantTtsResponse {
  audioBase64: string;
  mimeType: string;
  sampleRate: number;
  isWav: boolean;
  modelUsed: string;
}

export async function synthesizeDraftAssistantSpeech(
  payload: {
    text: string;
    language: DraftAssistantLanguageCode;
  },
  timeoutMs = 11000,
  signal?: AbortSignal
): Promise<Blob> {
  const authHeaders = await getAuthHeaders();
  const { controller, cleanup, didTimeout } = createLinkedAbortController(signal, timeoutMs);
  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ text: payload.text, lang: payload.language }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const msg = await parseErrorResponse(res);
      throw new Error(`HTTP ${res.status} / ${msg}`);
    }
    return await res.blob();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (didTimeout()) {
        throw new Error(`Timeout ${Math.round(timeoutMs / 1000)}s / TTS không phản hồi kịp`);
      }
      throw err;
    }
    throw err;
  } finally {
    cleanup();
  }
}

