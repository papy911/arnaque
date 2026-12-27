/**
 * Connecteur optionnel vers l'API Soynade (transcription et synthèse vocale Wolof, service payant).
 * DÉSACTIVÉ PAR DÉFAUT (SOYNADE_ENABLED !== 'true').
 * La clé SOYNADE_API_KEY reste strictement côté serveur.
 */

interface ReqLike {
  method?: string;
  body?: unknown;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
}

export default async function handler(req: ReqLike, res: ResLike) {
  const enabled = process.env.SOYNADE_ENABLED === 'true';
  const apiKey = process.env.SOYNADE_API_KEY?.trim();
  const baseUrl = (process.env.SOYNADE_API_URL || 'https://api.soynade.sn/v1').replace(/\/$/, '');

  if (req.method === 'GET') {
    return res.status(200).json({
      enabled: Boolean(enabled && apiKey),
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!enabled || !apiKey) {
    return res.status(503).json({
      enabled: false,
      error: 'Connecteur Soynade désactivé par défaut (SOYNADE_ENABLED=false).',
    });
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}) as {
    action?: 'stt' | 'tts';
    audioBase64?: string;
    text?: string;
  };

  try {
    if (body.action === 'stt' && body.audioBase64) {
      const resp = await fetch(`${baseUrl}/transcribe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          audio: body.audioBase64.replace(/^data:[^;]+;base64,/, ''),
          language: 'wo',
        }),
      });
      if (!resp.ok) return res.status(502).json({ error: 'Erreur STT Soynade' });
      const data = (await resp.json()) as { text?: string };
      return res.status(200).json({ text: data.text || '' });
    }

    if (body.action === 'tts' && body.text) {
      const resp = await fetch(`${baseUrl}/synthesize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          text: body.text.slice(0, 500),
          language: 'wo',
        }),
      });
      if (!resp.ok) return res.status(502).json({ error: 'Erreur TTS Soynade' });
      const data = (await resp.json()) as { audioBase64?: string };
      return res.status(200).json({ audioBase64: data.audioBase64 || '' });
    }

    return res.status(400).json({ error: 'Action Soynade invalide.' });
  } catch {
    return res.status(500).json({ error: 'Erreur réseau Soynade.' });
  }
}
