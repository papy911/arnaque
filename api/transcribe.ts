import { routeTranscription } from './_aiRouter.js';

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 15;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT) return false;
  entry.count += 1;
  return true;
}

interface ReqLike {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
}

export default async function handler(req: ReqLike, res: ResLike) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ipHeader = req.headers['x-forwarded-for'];
  const ip = Array.isArray(ipHeader) ? ipHeader[0] : (ipHeader || 'local').split(',')[0].trim();
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Trop de requêtes vocales, patiente une minute.' });
  }

  let body: { audioBase64?: string; mimeType?: string } = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : ((req.body || {}) as typeof body);
  } catch (err) {
    console.error('[Vigie API] /api/transcribe JSON invalide:', err instanceof Error ? err.message : 'parse');
    return res.status(400).json({ error: 'Requête JSON invalide.' });
  }

  if (!body.audioBase64 || typeof body.audioBase64 !== 'string') {
    return res.status(400).json({ error: 'Audio manquant.' });
  }
  if (body.audioBase64.length > 6_000_000) {
    return res.status(413).json({ error: 'Enregistrement trop long (max 4 Mo).' });
  }

  const cleanBase64 = body.audioBase64.replace(/^data:[^;]+;base64,/, '');
  const mimeType = (
    typeof body.mimeType === 'string' && body.mimeType ? body.mimeType : 'audio/webm'
  ).split(';')[0];

  const routed = await routeTranscription({ cleanBase64, mimeType });
  if (routed.ok && routed.data) {
    return res.status(200).json({
      provider: routed.provider === 'groq' ? 'groq-whisper' : 'gemini-audio',
      model: routed.model,
      fallbackReason: routed.fallbackReason,
      text: routed.data.text,
    });
  }

  return res.status(502).json({
    provider: 'local',
    fallbackReason: routed.fallbackReason,
    error: routed.userError || 'Échec de transcription vocale.',
  });
}
