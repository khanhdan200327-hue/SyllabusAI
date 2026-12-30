import type { CoverAspect, CoverDesignMeta } from './coverStore.ts';

type PdfJsModule = typeof import('pdfjs-dist');
let pdfjsPromise: Promise<PdfJsModule> | null = null;

function ensurePdfBrowserPolyfills(): void {
  const g = globalThis as Record<string, unknown>;
  if (typeof g.Iterator === 'undefined') {
    class IteratorShim {}
    g.Iterator = IteratorShim;
  }
  const iterProto = (g.Iterator as { prototype?: Record<string, unknown> })?.prototype;
  if (iterProto && typeof iterProto.join !== 'function') {
    iterProto.join = function join(this: Iterable<unknown>, separator?: string) {
      return [...this].join(separator);
    };
  }
  const promiseCtor = Promise as unknown as Record<string, unknown>;
  if (typeof promiseCtor.withResolvers !== 'function') {
    promiseCtor.withResolvers = function withResolvers<T>() {
      let resolve!: (value: T | PromiseLike<T>) => void;
      let reject!: (reason?: unknown) => void;
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    };
  }
}

async function loadPdfJs(): Promise<PdfJsModule> {
  ensurePdfBrowserPolyfills();
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((mod) => {
      try {
        mod.GlobalWorkerOptions.workerSrc = new URL(
          'pdfjs-dist/build/pdf.worker.min.mjs',
          import.meta.url
        ).toString();
      } catch {
        // Fallback an toàn nếu bundler không resolve được import.meta.url
      }
      return mod;
    });
  }
  return pdfjsPromise;
}

/**
 * Kết xuất trang 1 của tệp PDF thành ảnh PNG (DataURL) sắc nét trên trình duyệt.
 */
export async function renderPdfFirstPageToDataUrl(
  file: File
): Promise<{ dataUrl: string; aspect: CoverAspect }> {
  const pdfjsLib = await loadPdfJs();
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  try {
    const page = await pdf.getPage(1);
    const rawViewport = page.getViewport({ scale: 1 });
    const isPortrait = rawViewport.height >= rawViewport.width;
    const targetWidth = isPortrait ? 1240 : 1600;
    const scale = Math.min(2.6, Math.max(0.8, targetWidth / Math.max(1, rawViewport.width)));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không khởi tạo được khung vẽ canvas.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvas,
      canvasContext: ctx,
      viewport,
    }).promise;

    return {
      dataUrl: canvas.toDataURL('image/png'),
      aspect: isPortrait ? 'a4' : '16:9',
    };
  } finally {
    await loadingTask.destroy();
  }
}

/**
 * Tạo ảnh bìa dự phòng từ nội dung trang 1 khi tệp DOCX/PDF không có ảnh nhúng hoặc không render trực tiếp được.
 */
