/**
 * Xử lý tách nền trắng / sáng đặc ngay trên trình duyệt bằng Canvas API
 * dùng thuật toán flood-fill từ 4 viền ảnh kèm làm mềm biên (anti-alias feathering)
 * để giữ nguyên các chi tiết trắng nằm bên trong vật thể.
 */

export function detectLightBackground(dataUrl: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = Math.min(96, Math.max(16, img.naturalWidth || 64));
        const h = Math.min(96, Math.max(16, img.naturalHeight || 64));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(false);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const { data } = ctx.getImageData(0, 0, w, h);

        let lightOpaqueCount = 0;
        let sampleCount = 0;
        const checkPixel = (x: number, y: number) => {
          const i = (y * w + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          sampleCount += 1;
          if (a < 220) return; // đã có nền trong suốt
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (lum >= 218 && max - min <= 36) {
            lightOpaqueCount += 1;
          }
        };

        for (let x = 0; x < w; x += 1) {
          checkPixel(x, 0);
          checkPixel(x, h - 1);
        }
        for (let y = 1; y < h - 1; y += 1) {
          checkPixel(0, y);
          checkPixel(w - 1, y);
        }

        resolve(sampleCount > 0 && lightOpaqueCount / sampleCount >= 0.45);
      } catch {
        resolve(false);
      }
    };
    img.onerror = () => resolve(false);
    img.src = dataUrl;
  });
}

/**
 * Tách nền trắng/sáng theo độ nhạy 0..40 (%)
 */
export function removeWhiteBackgroundOnCanvas(
  sourceDataUrl: string,
  sensitivityPct: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
        const height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Không khởi tạo được canvas để tách nền.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        const { data } = imageData;

        // Lấy màu nền trung bình từ 4 góc ảnh
        const corners = [
          0,
          (width - 1) * 4,
          (height - 1) * width * 4,
          ((height - 1) * width + (width - 1)) * 4,
        ];
        let bgR = 0;
        let bgG = 0;
        let bgB = 0;
        let bgCount = 0;
        for (const ci of corners) {
          if (data[ci + 3] > 200) {
            bgR += data[ci];
            bgG += data[ci + 1];
            bgB += data[ci + 2];
            bgCount += 1;
          }
        }
        if (bgCount > 0) {
          bgR /= bgCount;
          bgG /= bgCount;
          bgB /= bgCount;
        } else {
          bgR = 255;
          bgG = 255;
          bgB = 255;
        }

        // Quy đổi độ nhạy 0..40% sang khoảng cách màu Euclidean
        const clamped = Math.min(40, Math.max(0, sensitivityPct));
        const hardThreshold = (clamped / 100) * 320 + 18;
        const softThreshold = hardThreshold + 28;

        const visited = new Uint8Array(width * height);
        const queue = new Int32Array(width * height);
        let head = 0;
        let tail = 0;

        const colorDist = (idx: number) => {
          const dr = data[idx] - bgR;
          const dg = data[idx + 1] - bgG;
          const db = data[idx + 2] - bgB;
          return Math.sqrt(dr * dr + dg * dg + db * db);
        };

        const pushIfSeed = (x: number, y: number) => {
          const p = y * width + x;
          if (visited[p]) return;
          const i = p * 4;
          if (data[i + 3] === 0 || colorDist(i) <= softThreshold) {
            visited[p] = 1;
            queue[tail++] = p;
          }
        };

        // Gieo hạt từ cả 4 cạnh viền
        for (let x = 0; x < width; x += 1) {
          pushIfSeed(x, 0);
          pushIfSeed(x, height - 1);
        }
        for (let y = 1; y < height - 1; y += 1) {
          pushIfSeed(0, y);
          pushIfSeed(width - 1, y);
        }

        // Flood-fill 4 hướng
        while (head < tail) {
          const p = queue[head++];
          const i = p * 4;
          const dist = colorDist(i);

          if (dist <= hardThreshold) {
            data[i + 3] = 0;
          } else if (dist <= softThreshold) {
            const alphaRatio = (dist - hardThreshold) / Math.max(1, softThreshold - hardThreshold);
            data[i + 3] = Math.round(data[i + 3] * alphaRatio);
          }

          const x = p % width;
          const y = (p - x) / width;

          if (x > 0) {
            const np = p - 1;
            if (!visited[np] && (data[np * 4 + 3] === 0 || colorDist(np * 4) <= softThreshold)) {
              visited[np] = 1;
              queue[tail++] = np;
            }
          }
          if (x < width - 1) {
            const np = p + 1;
            if (!visited[np] && (data[np * 4 + 3] === 0 || colorDist(np * 4) <= softThreshold)) {
              visited[np] = 1;
              queue[tail++] = np;
            }
          }
          if (y > 0) {
            const np = p - width;
            if (!visited[np] && (data[np * 4 + 3] === 0 || colorDist(np * 4) <= softThreshold)) {
              visited[np] = 1;
              queue[tail++] = np;
            }
          }
          if (y < height - 1) {
            const np = p + width;
            if (!visited[np] && (data[np * 4 + 3] === 0 || colorDist(np * 4) <= softThreshold)) {
              visited[np] = 1;
              queue[tail++] = np;
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Lỗi khi tách nền trắng trên canvas.'));
      }
    };
    img.onerror = () => reject(new Error('Không đọc được ảnh để tách nền.'));
    img.src = sourceDataUrl;
  });
}
