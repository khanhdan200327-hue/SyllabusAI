import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { apiRouter } from './server/routes/api.ts';
import { requireAuth } from './server/middleware/auth.ts';
import { handleFetchImageRequest } from './server/services/imageTemplateBuilder.ts';
import { handleTtsRequest } from './server/services/tts.ts';
import {
  MAX_GUIDE_UPLOAD_BYTES,
  handleDeleteDocument,
  handleDeleteGuideImage,
  handleDeleteTemplate,
  handleDeleteUser,
  handlePatchUser,
  handlePutGuideImage,
  handleSaveDocument,
  handleSyncBootstrap,
  handleUpsertTemplate,
} from './server/supabaseSync.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePort(): number {
  const portFlagIndex = process.argv.indexOf('--port');
  if (portFlagIndex !== -1 && process.argv[portFlagIndex + 1]) {
    const cliPort = Number(process.argv[portFlagIndex + 1]);
    if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
  }
  const eqArg = process.argv.find((arg) => arg.startsWith('--port='));
  if (eqArg) {
    const cliPort = Number(eqArg.slice('--port='.length));
    if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
  }
  return Number(process.env.PORT || 3000);
}

const PORT = resolvePort();
const primaryDistDir = path.resolve(__dirname, 'dist');
const distCandidates = [primaryDistDir, __dirname];

function findResolvedDistDir(): string | undefined {
  return distCandidates.find(
    (dir) =>
      fs.existsSync(path.join(dir, 'index.html')) &&
      fs.existsSync(path.join(dir, 'assets'))
  );
}

const WAIT_FOR_BUILD_HTML = `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="refresh" content="3" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Đang khởi tạo ứng dụng...</title>
    <style>
      body { margin: 0; font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #f8fafc; color: #0f172a; }
      .box { text-align: center; padding: 24px 28px; border-radius: 12px; background: #ffffff; border: 1px solid #e2e8f0; box-shadow: 0 4px 20px rgba(15, 23, 42, 0.06); }
      .spinner { width: 28px; height: 28px; margin: 0 auto 12px; border: 3px solid #e2e8f0; border-top-color: #0f2942; border-radius: 50%; animation: spin 0.9s linear infinite; }
      @keyframes spin { to { transform: rotate(360deg); } }
    </style>
  </head>
  <body>
    <div class="box">
      <div class="spinner"></div>
      <div style="font-weight: 600; font-size: 15px;">Hệ thống đang cập nhật bản dựng giao diện...</div>
      <div style="font-size: 13px; color: #64748b; margin-top: 6px;">Trang sẽ tự động tải lại sau 3 giây.</div>
    </div>
  </body>
</html>`;

let activeBuildPromise: Promise<void> | null = null;
function triggerViteBuildOnce(): Promise<void> {
  if (activeBuildPromise) return activeBuildPromise;
  activeBuildPromise = (async () => {
    try {
      const { build } = await import('vite');
      console.log('dist/index.html missing — running vite build...');
      await build({ root: __dirname });
      console.log('vite build completed successfully.');
    } catch (err) {
      console.error('vite build failed:', err);
    } finally {
      activeBuildPromise = null;
    }
  })();
  return activeBuildPromise;
}

function sendIndexOrWaitPage(res: express.Response, distDir: string): void {
  const indexPath = path.join(distDir, 'index.html');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  if (!fs.existsSync(indexPath)) {
    void triggerViteBuildOnce();
    res.status(503).type('html').send(WAIT_FOR_BUILD_HTML);
    return;
  }
  res.sendFile(indexPath, (err) => {
    if (err && !res.headersSent) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        void triggerViteBuildOnce();
        res.status(503).type('html').send(WAIT_FOR_BUILD_HTML);
        return;
      }
      res.status(500).type('html').send(WAIT_FOR_BUILD_HTML);
    }
  });
}

