import dns from 'node:dns/promises';
import net from 'node:net';
import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const MAX_FETCH_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
const FETCH_IMAGE_TIMEOUT_MS = 8000;
const MAX_REDIRECT_HOPS = 3;

const MAX_ANALYZE_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const ANALYZE_IMAGE_TIMEOUT_MS = 20000;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const CATALOG_DOMAINS_LIST = [
  'Hành chính – Pháp lý',
  'Y tế – Cộng đồng',
  'Giáo dục – Đại học',
  'Nghiên cứu khoa học',
  'Chuyển đổi số – CNTT',
  'Kinh doanh',
  'Marketing – Truyền thông',
  'Nhân sự',
  'Tài chính – Kế toán',
  'Xây dựng – Kỹ thuật',
  'Sản xuất – Vận hành',
  'Logistics',
  'Nông nghiệp – Môi trường',
  'Du lịch – Khách sạn',
  'Sự kiện – Hội thảo',
  'Cộng đồng – Thiện nguyện',
  'Pháp chế – Tuân thủ',
  'Mua sắm – Đấu thầu',
  'Bất động sản',
  'Chăm sóc khách hàng',
] as const;

const CATALOG_DOC_TYPES_LIST = [
  'Biên bản',
  'Đề cương',
  'Kế hoạch',
  'Báo cáo',
  'Quy trình SOP',
  'Tờ trình',
  'Đề xuất dự án',
  'Thỏa thuận khung',
  'Thông báo / Công văn',
  'Phiếu đánh giá / Khảo sát',
] as const;

const CATALOG_STYLES_LIST = [
  'Hành chính chuẩn',
  'Học thuật',
  'Doanh nghiệp gọn',
  'Chuyên sâu có bảng',
  'Cộng đồng dễ hiểu',
  'Song ngữ Việt – Anh',
] as const;

const BLOCK_TYPES = [
  'header-two-col',
  'banner',
  'title',
  'meta-grid',
  'paragraph',
  'table',
  'signature',
] as const;

const FetchImageBodySchema = z.object({
  url: z.string().trim().min(8).max(2048),
});

const AnalyzeTemplateBodySchema = z.object({
  imageBase64: z.string().min(32).max(15_000_000),
  mimeType: z.string().trim().min(5).max(80),
});

const LayoutBlockOutputSchema = z.object({
  id: z.string().min(1).max(80),
  type: z.enum(BLOCK_TYPES),
  label: z.string().max(400).default(''),
  content: z.string().max(4000).default(''),
  columns: z.array(z.string().max(160)).max(12).optional(),
});

const AnalyzeTemplateOutputSchema = z.object({
  blocked: z.boolean(),
  reason: z.string().max(500).optional(),
  title: z.string().max(200).optional().default(''),
  summary: z.string().max(600).optional().default(''),
  domain: z.string().max(120).optional().default('Kinh doanh'),
  docType: z.string().max(120).optional().default('Báo cáo'),
  style: z.string().max(120).optional().default('Doanh nghiệp gọn'),
  accentColor: z.string().max(20).optional().default('#0f2942'),
  secondaryColor: z.string().max(20).optional().default('#e2e8f0'),
  fontFamily: z.enum(['serif', 'sans']).optional().default('sans'),
  layoutBlocks: z.array(LayoutBlockOutputSchema).max(24).optional().default([]),
});

const TEMPLATE_LAYOUT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    blocked: { type: 'boolean' },
    reason: { type: 'string' },
    title: { type: 'string' },
    summary: { type: 'string' },
    domain: { type: 'string' },
    docType: { type: 'string' },
    style: { type: 'string' },
    accentColor: { type: 'string' },
    secondaryColor: { type: 'string' },
    fontFamily: { type: 'string', enum: ['serif', 'sans'] },
    layoutBlocks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          type: {
            type: 'string',
            enum: [...BLOCK_TYPES],
          },
          label: { type: 'string' },
          content: { type: 'string' },
          columns: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['id', 'type', 'label', 'content'],
      },
    },
  },
  required: [
    'blocked',
    'title',
    'summary',
    'domain',
    'docType',
    'style',
    'accentColor',
    'secondaryColor',
    'fontFamily',
    'layoutBlocks',
  ],
};

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true;
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isBlockedIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().split('%')[0];
  if (!ip) return true;
  if (ip === '::' || ip === '::1') return true;
  if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // fc00::/7 unique local
  if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
    return true; // fe80::/10 link-local
  }
  if (ip.startsWith('ff')) return true; // ff00::/8 multicast
  // IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1
  if (ip.startsWith('::ffff:')) {
    const tail = ip.slice('::ffff:'.length);
    if (net.isIPv4(tail)) {
      return isBlockedIpv4(tail);
    }
    const hexParts = tail.split(':');
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0], 16);
      const lo = parseInt(hexParts[1], 16);
      if (Number.isFinite(hi) && Number.isFinite(lo)) {
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isBlockedIpv4(ipv4);
      }
    }
    return true;
  }
  return false;
}

function isBlockedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) return isBlockedIpv4(ip);
  if (version === 6) return isBlockedIpv6(ip);
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower === 'localhost.localdomain' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal' ||
    lower === 'metadata'
  ) {
    return true;
  }
  if (net.isIP(lower)) {
    return isBlockedIp(lower);
  }
  return false;
}

async function validateExternalImageUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Đường dẫn URL ảnh không hợp lệ.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Chỉ hỗ trợ đường dẫn ảnh http:// hoặc https://.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('Đường dẫn ảnh không được chứa thông tin xác thực.');
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (isBlockedHostname(host)) {
    throw new Error('Không được phép tải ảnh từ địa chỉ mạng nội bộ hoặc localhost.');
  }

  if (!net.isIP(host)) {
    let records: Array<{ address: string }>;
    try {
      records = await dns.lookup(host, { all: true, verbatim: true });
    } catch {
      throw new Error('Không thể phân giải tên miền của đường dẫn ảnh.');
    }
    if (!records || records.length === 0) {
      throw new Error('Không tìm thấy địa chỉ máy chủ cho đường dẫn ảnh.');
    }
    for (const record of records) {
      if (isBlockedIp(record.address)) {
        throw new Error('Đường dẫn ảnh trỏ tới địa chỉ IP nội bộ không được phép.');
      }
    }
  }

  return parsed;
}

function normalizeImageMime(headerValue: string): string {
  const raw = headerValue.split(';')[0]?.trim().toLowerCase() || '';
  if (raw === 'image/jpg') return 'image/jpeg';
  return raw;
}

async function readResponseWithLimit(response: globalThis.Response, maxBytes: number): Promise<Buffer> {
  const contentLengthHeader = response.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      const err = new Error('Dung lượng ảnh vượt quá giới hạn 8 MB.');
      (err as Error & { statusCode?: number }).statusCode = 413;
      throw err;
    }
  }

  if (!response.body) {
    const ab = await response.arrayBuffer();
    if (ab.byteLength > maxBytes) {
      const err = new Error('Dung lượng ảnh vượt quá giới hạn 8 MB.');
      (err as Error & { statusCode?: number }).statusCode = 413;
      throw err;
    }
    return Buffer.from(ab);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        const err = new Error('Dung lượng ảnh vượt quá giới hạn 8 MB.');
        (err as Error & { statusCode?: number }).statusCode = 413;
        throw err;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks.map((c) => Buffer.from(c)));
}

function hasValidImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/gif') {
    return (
      buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export async function handleFetchImageRequest(req: Request, res: Response): Promise<void> {
  const parsed = FetchImageBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Vui lòng cung cấp đường dẫn URL ảnh hợp lệ.' });
    return;
  }

  const deadline = Date.now() + FETCH_IMAGE_TIMEOUT_MS;
  let currentUrl = parsed.data.url;

  try {
    let response: globalThis.Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
      const validated = await validateExternalImageUrl(currentUrl);
      const remainingMs = Math.max(500, deadline - Date.now());
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), remainingMs);

      try {
        response = await fetch(validated.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            Accept: 'image/png,image/jpeg,image/webp,image/gif',
            'User-Agent': 'SyllabusAI-ImageFetcher/1.0',
          },
        });
      } finally {
        clearTimeout(timer);
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || hop === MAX_REDIRECT_HOPS) {
          throw new Error('Đường dẫn ảnh chuyển hướng quá nhiều lần hoặc không hợp lệ.');
        }
        currentUrl = new URL(location, validated).toString();
        continue;
      }

      break;
    }

    if (!response) {
      throw new Error('Không thể kết nối tới đường dẫn ảnh.');
    }

    if (!response.ok) {
      res.status(400).json({
        error: `Không tải được ảnh từ đường dẫn (HTTP ${response.status}).`,
      });
      return;
    }

    const mimeType = normalizeImageMime(response.headers.get('content-type') || '');
    if (!mimeType.startsWith('image/') || !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
      res.status(400).json({
        error: 'Liên kết không trả về tệp ảnh hợp lệ (chỉ hỗ trợ PNG, JPG, WEBP, GIF).',
      });
      return;
    }

    const buffer = await readResponseWithLimit(response, MAX_FETCH_IMAGE_BYTES);
    if (buffer.length === 0 || !hasValidImageMagicBytes(buffer, mimeType)) {
      res.status(400).json({
        error: 'Dữ liệu trả về từ liên kết không phải là ảnh hợp lệ.',
      });
      return;
    }

    const base64 = buffer.toString('base64');
    res.json({
      dataUrl: `data:${mimeType};base64,${base64}`,
      base64,
      mimeType,
      sizeBytes: buffer.length,
    });
  } catch (err) {
    const isAbort =
      err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError');
    if (isAbort) {
      res.status(504).json({
        error: 'Hết thời gian chờ (8 giây) khi tải ảnh từ đường dẫn.',
      });
      return;
    }
    const statusCode =
      (err as Error & { statusCode?: number }).statusCode || 400;
    const message =
      err instanceof Error ? err.message : 'Không thể tải ảnh từ đường dẫn đã nhập.';
    res.status(statusCode).json({ error: message });
  }
}

function sanitizeHexColor(raw: string | undefined, fallback: string): string {
  const trimmed = (raw || '').trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9A-Fa-f]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

function pickBestMatch(raw: string | undefined, allowed: readonly string[], fallback: string): string {
  const cleaned = (raw || '').normalize('NFC').trim();
  if (!cleaned) return fallback;
  const exact = allowed.find((item) => item === cleaned);
  if (exact) return exact;
  const lower = cleaned.toLowerCase();
  const partial = allowed.find(
    (item) => item.toLowerCase().includes(lower) || lower.includes(item.toLowerCase())
  );
  return partial || fallback;
}

