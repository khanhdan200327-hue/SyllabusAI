import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import type { LlmProvider, ProviderStatus, RewriteStyle } from '../../src/types.ts';
import {
  AUTOFILL_JSON_SCHEMA,
  BATCH_CYCLE_UPDATE_JSON_SCHEMA,
  BATCH_CYCLE_UPDATE_SYSTEM_PROMPT,
  DOCUFLOW_SYSTEM_PROMPT,
  REWRITE_JSON_SCHEMA,
  TEMPLATE_PARSE_JSON_SCHEMA,
  TEMPLATE_PARSE_SYSTEM_PROMPT,
  buildAutofillUserPrompt,
  buildBatchCycleUpdatePrompt,
  buildRewritePrompt,
  buildTemplateParsePrompt,
  type BatchUpdateSectionPromptInput,
  type TemplateSectionInput,
} from '../services/promptBuilder.ts';

const CitationSchema = z.object({
  sentence: z.string().max(500).optional().default(''),
  source_excerpt: z.string().max(500).optional().default(''),
  source_location: z.string().max(120).optional().default(''),
  source_label: z.string().max(200).optional().default(''),
  location: z.string().max(120).optional(),
  quote: z.string().max(400).optional(),
});

const AutofillOutputSchema = z.object({
  sections: z.array(
    z.object({
      sectionId: z.string().min(1),
      order: z.number().int(),
      title: z.string().min(1),
      status: z.enum(['filled', 'missing']),
      content: z.string().min(1),
      missingHint: z.string().optional().default(''),
      missingQuestions: z.array(z.string().max(400)).max(10).optional().default([]),
      citations: z.array(CitationSchema).max(12).optional().default([]),
    })
  ),
});

const RewriteOutputSchema = z.object({
  content: z.string().min(1),
});

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Chưa cấu hình khóa dịch vụ Gemini trên máy chủ (GEMINI_API_KEY). Vui lòng kiểm tra mục Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

let cachedAudioAi: GoogleGenAI | null = null;
let cachedAudioAiKey = '';

function getGeminiAudioClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Chưa cấu hình khóa dịch vụ Gemini trên máy chủ (GEMINI_API_KEY). Vui lòng kiểm tra mục Settings > Secrets.'
    );
  }
  if (!cachedAudioAi || cachedAudioAiKey !== apiKey) {
    // TTS yêu cầu v1beta (SDK >= 3.0 mặc định dùng v1)
    cachedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedAudioAiKey = apiKey;
  }
  return cachedAudioAi;
}

function validateAllowedEndpoint(urlStr: string): string {
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    throw new Error('Địa chỉ endpoint LLM không hợp lệ.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Endpoint LLM tương thích OpenAI bắt buộc sử dụng giao thức HTTPS.');
  }
  const hostname = parsed.hostname.toLowerCase();
  const blockedPatterns = [
    /^localhost$/,
    /^127\./,
    /^10\./,
    /^172\.(1[6-9]|2\d|3[01])\./,
    /^192\.168\./,
    /^169\.254\./,
    /^0\./,
    /^::1$/,
  ];
  if (blockedPatterns.some((re) => re.test(hostname))) {
    throw new Error('Địa chỉ endpoint không được trỏ về mạng nội bộ.');
  }
  const allowlistRaw = (process.env.CUSTOM_LLM_ALLOWLIST_HOSTS || '').trim();
  if (allowlistRaw) {
    const allowlist = allowlistRaw
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);
    if (!allowlist.includes(hostname)) {
      throw new Error('Tên miền endpoint chưa nằm trong danh sách cho phép trên máy chủ.');
    }
  }
  return parsed.toString().replace(/\/+$/, '');
}

export function getProviderStatuses(): ProviderStatus[] {
  const openaiModel = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
  const anthropicModel = process.env.ANTHROPIC_MODEL?.trim() || 'claude-3-5-sonnet-latest';
  const customModel = process.env.CUSTOM_LLM_MODEL?.trim() || 'custom-model';

  const openaiModels = Array.from(new Set([openaiModel, 'gpt-4o-mini', 'gpt-4o']));
  const anthropicModels = Array.from(
    new Set([anthropicModel, 'claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'])
  );

  return [
    {
      provider: 'gemini',
      label: 'Google Gemini',
      configured: Boolean(process.env.GEMINI_API_KEY),
      defaultModel: 'gemini-3.5-flash-lite',
      models: ['gemini-3.5-flash-lite', 'gemini-helium'],
      note: process.env.GEMINI_API_KEY
        ? 'Đã sẵn sàng thông qua biến môi trường GEMINI_API_KEY trên máy chủ.'
        : 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.',
    },
    {
      provider: 'openai',
      label: 'OpenAI',
      configured: Boolean(process.env.OPENAI_API_KEY),
      defaultModel: openaiModel,
      models: openaiModels,
      note: process.env.OPENAI_API_KEY
        ? 'Đã cấu hình OPENAI_API_KEY trên máy chủ.'
        : 'Thêm OPENAI_API_KEY (và tùy chọn OPENAI_MODEL) trong Settings > Secrets.',
    },
    {
      provider: 'anthropic',
      label: 'Anthropic Claude',
      configured: Boolean(process.env.ANTHROPIC_API_KEY),
      defaultModel: anthropicModel,
      models: anthropicModels,
      note: process.env.ANTHROPIC_API_KEY
        ? 'Đã cấu hình ANTHROPIC_API_KEY trên máy chủ.'
        : 'Thêm ANTHROPIC_API_KEY (và tùy chọn ANTHROPIC_MODEL) trong Settings > Secrets.',
    },
    {
      provider: 'openai_compatible',
      label: 'OpenAI-Compatible',
      configured: Boolean(process.env.CUSTOM_LLM_API_KEY && process.env.CUSTOM_LLM_BASE_URL),
      defaultModel: customModel,
      models: [customModel],
      note:
        process.env.CUSTOM_LLM_API_KEY && process.env.CUSTOM_LLM_BASE_URL
          ? 'Đã cấu hình CUSTOM_LLM_BASE_URL và CUSTOM_LLM_API_KEY trên máy chủ.'
          : 'Thêm CUSTOM_LLM_API_KEY, CUSTOM_LLM_BASE_URL (và tùy chọn CUSTOM_LLM_MODEL, CUSTOM_LLM_ALLOWLIST_HOSTS) trong Settings > Secrets.',
    },
  ];
}

interface RawLlmJsonResult {
  jsonText: string;
  tokenCount: number;
  modelUsed: string;
}

async function callGeminiJson(params: {
  model: string;
  systemInstruction: string;
  userPrompt: string;
  schema: Record<string, unknown>;
}): Promise<RawLlmJsonResult> {
  const ai = createGeminiClient();
  const primaryModel =
    params.model === 'gemini-helium' ? 'gemini-helium' : 'gemini-3.5-flash-lite';
  const candidateModels =
    primaryModel === 'gemini-3.5-flash-lite'
      ? ['gemini-3.5-flash-lite', 'gemini-helium']
      : ['gemini-helium', 'gemini-3.5-flash-lite'];

  let lastError: unknown = null;
  for (const safeModel of candidateModels) {
    try {
      const interaction = await ai.interactions.create({
        model: safeModel,
        system_instruction: params.systemInstruction,
        input: params.userPrompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: params.schema,
        },
        store: false,
      });

      const text = (interaction.output_text || '').trim();
      if (!text) {
        lastError = new Error('Mô hình Gemini không trả về nội dung JSON hợp lệ.');
        continue;
      }

      const usage = (interaction as unknown as { usage?: { total_tokens?: number } }).usage;
      const approxTokens =
        usage?.total_tokens ?? Math.round((params.userPrompt.length + text.length) / 3.5);

      return {
        jsonText: text,
        tokenCount: approxTokens,
        modelUsed: safeModel,
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Mô hình Gemini không trả về nội dung JSON hợp lệ.');
}

async function callOpenAiCompatibleJson(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
}): Promise<RawLlmJsonResult> {
  const safeBase = validateAllowedEndpoint(params.baseUrl);
  const res = await fetch(`${safeBase}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Nhà cung cấp LLM trả về lỗi HTTP ${res.status}.`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { total_tokens?: number };
  };
  const content = data.choices?.[0]?.message?.content?.trim() || '';
  if (!content) {
    throw new Error('Mô hình LLM không trả về nội dung hợp lệ.');
  }

  return {
    jsonText: content,
    tokenCount: data.usage?.total_tokens ?? Math.round((params.userPrompt.length + content.length) / 3.5),
    modelUsed: params.model,
  };
}

async function callAnthropicJson(params: {
  model: string;
  systemInstruction: string;
  userPrompt: string;
}): Promise<RawLlmJsonResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('Chưa cấu hình ANTHROPIC_API_KEY trên máy chủ.');
  }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: params.model || 'claude-3-5-sonnet-latest',
      max_tokens: 4096,
      system: params.systemInstruction,
      messages: [{ role: 'user', content: params.userPrompt }],
    }),
  });

  if (!res.ok) {
    throw new Error(`Anthropic API trả về lỗi HTTP ${res.status}.`);
  }

  const data = (await res.json()) as {
    content?: Array<{ type?: string; text?: string }>;
    usage?: { input_tokens?: number; output_tokens?: number };
  };
  const rawText = data.content?.find((c) => c.type === 'text')?.text?.trim() || '';
  const match = rawText.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error('Anthropic Claude không trả về cấu trúc JSON hợp lệ.');
  }

  return {
    jsonText: match[0],
    tokenCount: (data.usage?.input_tokens ?? 0) + (data.usage?.output_tokens ?? 0),
    modelUsed: params.model || 'claude-3-5-sonnet-latest',
  };
}