export function renderCoverDesignToDataUrl(
  design: CoverDesignMeta,
  aspect: CoverAspect
): Promise<string> {
  return new Promise((resolve, reject) => {
    const width = aspect === 'a4' ? 1240 : 1920;
    const height = aspect === 'a4' ? 1754 : 1080;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Không khởi tạo được canvas để xuất ảnh bìa.'));
      return;
    }

    const loadImage = (src: string) =>
      new Promise<HTMLImageElement | null>((res) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => res(img);
        img.onerror = () => res(null);
        img.src = src;
      });

    void (async () => {
      // Nền màu
      ctx.fillStyle = design.backgroundColor || '#0f2942';
      ctx.fillRect(0, 0, width, height);

      // Ảnh nền cover (object-fit: cover)
      if (design.backgroundDataUrl) {
        const bgImg = await loadImage(design.backgroundDataUrl);
        if (bgImg) {
          const imgRatio = bgImg.width / Math.max(1, bgImg.height);
          const canvasRatio = width / height;
          let sx = 0;
          let sy = 0;
          let sw = bgImg.width;
          let sh = bgImg.height;
          if (imgRatio > canvasRatio) {
            sw = bgImg.height * canvasRatio;
            sx = (bgImg.width - sw) / 2;
          } else {
            sh = bgImg.width / canvasRatio;
            sy = (bgImg.height - sh) / 2;
          }
          ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, width, height);
        }
      }

      // Lớp phủ tối
      const overlayAlpha = Math.min(60, Math.max(0, design.overlayOpacity)) / 100;
      if (overlayAlpha > 0) {
        ctx.fillStyle = `rgba(2, 6, 23, ${overlayAlpha})`;
        ctx.fillRect(0, 0, width, height);
      }

      // Dải màu trang trí
      const accent = design.accentColor || '#0F9D81';
      if (design.bandStyle === 'bottom') {
        ctx.fillStyle = accent;
        ctx.fillRect(0, height - Math.round(height * 0.08), width, Math.round(height * 0.08));
      } else if (design.bandStyle === 'left') {
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, Math.round(width * 0.035), height);
      } else if (design.bandStyle === 'top_bottom') {
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, width, Math.round(height * 0.035));
        ctx.fillRect(0, height - Math.round(height * 0.045), width, Math.round(height * 0.045));
      }

      // Khung viền trang trí
      const pad = Math.round(Math.min(width, height) * 0.045);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      if (design.borderStyle === 'thin') {
        ctx.lineWidth = Math.round(Math.min(width, height) * 0.004);
        ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
      } else if (design.borderStyle === 'double') {
        ctx.lineWidth = Math.round(Math.min(width, height) * 0.005);
        ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
        const inset = Math.round(pad * 0.35);
        ctx.strokeStyle = accent;
        ctx.lineWidth = Math.round(Math.min(width, height) * 0.003);
        ctx.strokeRect(
          pad + inset,
          pad + inset,
          width - (pad + inset) * 2,
          height - (pad + inset) * 2
        );
      } else if (design.borderStyle === 'corners') {
        const len = Math.round(Math.min(width, height) * 0.1);
        ctx.strokeStyle = accent;
        ctx.lineWidth = Math.round(Math.min(width, height) * 0.009);
        ctx.beginPath();
        // Top-left
        ctx.moveTo(pad, pad + len);
        ctx.lineTo(pad, pad);
        ctx.lineTo(pad + len, pad);
        // Top-right
        ctx.moveTo(width - pad - len, pad);
        ctx.lineTo(width - pad, pad);
        ctx.lineTo(width - pad, pad + len);
        // Bottom-left
        ctx.moveTo(pad, height - pad - len);
        ctx.lineTo(pad, height - pad);
        ctx.lineTo(pad + len, height - pad);
        // Bottom-right
        ctx.moveTo(width - pad - len, height - pad);
        ctx.lineTo(width - pad, height - pad);
        ctx.lineTo(width - pad, height - pad - len);
        ctx.stroke();
      }

      // Logo / ảnh chèn
      if (design.logoOverlay?.dataUrl) {
        const logoImg = await loadImage(design.logoOverlay.dataUrl);
        if (logoImg) {
          const targetW = (width * Math.min(60, Math.max(5, design.logoOverlay.scalePct))) / 100;
          const ratio = logoImg.height / Math.max(1, logoImg.width);
          const targetH = targetW * ratio;
          const cx = (width * design.logoOverlay.xPct) / 100;
          const cy = (height * design.logoOverlay.yPct) / 100;
          ctx.drawImage(logoImg, cx - targetW / 2, cy - targetH / 2, targetW, targetH);
        }
      }

      // Các lớp Sticker / Nhãn dán (sắp xếp theo zIndex)
      if (design.stickers && design.stickers.length > 0) {
        const sortedStickers = [...design.stickers].sort((a, b) => a.zIndex - b.zIndex);
        for (const stk of sortedStickers) {
          const src =
            stk.kind === 'builtin_svg' && stk.svgTemplate
              ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
                  stk.svgTemplate.replaceAll('{{COLOR}}', stk.color || '#ffffff')
                )}`
              : stk.dataUrl || '';
          if (!src) continue;
          const stkImg = await loadImage(src);
          if (!stkImg) continue;

          const targetW = (width * Math.min(85, Math.max(4, stk.widthPct))) / 100;
          const ratio =
            stk.aspectRatio || stkImg.height / Math.max(1, stkImg.width) || 1;
          const targetH = targetW * ratio;
          const cx = (width * stk.xPct) / 100;
          const cy = (height * stk.yPct) / 100;

          ctx.save();
          ctx.globalAlpha = Math.min(1, Math.max(0.1, stk.opacity / 100));
          ctx.translate(cx, cy);
          ctx.rotate(((stk.rotation || 0) * Math.PI) / 180);
          ctx.scale(stk.flipX ? -1 : 1, stk.flipY ? -1 : 1);
          ctx.drawImage(stkImg, -targetW / 2, -targetH / 2, targetW, targetH);
          ctx.restore();
        }
      }

      // Các lớp chữ (đơn vị, tiêu đề, phụ đề, năm)
      const scaleFactor = aspect === 'a4' ? width / 560 : width / 800;
      const drawWrappedText = (
        text: string,
        x: number,
        y: number,
        maxWidth: number,
        lineHeight: number,
        align: CanvasTextAlign
      ): number => {
        ctx.textAlign = align;
        const words = text.split(/\s+/);
        const lines: string[] = [];
        let current = '';
        for (const word of words) {
          const test = current ? `${current} ${word}` : word;
          if (ctx.measureText(test).width > maxWidth && current) {
            lines.push(current);
            current = word;
          } else {
            current = test;
          }
        }
        if (current) lines.push(current);
        lines.forEach((line, idx) => {
          ctx.fillText(line, x, y + idx * lineHeight);
        });
        return y + lines.length * lineHeight;
      };

      const marginX = Math.round(width * 0.09);
      const maxTextW = width - marginX * 2;
      const yAnchors: Record<'unit' | 'title' | 'subtitle' | 'year', number> = {
        unit: aspect === 'a4' ? height * 0.22 : height * 0.26,
        title: aspect === 'a4' ? height * 0.39 : height * 0.44,
        subtitle: aspect === 'a4' ? height * 0.57 : height * 0.63,
        year: aspect === 'a4' ? height * 0.8 : height * 0.8,
      };

      for (const layer of design.textLayers) {
        if (!layer.enabled || !layer.text.trim()) continue;
        const px = Math.round(layer.fontSize * scaleFactor);
        const weight = layer.id === 'title' ? '800' : layer.id === 'unit' || layer.id === 'year' ? '700' : '500';
        ctx.font = `${weight} ${px}px "${layer.fontFamily}", sans-serif`;
        ctx.fillStyle = layer.color || '#ffffff';
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = Math.round(px * 0.25);
        ctx.shadowOffsetY = Math.round(px * 0.08);

        const x =
          layer.align === 'left'
            ? marginX
            : layer.align === 'right'
              ? width - marginX
              : width / 2;

        drawWrappedText(
          layer.text.trim(),
          x,
          yAnchors[layer.id],
          maxTextW,
          Math.round(px * 1.28),
          layer.align
        );
      }

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      resolve(canvas.toDataURL('image/png'));
    })();
  });
}
