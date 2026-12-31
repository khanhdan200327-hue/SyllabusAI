import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const PRE_EXPORT_DRAFT_TIMEOUT_MS = 20000;

const PreExportDraftRequestSchema = z.object({
  userRequest: z.string().trim().min(3).max(12000),
  templateName: z.string().trim().min(1).max(240),
  templateStyle: z.string().max(120).optional().default(''),
  templateDomain: z.string().max(120).optional().default(''),
  templateDocType: z.string().max(120).optional().default(''),
  sections: z
    .array(
      z.object({
        id: z.string().max(120).optional(),
        heading: z.string().trim().min(1).max(240),
      })
    )
    .min(1)
    .max(24),
});

const PreExportDraftOutputSchema = z.object({
  title: z.string().max(240).optional().default(''),
  organization: z.string().max(240).optional().default(''),
  parentOrg: z.string().max(240).optional().default(''),
  locationDate: z.string().max(200).optional().default(''),
  recipient: z.string().max(300).optional().default(''),
  signerTitle: z.string().max(200).optional().default(''),
  sections: z
    .array(
      z.object({
        heading: z.string().max(260),
        body: z.string().max(8000),
      })
    )
    .min(1)
    .max(24),
});

const PRE_EXPORT_DRAFT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    organization: { type: 'string' },
    parentOrg: { type: 'string' },
    locationDate: { type: 'string' },
    recipient: { type: 'string' },
    signerTitle: { type: 'string' },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['heading', 'body'],
      },
    },
  },
  required: [
    'title',
    'organization',
    'parentOrg',
    'locationDate',
    'recipient',
    'signerTitle',
    'sections',
  ],
};

