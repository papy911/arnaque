/**
 * Test serveur de l'assistant vocal Vigie :
 * 1) Envoie un vrai fichier audio WAV 16 kHz mono en français au modèle Gemini Live (jeton éphémère + VAD manuel activityStart/activityEnd).
 * 2) Affiche la transcription utilisateur, la transcription Vigie et la taille exacte de l'audio 24 kHz reçu.
 * 3) Teste aussi le pipeline de secours (transcription Groq Whisper) sur le même fichier audio français.
 *
 * Usage : node scripts/test-voice-live.mjs <chemin-fichier-wav-16k>
 */
import fs from 'node:fs';
import path from 'node:path';

const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const idx = trimmed.indexOf('=');
    const k = trimmed.slice(0, idx).trim();
    const v = trimmed.slice(idx + 1).trim();
    if (k && v && !process.env[k]) process.env[k] = v;
  }
}

const wavPath = process.argv[2];
if (!wavPath || !fs.existsSync(wavPath)) {
  console.error('Usage: node scripts/test-voice-live.mjs <chemin-vers-audio-fr-16k.wav>');
  process.exit(1);
}

const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim();
const GROQ_API_KEY = process.env.GROQ_API_KEY?.trim();
const LIVE_MODEL = (process.env.GEMINI_LIVE_MODEL || 'gemini-3.8-live').trim();
const GROQ_STT_MODEL = (process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo').trim();

const wavBuffer = fs.readFileSync(wavPath);
const pcm16k = wavBuffer.subarray(44); // En-tête WAV standard de 44 octets

async function mintEphemeralToken() {
  const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
    body: JSON.stringify({ uses: 1 }),
  });
  if (!resp.ok) throw new Error(`auth_tokens HTTP ${resp.status}`);
  const json = await resp.json();
  return json.name;
}

async function testGeminiLiveAudio(voiceName = 'Sulafat') {
  if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY manquante');
  const token = await mintEphemeralToken();

  return new Promise((resolve, reject) => {
    const ws = new WebSocket(
      `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(token)}`
    );
    const timeout = setTimeout(() => {
      ws.close();
      reject(new Error('Timeout 25s sans réponse audio'));
    }, 25_000);

    let inputTranscript = '';
    let outputTranscript = '';
    let receivedAudioBytes = 0;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          setup: {
            model: `models/${LIVE_MODEL}`,
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            realtimeInputConfig: { automaticActivityDetection: { disabled: true } },
            systemInstruction: {
              parts: [{ text: 'Tu es Vigie. Réponds en français en une phrase courte.' }],
            },
          },
        })
      );
    };

    ws.onmessage = async (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(await ev.data.arrayBuffer()).toString('utf8');
      const msg = JSON.parse(raw);

      if (msg.setupComplete) {
        ws.send(JSON.stringify({ realtimeInput: { activityStart: {} } }));
        const step = 3200; // 100 ms à 16 kHz mono 16 bits
        for (let i = 0; i < pcm16k.length; i += step) {
          if (ws.readyState !== WebSocket.OPEN) break;
          ws.send(
            JSON.stringify({
              realtimeInput: {
                audio: {
                  mimeType: 'audio/pcm;rate=16000',
                  data: pcm16k.subarray(i, i + step).toString('base64'),
                },
              },
            })
          );
          await new Promise((r) => setTimeout(r, 20));
        }
        ws.send(JSON.stringify({ realtimeInput: { activityEnd: {} } }));
        return;
      }

      const sc = msg.serverContent;
      if (!sc) return;
      if (sc.inputTranscription?.text) inputTranscript += sc.inputTranscription.text;
      if (sc.outputTranscription?.text) outputTranscript += sc.outputTranscription.text;
      for (const part of sc.modelTurn?.parts || []) {
        if (part.inlineData?.data) {
          receivedAudioBytes += Buffer.from(part.inlineData.data, 'base64').length;
        }
      }
      if (sc.turnComplete) {
        clearTimeout(timeout);
        ws.close(1000);
        resolve({
          model: LIVE_MODEL,
          voice: voiceName,
          inputTranscript: inputTranscript.trim(),
          outputTranscript: outputTranscript.trim(),
          receivedAudioBytes,
        });
      }
    };

    ws.onerror = () => {
      clearTimeout(timeout);
      reject(new Error('WebSocket error'));
    };
  });
}

async function testFallbackGroqTranscribe() {
  if (!GROQ_API_KEY) return { skipped: true, reason: 'GROQ_API_KEY absente' };
  const form = new FormData();
  form.append('file', new Blob([wavBuffer], { type: 'audio/wav' }), 'voice.wav');
  form.append('model', GROQ_STT_MODEL);
  form.append('language', 'fr');
  form.append('response_format', 'json');

  const resp = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${GROQ_API_KEY}` },
    body: form,
  });
  if (!resp.ok) throw new Error(`Groq STT HTTP ${resp.status}`);
  const data = await resp.json();
  return { provider: 'groq-whisper', model: GROQ_STT_MODEL, transcript: (data.text || '').trim() };
}

console.log('=== 1. Test Gemini Live (audio réel français 16 kHz -> réponse 24 kHz) ===');
const liveRes = await testGeminiLiveAudio('Sulafat');
console.log(JSON.stringify(liveRes, null, 2));

console.log('=== 2. Test Secours STT (Groq Whisper sur le même WAV français) ===');
const sttRes = await testFallbackGroqTranscribe();
console.log(JSON.stringify(sttRes, null, 2));

if (!liveRes.inputTranscript || liveRes.receivedAudioBytes <= 0) {
  console.error('ÉCHEC : transcription ou audio reçu vide.');
  process.exit(1);
}
