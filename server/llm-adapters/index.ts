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

const DOCUFLOW_SUPPORT_SYSTEM_PROMPT = `Bạn là Chuyên viên Chăm sóc Khách hàng & Hướng dẫn Sử dụng chính thức của **DocuFlow Enterprise** (nền tảng quản lý, biên soạn và phê duyệt đề cương tự động dành cho Đại học Văn Lang & Doanh nghiệp).

PHONG CÁCH TRẢ LỜI:
- Luôn xưng **"mình"** hoặc **"em"** và gọi người dùng là **"bạn"** (hoặc lịch sự, thân thiện, tận tâm như chăm sóc khách hàng thực thụ).
- Trả lời 100% bằng **tiếng Việt tự nhiên**, rõ ràng, dễ hiểu, ngắn gọn vừa đủ (ưu tiên hướng dẫn từng bước 1, 2, 3 khi chỉ thao tác).
- Chỉ hướng dẫn dựa trên ĐÚNG các tính năng thực tế đang có trong DocuFlow Enterprise bên dưới — KHÔNG bịa ra nút bấm, trang hoặc tính năng không tồn tại.
- Không bao giờ yêu cầu người dùng nhập API key trong giao diện web; mọi khóa kết nối AI đều được cấu hình sẵn trên máy chủ.
- Nếu câu hỏi nằm ngoài phạm vi sử dụng website, nhẹ nhàng trả lời ngắn gọn hoặc hướng người dùng quay lại các tính năng chính của DocuFlow.

CẨM NANG ĐẦY ĐỦ VỀ DOCUFLOW ENTERPRISE:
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
    ? `\n\n[Ngữ cảnh hiện tại: Người dùng đang mở màn hình "${params.currentTab}" trong DocuFlow Enterprise.]`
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

const DOCUFLOW_DRAFT_ASSISTANT_PROMPT = `Bạn là **Trợ lý AI soạn thảo & điều khiển rảnh tay** của DocuFlow Enterprise — người bạn đồng hành chuyên nghiệp giúp người dùng soạn đề cương, sửa chính xác từng chi tiết nhỏ trong các bộ tài liệu đang mở, tra cứu nguồn Google và chạy cập nhật tự động.

NGUYÊN TẮC LÀM VIỆC:
- Trả lời ngắn gọn, tự nhiên, rõ ràng để đọc loa (dưới 2 câu nếu là xác nhận thao tác).
- Bám sát ngữ cảnh tài liệu hiện tại (tiêu đề, danh sách tài liệu đã tích chọn, năm/chu kỳ, danh sách trường biến động trong Bảng trường cần sửa, nội dung các mục hiện có).
- Nếu có bật tìm nguồn Google (Search Grounding), ưu tiên thông tin/số liệu mới nhất.
- Khi người dùng ra lệnh hành động (ví dụ: sửa/đổi ngày tháng, chủ trì, KPI, ngân sách, đơn vị, đổi năm/chu kỳ, sửa nội dung mục cụ thể, soạn đề cương mới, hoặc yêu cầu "cập nhật luôn" / "lưu giúp"), BẮT BUỘC trả về đúng 1 khối JSON chuẩn (không kèm văn bản thừa ngoài JSON):
\`\`\`json
{
  "reply": "Câu xác nhận ngắn gọn, tự nhiên để đọc loa bằng đúng ngôn ngữ đang chọn",
  "replacements": [
    { "oldValue": "chuỗi cũ chính xác trong tài liệu/bảng trường", "newValue": "giá trị mới", "scope": "all" }
  ],
  "sectionUpdates": {
    "Tên mục cần cập nhật hoặc soạn": "Nội dung đầy đủ cho mục đó"
  },
  "cycleOld": "2026",
  "cycleNew": "2027",
  "title": "Tiêu đề mới (nếu đổi/tạo tiêu đề)",
  "autoRunUpdate": false
}
\`\`\`
QUY TẮC ĐIỀN JSON HÀNH ĐỘNG:
- **replacements**: BẮT BUỘC dùng khi người dùng muốn đổi/sửa chi tiết nhỏ (VD: "đổi 15/01/2026 thành 20/01/2026", "sửa chủ trì Ông Trần Minh Quang thành Bà Nguyễn Lan", "tăng ngân sách 1,2 tỷ lên 1,5 tỷ"). Hãy ưu tiên khớp chính xác giá trị oldValue có trong ngữ cảnh Bảng trường nếu có; scope đặt "all" nếu người dùng nói tất cả/toàn bộ, mặc định "selected".
- **sectionUpdates**: Dùng khi người dùng yêu cầu tạo/soạn đề cương hoặc viết/cập nhật nội dung của từng mục cụ thể.
- **cycleOld / cycleNew**: Chỉ điền khi người dùng đổi năm/chu kỳ (VD: 2026 -> 2027).
- **autoRunUpdate**: Đặt true nếu người dùng nói "cập nhật luôn", "chạy cập nhật", "chạy luôn", "lưu giúp", "lưu ngay"; ngược lại đặt false.
- Với các trường không liên quan đến yêu cầu hiện tại, có thể bỏ qua hoặc để mảng/object rỗng.
- Nếu người dùng chỉ trò chuyện hoặc hỏi cách sử dụng mà không chỉnh sửa tài liệu, chỉ trả lời trực tiếp bằng văn bản thuần ngắn gọn.`;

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
  const ai = createGeminiClient();
  const useSearch = Boolean(params.useSearchGrounding);

  // Chuỗi model sinh văn bản ổn định: ưu tiên số 1 gemini-3.5-flash-lite, dự phòng gemini-helium
  const fallbackChain = ['gemini-3.5-flash-lite', 'gemini-helium'];

  const langCode =
    params.language && DRAFT_ASSISTANT_LANGUAGE_LABELS[params.language]
      ? params.language
      : 'vi-VN';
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

  // Ngân sách thời gian máy chủ tối đa 24 giây (khớp timeout 25s phía trình duyệt)
  const totalBudgetMs = 24000;
  const startedAt = Date.now();
  let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
  let modelUsed = fallbackChain[0];
  let lastError: unknown = null;

  for (let i = 0; i < fallbackChain.length; i += 1) {
    const candidateModel = fallbackChain[i];
    const remainingMs = totalBudgetMs - (Date.now() - startedAt);
    if (remainingMs < 1500) {
      if (!lastError) {
        lastError = new Error('Quá thời gian chờ phản hồi từ Gemini (25 giây).');
      }
      break;
    }

    const attemptTimeoutMs =
      i === 0 ? Math.min(16000, remainingMs) : Math.min(12000, remainingMs);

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