function stripSuffixes(text: string): string {
  return (text || '')
    .normalize('NFC')
    .replace(/\s*\(\s*Áp dụng chuyên biệt cho[^)]*\)\s*\.?/gi, '')
    .replace(/\s*\(\s*Chủ đề:[^)]*\)\s*/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export async function handleDraftPreExportRequest(
  req: Request,
  res: Response
): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error:
        'Chưa cấu hình khóa dịch vụ Gemini trên máy chủ (GEMINI_API_KEY). Vui lòng kiểm tra mục Settings > Secrets.',
    });
    return;
  }

  const parsed = PreExportDraftRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Dữ liệu yêu cầu biên soạn nội dung không hợp lệ.',
    });
    return;
  }

  const {
    userRequest,
    templateName,
    templateStyle,
    templateDomain,
    templateDocType,
    sections,
  } = parsed.data;

  const cleanedHeadings = sections.map((s, idx) => ({
    order: idx + 1,
    heading: stripSuffixes(s.heading),
  }));

  const prompt = `Bạn là chuyên gia biên soạn tài liệu nghiệp vụ tại Việt Nam.
Hãy biên soạn nội dung hoàn chỉnh, súc tích và sẵn sàng xuất bản Word/PDF cho biểu mẫu dưới đây dựa STRICTLY trên yêu cầu của người dùng.

YÊU CẦU GỐC CỦA NGƯỜI DÙNG:
"""${userRequest}"""

THÔNG TIN MẪU ĐÃ CHỌN:
- Tên mẫu: ${stripSuffixes(templateName)}
- Lĩnh vực: ${templateDomain || 'Nội bộ / Doanh nghiệp'}
- Loại văn bản: ${templateDocType || 'Văn bản nghiệp vụ'}
- Phong cách trình bày: ${templateStyle || 'Chuyên nghiệp'}

DANH SÁCH CÁC MỤC CẦN BIÊN SOẠN (${cleanedHeadings.length} mục):
${cleanedHeadings.map((h) => `${h.order}. ${h.heading}`).join('\n')}

QUY TẮC BẮT BUỘC:
1. Trả về đúng cấu trúc JSON:
   - "title": Tiêu đề văn bản ngắn gọn, sát yêu cầu người dùng (không kèm hậu tố trong ngoặc kiểu "(Hành chính chuẩn)").
   - "organization": Tên đơn vị/cơ quan ban hành phù hợp ngữ cảnh; nếu yêu cầu không nêu tên cụ thể thì ghi "[Cần bổ sung]".
   - "parentOrg": Tên cơ quan chủ quản (nếu phong cách hành chính và có căn cứ; nếu không thì để "" hoặc "[Cần bổ sung]").
   - "locationDate": Địa danh và ngày tháng nếu người dùng có nêu; nếu KHÔNG nêu trong yêu cầu thì ghi "[Cần bổ sung địa danh], ngày [Cần bổ sung]".
   - "recipient": Dòng Kính gửi (nếu loại văn bản cần, còn không để "").
   - "signerTitle": Chức danh người ký phù hợp (VD: "TRƯỞNG BAN TỔ CHỨC", "ĐẠI DIỆN CÁC BÊN", "THỦ TRƯỞNG ĐƠN VỊ"...).
   - "sections": Mảng gồm ĐÚNG ${cleanedHeadings.length} phần tử tương ứng theo thứ tự danh sách mục ở trên, mỗi phần tử có:
     + "heading": Tiêu đề mục rõ ràng, đã lược bỏ mọi hậu tố lặp dạng "(Áp dụng chuyên biệt cho ... — phong cách ...)".
     + "body": Nội dung đoạn văn tiếng Việt thực tế, chuẩn mực (2–4 câu hoặc ý gạch đầu dòng gọn gàng cho mỗi mục), bám sát yêu cầu của người dùng.
2. TUYỆT ĐỐI KHÔNG tự bịa số liệu, ngày tháng, mã số hồ sơ, địa chỉ, số điện thoại, số tiền hay tên riêng không có trong yêu cầu người dùng. Mọi chỗ thiếu dữ kiện thật hãy đặt ghi chú ngắn "[Cần bổ sung]".
3. Chỉ trả về JSON thuần đúng schema, không kèm chữ giải thích bên ngoài.`;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  try {
    const interactionPromise = ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PRE_EXPORT_DRAFT_JSON_SCHEMA,
      },
      store: false,
    });

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const timeoutErr = new Error(
          'Quá thời gian chờ (20 giây) khi AI biên soạn nội dung.'
        );
        (timeoutErr as Error & { statusCode?: number }).statusCode = 504;
        reject(timeoutErr);
      }, PRE_EXPORT_DRAFT_TIMEOUT_MS);
    });

    const interaction = await Promise.race([interactionPromise, timeoutPromise]).finally(() => {
      if (timer) clearTimeout(timer);
    });

    const rawText = (interaction.output_text || '').trim();
    if (!rawText) {
      res.status(502).json({
        error: 'Mô hình AI chưa trả về nội dung biên soạn. Vui lòng thử lại.',
      });
      return;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      const match = rawText.match(/\{[\s\S]*\}/);
      if (!match) {
        res.status(502).json({
          error: 'Phản hồi biên soạn chưa đúng định dạng JSON. Vui lòng thử lại.',
        });
        return;
      }
      parsedJson = JSON.parse(match[0]);
    }

    const validated = PreExportDraftOutputSchema.safeParse(parsedJson);
    if (!validated.success) {
      res.status(502).json({
        error: 'Cấu trúc nội dung AI trả về chưa hợp lệ. Vui lòng thử lại.',
      });
      return;
    }

    const data = validated.data;
    res.json({
      title: stripSuffixes(data.title),
      organization: stripSuffixes(data.organization),
      parentOrg: stripSuffixes(data.parentOrg),
      locationDate: stripSuffixes(data.locationDate),
      recipient: stripSuffixes(data.recipient),
      signerTitle: stripSuffixes(data.signerTitle),
      sections: data.sections.map((s) => ({
        heading: stripSuffixes(s.heading),
        body: stripSuffixes(s.body),
      })),
    });
  } catch (err) {
    const statusCode = (err as Error & { statusCode?: number }).statusCode || 502;
    const message =
      err instanceof Error
        ? err.message
        : 'Không thể biên soạn nội dung tự động lúc này. Vui lòng thử lại.';
    res.status(statusCode).json({ error: message });
  }
}