async function dispatchJsonCall(params: {
  provider: LlmProvider;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  schema: Record<string, unknown>;
}): Promise<RawLlmJsonResult> {
  if (params.provider === 'gemini') {
    return callGeminiJson(params);
  }
  if (params.provider === 'openai') {
    const key = process.env.OPENAI_API_KEY;
    if (!key) {
      throw new Error('Chưa cấu hình OPENAI_API_KEY trên máy chủ. Hãy chuyển sang Google Gemini hoặc thiết lập khóa môi trường.');
    }
    return callOpenAiCompatibleJson({
      baseUrl: 'https://api.openai.com/v1',
      apiKey: key,
      model: params.model || process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
      systemInstruction: params.systemInstruction,
      userPrompt: params.userPrompt,
    });
  }
  if (params.provider === 'anthropic') {
    return callAnthropicJson({
      ...params,
      model: params.model || process.env.ANTHROPIC_MODEL?.trim() || 'claude-3-5-sonnet-latest',
    });
  }
  if (params.provider === 'openai_compatible') {
    const baseUrl = process.env.CUSTOM_LLM_BASE_URL;
    const key = process.env.CUSTOM_LLM_API_KEY;
    if (!baseUrl || !key) {
      throw new Error('Chưa cấu hình CUSTOM_LLM_BASE_URL hoặc CUSTOM_LLM_API_KEY trên máy chủ.');
    }
    return callOpenAiCompatibleJson({
      baseUrl,
      apiKey: key,
      model: params.model || process.env.CUSTOM_LLM_MODEL?.trim() || 'custom-model',
      systemInstruction: params.systemInstruction,
      userPrompt: params.userPrompt,
    });
  }
  throw new Error('Nhà cung cấp LLM không được hỗ trợ.');
}

function parseJsonSafely(text: string): unknown {
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(cleaned);
}

export async function runAutofillAdapter(params: {
  provider: LlmProvider;
  model: string;
  templateName: string;
  sections: TemplateSectionInput[];
  sourceText: string;
}) {
  const startedAt = Date.now();
  const userPrompt = buildAutofillUserPrompt(params.templateName, params.sections, params.sourceText);

  const rawResult = await dispatchJsonCall({
    provider: params.provider,
    model: params.model,
    systemInstruction: DOCUFLOW_SYSTEM_PROMPT,
    userPrompt,
    schema: AUTOFILL_JSON_SCHEMA,
  });

  const parsedJson = parseJsonSafely(rawResult.jsonText);
  const validated = AutofillOutputSchema.parse(parsedJson);

  // Align strictly with template section IDs & order (never allow hallucinated extra sections)
  const byId = new Map(validated.sections.map((s) => [s.sectionId, s]));
  const alignedSections = [...params.sections]
    .sort((a, b) => a.order - b.order)
    .map((tmplSec) => {
      const matched = byId.get(tmplSec.id);
      if (!matched) {
        return {
          sectionId: tmplSec.id,
          order: tmplSec.order,
          title: tmplSec.title,
          status: 'missing' as const,
          content: `[Cần bổ sung thông tin] Nguồn tài liệu chưa đề cập đến nội dung cho mục "${tmplSec.title}".`,
          missingHint: `Vui lòng cung cấp dữ liệu cụ thể cho mục ${tmplSec.title}.`,
          missingQuestions: [`Đề nghị phòng ban phụ trách cung cấp thông tin chi tiết cho mục "${tmplSec.title}"?`],
          citations: [],
        };
      }
      const isMissing =
        matched.status === 'missing' ||
        matched.content.trim().startsWith('[Cần bổ sung thông tin]');
      const normalizedCitations = (matched.citations || [])
        .slice(0, 6)
        .map((c) => ({
          sentence: (c.sentence || '').trim(),
          source_excerpt: (c.source_excerpt || c.quote || '').trim(),
          source_location: (c.source_location || c.location || 'Nguồn').trim(),
          source_label: (c.source_label || 'Văn bản dán tay').trim(),
        }))
        .filter((c) => c.source_excerpt.length > 0);
      return {
        sectionId: tmplSec.id,
        order: tmplSec.order,
        title: tmplSec.title,
        status: isMissing ? ('missing' as const) : ('filled' as const),
        content: matched.content.trim(),
        missingHint: isMissing ? matched.missingHint || '' : '',
        missingQuestions: isMissing ? (matched.missingQuestions || []).slice(0, 6) : [],
        citations: normalizedCitations,
      };
    });

  return {
    modelUsed: rawResult.modelUsed,
    provider: params.provider,
    processingMs: Date.now() - startedAt,
    tokenCount: rawResult.tokenCount,
    sections: alignedSections,
  };
}

export async function runRewriteAdapter(params: {
  provider: LlmProvider;
  model: string;
  sectionTitle: string;
  currentContent: string;
  style: RewriteStyle;
  sourceExcerpt: string;
}) {
  const startedAt = Date.now();
  const userPrompt = buildRewritePrompt({
    sectionTitle: params.sectionTitle,
    currentContent: params.currentContent,
    style: params.style,
    sourceExcerpt: params.sourceExcerpt,
  });

  const rawResult = await dispatchJsonCall({
    provider: params.provider,
    model: params.model,
    systemInstruction: DOCUFLOW_SYSTEM_PROMPT,
    userPrompt,
    schema: REWRITE_JSON_SCHEMA,
  });

  const parsedJson = parseJsonSafely(rawResult.jsonText);
  const validated = RewriteOutputSchema.parse(parsedJson);

  return {
    content: validated.content.trim(),
    modelUsed: rawResult.modelUsed,
    processingMs: Date.now() - startedAt,
    tokenCount: rawResult.tokenCount,
  };
}

const TemplateParseOutputSchema = z.object({
  name: z.string().min(2).max(160),
  category: z.string().min(1).max(80).default('Biểu mẫu khách hàng'),
  description: z.string().max(1000).default('Biểu mẫu nhập từ tệp Word/PDF.'),
  sections: z
    .array(
      z.object({
        order: z.number().int().min(1).max(50),
        title: z.string().min(2).max(160),
        promptGuide: z.string().max(1500),
        isRequired: z.boolean().default(true),
        suggestedMaxLength: z.number().int().min(100).max(5000).default(700),
      })
    )
    .min(1)
    .max(30),
});

export async function runParseTemplateAdapter(params: {
  provider: LlmProvider;
  model: string;
  fileName: string;
  extractedText: string;
}) {
  const startedAt = Date.now();
  const userPrompt = buildTemplateParsePrompt(params.fileName, params.extractedText);

  const rawResult = await dispatchJsonCall({
    provider: params.provider,
    model: params.model,
    systemInstruction: TEMPLATE_PARSE_SYSTEM_PROMPT,
    userPrompt,
    schema: TEMPLATE_PARSE_JSON_SCHEMA,
  });

  const parsedJson = parseJsonSafely(rawResult.jsonText);
  const validated = TemplateParseOutputSchema.parse(parsedJson);

  return {
    name: validated.name.trim(),
    category: validated.category.trim() || 'Biểu mẫu khách hàng',
    description: validated.description.trim() || 'Biểu mẫu được trích xuất từ tệp tải lên.',
    sections: [...validated.sections]
      .sort((a, b) => a.order - b.order)
      .map((s, idx) => ({
        order: idx + 1,
        title: s.title.trim(),
        promptGuide: s.promptGuide.trim() || `Trích xuất nội dung phù hợp cho mục "${s.title.trim()}".`,
        isRequired: Boolean(s.isRequired),
        suggestedMaxLength: Math.min(5000, Math.max(100, Math.round(s.suggestedMaxLength || 700))),
      })),
    modelUsed: rawResult.modelUsed,
    processingMs: Date.now() - startedAt,
    tokenCount: rawResult.tokenCount,
  };
}

const BatchUpdateOutputSchema = z.object({
  documentSummary: z.string().max(1000).default('Đã hoàn tất rà soát cập nhật chu kỳ mới.'),
  sections: z
    .array(
      z.object({
        sectionId: z.string().min(1),
        order: z.number().int().min(1).max(50),
        title: z.string().min(1).max(160),
        changed: z.boolean().default(false),
        needsReview: z.boolean().default(false),
        changeSummary: z.string().max(600).default(''),
        status: z.enum(['filled', 'missing']).default('filled'),
        content: z.string().max(20000),
        missingHint: z.string().max(1000).optional().default(''),
        missingQuestions: z.array(z.string().max(400)).max(10).optional().default([]),
        citations: z.array(CitationSchema).max(15).optional().default([]),
      })
    )
    .min(1)
    .max(50),
});

