import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  getProviderStatuses,
  runAutofillAdapter,
  runBatchCycleUpdateAdapter,
  runConsultAssistantAdapter,
  runDraftAssistantAdapter,
  runDraftAssistantTtsAdapter,
  runParseTemplateAdapter,
  runRewriteAdapter,
  runSuggestTemplatesAdapter,
  runSupportChatAdapter,
} from '../llm-adapters/index.ts';
import { requireAuth } from '../middleware/auth.ts';
import { extractCoverAndBodyFromFile } from '../services/coverExtractor.ts';
import { handleAnalyzeTemplateImageRequest } from '../services/imageTemplateBuilder.ts';
import { handleDraftPreExportRequest, handleFillStandardFormRequest } from '../services/preExportDrafter.ts';
import { handleTtsRequest } from '../services/tts.ts';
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
  style: z.string().max(100).optional(),
  docType: z.string().max(100).optional(),
  domain: z.string().max(100).optional(),
  accentColor: z.string().max(40).optional(),
  organization: z.string().max(250).optional(),
  superiorOrg: z.string().max(250).optional(),
  docNumber: z.string().max(120).optional(),
  recipientLine: z.string().max(300).optional(),
  location: z.string().max(200).optional(),
  dateLabel: z.string().max(100).optional(),
  signer: z.string().max(200).optional(),
  signerFullName: z.string().max(200).optional(),
  stampImageDataUrl: z.string().max(4_000_000).optional(),
  stampOffsetX: z.number().min(-120).max(120).optional(),
  signatureImageDataUrl: z.string().max(4_000_000).optional(),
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

// Suggest 6 diverse professional templates based on user description / topic
apiRouter.post('/documents/suggest-templates', requireAuth, async (req, res) => {
  try {
    const topicDescription = String(req.body?.topicDescription || '').trim();
    const filterKeyword = String(req.body?.filterKeyword || '').trim();
    const model = String(req.body?.model || 'gemini-3.5-flash-lite').trim();
    if (!topicDescription) {
      res.status(400).json({ error: 'Vui lòng cung cấp mô tả chủ đề tài liệu.' });
      return;
    }
    const templates = await runSuggestTemplatesAdapter({
      topicDescription,
      filterKeyword,
      model,
    });
    res.json({ templates });
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : 'Không thể đề xuất mẫu tài liệu lúc này.';
    res.status(502).json({ error: msg });
  }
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

const ConsultAssistantRequestSchema = z.object({
  message: z.string().min(1).max(4000),
  language: z
    .enum(['vi-VN', 'en-US', 'en-GB', 'ja-JP', 'ko-KR', 'zh-CN', 'fr-FR'])
    .optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(2000),
      })
    )
    .max(8)
    .optional(),
  candidateTemplates: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        code: z.string().max(24),
        title: z.string().min(1).max(200),
        domain: z.string().max(120),
        description: z.string().max(240).optional(),
      })
    )
    .max(40)
    .default([]),
});

apiRouter.post('/assistant/consult', requireAuth, async (req, res) => {
  const rateKey = `consult:${(req as { user?: { uid?: string } }).user?.uid || req.ip || 'anon'}`;
  if (!checkSupportRateLimit(rateKey)) {
    res.status(429).json({
      error: 'Bạn gửi yêu cầu hơi nhanh. Vui lòng đợi khoảng 1 phút rồi thử lại nhé.',
    });
    return;
  }

  const parsed = ConsultAssistantRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Nội dung yêu cầu tư vấn không hợp lệ.' });
    return;
  }

  try {
    const result = await runConsultAssistantAdapter({
      message: parsed.data.message,
      history: parsed.data.history,
      language: parsed.data.language,
      candidateTemplates: parsed.data.candidateTemplates,
    });
    res.json(result);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Không thể kết nối Trợ lý tư vấn AI lúc này. Vui lòng thử lại sau.';
    res.status(502).json({ error: message });
  }
});

apiRouter.post('/templates/analyze-image', requireAuth, async (req, res) => {
  const rateKey = `imgtpl:${(req as { user?: { uid?: string } }).user?.uid || req.ip || 'anon'}`;
  if (!checkSupportRateLimit(rateKey)) {
    res.status(429).json({
      error: 'Bạn gửi yêu cầu phân tích ảnh hơi nhanh. Vui lòng đợi khoảng 1 phút rồi thử lại.',
    });
    return;
  }
  await handleAnalyzeTemplateImageRequest(req, res);
});

apiRouter.post('/templates/draft-pre-export', requireAuth, async (req, res) => {
  const rateKey = `draftpre:${(req as { user?: { uid?: string } }).user?.uid || req.ip || 'anon'}`;
  if (!checkSupportRateLimit(rateKey)) {
    res.status(429).json({
      error: 'Bạn gửi yêu cầu biên soạn hơi nhanh. Vui lòng đợi khoảng 1 phút rồi thử lại.',
    });
    return;
  }
  await handleDraftPreExportRequest(req, res);
});

apiRouter.post('/templates/fill-standard-form', requireAuth, async (req, res) => {
  const rateKey = `fillstd:${(req as { user?: { uid?: string } }).user?.uid || req.ip || 'anon'}`;
  if (!checkSupportRateLimit(rateKey)) {
    res.status(429).json({
      error: 'Bạn gửi yêu cầu điền biểu mẫu hơi nhanh. Vui lòng đợi khoảng 1 phút rồi thử lại.',
    });
    return;
  }
  await handleFillStandardFormRequest(req, res);
});

apiRouter.post('/tts', handleTtsRequest);

