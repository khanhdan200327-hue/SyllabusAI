import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { apiRouter } from './server/routes/api.ts';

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
const distCandidates = [path.resolve(__dirname, 'dist'), __dirname];
const resolvedDistDir = distCandidates.find(
  (dir) =>
    fs.existsSync(path.join(dir, 'index.html')) &&
    fs.existsSync(path.join(dir, 'assets'))
);
const useViteDevMiddleware =
  process.env.VITE_DEV_MIDDLEWARE === '1' || !resolvedDistDir;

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
  } else if (resolvedDistDir) {
    const assetsDir = path.join(resolvedDistDir, 'assets');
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
      express.static(resolvedDistDir, {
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
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(resolvedDistDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const modeLabel = useViteDevMiddleware
      ? 'Vite dev middleware'
      : `dist bundle (${resolvedDistDir})`;
    console.log(
      `DocuFlow Enterprise server listening on http://localhost:${PORT} [${modeLabel}]`
    );
  });
}

startServer().catch((error) => {
  console.error('Failed to start DocuFlow Enterprise server:', error);
  process.exit(1);
});
