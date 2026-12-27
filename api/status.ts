interface ReqLike {
  method?: string;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
}

export default async function handler(req: ReqLike, res: ResLike) {
  if (req.method && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return res.status(200).json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    groqConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
    geminiModel: process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    geminiLiveModel: process.env.GEMINI_LIVE_MODEL || 'gemini-3.8-live',
    groqTextModel: process.env.GROQ_TEXT_MODEL || 'openai/gpt-oss-120b',
    groqSttModel: process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo',
    isLocalDev: process.env.VIGIE_LOCAL_DEV === '1',
  });
}