const FillStandardFormRequestSchema = z.object({
  userRequest: z.string().trim().min(2).max(12000),
  templateId: z.string().trim().min(1).max(60),
  templateTitle: z.string().trim().min(1).max(240),
  domain: z.string().max(160).optional().default(''),
  fields: z.array(z.object({ key: z.string(), label: z.string() })).max(40).default([]),
  checkboxes: z
    .array(z.object({ key: z.string(), label: z.string().optional(), options: z.array(z.string()) }))
    .max(12)
    .default([]),
  sections: z
    .array(z.object({ key: z.string(), heading: z.string(), hasTextArea: z.boolean().optional() }))
    .max(20)
    .default([]),
  tables: z
    .array(
      z.object({
        key: z.string(),
        title: z.string().optional(),
        columns: z.array(z.string()),
        rowCount: z.number().int().min(1).max(12),
      })
    )
    .max(6)
    .default([]),
});

export async function handleFillStandardFormRequest(
  req: Request,
  res: Response
): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error:
        'Chưa cấu hình khóa dịch vụ Gemini trên máy chủ (GEMINI_API_KEY). Vui lòng kiểm tra mục Settings > Secrets.',
    });
    return;
  }

  const parsed = FillStandardFormRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dữ liệu yêu cầu điền biểu mẫu không hợp lệ.' });
    return;
  }

  const { userRequest, templateId, templateTitle, domain, fields, checkboxes, sections, tables } = parsed.data;
  const isMedicalForm =
    /y te|cham soc suc khoe|don thuoc|phieu kham|xet nghiem/i.test(`${domain} ${templateTitle}`) ||
    ['std-05', 'std-06', 'std-07'].includes(templateId) ||
    /^std-addon-0(1[1-9]|20)$/.test(templateId);

  const medicalSafetyRule = isMedicalForm
    ? `\n4. KHÓA AN TOÀN Y TẾ BẮT BUỘC: TUYỆT ĐỐI KHÔNG tự chẩn đoán bệnh, KHÔNG tự gợi ý/điền tên thuốc, hoạt chất, liều lượng, đường dùng, số ngày uống hay chỉ số xét nghiệm không do người dùng cung cấp nguyên văn. Với mọi ô chẩn đoán, đơn thuốc, liều dùng, kết quả xét nghiệm chưa có dữ kiện thật trong yêu cầu, PHẢI để chuỗi rỗng "" để bác sĩ trực tiếp nhập tay.`
    : '';

  const fillableSections = sections.filter((s) => s.hasTextArea !== false);
  const prompt = `Bạn là chuyên gia điền biểu mẫu nghiệp vụ chuẩn Việt Nam.
Hãy CHỈ điền giá trị phù hợp vào các trường/ô trống của biểu mẫu dưới đây dựa STRICTLY trên yêu cầu người dùng. TUYỆT ĐỐI KHÔNG đổi cấu trúc, KHÔNG thêm/bớt tên trường hay cột bảng.

YÊU CẦU CỦA NGƯỜI DÙNG:
"""${userRequest}"""

BIỂU MẪU ĐANG CHỌN: ${templateTitle} (${domain})

CÁC TRƯỜNG ĐIỀN (key: label):
${fields.map((f) => `- "${f.key}": ${f.label}`).join('\n') || '(Không có)'}

CÁC NHÓM Ô TÍCH (chọn đúng chuỗi trong options nếu yêu cầu có đề cập, không thì để []):
${checkboxes.map((c) => `- "${c.key}" (${c.label || ''}): [${c.options.join(', ')}]`).join('\n') || '(Không có)'}

CÁC MỤC NỘI DUNG (key: heading):
${fillableSections.map((s) => `- "${s.key}": ${s.heading}`).join('\n') || '(Không có)'}

CÁC BẢNG DỮ LIỆU (key: columns, số dòng gợi ý):
${tables.map((t) => `- "${t.key}" (${t.title || ''}): cột [${t.columns.join(' | ')}], điền tối đa ${t.rowCount} dòng`).join('\n') || '(Không có)'}

QUY TẮC:
1. Chỉ trả JSON thuần gồm đúng các khóa:
{
  "superiorOrg": "tên cơ quan chủ quản nếu có, không thì để \"\"",
  "orgName": "tên cơ quan/đơn vị nếu có, không thì để \"\"",
  "docNumber": "giữ rỗng \"\" nếu không nêu số ký hiệu",
  "locationDate": "địa danh, ngày... nếu có, không thì để \"\"",
  "recipient": "Kính gửi nếu có, không thì để \"\"",
  "fields": { "<key>": "<giá trị>" },
  "checkboxes": { "<key>": ["<option khớp>"] },
  "sections": { "<key>": "<nội dung tiếng Việt súc tích, chuẩn mực>" },
  "tables": { "<key>": [ ["ô1", "ô2", ...] ] }
}
2. KHÔNG tự bịa mã số định danh, CCCD, số tiền, địa chỉ, số điện thoại nếu người dùng không cung cấp — để chuỗi rỗng "" hoặc "[Cần bổ sung]".
3. Mỗi dòng trong "tables[key]" phải có ĐÚNG số phần tử bằng số cột tương ứng.${medicalSafetyRule}`;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  try {
    const interactionPromise = ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
      },
      store: false,
    });

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const timeoutErr = new Error('Quá thời gian chờ (20 giây) khi AI điền biểu mẫu.');
        (timeoutErr as Error & { statusCode?: number }).statusCode = 504;
        reject(timeoutErr);
      }, PRE_EXPORT_DRAFT_TIMEOUT_MS);
    });

    const interaction = await Promise.race([interactionPromise, timeoutPromise]).finally(() => {
      if (timer) clearTimeout(timer);
    });

    const rawText = (interaction.output_text || '').trim();
    const match = rawText.match(/\{[\s\S]*\}/);
    const jsonObj = match ? JSON.parse(match[0]) : JSON.parse(rawText);

    res.json({
      superiorOrg: typeof jsonObj?.superiorOrg === 'string' ? jsonObj.superiorOrg.normalize('NFC').trim() : '',
      orgName: typeof jsonObj?.orgName === 'string' ? jsonObj.orgName.normalize('NFC').trim() : '',
      docNumber: typeof jsonObj?.docNumber === 'string' ? jsonObj.docNumber.normalize('NFC').trim() : '',
      locationDate: typeof jsonObj?.locationDate === 'string' ? jsonObj.locationDate.normalize('NFC').trim() : '',
      recipient: typeof jsonObj?.recipient === 'string' ? jsonObj.recipient.normalize('NFC').trim() : '',
      fields: jsonObj?.fields && typeof jsonObj.fields === 'object' ? jsonObj.fields : {},
      checkboxes: jsonObj?.checkboxes && typeof jsonObj.checkboxes === 'object' ? jsonObj.checkboxes : {},
      sections: jsonObj?.sections && typeof jsonObj.sections === 'object' ? jsonObj.sections : {},
      tables: jsonObj?.tables && typeof jsonObj.tables === 'object' ? jsonObj.tables : {},
    });
  } catch (err) {
    const statusCode = (err as Error & { statusCode?: number }).statusCode || 502;
    const message =
      err instanceof Error ? err.message : 'Không thể điền biểu mẫu tự động lúc này.';
    res.status(statusCode).json({ error: message });
  }
}

