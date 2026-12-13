import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getProvidersStatus, orchestrateCheck } from './server/adapters.ts';
import { normalizeProviderResponse } from './server/scoring.ts';
import { isCheckType, validateAndNormalizeTarget } from './server/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function createServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '64kb' }));

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (err instanceof SyntaxError && 'body' in err) {
        res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
        return;
      }
      next(err);
    },
  );

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/providers', (_req, res) => {
    res.json({ ok: true, providers: getProvidersStatus() });
  });

  app.post('/api/check/:type', async (req, res) => {
    const { type } = req.params;
    if (!isCheckType(type)) {
      res.status(400).json({
        ok: false,
        error: 'Unsupported check vector. Expected url, domain, email, phone, ip, or crypto.',
      });
      return;
    }

    const rawInput = typeof req.body?.target === 'string' ? req.body.target : '';
    const requestedChain = typeof req.body?.chain === 'string' ? req.body.chain : undefined;
    const useMock = Boolean(req.body?.useMock);

    // 1. Validation & normalization
    const validation = validateAndNormalizeTarget(type, rawInput, { chain: requestedChain });
    if (!validation.valid) {
      res.status(400).json({
        ok: false,
        error: validation.error ?? 'Invalid input format.',
      });
      return;
    }

    try {
      // 2. API orchestration
      const orchestration = await orchestrateCheck(type, validation.normalized, {
        forceMock: useMock,
        chain: validation.detectedHints?.chain,
      });

      // 3. Scoring & clean report generation
      const report = normalizeProviderResponse(type, validation.normalized, orchestration.rawJson, {
        source: orchestration.source,
        durationMs: orchestration.durationMs,
        rawInput,
        detectedHints: validation.detectedHints,
      });

      res.json({ ok: true, report });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to complete the check against the upstream provider.';
      res.status(502).json({
        ok: false,
        error: message,
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`TrackX server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start TrackX server:', err);
  process.exit(1);
});