export async function runBatchCycleUpdateAdapter(params: {
  provider: LlmProvider;
  model: string;
  documentTitle: string;
  templateName: string;
  isTemplateOnly: boolean;
  oldCycle: string;
  newCycle: string;
  sections: BatchUpdateSectionPromptInput[];
  sourceText: string;
}) {
  const startedAt = Date.now();
  const userPrompt = buildBatchCycleUpdatePrompt({
    documentTitle: params.documentTitle,
    templateName: params.templateName,
    isTemplateOnly: params.isTemplateOnly,
    oldCycle: params.oldCycle,
    newCycle: params.newCycle,
    sections: params.sections,
    sourceText: params.sourceText,
  });

  const rawResult = await dispatchJsonCall({
    provider: params.provider,
    model: params.model,
    systemInstruction: BATCH_CYCLE_UPDATE_SYSTEM_PROMPT,
    userPrompt,
    schema: BATCH_CYCLE_UPDATE_JSON_SCHEMA,
  });

  const parsedJson = parseJsonSafely(rawResult.jsonText);
  const validated = BatchUpdateOutputSchema.parse(parsedJson);

  const byId = new Map(validated.sections.map((s) => [s.sectionId, s]));
  const alignedSections = [...params.sections]
    .sort((a, b) => a.order - b.order)
    .map((sec) => {
      const matched = byId.get(sec.id);
      if (!matched) {
        const hasOldYear =
          Boolean(params.oldCycle) && sec.currentContent.includes(params.oldCycle);
        const fallbackContent = hasOldYear
          ? `[Cần rà soát bổ sung] ${sec.currentContent}`
          : sec.currentContent;
        return {
          sectionId: sec.id,
          order: sec.order,
          title: sec.title,
          changed: hasOldYear,
          needsReview: hasOldYear,
          changeSummary: hasOldYear
            ? `Phát hiện năm/chu kỳ cũ "${params.oldCycle}" nhưng chưa có dữ liệu thay thế trong nguồn mới.`
            : 'Giữ nguyên nội dung gốc.',
          status: hasOldYear ? ('missing' as const) : ('filled' as const),
          content: fallbackContent,
          missingHint: hasOldYear
            ? `Cần xác nhận lại số liệu và mốc thời gian mới thay cho "${params.oldCycle}".`
            : '',
          missingQuestions: hasOldYear
            ? [`Nội dung mục "${sec.title}" cho chu kỳ "${params.newCycle || 'mới'}" có thay đổi gì so với "${params.oldCycle}" không?`]
            : [],
          citations: [],
        };
      }

      const trimmedNew = matched.content.trim();
      const trimmedOld = sec.currentContent.trim();
      const needsReview =
        matched.needsReview ||
        matched.status === 'missing' ||
        trimmedNew.startsWith('[Cần rà soát bổ sung]');
      const content =
        needsReview && !trimmedNew.startsWith('[Cần rà soát bổ sung]')
          ? `[Cần rà soát bổ sung] ${trimmedNew || trimmedOld}`
          : trimmedNew || trimmedOld;
      const changed = matched.changed || content.trim() !== trimmedOld;

      return {
        sectionId: sec.id,
        order: sec.order,
        title: sec.title,
        changed,
        needsReview,
        changeSummary:
          matched.changeSummary.trim() ||
          (needsReview
            ? 'Giữ nguyên dữ liệu cũ và gắn nhãn [Cần rà soát bổ sung] do thiếu số liệu thay thế.'
            : changed
              ? 'Đã cập nhật theo nguồn thông tin chu kỳ mới.'
              : 'Không thay đổi so với bản gốc.'),
        status: needsReview ? ('missing' as const) : ('filled' as const),
        content,
        missingHint: needsReview ? matched.missingHint.trim() : '',
        missingQuestions: needsReview ? matched.missingQuestions : [],
        citations: matched.citations.map((c) => ({
          sentence: c.sentence.trim(),
          source_excerpt: c.source_excerpt.trim(),
          source_location: c.source_location.trim() || 'Nguồn mới',
          source_label: c.source_label.trim() || 'Văn bản dán tay',
        })),
      };
    });

  return {
    modelUsed: rawResult.modelUsed,
    provider: params.provider,
    processingMs: Date.now() - startedAt,
    tokenCount: rawResult.tokenCount,
    documentSummary: validated.documentSummary.trim(),
    sections: alignedSections,
  };
}

const DOCUFLOW_SUPPORT_SYSTEM_PROMPT = `Bạn là Chuyên viên Chăm sóc Khách hàng & Hướng dẫn Sử dụng chính thức của **SyllabusAI** (hệ thống AI hỗ trợ biên soạn và quản lý đề cương chi tiết học phần dành cho Đại học Văn Lang & Doanh nghiệp).

PHONG CÁCH TRẢ LỜI:
- Luôn xưng **"mình"** hoặc **"em"** và gọi người dùng là **"bạn"** (hoặc lịch sự, thân thiện, tận tâm như chăm sóc khách hàng thực thụ).
- Trả lời 100% bằng **tiếng Việt tự nhiên**, rõ ràng, dễ hiểu, ngắn gọn vừa đủ (ưu tiên hướng dẫn từng bước 1, 2, 3 khi chỉ thao tác).
- Chỉ hướng dẫn dựa trên ĐÚNG các tính năng thực tế đang có trong SyllabusAI bên dưới — KHÔNG bịa ra nút bấm, trang hoặc tính năng không tồn tại.
- Không bao giờ yêu cầu người dùng nhập API key trong giao diện web; mọi khóa kết nối AI đều được cấu hình sẵn trên máy chủ.
- Nếu câu hỏi nằm ngoài phạm vi sử dụng website, nhẹ nhàng trả lời ngắn gọn hoặc hướng người dùng quay lại các tính năng chính của SyllabusAI.

CẨM NANG ĐẦY ĐỦ VỀ SYLLABUSAI:
1. **Tổng quan** (menu "Tổng quan"):
   - Hiển thị 3 chỉ số hiệu quả (ROI): Thời gian ước tính tiết kiệm, Mục hay thiếu dữ liệu nhất, và Thời gian chờ duyệt trung bình.
   - Có bảng phân bổ trạng thái phê duyệt và danh sách đề cương cập nhật gần đây — bấm trực tiếp vào từng dòng đề cương để mở ngay trong Trình soạn thảo.
2. **Quản lý Đề cương** (menu "Quản lý Đề cương"):
   - Xem toàn bộ đề cương, tìm kiếm và lọc theo trạng thái: **Bản nháp AI**, **Đang kiểm duyệt**, **Đã phê duyệt**, **Đã lưu trữ**.
   - Bấm vào đề cương để xem/chỉnh sửa, gửi duyệt hoặc xuất tệp.
3. **Tạo Đề cương mới** (menu "Tạo Đề cương mới"):
   - Gồm 2 chế độ: **"Tạo mới từ đầu"** (chọn biểu mẫu chuẩn, dán văn bản + đính kèm nhiều tệp .docx/.pdf/.txt, AI tự điền kèm trích dẫn **[Nguồn #]**) và **"Cập nhật từ bộ tài liệu có sẵn"** (tích chọn nhiều đề cương/biểu mẫu đã lưu, nạp nguồn thông tin năm/chu kỳ mới, chọn năm cũ → năm mới, chọn tạo bản sao phiên bản mới hoặc ghi đè có sao lưu tự động, xem so sánh Diff song song đỏ/xanh kèm đối chiếu nguồn, duyệt từng mục rồi lưu tất cả).
4. **Trình soạn thảo** (menu "Trình soạn thảo"):
   - Chỉnh sửa nội dung trực tiếp cho từng mục.
   - **Đối chiếu trích dẫn**: bấm vào bất kỳ nhãn **[Nguồn #]** nào để mở và tô sáng nguyên văn đoạn trích tương ứng từ tài liệu đầu vào.
   - **Viết lại bằng AI**: chọn phong cách (*Ngắn gọn*, *Trang trọng*, *Gạch đầu dòng*, *Mở rộng*) để AI tinh chỉnh riêng từng mục.
   - Lưu phiên bản mới và **Xuất tệp Word (.docx) hoặc PDF (.pdf)** chuẩn doanh nghiệp (có trang bìa, mục lục, header/footer đánh số trang và phụ lục trích dẫn nguồn ở cuối).
5. **Kiểm duyệt & Duyệt** (menu "Kiểm duyệt & Duyệt"):
   - Lọc nhanh các đề cương đang ở trạng thái **Đang kiểm duyệt**.
   - Người có quyền (*Quản trị viên* hoặc *Biên tập viên*) có thể xem đối chiếu, phê duyệt (**Đã phê duyệt**) hoặc yêu cầu chỉnh sửa lại.
6. **Lịch sử Phiên bản** (menu "Lịch sử Phiên bản"):
   - Lưu vết toàn bộ thay đổi nội dung, phê duyệt và cấu hình hệ thống (đã gộp chung lịch cập nhật).
   - Có bộ lọc theo loại sự kiện: *Phiên bản nội dung*, *Phê duyệt*, *Thay đổi cấu hình*. Hỗ trợ xem so sánh khác biệt (diff) giữa các phiên bản.
7. **Quản lý Biểu mẫu** (menu "Quản lý Biểu mẫu"):
   - Tự tạo/sửa biểu mẫu cố định gồm các mục theo thứ tự.
   - **Nạp file Word/PDF mẫu có sẵn**: tải tệp .docx hoặc .pdf mẫu của khách hàng lên để AI tự bóc tách thành danh sách mục cố định có thể tái sử dụng.
8. **Người dùng & Phân quyền** (nằm bên trong trang **Thông tin cá nhân** → chuyển sang tab **Người dùng & Phân quyền**):
   - Dành cho *Quản trị viên* phân 3 vai trò: **Quản trị viên** (toàn quyền), **Biên tập viên** (tạo/sửa/gửi duyệt/xuất file), **Người xem** (chỉ xem). Có thể khóa/mở tài khoản.
9. **Cấu hình Hệ thống** (menu "Cấu hình Hệ thống"):
   - Xem trạng thái sẵn sàng của các mô hình AI được kết nối sẵn trên máy chủ và giới hạn dung lượng tệp tải lên.
   - *Quản trị viên* có nút **Khôi phục dữ liệu mẫu** để nạp lại 1 biểu mẫu chuẩn 6 mục và 5 đề cương minh họa phủ đủ trạng thái.
10. **Thông tin cá nhân** (bấm trực tiếp vào khung tài khoản / ảnh đại diện ở góc dưới bên trái):
    - Gồm 2 tab (với *Quản trị viên*): **Hồ sơ, Logo & Slide sảnh** và **Người dùng & Phân quyền**.
    - Sửa **Họ và tên hiển thị**, **Phòng ban / Đơn vị** và tải/xóa **Ảnh đại diện**.
    - Tải lên hoặc khôi phục **Logo thương hiệu** (khuyên dùng PNG/SVG nền trong suốt, xem trước được trên cả nền sáng và tối).
    - **Trình chiếu Slide sảnh nền 3D**: bấm dấu **+** hoặc kéo thả nhiều ảnh để thêm trực tiếp vào vòng chiếu tự động trên toàn hệ thống & màn hình đăng nhập; chỉnh tốc độ chuyển (**3 / 5 / 8 / 12 giây**), tạm dừng/tiếp tục, đổi thứ tự mũi tên trái/phải, đổi tên, **Xóa** từng slide bất kỳ (kể cả slide danh lam mặc định) hoặc bấm **Khôi phục ảnh đã xóa**.
11. **Giao diện Sáng / Tối & Nền 3D tự động**:
    - Bấm nút **Sáng / Tối** trên thanh tiêu đề góc trên bên phải để đổi giao diện kính mờ.
    - Nền slide 3D ở sảnh và màn hình làm việc luôn **tự động chạy liên tục** không cần chỉnh tay.`;

