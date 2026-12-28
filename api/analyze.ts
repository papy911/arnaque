import { routeAnalysis } from './_aiRouter.js';

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 20;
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
    return res.status(429).json({ error: 'Trop de requêtes, patiente une minute.' });
  }

  let body: { maskedText?: string; imageBase64?: string; imageMimeType?: string } = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : ((req.body || {}) as typeof body);
  } catch (err) {
    console.error('[Vigie API] /api/analyze JSON invalide:', err instanceof Error ? err.message : 'parse');
    return res.status(400).json({ error: 'Requête JSON invalide.' });
  }

  const maskedText = typeof body.maskedText === 'string' ? body.maskedText.slice(0, 4000).trim() : '';
  const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
  const imageMimeType = typeof body.imageMimeType === 'string' ? body.imageMimeType : 'image/jpeg';

  if (!maskedText && !imageBase64) {
    return res.status(400).json({ error: 'Contenu vide.' });
  }
  if (imageBase64.length > 5_500_000) {
    return res.status(413).json({ error: 'Image trop volumineuse (max 4 Mo).' });
  }

  const routed = await routeAnalysis({ maskedText, imageBase64, imageMimeType });

  if (routed.ok && routed.data) {
    return res.status(200).json({
      provider: routed.provider,
      model: routed.model,
      fallbackReason: routed.fallbackReason,
      analysis: routed.data,
    });
  }

  return res.status(503).json({
    provider: 'local',
    fallbackReason: routed.fallbackReason,
    error: routed.userError || 'IA distante indisponible.',
  });
}
