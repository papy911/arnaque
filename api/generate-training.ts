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
    return res.status(429).json({ error: 'Trop de requêtes, patiente un instant.' });
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiModel = (process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite').trim();
  if (!geminiKey) {
    return res.status(503).json({ error: 'IA non configurée' });
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}) as {
    difficulty?: number;
    focusTopic?: string;
  };

  const difficulty = Math.min(3, Math.max(1, Number(body.difficulty) || 1));
  const focus = typeof body.focusTopic === 'string' ? body.focusTopic.slice(0, 120) : '';

  const prompt = `Génère UN exercice d'entraînement anti-arnaque réaliste au Sénégal (niveau ${difficulty}/3${
    focus ? `, thème à travailler : ${focus}` : ''
  }).
Niveau 1 = arnaque ou message légitime évident.
Niveau 2 = message plus subtil (faux dépôt Wave, faux recruteur poli, livreur demandant des frais).
Niveau 3 = piège très crédible ou vrai message officiel trompeur en apparence, pour apprendre à vérifier sans paniquer.
Alterne aléatoirement entre vraie arnaque (isScam=true) et vrai message normal/officiel (isScam=false).
N'invente aucun vrai numéro personnel : utilise des exemples génériques comme +221 77 000 00 00.`;

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        geminiModel
      )}:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.85,
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                channel: { type: 'STRING' },
                content: { type: 'STRING' },
                isScam: { type: 'BOOLEAN' },
                explanation: { type: 'STRING' },
                topic: { type: 'STRING' },
              },
              required: ['channel', 'content', 'isScam', 'explanation', 'topic'],
            },
          },
        }),
      }
    );

    if (!resp.ok) {
      return res.status(502).json({ error: 'Échec génération IA' });
    }

    const json = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    };
    const parts = json.candidates?.[0]?.content?.parts || [];
    const raw =
      parts
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('') || '{}';
    const parsed = JSON.parse(raw);
    return res.status(200).json({ item: parsed });
  } catch {
    return res.status(500).json({ error: 'Erreur génération exercice' });
  }
}