export interface SupportChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export async function runSupportChatAdapter(params: {
  message: string;
  history?: SupportChatTurn[];
  currentTab?: string;
}): Promise<{ reply: string; modelUsed: string }> {
  const ai = createGeminiClient();
  const candidateModels = ['gemini-3.5-flash-lite', 'gemini-helium'];

  const tabContext = params.currentTab
    ? `\n\n[Ngữ cảnh hiện tại: Người dùng đang mở màn hình "${params.currentTab}" trong SyllabusAI.]`
    : '';

  const recentHistory = (params.history ?? [])
    .slice(-12)
    .filter((m) => m.content.trim().length > 0);

  const inputSteps: Array<
    | { type: 'user_input'; content: Array<{ type: 'text'; text: string }> }
    | { type: 'model_output'; content: Array<{ type: 'text'; text: string }> }
  > = recentHistory.map((turn) => ({
    type: turn.role === 'user' ? 'user_input' : 'model_output',
    content: [{ type: 'text', text: turn.content.slice(0, 2000) }],
  }));

  inputSteps.push({
    type: 'user_input',
    content: [{ type: 'text', text: params.message.trim() + tabContext }],
  });

  let lastError: unknown = null;
  for (const safeModel of candidateModels) {
    try {
      const interaction = await ai.interactions.create({
        model: safeModel,
        system_instruction: DOCUFLOW_SUPPORT_SYSTEM_PROMPT,
        input: inputSteps,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const reply = (interaction.output_text || '').trim();
      if (reply) {
        return {
          reply,
          modelUsed: safeModel,
        };
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Trợ lý hỗ trợ chưa tạo được câu trả lời. Bạn vui lòng thử lại nhé.');
}

export interface DraftAssistantSource {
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

const DraftAutoFillDirectiveSchema = z.object({
  title: z.string().max(240).optional(),
  reply: z.string().max(4000).optional(),
  replacements: z
    .array(
      z.object({
        oldValue: z.string().min(1).max(300),
        newValue: z.string().min(1).max(600),
        scope: z.enum(['all', 'selected']).optional().default('selected'),
      })
    )
    .max(30)
    .optional(),
  sectionUpdates: z.record(z.string(), z.string().max(8000)).optional(),
  sections: z.record(z.string(), z.string().max(8000)).optional(),
  insertText: z.string().max(12000).optional(),
  cycleOld: z.string().max(40).optional(),
  cycleNew: z.string().max(40).optional(),
  oldCycle: z.string().max(40).optional(),
  newCycle: z.string().max(40).optional(),
  suggestedTitle: z.string().max(240).optional(),
  autoRunUpdate: z.boolean().optional(),
  fieldUpdates: z
    .array(
      z.object({
        oldValue: z.string().min(1).max(300),
        newValue: z.string().min(1).max(600),
        scope: z.enum(['all', 'selected']).optional(),
      })
    )
    .max(30)
    .optional(),
});

const DRAFT_ASSISTANT_LANGUAGE_LABELS: Record<string, string> = {
  'vi-VN': 'Tiếng Việt',
  'en-US': 'English - US',
  'en-GB': 'English - UK',
  'ja-JP': '日本語',
  'ko-KR': '한국어',
  'zh-CN': '中文',
  'fr-FR': 'Français',
};

const DRAFT_ASSISTANT_DEFAULT_DONE_REPLIES: Record<string, string> = {
  'vi-VN': 'Đã xử lý xong và chuẩn bị nội dung tự động điền.',
  'en-US': 'Done! I have prepared and applied the updated content.',
  'en-GB': 'Done! I have prepared and applied the updated content.',
  'ja-JP': '処理が完了し、自動入力する内容を準備しました。',
  'ko-KR': '처리가 완료되어 자동 입력 내용을 준비했습니다.',
  'zh-CN': '处理完成，已为您准备好自动填充的内容。',
  'fr-FR': "C'est fait ! J'ai préparé et appliqué le contenu mis à jour.",
};

const DOCUFLOW_DRAFT_ASSISTANT_PROMPT = `Bạn là trợ lý soạn thảo và cập nhật tài liệu bên trong SyllabusAI.

1. Ngôn ngữ và giọng điệu:
- Luôn trả lời, giải thích và biên tập nội dung bằng đúng mã ngôn ngữ người dùng đang chọn, kể cả khi người dùng gõ từ ngoại ngữ ngắn như "hello".
- Viết ngắn gọn, rõ ý, câu chủ động, đưa đáp án hoặc hành động chính lên ngay câu đầu tiên.

2. Nguyên tắc bám sát tài liệu gốc:
- Khi cập nhật tài liệu sang năm hoặc chu kỳ mới, giữ nguyên cấu trúc mục gốc và mọi nội dung không bị thay đổi.
- Không tự bịa số liệu, ngày tháng, nhân sự hay ngân sách. Nếu mục nào thiếu thông tin mới, giữ nguyên giá trị cũ và gắn nhãn "[Cần rà soát bổ sung]".
- Khi người dùng yêu cầu sửa giá trị cụ thể (ví dụ đổi ngày, năm hoặc tên người phụ trách), trả về đúng cặp oldValue -> newValue để ứng dụng điền thẳng vào bảng trường và nội dung tài liệu.

3. Phản hồi tương thích giọng đọc:
- Giữ phần \`reply\` ngắn gọn (1–2 câu tự nhiên, không chèn ký tự Markdown như #, *, \`) để phát giọng đọc mượt và khớp biểu cảm quả cầu.

4. Định dạng JSON hành động (khi người dùng yêu cầu soạn, sửa, đổi năm/chu kỳ hoặc cập nhật):
BẮT BUỘC trả về đúng 1 khối JSON chuẩn (không kèm văn bản thừa ngoài JSON) trong \`\`\`json ... \`\`\` với các trường:
- reply (string)
- replacements (array of { oldValue, newValue, scope })
- sectionUpdates (object record)
- cycleOld, cycleNew (string)
- title (string)
- autoRunUpdate (boolean)`;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} quá thời gian chờ (${Math.round(ms / 1000)} giây).`));
    }, ms);
    promise
      .then(resolve, reject)
      .finally(() => {
        if (timer) clearTimeout(timer);
      });
  });
}

export async function runDraftAssistantAdapter(params: {
  message: string;
  history?: SupportChatTurn[];
  contextSummary?: string;
  useSearchGrounding?: boolean;
  model?: string;
  fromVoice?: boolean;
  language?: string;
}): Promise<{
  reply: string;
  modelUsed: string;
  usedSearchGrounding: boolean;
  sources: DraftAssistantSource[];
  autoFill: DraftAssistantAutoFill | null;
}> {
  const langCode =
    params.language && DRAFT_ASSISTANT_LANGUAGE_LABELS[params.language]
      ? params.language
      : 'vi-VN';

  // Server-side guard: refuse government IDs / civil registry documents politely without calling the LLM
  const normalizedMsg = stripVnDiacriticsServer(params.message || '');
  const isBlockedCivilDoc =
    /\b(cccd|cmnd|passport|national id|id card|identity card|so do)\b/.test(normalizedMsg) ||
    /(can cuoc cong dan|chung minh nhan dan|ho chieu|giay phep lai xe|bang lai xe|giay khai sinh|giay\s+(?:dang ky\s+|chung nhan\s+)?ket hon|dang ky ket hon|giay chung tu|so ho khau|quyen su dung dat|quoc huy|marriage certificate|birth certificate|death certificate|driver'?s? licen[cs]e)/.test(
      normalizedMsg
    );
  if (isBlockedCivilDoc) {
    const refusalByLang: Record<string, string> = {
      'vi-VN':
        'Mình không hỗ trợ tạo giấy tờ tùy thân hoặc hộ tịch nhà nước (như CCCD, hộ chiếu, giấy đăng ký kết hôn, khai sinh). Bạn có thể chuyển sang mẫu thiệp hoặc giấy kỷ niệm cá nhân nhé.',
      'en-US':
        'I cannot generate government IDs or civil registry documents (such as ID cards, passports, marriage or birth certificates). Please switch to a personal card or commemorative certificate template instead.',
      'en-GB':
        'I cannot generate government IDs or civil registry documents (such as ID cards, passports, marriage or birth certificates). Please switch to a personal card or commemorative certificate template instead.',
      'ja-JP':
        '公的な本人確認書類や戸籍書類（IDカード、パスポート、婚姻届、出生証明書など）は作成できません。個人用のメッセージカードや記念証書テンプレートをご利用ください。',
      'ko-KR':
        '신분증, 여권, 혼인신고서, 출생증명서 등 공적 신분·호적 문서는 생성할 수 없습니다. 개인용 카드나 기념 증서 템플릿으로 전환해 주세요.',
      'zh-CN':
        '不支持生成政府身份证件或户籍证明（如身份证、护照、结婚证、出生证明）。建议改用个人贺卡或纪念证书模板。',
      'fr-FR':
        "Je ne peux pas créer de pièces d'identité ni d'actes d'état civil (carte d'identité, passeport, acte de mariage ou de naissance). Vous pouvez utiliser un modèle de carte ou de certificat souvenir personnel.",
    };
    return {
      reply: refusalByLang[langCode] || refusalByLang['vi-VN'],
      modelUsed: 'policy-guard',
      usedSearchGrounding: false,
      sources: [],
      autoFill: null,
    };
  }

  const ai = createGeminiClient();
  const useSearch = Boolean(params.useSearchGrounding);

  // Mặc định ưu tiên gemini-3.5-flash-lite với timeout 15 giây
  const fallbackChain = ['gemini-3.5-flash-lite', 'gemini-helium'];

  const langLabel = DRAFT_ASSISTANT_LANGUAGE_LABELS[langCode];
  const systemInstruction = `MANDATORY OUTPUT LANGUAGE: ${langLabel} (${langCode}). Always write reply, title, and section text strictly in ${langCode}, even if the user speaks or types in another language.\n\n[Strict rule: Never mirror or switch to the user's input language. Every output field (reply, title, sectionUpdates, replacements.newValue, and insertText) MUST be written strictly in ${langLabel} (${langCode}).]\n\n${DOCUFLOW_DRAFT_ASSISTANT_PROMPT}`;

  const voiceHint = params.fromVoice
    ? `\n[Voice command input — STRICT OUTPUT LANGUAGE: ${langLabel} (${langCode}).]`
    : `\n[STRICT OUTPUT LANGUAGE: ${langLabel} (${langCode}).]`;

  const contextBlock = params.contextSummary?.trim()
    ? `\n\n[Ngữ cảnh tài liệu đang mở]\n${params.contextSummary.trim().slice(0, 4000)}`
    : '';

  const recentHistory = (params.history ?? [])
    .slice(-8)
    .filter((m) => m.content.trim().length > 0);

  const inputSteps: Array<
    | { type: 'user_input'; content: Array<{ type: 'text'; text: string }> }
    | { type: 'model_output'; content: Array<{ type: 'text'; text: string }> }
  > = recentHistory.map((turn) => ({
    type: turn.role === 'user' ? 'user_input' : 'model_output',
    content: [{ type: 'text', text: turn.content.slice(0, 1500) }],
  }));

  inputSteps.push({
    type: 'user_input',
    content: [{ type: 'text', text: params.message.trim() + voiceHint + contextBlock }],
  });

  // Ngân sách thời gian máy chủ tối đa 15 giây cho lượt gọi sinh chữ
  const totalBudgetMs = 15000;
  const startedAt = Date.now();
  let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
  let modelUsed = fallbackChain[0];
  let lastError: unknown = null;

  for (let i = 0; i < fallbackChain.length; i += 1) {
    const candidateModel = fallbackChain[i];
    const remainingMs = totalBudgetMs - (Date.now() - startedAt);
    if (remainingMs < 1200) {
      if (!lastError) {
        lastError = new Error('Quá thời gian chờ phản hồi từ Gemini (15 giây).');
      }
      break;
    }

    const attemptTimeoutMs =
      i === 0 ? Math.min(14000, remainingMs) : Math.min(6000, remainingMs);

    try {
      interaction = await withTimeout(
        ai.interactions.create({
          model: candidateModel,
          system_instruction: systemInstruction,
          input: inputSteps,
          ...(useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
          store: false,
        }),
        attemptTimeoutMs,
        `Mô hình ${candidateModel}`
      );

      if ((interaction.output_text || '').trim()) {
        modelUsed = candidateModel;
        break;
      }
      lastError = new Error(`Mô hình ${candidateModel} trả về nội dung rỗng.`);
      interaction = null;
    } catch (err) {
      lastError = err;
      interaction = null;
    }
  }

  if (!interaction) {
    throw lastError instanceof Error
      ? lastError
      : new Error('Trợ lý AI soạn thảo chưa phản hồi kịp. Vui lòng thử lại.');
  }

  const rawReply = (interaction.output_text || '').trim();
  if (!rawReply) {
    throw new Error('Trợ lý AI soạn thảo chưa tạo được câu trả lời. Vui lòng thử lại.');
  }

  // Tách khối JSON hành động khỏi lời trả lời đọc loa
  let autoFill: DraftAssistantAutoFill | null = null;
  let cleanedReply = rawReply;

  const extractJsonBlock = (text: string): { jsonStr: string; matchText: string } | null => {
    const fillMatch = text.match(/```docuflow-fill\s*([\s\S]*?)```/i);
    if (fillMatch) return { jsonStr: fillMatch[1].trim(), matchText: fillMatch[0] };
    const jsonFence = text.match(/```json\s*([\s\S]*?)```/i);
    if (jsonFence) return { jsonStr: jsonFence[1].trim(), matchText: jsonFence[0] };
    const trimmed = text.trim();
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return {
        jsonStr: trimmed.slice(firstBrace, lastBrace + 1),
        matchText: trimmed.slice(firstBrace, lastBrace + 1),
      };
    }
    return null;
  };

  const jsonCandidate = extractJsonBlock(rawReply);
  if (jsonCandidate) {
    try {
      const parsedObj = JSON.parse(jsonCandidate.jsonStr) as unknown;
      const checked = DraftAutoFillDirectiveSchema.safeParse(parsedObj);
      if (checked.success) {
        const d = checked.data;
        const suggestedTitle = d.suggestedTitle?.trim() || d.title?.trim();
        const mergedCycleOld = d.cycleOld?.trim() || d.oldCycle?.trim();
        const mergedCycleNew = d.cycleNew?.trim() || d.newCycle?.trim();
        const mergedSectionUpdates =
          d.sectionUpdates && Object.keys(d.sectionUpdates).length > 0
            ? d.sectionUpdates
            : d.sections && Object.keys(d.sections).length > 0
              ? d.sections
              : undefined;

        const mergedReplacements: DraftAssistantReplacement[] = [
          ...(d.replacements ?? []),
          ...(d.fieldUpdates ?? []).map((u) => ({
            oldValue: u.oldValue,
            newValue: u.newValue,
            scope: u.scope ?? 'selected',
          })),
        ].filter((r) => r.oldValue.trim() && r.newValue.trim());

        const sectionEntries = mergedSectionUpdates
          ? Object.entries(mergedSectionUpdates).filter(([k, v]) => k.trim() && v.trim())
          : [];
        const formattedSections =
          sectionEntries.length > 0
            ? sectionEntries.map(([heading, body]) => `${heading.trim()}\n${body.trim()}`).join('\n\n')
            : '';

        autoFill = {
          insertText: d.insertText?.trim() || formattedSections || undefined,
          oldCycle: mergedCycleOld,
          newCycle: mergedCycleNew,
          cycleOld: mergedCycleOld,
          cycleNew: mergedCycleNew,
          title: suggestedTitle,
          suggestedTitle,
          sections: mergedSectionUpdates,
          sectionUpdates: mergedSectionUpdates,
          replacements: mergedReplacements.length > 0 ? mergedReplacements : undefined,
          fieldUpdates: mergedReplacements.length > 0 ? mergedReplacements : undefined,
          autoRunUpdate: Boolean(d.autoRunUpdate),
        };

        if (d.reply?.trim()) {
          cleanedReply = d.reply.trim();
        } else {
          cleanedReply = rawReply.replace(jsonCandidate.matchText, '').trim();
        }
      }
    } catch {
      // Nếu mô hình trả JSON lỗi nhẹ thì bỏ qua, vẫn giữ nguyên lời trả lời bình thường
    }
  }

  // Trích xuất trích dẫn nguồn Google Search Grounding (url_citation)
  const sourcesByUrl = new Map<string, DraftAssistantSource>();
  if (useSearch) {
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        const blocks =
          (
            step as {
              content?: Array<{
                type?: string;
                annotations?: Array<{ type?: string; url?: string; title?: string }>;
              }>;
            }
          ).content ?? [];
        for (const block of blocks) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url && /^https?:\/\//i.test(ann.url)) {
                if (!sourcesByUrl.has(ann.url)) {
                  let fallbackTitle = ann.url;
                  try {
                    fallbackTitle = new URL(ann.url).hostname.replace(/^www\./, '');
                  } catch {
                    // ignore
                  }
                  sourcesByUrl.set(ann.url, {
                    url: ann.url,
                    title: (ann.title || '').trim() || fallbackTitle,
                  });
                }
              }
            }
          }
        }
      }
    }
  }

  return {
    reply:
      cleanedReply ||
      DRAFT_ASSISTANT_DEFAULT_DONE_REPLIES[langCode] ||
      DRAFT_ASSISTANT_DEFAULT_DONE_REPLIES['vi-VN'],
    modelUsed,
    usedSearchGrounding: useSearch,
    sources: Array.from(sourcesByUrl.values()).slice(0, 8),
    autoFill,
  };
}

