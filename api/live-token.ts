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
    const candidate = (parsed as { voiceName?: string; voice?: string } | null)?.voiceName ||
      (parsed as { voiceName?: string; voice?: string } | null)?.voice;
    if (candidate && (ALLOWED_VOICES as readonly string[]).includes(candidate)) {
      return candidate as AllowedVoice;
    }
  } catch {
    // Fallback to default Sulafat
  }
  return 'Sulafat';
}

/**
 * Crée un jeton éphémère à usage unique (uses: 1) pour Gemini Live API.
 * Valide la voix parmi Sulafat (défaut), Vindemiatrix et Achird.
 * La clé GEMINI_API_KEY ne quitte jamais le serveur.
 */
export default async function handler(req: ReqLike, res: ResLike) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ipHeader = req.headers['x-forwarded-for'];
  const ip = Array.isArray(ipHeader) ? ipHeader[0] : (ipHeader || 'local').split(',')[0].trim();
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Trop de sessions vocales, patiente une minute.' });
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const liveModel = (process.env.GEMINI_LIVE_MODEL || 'gemini-3.8-live').trim();
  const voiceName = resolveVoiceName(req.body);

  if (!geminiKey) {
    return res.status(503).json({
      error: 'Clé GEMINI_API_KEY absente sur le serveur.',
    });
  }

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/auth_tokens?key=${encodeURIComponent(
        geminiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uses: 1 }),
      }
    );

    if (!resp.ok) {
      return res.status(resp.status === 429 ? 429 : 502).json({
        error: 'Quota Live atteint ou jeton refusé.',
      });
    }

    const data = (await resp.json()) as { name?: string };
    if (!data.name) {
      return res.status(502).json({ error: 'Jeton éphémère invalide.' });
    }

    return res.status(200).json({
      ephemeralToken: data.name,
      liveModel,
      voiceName,
    });
  } catch {
    return res.status(503).json({
      error: 'Impossible de créer le jeton vocal éphémère.',
    });
  }
}
