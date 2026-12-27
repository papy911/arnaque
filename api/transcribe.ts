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

  const groqKey = process.env.GROQ_API_KEY?.trim();
  const sttModel = (process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo').trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiModel = (process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite').trim();

  if (!groqKey && !geminiKey) {
    return res.status(503).json({
      error: 'Ajoute ta clé gratuite GROQ_API_KEY ou GEMINI_API_KEY dans Réglages pour activer la voix IA.',
    });
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}) as {
    audioBase64?: string;
    mimeType?: string;
  };

  if (!body.audioBase64 || typeof body.audioBase64 !== 'string') {
    return res.status(400).json({ error: 'Audio manquant.' });
  }
  if (body.audioBase64.length > 6_000_000) {
    return res.status(413).json({ error: 'Enregistrement trop long (max 4 Mo).' });
  }

  const cleanBase64 = body.audioBase64.replace(/^data:[^;]+;base64,/, '');
  const mimeType = (typeof body.mimeType === 'string' && body.mimeType ? body.mimeType : 'audio/webm').split(';')[0];

  // 1. Primary STT: Groq whisper-large-v3-turbo
  if (groqKey) {
    try {
      const buffer = Buffer.from(cleanBase64, 'base64');
      const ext = mimeType.includes('wav')
        ? 'wav'
        : mimeType.includes('mp4')
          ? 'm4a'
          : mimeType.includes('ogg')
            ? 'ogg'
            : 'webm';

      const form = new FormData();
      form.append('file', new Blob([buffer], { type: mimeType }), `voice.${ext}`);
      form.append('model', sttModel);
      form.append('language', 'fr');
      form.append('response_format', 'json');

      const resp = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`,
        },
        body: form,
      });

      if (resp.ok) {
        const data = (await resp.json()) as { text?: string };
        return res.status(200).json({ provider: 'groq-whisper', text: (data.text || '').trim() });
      }
    } catch {
      // Fall through to Gemini audio transcription if available
    }
  }

  // 2. Fallback STT: Gemini 3.1 Flash-Lite multimodal audio transcription
  if (geminiKey) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          geminiModel
        )}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: 'Écoute cet audio en français. Si une personne parle distinctement, mets audible=true et écris mot pour mot ce qui est dit dans transcription (sans commentaire). Si aucun mot n’est audible, mets audible=false et transcription="".',
                  },
                  {
                    inlineData: {
                      mimeType,
                      data: cleanBase64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0,
              responseMimeType: 'application/json',
              responseSchema: {
                type: 'OBJECT',
                properties: {
                  audible: { type: 'BOOLEAN' },
                  transcription: { type: 'STRING' },
                },
                required: ['audible', 'transcription'],
              },
            },
          }),
        }
      );

      if (resp.ok) {
        const json = (await resp.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string; thought?: boolean }> };
          }>;
        };
        const partsList = json.candidates?.[0]?.content?.parts || [];
        const rawJson =
          partsList
            .filter((p) => !p.thought && typeof p.text === 'string')
            .map((p) => p.text)
            .join('') || '{}';
        const parsed = JSON.parse(rawJson) as { audible?: boolean; transcription?: string };
        const text = parsed.audible ? (parsed.transcription || '').trim() : '';
        return res.status(200).json({ provider: 'gemini-audio', text });
      }
    } catch {
      // Ignore
    }
  }

  return res.status(502).json({
    error: 'Échec de transcription vocale. Vérifie ta clé API dans Réglages ou écris au clavier.',
  });
}