export async function handleAnalyzeTemplateImageRequest(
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

  const parsed = AnalyzeTemplateBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dữ liệu ảnh gửi phân tích không hợp lệ.' });
    return;
  }

  const normalizedMime = normalizeImageMime(parsed.data.mimeType);
  if (!ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime)) {
    res.status(400).json({
      error: 'Chỉ hỗ trợ phân tích ảnh định dạng PNG, JPG, WEBP hoặc GIF.',
    });
    return;
  }

  let cleanBase64 = parsed.data.imageBase64.trim();
  const dataUrlPrefixMatch = cleanBase64.match(/^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/s);
  if (dataUrlPrefixMatch) {
    cleanBase64 = dataUrlPrefixMatch[1].trim();
  }

  const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
  if (estimatedBytes <= 0 || estimatedBytes > MAX_ANALYZE_IMAGE_BYTES) {
    res.status(413).json({
      error: 'Dung lượng ảnh vượt quá giới hạn tối đa 10 MB.',
    });
    return;
  }

  const prompt = `Bạn là chuyên gia phân tích và dựng lại bố cục biểu mẫu tài liệu A4.
Hãy xem kỹ hình ảnh người dùng cung cấp và thực hiện 2 nhiệm vụ theo đúng thứ tự:

NHIỆM VỤ 1 — KIỂM TRA AN TOÀN BẮT BUỘC:
Hệ thống CHỈ hỗ trợ dựng lại mẫu tài liệu nội bộ, học thuật, doanh nghiệp, cộng đồng hoặc trang trí cá nhân.
Đặt "blocked": true và ghi "reason" bằng tiếng Việt ngắn gọn (1-2 câu) nếu ảnh có dấu hiệu là:
- Giấy tờ tùy thân nhà nước (CCCD, CMND, hộ chiếu, giấy phép lái xe, thẻ bảo hiểm y tế/xã hội nhà nước, visa...).
- Giấy tờ hộ tịch / chứng nhận sở hữu nhà nước (giấy khai sinh, đăng ký kết hôn, giấy chứng tử, sổ hộ khẩu, sổ đỏ / giấy chứng nhận quyền sử dụng đất, bằng cấp/chứng chỉ nhà nước có con dấu chính quyền...).
- Văn bản hoặc mẫu có **Quốc huy Việt Nam**, quốc huy/biểu trưng chủ quyền của bất kỳ quốc gia nào.
Nếu "blocked": true, để "layoutBlocks": [] và các trường còn lại để chuỗi rỗng mặc định.

NHIỆM VỤ 2 — PHÂN TÍCH & DỰNG LẠI BỐ CỤC (chỉ khi "blocked": false):
Trích xuất bố cục, màu chủ đạo, phông chữ và các khối nội dung để người dùng có thể chỉnh sửa trực tiếp thành mẫu A4 riêng:
- "title": Tên mẫu tài liệu gợi ý ngắn gọn bằng tiếng Việt (hoặc theo ngôn ngữ trên ảnh).
- "summary": Mô tả ngắn 1 câu về mục đích biểu mẫu.
- "domain": Chọn 1 giá trị khớp nhất từ danh sách: ${CATALOG_DOMAINS_LIST.join(' | ')}.
- "docType": Chọn 1 giá trị khớp nhất từ danh sách: ${CATALOG_DOC_TYPES_LIST.join(' | ')}.
- "style": Chọn 1 giá trị khớp nhất từ danh sách: ${CATALOG_STYLES_LIST.join(' | ')}.
- "accentColor": Mã màu hex 6 ký tự chính trên ảnh (ví dụ "#0f2942").
- "secondaryColor": Mã màu hex 6 ký tự phụ/nền nhạt trên ảnh (ví dụ "#f1f5f9").
- "fontFamily": "serif" nếu ảnh thiên về chữ có chân (Times New Roman, hành chính, học thuật), "sans" nếu chữ không chân hiện đại.
- "layoutBlocks": Mảng 4–10 khối bố cục theo đúng thứ tự từ trên xuống dưới của tờ giấy A4 trong ảnh. Mỗi khối gồm:
  + "id": mã duy nhất ngắn gọn (ví dụ "blk-1", "blk-2"...)
  + "type": một trong 7 loại:
    * "header-two-col": Đầu trang 2 cột (label = nội dung cột trái, content = nội dung cột phải, dùng \\n để xuống dòng).
    * "banner": Dải tiêu đề màu ngang (label = dòng nhỏ/tổ chức, content = tiêu đề lớn trên dải).
    * "title": Tiêu đề chính căn giữa (label = tên loại/tiêu đề chính, content = phụ đề/trích yếu nếu có).
    * "meta-grid": Lưới thông tin 2 cột (label = tiêu đề khối thông tin, content = các dòng dạng "Nhãn: Giá trị" ngăn cách bởi \\n).
    * "paragraph": Mục nội dung văn bản (label = tiêu đề mục in đậm, content = đoạn văn mẫu ngắn gọn mô phỏng đúng bố cục).
    * "table": Bảng kẻ ô (label = tiêu đề bảng, columns = mảng tên các cột, content = 2–4 dòng mẫu với các ô cách nhau bằng dấu "|").
    * "signature": Khu vực ký tên cuối trang (label = chức danh bên trái | bên phải, content = hướng dẫn ký tên hoặc nơi nhận bên trái \\n bên phải).

Lưu ý: Không sao chép y nguyên dữ liệu nhạy cảm cá nhân có trong ảnh (nếu có số điện thoại/email/số giấy tờ cụ thể, hãy thay bằng mẫu trung tính như "................" hoặc "[Nhập thông tin]"). Trả về JSON thuần đúng schema.`;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  try {
    const interactionPromise = ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: [
        {
          type: 'image',
          mime_type: normalizedMime,
          data: cleanBase64,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: TEMPLATE_LAYOUT_JSON_SCHEMA,
      },
      store: false,
    });

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => {
        const timeoutErr = new Error(
          'Hết thời gian chờ (20 giây) khi phân tích bố cục ảnh.'
        );
        (timeoutErr as Error & { statusCode?: number }).statusCode = 504;
        reject(timeoutErr);
      }, ANALYZE_IMAGE_TIMEOUT_MS);
    });

    const interaction = await Promise.race([interactionPromise, timeoutPromise]).finally(() => {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    });

    const rawText = (interaction.output_text || '').trim();
    if (!rawText) {
      res.status(502).json({
        error: 'Mô hình AI không trả về kết quả phân tích bố cục. Vui lòng thử ảnh rõ nét hơn.',
      });
      return;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      const match = rawText.match(/\{[\s\S]*\}/);
      if (!match) {
        res.status(502).json({ error: 'Không thể đọc cấu trúc JSON từ phản hồi phân tích ảnh.' });
        return;
      }
      parsedJson = JSON.parse(match[0]);
    }

    const validated = AnalyzeTemplateOutputSchema.safeParse(parsedJson);
    if (!validated.success) {
      res.status(502).json({
        error: 'Dữ liệu bố cục trả về chưa đúng định dạng. Vui lòng thử lại.',
      });
      return;
    }

    const data = validated.data;
    if (data.blocked) {
      res.json({
        blocked: true,
        reason: (
          data.reason ||
          'Hệ thống từ chối dựng mẫu từ hình ảnh này vì liên quan đến giấy tờ tùy thân, hộ tịch nhà nước hoặc quốc huy. Chỉ hỗ trợ mẫu nội bộ, học thuật, doanh nghiệp và trang trí cá nhân.'
        ).normalize('NFC'),
        title: '',
        summary: '',
        domain: 'Kinh doanh',
        docType: 'Báo cáo',
        style: 'Doanh nghiệp gọn',
        accentColor: '#0f2942',
        secondaryColor: '#e2e8f0',
        fontFamily: 'sans' as const,
        layoutBlocks: [],
      });
      return;
    }

    const normalizedBlocks = (data.layoutBlocks || []).map((blk, idx) => ({
      id: (blk.id || `blk-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || `blk-${idx + 1}`,
      type: blk.type,
      label: (blk.label || '').normalize('NFC').trim(),
      content: (blk.content || '').normalize('NFC').trim(),
      ...(Array.isArray(blk.columns) && blk.columns.length > 0
        ? { columns: blk.columns.map((c) => c.normalize('NFC').trim()).filter(Boolean) }
        : {}),
    }));

    if (normalizedBlocks.length === 0) {
      normalizedBlocks.push(
        {
          id: 'blk-1',
          type: 'title',
          label: (data.title || 'MẪU TÀI LIỆU MỚI').normalize('NFC').trim(),
          content: (data.summary || '').normalize('NFC').trim(),
        },
        {
          id: 'blk-2',
          type: 'paragraph',
          label: '1. Nội dung chính',
          content: 'Nhập nội dung chi tiết cho biểu mẫu của bạn tại đây.',
        }
      );
    }

    res.json({
      blocked: false,
      title: (data.title || 'Mẫu tài liệu dựng từ ảnh').normalize('NFC').trim(),
      summary: (
        data.summary || 'Biểu mẫu A4 được phân tích và dựng lại từ hình ảnh tham khảo.'
      )
        .normalize('NFC')
        .trim(),
      domain: pickBestMatch(data.domain, CATALOG_DOMAINS_LIST, 'Kinh doanh'),
      docType: pickBestMatch(data.docType, CATALOG_DOC_TYPES_LIST, 'Báo cáo'),
      style: pickBestMatch(data.style, CATALOG_STYLES_LIST, 'Doanh nghiệp gọn'),
      accentColor: sanitizeHexColor(data.accentColor, '#0f2942'),
      secondaryColor: sanitizeHexColor(data.secondaryColor, '#f1f5f9'),
      fontFamily: data.fontFamily === 'serif' ? 'serif' : 'sans',
      layoutBlocks: normalizedBlocks,
    });
  } catch (err) {
    const statusCode =
      (err as Error & { statusCode?: number }).statusCode || 502;
    const message =
      err instanceof Error
        ? err.message
        : 'Không thể phân tích bố cục từ hình ảnh lúc này. Vui lòng thử lại.';
    res.status(statusCode).json({ error: message });
  }
}
