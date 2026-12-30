import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  getProviderStatuses,
  runAutofillAdapter,
  runBatchCycleUpdateAdapter,
  runDraftAssistantAdapter,
  runDraftAssistantTtsAdapter,
  runParseTemplateAdapter,
  runRewriteAdapter,
  runSupportChatAdapter,
} from '../llm-adapters/index.ts';
import { requireAuth } from '../middleware/auth.ts';
import { extractCoverAndBodyFromFile } from '../services/coverExtractor.ts';
import {
  generateDocxBuffer,
  generatePdfBuffer,
  sanitizeExportFilename,
} from '../services/exporter.ts';
import { extractTextFromUploadedFile, getMaxUploadBytes } from '../services/fileExtractor.ts';

export const apiRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: getMaxUploadBytes(),
    files: 1,
  },
});

const SectionInputSchema = z.object({
  id: z.string().min(1).max(128),
  order: z.number().int().min(1).max(50),
  title: z.string().min(1).max(160),
  promptGuide: z.string().max(1500),
  isRequired: z.boolean(),
  suggestedMaxLength: z.number().int().min(50).max(10000),
});

const AutofillRequestSchema = z.object({
  provider: z.enum(['gemini', 'openai', 'anthropic', 'openai_compatible']),
  model: z.string().min(1).max(120),
  templateName: z.string().min(1).max(160),
  sections: z.array(SectionInputSchema).min(1).max(30),
  sourceText: z.string().min(10).max(120000),
});

const BatchUpdateSectionInputSchema = z.object({
  id: z.string().min(1).max(128),
  order: z.number().int().min(1).max(50),
  title: z.string().min(1).max(160),
  promptGuide: z.string().max(1500).default(''),
  isRequired: z.boolean().default(true),
  suggestedMaxLength: z.number().int().min(50).max(10000).default(700),
  currentContent: z.string().max(20000).default(''),
});

const BatchCycleUpdateRequestSchema = z.object({
  provider: z.enum(['gemini', 'openai', 'anthropic', 'openai_compatible']),
  model: z.string().min(1).max(120),
  documentTitle: z.string().min(1).max(200),
  templateName: z.string().min(1).max(160),
  isTemplateOnly: z.boolean().default(false),
  oldCycle: z.string().max(40).default(''),
  newCycle: z.string().max(40).default(''),
  sections: z.array(BatchUpdateSectionInputSchema).min(1).max(30),
  sourceText: z.string().min(10).max(120000),
});

const RewriteRequestSchema = z.object({
  provider: z.enum(['gemini', 'openai', 'anthropic', 'openai_compatible']),
  model: z.string().min(1).max(120),
  sectionTitle: z.string().min(1).max(160),
  currentContent: z.string().min(1).max(20000),
  style: z.enum(['concise', 'formal', 'bullets', 'expand']),
  sourceExcerpt: z.string().max(30000).optional().default(''),
});

const ExportRequestSchema = z.object({
  docCode: z.string().max(40).optional(),
  title: z.string().min(1).max(200),
  templateName: z.string().min(1).max(160),
  statusLabel: z.string().min(1).max(80),
  versionLabel: z.string().min(1).max(24),
  modelUsed: z.string().max(120).optional(),
  createdByName: z.string().max(120).optional(),
  approvedByName: z.string().max(120).optional(),
  updatedByName: z.string().max(120).optional(),
  updatedAtFormatted: z.string().min(1).max(60),
  sourceFileName: z.string().max(500).optional(),
  sourceFiles: z.array(z.string().max(255)).max(20).optional(),
  coverImage: z
    .object({
      dataUrl: z.string().max(12_000_000),
      aspect: z.enum(['16:9', 'a4']).optional(),
      overlayOpacity: z.number().min(0).max(60).optional(),
    })
    .optional(),
  sections: z
    .array(
      z.object({
        order: z.number().int().min(1).max(50),
        title: z.string().min(1).max(160),
        content: z.string().max(20000),
        status: z.enum(['filled', 'missing', 'edited']),
        missingHint: z.string().max(1000).optional(),
        missingQuestions: z.array(z.string().max(400)).max(15).optional(),
        citations: z
          .array(
            z.object({
              sentence: z.string().max(500).optional(),
              source_excerpt: z.string().max(500).optional(),
              source_location: z.string().max(120).optional(),
              source_label: z.string().max(200).optional(),
              location: z.string().max(120).optional(),
              quote: z.string().max(400).optional(),
            })
          )
          .max(25)
          .optional(),
      })
    )
    .min(1)
    .max(50),
});

