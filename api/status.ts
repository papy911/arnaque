import { probeProvidersLive, validateGroqKeyFormat } from './_aiRouter.js';

const PROBE_WINDOW_MS = 60_000;
const PROBE_LIMIT = 6;
const probeHits = new Map<string, { count: number; resetAt: number }>();

function checkProbeRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = probeHits.get(ip);
  if (!entry || now > entry.resetAt) {
    probeHits.set(ip, { count: 1, resetAt: now + PROBE_WINDOW_MS });
    return true;
  }
  if (entry.count >= PROBE_LIMIT) return false;
  entry.count += 1;
  return true;
}

interface ReqLike {
  method?: string;
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | string[] | undefined>;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
}

export default async function handler(req: ReqLike, res: ResLike) {
  if (req.method && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const groqKey = process.env.GROQ_API_KEY?.trim() || '';
  const groqFmt = validateGroqKeyFormat(groqKey);

  const wantsProbe =
    req.query?.probe === '1' ||
    (typeof req.url === 'string' && req.url.includes('probe=1'));

  let liveCheck:
    | {
        gemini: { ok: boolean; status?: number; message: string };
        groq: { ok: boolean; status?: number; message: string };
      }
    | undefined;

  if (wantsProbe) {
    const ipHeader = req.headers?.['x-forwarded-for'];
    const ip = Array.isArray(ipHeader) ? ipHeader[0] : (ipHeader || 'local').split(',')[0].trim();
    if (!checkProbeRateLimit(ip)) {
      return res.status(429).json({ error: 'Trop de tests de statut, patiente une minute.' });
    }
    liveCheck = await probeProvidersLive();
  }

  return res.status(200).json({
    geminiConfigured: Boolean(geminiKey),
    groqConfigured: Boolean(groqKey),
    groqKeyValidFormat: groqFmt.valid,
    groqKeyFormatNote: groqFmt.valid ? 'gsk_' : groqFmt.reason,
    geminiModel: process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    geminiLiveModel: process.env.GEMINI_LIVE_MODEL || 'gemini-3.8-live',
    groqTextModel: process.env.GROQ_TEXT_MODEL || 'openai/gpt-oss-120b',
    groqSttModel: process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo',
    isLocalDev: process.env.VIGIE_LOCAL_DEV === '1',
    ...(liveCheck ? { liveCheck } : {}),
  });
}
