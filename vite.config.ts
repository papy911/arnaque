import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

import analyzeHandler from './api/analyze';
import generateTrainingHandler from './api/generate-training';
import liveTokenHandler from './api/live-token';
import soynadeHandler from './api/soynade';
import statusHandler from './api/status';
import transcribeHandler from './api/transcribe';

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 8_000_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function createResAdapter(res: ServerResponse) {
  let statusCode = 200;
  const adapter = {
    status(code: number) {
      statusCode = code;
      return adapter;
    },
    json(payload: unknown) {
      res.statusCode = statusCode;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(payload));
    },
  };
  return adapter;
}

/**
 * Exécute les fonctions serverless /api/* directement dans le serveur Node de Vite en local,
 * en gardant les clés API strictement côté serveur (.env.local / process.env).
 */
function reloadLocalEnvIntoProcess() {
  try {
    const envPath = path.resolve(process.cwd(), '.env.local');
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (key && val) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore read errors
  }
}

function vigieServerApiPlugin(): Plugin {
  const attachMiddleware = (middlewares: {
    use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void;
  }) => {
    middlewares.use(async (req, res, next) => {
      const url = (req.url || '').split('?')[0];
      if (!url.startsWith('/api/')) return next();

      try {
        reloadLocalEnvIntoProcess();
        const resAdapter = createResAdapter(res);

        if (url === '/api/status' && req.method === 'GET') {
          await statusHandler({ method: req.method, url: req.url, headers: req.headers }, resAdapter);
          return;
        }

        const rawBody = req.method === 'POST' ? await readBody(req) : '';
        const parsedBody = rawBody ? JSON.parse(rawBody) : {};

        // Route locale uniquement (localhost) pour enregistrer les clés dans .env.local côté serveur
        if (url === '/api/local-keys' && req.method === 'POST') {
          const remote = req.socket.remoteAddress || '';
          const isLocalhost =
            remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
          if (!isLocalhost || process.env.VIGIE_LOCAL_DEV !== '1') {
            resAdapter.status(403).json({ error: 'Autorisé uniquement en développement local.' });
            return;
          }

          const { geminiKey, groqKey } = parsedBody as {
            geminiKey?: string;
            groqKey?: string;
          };

          if (typeof geminiKey === 'string' && geminiKey.trim()) {
            process.env.GEMINI_API_KEY = geminiKey.trim();
          }
          if (typeof groqKey === 'string' && groqKey.trim()) {
            process.env.GROQ_API_KEY = groqKey.trim();
          }

          const envLines = [
            '# Clés API Vigie (côté serveur uniquement, ignoré par Git)',
            `GEMINI_API_KEY=${process.env.GEMINI_API_KEY || ''}`,
            `GEMINI_MODEL=${process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite'}`,
            `GEMINI_LIVE_MODEL=${process.env.GEMINI_LIVE_MODEL || 'gemini-3.8-live'}`,
            `GROQ_API_KEY=${process.env.GROQ_API_KEY || ''}`,
            `GROQ_TEXT_MODEL=${process.env.GROQ_TEXT_MODEL || 'openai/gpt-oss-120b'}`,
            `GROQ_STT_MODEL=${process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo'}`,
            '',
          ];
          fs.writeFileSync(path.resolve(process.cwd(), '.env.local'), envLines.join('\n'), 'utf8');

          resAdapter.status(200).json({
            ok: true,
            geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
            groqConfigured: Boolean(process.env.GROQ_API_KEY),
          });
          return;
        }

        const reqLike = {
          method: req.method,
          headers: req.headers as Record<string, string | string[] | undefined>,
          body: parsedBody,
        };

        if (url === '/api/analyze') {
          await analyzeHandler(reqLike, resAdapter);
          return;
        }
        if (url === '/api/live-token') {
          await liveTokenHandler(reqLike, resAdapter);
          return;
        }
        if (url === '/api/generate-training') {
          await generateTrainingHandler(reqLike, resAdapter);
          return;
        }
        if (url === '/api/soynade') {
          await soynadeHandler(reqLike, resAdapter);
          return;
        }
        if (url === '/api/transcribe') {
          await transcribeHandler(reqLike, resAdapter);
          return;
        }

        return next();
      } catch {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Erreur interne API locale.' }));
      }
    });
  };

  return {
    name: 'vigie-server-api',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const [k, v] of Object.entries(env)) {
    if (!(k in process.env)) {
      process.env[k] = v;
    }
  }
  process.env.VIGIE_LOCAL_DEV = '1';

  return {
    plugins: [react(), tailwindcss(), vigieServerApiPlugin()],
    server: {
      port: 5173,
      strictPort: true,
      hmr: {
        protocol: 'ws',
        host: 'localhost',
        port: 5173,
      },
    },
    build: {
      chunkSizeWarningLimit: 900,
    },
  };
});
