import type { Request, Response } from 'express';

const ttsCache = new Map<string, Buffer>();

export function cleanTtsText(input: string): string {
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

export function parseSampleRateFromMime(mimeType: string): number {
  const match = mimeType.match(/rate=(\d+)/i);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed >= 8000 && parsed <= 48000) {
      return parsed;
    }
  }
  return 24000;
}

export async function handleTtsRequest(req: Request, res: Response): Promise<void> {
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
}
