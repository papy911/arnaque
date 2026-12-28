import { routeLiveToken } from './_aiRouter.js';

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 15;
const ipHits = new Map<string, { count: number; resetAt: number }>();

const ALLOWED_VOICES = ['Sulafat', 'Vindemiatrix', 'Achird'] as const;
type AllowedVoice = (typeof ALLOWED_VOICES)[number];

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
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
}

function resolveVoiceName(body: unknown): AllowedVoice {
  try {
    const parsed = typeof body === 'string' ? JSON.parse(body) : body;
    const candidate =
      (parsed as { voiceName?: string; voice?: string } | null)?.voiceName ||
      (parsed as { voiceName?: string; voice?: string } | null)?.voice;
    if (candidate && (ALLOWED_VOICES as readonly string[]).includes(candidate)) {
      return candidate as AllowedVoice;
    }
  } catch (err) {
    console.warn('[Vigie API] resolveVoiceName fallback Sulafat:', err instanceof Error ? err.message : 'parse');
  }
  return 'Sulafat';
}

export default async function handler(req: ReqLike, res: ResLike) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ipHeader = req.headers['x-forwarded-for'];
  const ip = Array.isArray(ipHeader) ? ipHeader[0] : (ipHeader || 'local').split(',')[0].trim();
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Trop de sessions vocales, patiente une minute.' });
  }

  const voiceName = resolveVoiceName(req.body);
  const routed = await routeLiveToken(voiceName);

  if (routed.ok && routed.data) {
    return res.status(200).json({
      provider: 'gemini',
      ephemeralToken: routed.data.ephemeralToken,
      liveModel: routed.data.liveModel,
      voiceName: routed.data.voiceName,
    });
  }

  const lastStatus = routed.attempts[routed.attempts.length - 1]?.httpStatus;
  const httpCode = lastStatus === 429 ? 429 : !process.env.GEMINI_API_KEY?.trim() ? 503 : 502;
  return res.status(httpCode).json({
    provider: 'local',
    error: routed.userError || 'Impossible de créer le jeton vocal éphémère.',
  });
}