// Lightweight health probe for container and deployment readiness checks
apiRouter.get('/health', (_req, res) => {
  res.json({ ok: true, status: 'healthy' });
});

// Status of server-side LLM providers (no secrets exposed)
apiRouter.get('/llm/status', requireAuth, (_req, res) => {
  res.json({
    providers: getProviderStatuses(),
    maxUploadMb: Math.round(getMaxUploadBytes() / (1024 * 1024)),
  });
});

// Extract text from .docx, .pdf, or .txt safely
apiRouter.post('/files/extract', requireAuth, (req, res) => {
  upload.single('file')(req, res, async (err: unknown) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        const mb = Math.round(getMaxUploadBytes() / (1024 * 1024));
        res.status(413).json({ error: `Dung lượng tệp vượt quá giới hạn tối đa (${mb} MB).` });
        return;
      }
      res.status(400).json({ error: 'Không thể tiếp nhận tệp tải lên. Vui lòng thử lại.' });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: 'Vui lòng chọn một tệp .docx, .pdf hoặc .txt.' });
      return;
    }

    try {
      const extracted = await extractTextFromUploadedFile(req.file);
      res.json(extracted);
    } catch (extractError) {
      const message =
        extractError instanceof Error ? extractError.message : 'Lỗi khi trích xuất nội dung tệp.';
      res.status(400).json({ error: message });
    }
  });
});

// Extract page 1 cover image/text and page 2+ body text from .docx or .pdf
apiRouter.post('/files/extract-cover', requireAuth, (req, res) => {
  upload.single('file')(req, res, async (err: unknown) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        const mb = Math.round(getMaxUploadBytes() / (1024 * 1024));
        res.status(413).json({ error: `Dung lượng tệp vượt quá giới hạn tối đa (${mb} MB).` });
        return;
      }
      res.status(400).json({ error: 'Không thể tiếp nhận tệp tải lên để tách trang bìa.' });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: 'Vui lòng chọn tệp Word (.docx) hoặc PDF (.pdf).' });
      return;
    }

    try {
      const extracted = await extractCoverAndBodyFromFile(req.file);
      res.json(extracted);
    } catch (extractError) {
      const message =
        extractError instanceof Error
          ? extractError.message
          : 'Không thể tách trang bìa từ tệp đã tải lên.';
      res.status(400).json({ error: message });
    }
  });
});

// Parse a sample .docx or .pdf file into a reusable structured template
apiRouter.post('/templates/parse-from-file', requireAuth, (req, res) => {
  upload.single('file')(req, res, async (err: unknown) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        const mb = Math.round(getMaxUploadBytes() / (1024 * 1024));
        res.status(413).json({ error: `Dung lượng tệp vượt quá giới hạn tối đa (${mb} MB).` });
        return;
      }
      res.status(400).json({ error: 'Không thể tiếp nhận tệp biểu mẫu tải lên.' });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: 'Vui lòng chọn tệp biểu mẫu .docx hoặc .pdf.' });
      return;
    }

    try {
      const extracted = await extractTextFromUploadedFile(req.file);
      const result = await runParseTemplateAdapter({
        provider: 'gemini',
        model: 'gemini-3.5-flash-lite',
        fileName: extracted.fileName,
        extractedText: extracted.text,
      });
      res.json({
        ...result,
        sourceFileName: extracted.fileName,
        sourceUnits: extracted.totalUnits,
        unitLabel: extracted.unitLabel,
      });
    } catch (parseError) {
      const message =
        parseError instanceof Error
          ? parseError.message
          : 'Không thể phân tích cấu trúc biểu mẫu từ tệp tải lên.';
      res.status(400).json({ error: message });
    }
  });
});

// Autofill fixed template sections via configured LLM adapter
apiRouter.post('/documents/autofill', requireAuth, async (req, res) => {
  const parsed = AutofillRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Dữ liệu đầu vào không hợp lệ.',
      issues: parsed.error.issues.map((i) => i.message),
    });
    return;
  }

  try {
    const result = await runAutofillAdapter(parsed.data);
    res.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Lỗi khi gọi mô hình ngôn ngữ lớn.';
    res.status(502).json({ error: msg });
  }
});