let resolvedDistDir = findResolvedDistDir();
const useViteDevMiddleware = process.env.VITE_DEV_MIDDLEWARE === '1';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers compatible with iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '16mb' }));
  app.post('/api/tts', handleTtsRequest);
  app.post('/api/fetch-image', requireAuth, handleFetchImageRequest);

  const guideUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_GUIDE_UPLOAD_BYTES, files: 1 },
  });
  const optionalGuideUpload: express.RequestHandler = (req, res, next) => {
    if (req.is('multipart/form-data')) {
      guideUpload.single('file')(req, res, (err) => {
        if (err) {
          const msg =
            err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
              ? 'Kích thước ảnh hướng dẫn vượt quá giới hạn tối đa 10 MB.'
              : 'Không thể xử lý tệp ảnh tải lên.';
          res.status(400).json({ error: msg });
          return;
        }
        next();
      });
      return;
    }
    next();
  };

  // Multi-user Supabase sync endpoints (mounted BEFORE SPA fallback *)
  app.get('/api/sync/bootstrap', requireAuth, handleSyncBootstrap);
  app.post('/api/templates', requireAuth, handleUpsertTemplate);
  app.delete('/api/templates/:id', requireAuth, handleDeleteTemplate);
  app.put('/api/guides/:guideKey', requireAuth, optionalGuideUpload, handlePutGuideImage);
  app.delete('/api/guides/:guideKey', requireAuth, handleDeleteGuideImage);
  app.post('/api/documents', requireAuth, handleSaveDocument);
  app.delete('/api/documents/:id', requireAuth, handleDeleteDocument);
  app.patch('/api/users/:id', requireAuth, handlePatchUser);
  app.delete('/api/users/:id', requireAuth, handleDeleteUser);

  app.use('/api', apiRouter);

  if (useViteDevMiddleware) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    // Replace Vite 8's /@vite/client with a zero-WebSocket stub so the browser
    // never attempts or retries failed HMR WebSocket connections behind the proxy.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(`
const sheets = new Map();
export function updateStyle(id, content) {
  let style = sheets.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheets.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = sheets.get(id);
  if (style) {
    style.remove();
    sheets.delete(id);
  }
}
export function injectQuery(url) {
  return url;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
    // Serve raw built-in slide images with browser caching in dev so rotating
    // slides do not repeatedly re-validate against the preview proxy.
    const devImagesDir = path.resolve(__dirname, 'src/assets/images');
    const devImagesStatic = express.static(devImagesDir, {
      maxAge: '1d',
      etag: true,
      fallthrough: true,
    });
    app.use('/src/assets/images', (req, res, next) => {
      if (
        (req.method === 'GET' || req.method === 'HEAD') &&
        !('import' in req.query) &&
        !('url' in req.query) &&
        !('raw' in req.query) &&
        !('inline' in req.query)
      ) {
        return devImagesStatic(req, res, next);
      }
      return next();
    });

    app.use(vite.middlewares);
  } else {
    if (!resolvedDistDir) {
      await triggerViteBuildOnce();
      resolvedDistDir = findResolvedDistDir();
    }
    const serveDistDir = resolvedDistDir || primaryDistDir;
    const assetsDir = path.join(serveDistDir, 'assets');
    app.use(
      '/assets',
      express.static(assetsDir, {
        maxAge: '7d',
        etag: true,
        fallthrough: true,
      }),
      (_req, res) => {
        res.status(404).end();
      }
    );
    app.use(
      express.static(serveDistDir, {
        maxAge: '1d',
        etag: true,
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      const currentDir = findResolvedDistDir() || serveDistDir;
      sendIndexOrWaitPage(res, currentDir);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const modeLabel = useViteDevMiddleware
      ? 'Vite dev middleware'
      : `dist bundle (${resolvedDistDir})`;
    console.log(
      `SyllabusAI server listening on http://localhost:${PORT} [${modeLabel}]`
    );
  });
}

startServer().catch((error) => {
  console.error('Failed to start SyllabusAI server:', error);
  process.exit(1);
});