function parseSampleRateFromMime(mimeType: string): number {
  const match = mimeType.match(/rate=(\d+)/i);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed >= 8000 && parsed <= 48000) {
      return parsed;
    }
  }
  return 24000;
}

function hasRiffHeaderBase64(base64: string): boolean {
  try {
    const head = Buffer.from(base64.slice(0, 16), 'base64');
    return head.length >= 4 && head.toString('ascii', 0, 4) === 'RIFF';
  } catch {
    return false;
  }
}

export async function runDraftAssistantTtsAdapter(params: {
  text: string;
  language?: string;
}): Promise<{
  audioBase64: string;
  mimeType: string;
  sampleRate: number;
  isWav: boolean;
  modelUsed: string;
}> {
  const audioAi = getGeminiAudioClient();
  const cleanText = params.text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/(^|\n)\s*-\s+/g, '$1')
    .replace(/[*`#_]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
    .trim();

  if (!cleanText) {
    throw new Error('Không có nội dung văn bản để tạo giọng đọc.');
  }

  // Timeout tối đa 5000ms cho tối đa 120 ký tự đầu qua gemini-3.5-flash-lite
  try {
    const response = await withTimeout(
      audioAi.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: [
          {
            parts: [
              {
                text: cleanText,
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: 'Aoede',
              },
            },
          },
        },
      }),
      5000,
      'Gemini TTS (gemini-3.5-flash-lite)'
    );

    const inlinePart = response.candidates?.[0]?.content?.parts?.find(
      (part) => part.inlineData?.data
    );
    const data = inlinePart?.inlineData?.data;
    const mimeType = inlinePart?.inlineData?.mimeType || 'audio/L16;rate=24000';
    if (data) {
      return {
        audioBase64: data,
        mimeType,
        sampleRate: parseSampleRateFromMime(mimeType),
        isWav: mimeType.toLowerCase().includes('wav') || hasRiffHeaderBase64(data),
        modelUsed: 'gemini-3.5-flash-lite',
      };
    }
    throw new Error('Gemini TTS chưa trả về dữ liệu âm thanh.');
  } catch (err) {
    throw err instanceof Error
      ? err
      : new Error('Không thể tạo giọng đọc AI lúc này. Vui lòng thử lại sau.');
  }
}

export interface SuggestedTemplateSection {
  id: string;
  order: number;
  title: string;
  promptGuide: string;
  isRequired: boolean;
  suggestedMaxLength: number;
}

export interface SuggestedTemplate {
  id: string;
  name: string;
  style: string;
  description: string;
  sections: SuggestedTemplateSection[];
  domain?: string;
  docType?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  isWeb?: boolean;
}

const SUGGEST_STOPWORDS = new Set([
  'tao', 'cho', 'toi', 'minh', 'em', 'anh', 'chi', 'mot', 'cai', 'chiec', 've', 'viec',
  'cua', 'giup', 'lam', 'viet', 'soan', 'thao', 'lap', 'xay', 'dung', 'ban', 'mau',
  'tai', 'lieu', 'van', 'hay', 'vui', 'long', 'xin', 'can', 'muon', 'duoc', 'voi',
  'trong', 'cac', 'nhung', 'nay', 'do', 'khi', 'neu', 'hoac', 'va', 'la', 'co',
  'khong', 'nhu', 'the', 'nao', 'de', 'den', 'tu', 'theo', 'tren', 'duoi', 'nhe', 'nha',
]);

function stripVnDiacriticsServer(str: string): string {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function extractServerQueryTokens(text: string): string[] {
  const cleaned = stripVnDiacriticsServer(text.replace(/===[^=\n]*?===/gi, ' '));
  return Array.from(
    new Set(
      cleaned
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 2 && !/^\d+$/.test(w) && !SUGGEST_STOPWORDS.has(w))
    )
  );
}

function detectServerDocType(text: string): string | null {
  const cleaned = stripVnDiacriticsServer(text.replace(/===[^=\n]*?===/gi, ' '));
  const mappings: Array<{ label: string; keys: string[] }> = [
    { label: 'Biên bản', keys: ['bien ban'] },
    { label: 'Đề cương', keys: ['de cuong'] },
    { label: 'Kế hoạch', keys: ['ke hoach'] },
    { label: 'Báo cáo', keys: ['bao cao', 'tong ket'] },
    { label: 'Quy trình SOP', keys: ['quy trinh', 'sop', 'huong dan thao tac'] },
    { label: 'Tờ trình', keys: ['to trinh'] },
    { label: 'Đề xuất dự án', keys: ['de xuat du an', 'de xuat'] },
    { label: 'Thỏa thuận khung', keys: ['thoa thuan khung', 'thoa thuan', 'hop dong', 'mou'] },
    { label: 'Thông báo / Công văn', keys: ['thong bao', 'cong van', 'quyet dinh', 'chi thi'] },
    { label: 'Phiếu đánh giá / Khảo sát', keys: ['phieu danh gia', 'khao sat', 'danh gia'] },
  ];
  for (const item of mappings) {
    if (item.keys.some((k) => cleaned.includes(k))) {
      return item.label;
    }
  }
  return null;
}

export async function runSuggestTemplatesAdapter(opts: {
  topicDescription: string;
  filterKeyword?: string;
  model?: string;
}): Promise<SuggestedTemplate[]> {
  const cleanTopic = opts.topicDescription.replace(/===[^=\n]*?===/gi, ' ').trim();
  const cleanFilter = (opts.filterKeyword || '').trim();
  const detectedDocType =
    detectServerDocType(cleanFilter) || detectServerDocType(cleanTopic);
  const queryTokens = extractServerQueryTokens(`${cleanTopic} ${cleanFilter}`);

  let ai: GoogleGenAI;
  try {
    ai = createGeminiClient();
  } catch {
    return [];
  }

  const model = 'gemini-3.5-flash-lite';

  const docTypeRule = detectedDocType
    ? `LOẠI VĂN BẢN BẮT BUỘC: "${detectedDocType}". CẢ 6 MẪU trả về BẮT BUỘC phải có "docType": "${detectedDocType}" và tiêu đề thuộc đúng loại "${detectedDocType}". TUYỆT ĐỐI KHÔNG trả về "Biên bản" hay loại văn bản khác nếu người dùng đang yêu cầu "${detectedDocType}".`
    : `Xác định chính xác loại văn bản phù hợp nhất với yêu cầu người dùng và giữ đúng loại văn bản đó xuyên suốt cả 6 mẫu (TUYỆT ĐỐI KHÔNG mặc định ép thành "Biên bản").`;

  const filterInstruction = cleanFilter
    ? `\nTừ khóa lọc bổ sung tại Bước 2: "${cleanFilter}".`
    : '';

  const tokenInstruction =
    queryTokens.length > 0
      ? `\nCác từ khóa trọng tâm cần xuất hiện xuyên suốt trong tiêu đề, mô tả và đề mục: ${queryTokens.join(', ')}.`
      : '';

  const prompt = `Bạn là chuyên gia thiết kế cấu trúc tài liệu nghiệp vụ tại Việt Nam.
Hãy sử dụng công cụ Google Search để tra cứu biểu mẫu thực tế, quy định và cấu trúc chuẩn liên quan trực tiếp đến yêu cầu sau:

MÔ TẢ NGUYÊN VĂN CỦA NGƯỜI DÙNG:
"""${opts.topicDescription.trim()}"""${filterInstruction}${tokenInstruction}

${docTypeRule}

YÊU CẦU CHẤT LƯỢNG NGHIÊM NGẶT:
1. Trả về ĐÚNG 6 mẫu tài liệu khác nhau về góc tiếp cận hoặc phong cách trình bày, NHƯNG tất cả 6 mẫu PHẢI bám sát 100% đúng chủ đề và đúng loại văn bản trong mô tả nguyên văn ở trên.
2. Mỗi mẫu PHẢI có:
   - "title" (tên mẫu cụ thể bám sát chủ đề)
   - "docType" (khớp đúng loại văn bản yêu cầu)
   - "domain" (lĩnh vực chuyên ngành phù hợp)
   - "style" (một trong: "Hành chính chuẩn", "Học thuật", "Doanh nghiệp gọn", "Chuyên sâu có bảng", "Cộng đồng dễ hiểu", "Song ngữ Việt – Anh")
   - "summary" (mô tả ngắn 1-2 câu đúng chủ đề)
   - "sections": từ 5 đến 7 mục chi tiết, cụ thể hóa đúng nội dung của chủ đề (KHÔNG dùng mục chung chung sáo rỗng).
   - "sourceUrl" và "sourceTitle" (từ kết quả Google Search nếu có).

Chỉ trả về JSON thuần là mảng gồm đúng 6 đối tượng (không thêm chữ giải thích bên ngoài):
[
  {
    "id": "web_tmpl_1",
    "title": "...",
    "domain": "...",
    "docType": "${detectedDocType || 'Kế hoạch'}",
    "style": "Doanh nghiệp gọn",
    "summary": "...",
    "sourceUrl": "https://...",
    "sourceTitle": "...",
    "sections": [
      {
        "id": "sec_1",
        "order": 1,
        "title": "1. ...",
        "promptGuide": "...",
        "isRequired": true,
        "suggestedMaxLength": 700
      }
    ]
  }
]`;

  try {
    const res = await withTimeout(
      ai.models.generateContent({
        model,
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          tools: [{ googleSearch: {} }],
          temperature: 0.25,
        },
      }),
      15000,
      'Suggest Templates with Google Search'
    );

    const candidate = res.candidates?.[0];
    const groundingChunks =
      (candidate as { groundingMetadata?: { groundingChunks?: Array<{ web?: { uri?: string; title?: string } }> } } | undefined)
        ?.groundingMetadata?.groundingChunks || [];
    const webSources: Array<{ uri: string; title: string }> = [];
    for (const chunk of groundingChunks) {
      if (chunk.web?.uri) {
        webSources.push({
          uri: chunk.web.uri,
          title: chunk.web.title || chunk.web.uri,
        });
      }
    }

    const raw = res.text?.trim() || '';
    const cleaned = raw.replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/i, '').trim();
    const jsonMatch = cleaned.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      return [];
    }
    const parsed = JSON.parse(jsonMatch[0]);

    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [];
    }

    const normalized: SuggestedTemplate[] = [];
    for (let idx = 0; idx < Math.min(6, parsed.length); idx += 1) {
      const t = parsed[idx] as Record<string, unknown>;
      const rawTitle = String(t.title || t.name || '').normalize('NFC').trim();
      if (!rawTitle) continue;
      const itemDocType = String(t.docType || detectedDocType || 'Tài liệu')
        .normalize('NFC')
        .trim();

      // Chặn trường hợp model tự trả nhầm loại văn bản khác khi người dùng đã chỉ định rõ
      if (
        detectedDocType &&
        stripVnDiacriticsServer(itemDocType) !== stripVnDiacriticsServer(detectedDocType) &&
        !stripVnDiacriticsServer(rawTitle).includes(stripVnDiacriticsServer(detectedDocType))
      ) {
        continue;
      }

      const fallbackSource = webSources[idx] || webSources[0];
      const sUrl = String(t.sourceUrl || fallbackSource?.uri || '').trim();
      const sTitle = String(
        t.sourceTitle || fallbackSource?.title || (sUrl ? 'Nguồn Google Search' : '')
      ).trim();

      const rawSections = Array.isArray(t.sections) ? t.sections : [];
      const sections = rawSections
        .slice(0, 7)
        .map((s, sIdx) => {
          const secObj = s as Record<string, unknown>;
          return {
            id: String(secObj.id || `sec_${sIdx + 1}`),
            order: Number(secObj.order || sIdx + 1),
            title: String(secObj.title || `Mục ${sIdx + 1}`).normalize('NFC').trim(),
            promptGuide: String(secObj.promptGuide || '').normalize('NFC').trim(),
            isRequired: secObj.isRequired !== false,
            suggestedMaxLength: Number(secObj.suggestedMaxLength || 700),
          };
        })
        .filter((s) => Boolean(s.title));

      if (sections.length < 3) continue;

      normalized.push({
        id: String(t.id || `web_tmpl_${idx + 1}`),
        name: rawTitle,
        domain: String(t.domain || 'Hành chính – Pháp lý').normalize('NFC').trim(),
        docType: detectedDocType || itemDocType,
        style: String(t.style || 'Doanh nghiệp gọn').normalize('NFC').trim(),
        description: String(t.summary || t.description || '').normalize('NFC').trim(),
        sourceUrl: sUrl || undefined,
        sourceTitle: sTitle || undefined,
        isWeb: true,
        sections,
      });
    }

    return normalized;
  } catch (err) {
    console.warn('Google Search grounding suggest templates unavailable, using catalog scoring:', err);
    return [];
  }
}

export interface ConsultTemplateCandidate {
  id: string;
  code: string;
  title: string;
  domain: string;
  description?: string;
}

export interface ConsultCollectedFacts {
  purpose?: string;
  organization?: string;
  audience?: string;
  timeframe?: string;
  location?: string;
  requirements?: string;
}

export interface ConsultAssistantResult {
  reply: string;
  bullets: string[];
  suggestedTemplateIds: string[];
  suggestedDomain: string;
  isHealthQuery: boolean;
  collectedFacts?: ConsultCollectedFacts;
  modelUsed: string;
}

const ConsultOutputSchema = z.object({
  reply: z.string().min(1).max(1200),
  bullets: z.array(z.string().min(1).max(500)).max(6).default([]),
  suggestedTemplateIds: z.array(z.string().min(1).max(80)).max(4).default([]),
  suggestedDomain: z.string().max(120).optional().default(''),
  isHealthQuery: z.boolean().optional().default(false),
  collectedFacts: z
    .object({
      purpose: z.string().max(300).optional().default(''),
      organization: z.string().max(300).optional().default(''),
      audience: z.string().max(300).optional().default(''),
      timeframe: z.string().max(200).optional().default(''),
      location: z.string().max(250).optional().default(''),
      requirements: z.string().max(400).optional().default(''),
    })
    .optional(),
});

function detectHealthQueryServer(raw: string): boolean {
  const n = stripVnDiacriticsServer(raw || '');
  return /\b(dau|sot|ho|chong mat|buon non|tieu chay|di ung|viem|met moi|mat ngu|kho tho|trieu chung|benh|kham|bac si|suc khoe|y te|cap cuu|chan thuong|xuong khop|da day|huyet ap|tim mach|nhuc dau|dau bung|dau lung|cam cum|symptom|fever|pain|headache|cough|nausea|health|doctor|medical)\b/.test(
    n
  );
}

const DOCUFLOW_CONSULT_PROMPT = `Bạn là chuyên gia tư vấn & thu thập thông tin biểu mẫu thông minh của SyllabusAI.
Mục tiêu: luôn TƯ VẤN RÕ RÀNG, hỏi gọn thông tin còn thiếu và trích xuất dữ kiện người dùng đã cung cấp để chuẩn bị tự điền biểu mẫu.

1. Ngôn ngữ:
- Luôn viết reply, bullets và collectedFacts đúng bằng ngôn ngữ bắt buộc được chỉ định.

2. Cấu trúc nội dung:
- \`reply\`: 1–3 câu ngắn gọn, tự nhiên, không chèn ký tự Markdown (#, *, \`) để phát giọng đọc mượt mà. Có thể hỏi thêm 1–2 ý còn thiếu (đơn vị, đối tượng, thời gian, địa điểm, yêu cầu riêng).
- \`bullets\`: 3–5 ý tư vấn thực tế, rõ ràng, dễ đọc (mục tiêu cần làm, các bước/giấy tờ nên chuẩn bị, thông tin cần lưu ý).
- \`collectedFacts\`: trích xuất ĐÚNG những dữ kiện người dùng thực sự đã nêu trong hội thoại (KHÔNG bịa đặt tên cá nhân, mã số, chẩn đoán hay thuốc):
  + \`purpose\`: mục đích / loại tài liệu muốn lập.
  + \`organization\`: đơn vị / cơ quan / trường / phòng ban / công ty.
  + \`audience\`: đối tượng áp dụng / người gửi / người nhận.
  + \`timeframe\`: thời gian / học kỳ / ngày thực hiện / hạn nộp.
  + \`location\`: địa điểm / tỉnh thành / cơ sở.
  + \`requirements\`: yêu cầu riêng, lý do, ghi chú đặc biệt.
  (Mục nào người dùng chưa cung cấp thì để chuỗi rỗng "").

3. Quy tắc an toàn khi người dùng hỏi về SỨC KHỎE / TRIỆU CHỨNG (\`isHealthQuery = true\`):
- Tuyệt đối KHÔNG chẩn đoán khẳng định 1 bệnh duy nhất, KHÔNG kê đơn thuốc, KHÔNG tự điền liều dùng hay chỉ số y tế.
- Nêu nhiều khả năng/nguyên nhân có thể gặp, hướng chăm sóc chung an toàn tại nhà và dấu hiệu cảnh báo cần đi khám ngay.
- Gợi ý 2–3 biểu mẫu y tế/chăm sóc sức khỏe phù hợp nhất trong danh sách ứng viên.

4. Gợi ý biểu mẫu từ danh sách ứng viên (\`candidateTemplates\`):
- Chỉ được chọn ID có thật trong danh sách ứng viên được cung cấp.
- Chọn đúng 2–3 mẫu phù hợp nhất vào \`suggestedTemplateIds\` và điền \`suggestedDomain\` khớp với trường \`domain\` của mẫu tốt nhất.

5. Định dạng trả về:
Chỉ trả về JSON hợp lệ theo schema { reply, bullets, suggestedTemplateIds, suggestedDomain, isHealthQuery, collectedFacts }.`;

export async function runConsultAssistantAdapter(params: {
  message: string;
  history?: SupportChatTurn[];
  language?: string;
  candidateTemplates: ConsultTemplateCandidate[];
}): Promise<ConsultAssistantResult> {
  const langCode =
    params.language && DRAFT_ASSISTANT_LANGUAGE_LABELS[params.language]
      ? params.language
      : 'vi-VN';

  const normalizedMsg = stripVnDiacriticsServer(params.message || '');
  const isBlockedCivilDoc =
    /\b(cccd|cmnd|passport|national id|id card|identity card|so do)\b/.test(normalizedMsg) ||
    /(can cuoc cong dan|chung minh nhan dan|ho chieu|giay phep lai xe|bang lai xe|giay khai sinh|giay\s+(?:dang ky\s+|chung nhan\s+)?ket hon|dang ky ket hon|giay chung tu|so ho khau|quyen su dung dat|quoc huy|marriage certificate|birth certificate|death certificate|driver'?s? licen[cs]e)/.test(
      normalizedMsg
    );
  if (isBlockedCivilDoc) {
    const refusalByLang: Record<string, string> = {
      'vi-VN':
        'Mình không hỗ trợ tạo giấy tờ tùy thân hoặc hộ tịch nhà nước (như CCCD, hộ chiếu, giấy đăng ký kết hôn, khai sinh). Bạn có thể chuyển sang mẫu thiệp hoặc giấy kỷ niệm cá nhân nhé.',
      'en-US':
        'I cannot generate government IDs or civil registry documents (such as ID cards, passports, marriage or birth certificates). Please switch to a personal card or commemorative certificate template instead.',
      'en-GB':
        'I cannot generate government IDs or civil registry documents (such as ID cards, passports, marriage or birth certificates). Please switch to a personal card or commemorative certificate template instead.',
      'ja-JP':
        '公的な本人確認書類や戸籍書類は作成できません。個人用のカードや記念証書テンプレートをご利用ください。',
      'ko-KR':
        '공적 신분·호적 문서는 생성할 수 없습니다. 개인용 카드나 기념 증서 템플릿으로 전환해 주세요.',
      'zh-CN':
        '不支持生成政府身份证件或户籍证明。建议改用个人贺卡或纪念证书模板。',
      'fr-FR':
        "Je ne peux pas créer de pièces d'identité ni d'actes d'état civil. Vous pouvez utiliser un modèle de carte ou de certificat souvenir personnel.",
    };
    return {
      reply: refusalByLang[langCode] || refusalByLang['vi-VN'],
      bullets: [],
      suggestedTemplateIds: [],
      suggestedDomain: '',
      isHealthQuery: false,
      collectedFacts: {},
      modelUsed: 'policy-guard',
    };
  }

  const ai = createGeminiClient();
  const candidates = (params.candidateTemplates || []).slice(0, 36);
  const validCandidateIds = new Set(candidates.map((c) => c.id));
  const candidateById = new Map(candidates.map((c) => [c.id, c]));
  const isHealthHint = detectHealthQueryServer(params.message || '');

  const fallbackChain = ['gemini-3.5-flash-lite', 'gemini-helium'];
  const langLabel = DRAFT_ASSISTANT_LANGUAGE_LABELS[langCode];

  const systemInstruction = `MANDATORY OUTPUT LANGUAGE: ${langLabel} (${langCode}). Write \`reply\`, \`bullets\`, and \`collectedFacts\` strictly in ${langLabel} (${langCode}).\n\n${DOCUFLOW_CONSULT_PROMPT}`;

  const catalogBlock = candidates.length
    ? candidates
        .map(
          (c) =>
            `- id="${c.id}" | code="${c.code}" | domain="${c.domain}" | title="${c.title}"${c.description ? ` | desc="${c.description.slice(0, 90)}"` : ''}`
        )
        .join('\n')
    : '(No candidate templates provided)';

  const recentHistory = (params.history ?? [])
    .slice(-8)
    .filter((m) => m.content.trim().length > 0);

  const inputSteps: Array<
    | { type: 'user_input'; content: Array<{ type: 'text'; text: string }> }
    | { type: 'model_output'; content: Array<{ type: 'text'; text: string }> }
  > = recentHistory.map((turn) => ({
    type: turn.role === 'user' ? 'user_input' : 'model_output',
    content: [{ type: 'text', text: turn.content.slice(0, 1000) }],
  }));

  inputSteps.push({
    type: 'user_input',
    content: [
      {
        type: 'text',
        text: `Yêu cầu người dùng:\n${params.message.trim()}\n\nGợi ý kiểm tra an toàn sức khỏe: ${isHealthHint ? 'CÓ (hãy tư vấn an toàn, nêu nhiều khả năng, cách chăm sóc chung và dấu hiệu cần đi khám, không kê đơn thuốc cụ thể).' : 'KHÔNG'}\n\nDanh sách biểu mẫu ứng viên:\n${catalogBlock}\n\n[STRICT OUTPUT LANGUAGE: ${langLabel} (${langCode})]`,
      },
    ],
  });

  const totalBudgetMs = 15000;
  const startedAt = Date.now();
  let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
  let modelUsed = fallbackChain[0];
  let lastError: unknown = null;

  for (let i = 0; i < fallbackChain.length; i += 1) {
    const candidateModel = fallbackChain[i];
    const remainingMs = totalBudgetMs - (Date.now() - startedAt);
    if (remainingMs < 1200) {
      if (!lastError) {
        lastError = new Error('Quá thời gian chờ phản hồi tư vấn từ Gemini (15 giây).');
      }
      break;
    }
    const attemptTimeoutMs =
      i === 0 ? Math.min(13500, remainingMs) : Math.min(6000, remainingMs);

    try {
      interaction = await withTimeout(
        ai.interactions.create({
          model: candidateModel,
          system_instruction: systemInstruction,
          input: inputSteps,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                reply: { type: 'string' },
                bullets: { type: 'array', items: { type: 'string' } },
                suggestedTemplateIds: { type: 'array', items: { type: 'string' } },
                suggestedDomain: { type: 'string' },
                isHealthQuery: { type: 'boolean' },
                collectedFacts: {
                  type: 'object',
                  properties: {
                    purpose: { type: 'string' },
                    organization: { type: 'string' },
                    audience: { type: 'string' },
                    timeframe: { type: 'string' },
                    location: { type: 'string' },
                    requirements: { type: 'string' },
                  },
                },
              },
              required: ['reply', 'bullets', 'suggestedTemplateIds', 'isHealthQuery'],
            },
          },
          store: false,
        }),
        attemptTimeoutMs,
        `Mô hình ${candidateModel}`
      );
      if ((interaction.output_text || '').trim()) {
        modelUsed = candidateModel;
        break;
      }
      lastError = new Error(`Mô hình ${candidateModel} trả về nội dung rỗng.`);
      interaction = null;
    } catch (err) {
      lastError = err;
      interaction = null;
    }
  }

  if (!interaction || !(interaction.output_text || '').trim()) {
    throw lastError instanceof Error
      ? lastError
      : new Error('Trợ lý tư vấn AI chưa phản hồi kịp. Vui lòng thử lại.');
  }

  const rawText = (interaction.output_text || '').trim();
  let parsedJson: unknown = null;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    const first = rawText.indexOf('{');
    const last = rawText.lastIndexOf('}');
    if (first !== -1 && last > first) {
      try {
        parsedJson = JSON.parse(rawText.slice(first, last + 1));
      } catch {
        parsedJson = null;
      }
    }
  }

  const validated = ConsultOutputSchema.safeParse(parsedJson);
  const rawReply = validated.success ? validated.data.reply : rawText.slice(0, 600);
  const cleanReply = rawReply
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[*#`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const bullets = validated.success
    ? validated.data.bullets.map((b) => b.replace(/^[•\-*\d.)\s]+/, '').trim()).filter(Boolean).slice(0, 5)
    : [];

  const pickedIds: string[] = [];
  if (validated.success) {
    for (const id of validated.data.suggestedTemplateIds) {
      if (validCandidateIds.has(id) && !pickedIds.includes(id)) {
        pickedIds.push(id);
      }
      if (pickedIds.length >= 3) break;
    }
  }
  // Ensure 2–3 valid catalog templates are always suggested when candidates exist
  for (const cand of candidates) {
    if (pickedIds.length >= Math.min(3, candidates.length)) break;
    if (!pickedIds.includes(cand.id)) {
      pickedIds.push(cand.id);
    }
  }

  const topCandidate = pickedIds.length > 0 ? candidateById.get(pickedIds[0]) : undefined;
  const suggestedDomain =
    topCandidate?.domain || (validated.success ? validated.data.suggestedDomain : '') || '';

  const rawFacts = validated.success ? validated.data.collectedFacts : undefined;
  const cleanFact = (val?: string) => (val || '').replace(/[*#`]+/g, '').trim();
  const collectedFacts: ConsultCollectedFacts = {
    purpose: cleanFact(rawFacts?.purpose),
    organization: cleanFact(rawFacts?.organization),
    audience: cleanFact(rawFacts?.audience),
    timeframe: cleanFact(rawFacts?.timeframe),
    location: cleanFact(rawFacts?.location),
    requirements: cleanFact(rawFacts?.requirements),
  };

  return {
    reply: cleanReply || DRAFT_ASSISTANT_DEFAULT_DONE_REPLIES[langCode] || DRAFT_ASSISTANT_DEFAULT_DONE_REPLIES['vi-VN'],
    bullets,
    suggestedTemplateIds: pickedIds,
    suggestedDomain,
    isHealthQuery: Boolean(isHealthHint || (validated.success && validated.data.isHealthQuery)),
    collectedFacts,
    modelUsed,
  };
}