// Update a saved document or template sequentially for a new year / cycle
apiRouter.post('/documents/batch-cycle-update', requireAuth, async (req, res) => {
  const parsed = BatchCycleUpdateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Dữ liệu cập nhật chu kỳ mới không hợp lệ.',
      issues: parsed.error.issues.map((i) => i.message),
    });
    return;
  }

  try {
    const result = await runBatchCycleUpdateAdapter(parsed.data);
    res.json(result);
  } catch (error) {
    const msg =
      error instanceof Error
        ? error.message
        : 'Không thể cập nhật bộ tài liệu bằng mô hình AI lúc này.';
    res.status(502).json({ error: msg });
  }
});

// Rewrite a single section in chosen enterprise style
apiRouter.post('/documents/rewrite-section', requireAuth, async (req, res) => {
  const parsed = RewriteRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Yêu cầu viết lại mục không hợp lệ.',
      issues: parsed.error.issues.map((i) => i.message),
    });
    return;
  }

  try {
    const result = await runRewriteAdapter(parsed.data);
    res.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Lỗi khi viết lại nội dung bằng LLM.';
    res.status(502).json({ error: msg });
  }
});

// Export real formatted DOCX file
apiRouter.post('/documents/export/docx', requireAuth, async (req, res) => {
  const parsed = ExportRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dữ liệu xuất Word (.docx) không hợp lệ.' });
    return;
  }

  try {
    const buffer = await generateDocxBuffer(parsed.data);
    const filename = sanitizeExportFilename(parsed.data.title, 'docx');
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch {
    res.status(500).json({ error: 'Không thể tạo tệp Word (.docx). Vui lòng thử lại.' });
  }
});

// Export real formatted PDF file
apiRouter.post('/documents/export/pdf', requireAuth, async (req, res) => {
  const parsed = ExportRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dữ liệu xuất PDF không hợp lệ.' });
    return;
  }

  try {
    const buffer = await generatePdfBuffer(parsed.data);
    const filename = sanitizeExportFilename(parsed.data.title, 'pdf');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch {
    res.status(500).json({ error: 'Không thể tạo tệp PDF. Vui lòng thử lại.' });
  }
});

const SupportChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  currentTab: z.string().max(120).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(2000),
      })
    )
    .max(12)
    .optional(),
});

const supportRateMap = new Map<string, { count: number; resetAt: number }>();

function checkSupportRateLimit(key: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const maxPerWindow = 25;
  const current = supportRateMap.get(key);
  if (!current || current.resetAt <= now) {
    supportRateMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= maxPerWindow) {
    return false;
  }
  current.count += 1;
  return true;
}

// Customer support & onboarding chatbot backed by Gemini on server
apiRouter.post('/support/chat', requireAuth, async (req, res) => {
  const rateKey = (req as { user?: { uid?: string } }).user?.uid || req.ip || 'anon';
  if (!checkSupportRateLimit(rateKey)) {
    res.status(429).json({
      error: 'Bạn gửi câu hỏi hơi nhanh. Vui lòng đợi khoảng 1 phút rồi hỏi tiếp nhé.',
    });
    return;
  }

  const parsed = SupportChatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Nội dung câu hỏi không hợp lệ.' });
    return;
  }

  try {
    const result = await runSupportChatAdapter({
      message: parsed.data.message,
      history: parsed.data.history,
      currentTab: parsed.data.currentTab,
    });
    res.json(result);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Không thể kết nối trợ lý hỗ trợ lúc này. Vui lòng thử lại sau.';
    res.status(502).json({ error: message });
  }
});

const DraftAssistantRequestSchema = z.object({
  message: z.string().trim().min(1).max(3000),
  contextSummary: z.string().max(4500).optional(),
  useSearchGrounding: z.boolean().optional().default(false),
  model: z.string().max(80).optional(),
  fromVoice: z.boolean().optional().default(false),
  language: z
    .enum(['vi-VN', 'en-US', 'en-GB', 'ja-JP', 'ko-KR', 'zh-CN', 'fr-FR'])
    .optional()
    .default('vi-VN'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(2000),
      })
    )
    .max(10)
    .optional(),
});

// Integrated AI Drafting Assistant with optional Google Search Grounding & auto-fill directives
apiRouter.post('/assistant/draft', requireAuth, async (req, res) => {
  const rateKey = `draft:${(req as { user?: { uid?: string } }).user?.uid || req.ip || 'anon'}`;
  if (!checkSupportRateLimit(rateKey)) {
    res.status(429).json({
      error: 'Bạn gửi yêu cầu hơi nhanh. Vui lòng đợi khoảng 1 phút rồi thử lại nhé.',
    });
    return;
  }

  const parsed = DraftAssistantRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Nội dung yêu cầu gửi Trợ lý AI không hợp lệ.' });
    return;
  }

  try {
    const result = await runDraftAssistantAdapter({
      message: parsed.data.message,
      history: parsed.data.history,
      contextSummary: parsed.data.contextSummary,
      useSearchGrounding: parsed.data.useSearchGrounding,
      model: parsed.data.model,
      fromVoice: parsed.data.fromVoice,
      language: parsed.data.language,
    });
    res.json(result);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Không thể kết nối Trợ lý AI soạn thảo lúc này. Vui lòng thử lại sau.';
    res.status(502).json({ error: message });
  }
});

const ttsCache = new Map<string, Buffer>();

function cleanTtsText(input: string): string {
  const cleaned = (input || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/(^|\n)\s*-\s+/g, '$1')
    .replace(/[*`#_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= 240) return cleaned;
  const slice = cleaned.slice(0, 240);
  const match = slice.match(/^[\s\S]*[.!?。！？…](?=\s|$)/);
  if (match && match[0].trim().length >= 20) {
    return match[0].trim();
  }
  const lastSpace = slice.lastIndexOf(' ');
  if (lastSpace >= 40) {
    return slice.slice(0, lastSpace).trim();
  }
  return slice.trim();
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

apiRouter.post('/tts', requireAuth, async (req, res) => {
  const { text, lang } = req.body || {};
  if (!text || typeof text !== 'string') {
    res.status(400).json({ error: 'Vui lòng cung cấp văn bản cần đọc.' });
    return;
  }
  const cleanText = cleanTtsText(text);
  if (!cleanText) {
    res.status(400).json({ error: 'Văn bản đọc sau khi làm sạch bị rỗng.' });
    return;
  }
  const normalizedLang = (lang || 'vi-VN').trim();
  const cacheKey = `${normalizedLang}::${cleanText}`;

  if (ttsCache.has(cacheKey)) {
    const cachedBuf = ttsCache.get(cacheKey)!;
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.type('audio/wav').send(cachedBuf);
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.' });
    return;
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent?key=${encodeURIComponent(apiKey)}`;
    const ttsRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: cleanText }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!ttsRes.ok) {
      const errText = await ttsRes.text();
      res.status(502).json({ error: `Gemini TTS HTTP ${ttsRes.status}: ${errText.slice(0, 300)}` });
      return;
    }

    const data = (await ttsRes.json()) as any;
    const part = data?.candidates?.[0]?.content?.parts?.find((p: any) => p?.inlineData?.data);
    const base64Data = part?.inlineData?.data;
    const mimeType = String(part?.inlineData?.mimeType || '');

    if (!base64Data) {
      res.status(502).json({ error: 'Gemini TTS không trả về dữ liệu âm thanh inlineData.' });
      return;
    }

    const raw = Buffer.from(base64Data, 'base64');
    let wavBuf: Buffer;
    if (
      mimeType.toLowerCase().includes('wav') ||
      (raw.length >= 4 && raw.subarray(0, 4).toString('ascii') === 'RIFF')
    ) {
      wavBuf = raw;
    } else {
      const rate = parseSampleRateFromMime(mimeType);
      const numChannels = 1;
      const bitsPerSample = 16;
      const blockAlign = (numChannels * bitsPerSample) / 8;
      const byteRate = rate * blockAlign;
      const subchunk2Size = raw.length;
      const header = Buffer.alloc(44);
      header.write('RIFF', 0);
      header.writeUInt32LE(36 + subchunk2Size, 4);
      header.write('WAVE', 8);
      header.write('fmt ', 12);
      header.writeUInt32LE(16, 16);
      header.writeUInt16LE(1, 20);
      header.writeUInt16LE(numChannels, 22);
      header.writeUInt32LE(rate, 24);
      header.writeUInt32LE(byteRate, 28);
      header.writeUInt16LE(blockAlign, 32);
      header.writeUInt16LE(bitsPerSample, 34);
      header.write('data', 36);
      header.writeUInt32LE(subchunk2Size, 40);
      wavBuf = Buffer.concat([header, raw]);
    }

    if (ttsCache.size >= 100) {
      const firstKey = ttsCache.keys().next().value;
      if (firstKey !== undefined) ttsCache.delete(firstKey);
    }
    ttsCache.set(cacheKey, wavBuf);

    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.type('audio/wav').send(wavBuf);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    res.status(502).json({ error: detail });
  }
});

