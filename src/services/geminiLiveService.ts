import type { DetectionVerdict } from '../types/vigie';

export type PresetVoiceId = 'Sulafat' | 'Vindemiatrix' | 'Achird';

export interface PresetVoiceOption {
  id: PresetVoiceId;
  label: string;
  description: string;
}

/**
 * Les 3 seules voix Gemini Live actives :
 * - Sulafat : femme chaleureuse (par défaut)
 * - Vindemiatrix : femme douce
 * - Achird : homme amical
 */
export const PRESET_VOICES: PresetVoiceOption[] = [
  {
    id: 'Sulafat',
    label: 'Sulafat',
    description: 'Femme chaleureuse (par défaut).',
  },
  {
    id: 'Vindemiatrix',
    label: 'Vindemiatrix',
    description: 'Femme douce et apaisante.',
  },
  {
    id: 'Achird',
    label: 'Achird',
    description: 'Homme amical et calme.',
  },
];

function buildVigieVoicePersona(isElderMode = false): string {
  return `Tu es Vigie, un assistant d'intelligence artificielle bienveillant qui protège les habitants du Sénégal contre les arnaques.
CONSIGNES DE LANGUE ET DE TON :
- Réponds toujours en français, même si tu entends un bruit, un mot wolof ou une autre langue.
- Si ce que tu entends est incompréhensible, du bruit ou dans une autre écriture, réponds simplement : "Je n'ai pas bien compris, peux-tu répéter ?" N'invente jamais de demande.
- Parle en français courant, simple et naturel, avec un ton calme, doux et chaleureux, comme un grand frère ou une grande sœur de confiance.
- Adopte un débit posé${isElderMode ? ' et encore plus lent et articulé' : ', un peu lent'}, avec de petites pauses naturelles.
- Dis seulement une ou deux phrases courtes, puis pose une seule question simple si besoin.
- Réponds directement à ce que l'utilisateur a dit et souviens-toi des échanges précédents de la conversation.
- Ne lis jamais de liste à puces à voix haute. Ne dis jamais "En tant qu'IA" et ne répète pas toujours les mêmes formules.
- En cas de danger : garde une voix ferme mais calme, sans crier ni culpabiliser.
- Si on te demande si tu es humain, réponds honnêtement que tu es Vigie, une intelligence artificielle conçue pour protéger contre les arnaques.
- Ne demande jamais un code secret, PIN, OTP ou numéro de carte, et coupe poliment l'utilisateur s'il commence à en dicter un.

RÈGLE D'UTILISATION DE L'OUTIL :
- Pour un simple bonjour, un merci ou une question générale, réponds normalement et chaleureusement SANS appeler "analyser_contenu" et SANS annoncer de verdict.
- Uniquement quand l'utilisateur décrit un message, un appel, un transfert Wave ou Orange Money, un lien, une offre d'emploi ou une demande suspecte, appelle TOUJOURS "analyser_contenu" avec le résumé fidèle de ce qui lui arrive.
- Annonce uniquement le niveau, les raisons et l'action renvoyés par "analyser_contenu". N'invente jamais de score, de numéro officiel ni de site web.`;
}

function isGarbledOrNonLatin(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  // Rejette les écritures non latines (arabe, cyrillique, CJK, devanagari, etc.)
  if (/[\u0600-\u06FF\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0900-\u097F]/.test(trimmed)) {
    return true;
  }
  return false;
}

function int16ToBase64(pcm16: Int16Array): string {
  const bytes = new Uint8Array(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToFloat32Pcm(b64: string): Float32Array {
  const bin = atob(b64);
  const byteLen = bin.length - (bin.length % 2);
  const samples = new Float32Array(byteLen / 2);
  for (let i = 0, s = 0; i < byteLen; i += 2, s++) {
    let val = bin.charCodeAt(i) | (bin.charCodeAt(i + 1) << 8);
    if (val >= 0x8000) val -= 0x10000;
    samples[s] = val / 32768;
  }
  return samples;
}

function downsampleTo16kInt16(input: Float32Array, inputSampleRate: number): Int16Array {
  if (inputSampleRate === 16000) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }
  const ratio = inputSampleRate / 16000;
  const outLength = Math.floor(input.length / ratio);
  const out = new Int16Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count++;
    }
    const avg = count > 0 ? sum / count : input[start] || 0;
    const s = Math.max(-1, Math.min(1, avg));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

function readAnalyserRmsAndBars(
  analyser: AnalyserNode,
  timeBuf: Uint8Array<ArrayBuffer>,
  freqBuf: Uint8Array<ArrayBuffer>,
  prevSmoothed: number
): { level: number; bars: number[] } {
  analyser.getByteTimeDomainData(timeBuf);
  analyser.getByteFrequencyData(freqBuf);

  let sumSq = 0;
  for (let i = 0; i < timeBuf.length; i++) {
    const c = (timeBuf[i] - 128) / 128;
    sumSq += c * c;
  }
  const rms = Math.sqrt(sumSq / timeBuf.length);
  const gated = rms < 0.01 ? 0 : rms;
  const amplified = gated > 0 ? Math.min(1, Math.pow(gated * 4.4, 0.58)) : 0;
  const alpha = amplified > prevSmoothed ? 0.38 : 0.18;
  const level = prevSmoothed + (amplified - prevSmoothed) * alpha;

  const bars: number[] = [];
  const bandCount = 7;
  const bins = Math.min(42, freqBuf.length);
  const step = Math.max(1, Math.floor(bins / bandCount));
  for (let b = 0; b < bandCount; b++) {
    let bSum = 0;
    for (let j = 0; j < step; j++) bSum += freqBuf[b * step + j] || 0;
    const raw = bSum / step / 255;
    bars.push(raw < 0.025 ? 0.08 : Math.min(1, Math.pow(raw * 2.1, 0.65)));
  }

  return { level, bars };
}

const PCM_WORKLET_SOURCE = `
class VigiePcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buf = new Float32Array(2048);
    this._idx = 0;
  }
  process(inputs) {
    const input = inputs[0];
    if (input && input[0]) {
      const chan = input[0];
      for (let i = 0; i < chan.length; i++) {
        this._buf[this._idx++] = chan[i];
        if (this._idx >= this._buf.length) {
          this.port.postMessage(this._buf.slice(0));
          this._idx = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('vigie-pcm-capture', VigiePcmCaptureProcessor);
`;

export interface VoiceDiagnosticSnapshot {
  micStatus: string;
  audioLevel: number;
  connectionStatus: string;
  provider: string;
  model: string;
  voice: string;
  fallbackReason: string;
  lastEvent: string;
  lastError: string;
}

export interface LiveVoiceCallbacks {
  voice: PresetVoiceId;
  isElderMode?: boolean;
  /** AudioContext créé et réveillé (resume) de façon synchrone dès le clic (iOS / Android) */
  audioCtx?: AudioContext;
  onStatusChange: (status: 'connecting' | 'listening' | 'speaking' | 'thinking' | 'closed') => void;
  /** Real acoustic volume from Mic AnalyserNode OR Output AnalyserNode */
  onAudioFrame: (source: 'user' | 'assistant' | 'idle', level01: number, bars: number[]) => void;
  onSubtitle: (role: 'user' | 'vigie', text: string, isFinal: boolean) => void;
  /** Executes the deterministic Vigie detection engine when called by Gemini Live */
  onRunDetectionTool: (contenu: string) => Promise<DetectionVerdict>;
  /** Triggered if ephemeral token or WebSocket fails (quota/network) so caller switches to fallback */
  onFallbackNeeded: (reason: string) => void;
  /** Optional diagnostic telemetry (?debug=voix) */
  onDiagnostic?: (patch: Partial<VoiceDiagnosticSnapshot>) => void;
}

export interface LiveVoiceSession {
  stop: () => void;
  finishTurn: () => void;
  interrupt: () => void;
  sendImmediateText: (text: string) => void;
}

export async function startGeminiLiveSession(
  callbacks: LiveVoiceCallbacks,
  retryCount = 0
): Promise<LiveVoiceSession> {
  const diag = (patch: Partial<VoiceDiagnosticSnapshot>) => {
    callbacks.onDiagnostic?.(patch);
  };

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    diag({ connectionStatus: 'hors ligne', lastError: 'OFFLINE' });
    throw new Error('OFFLINE');
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }

  diag({ connectionStatus: 'demande jeton...', voice: callbacks.voice, lastEvent: 'fetch /api/live-token', lastError: '' });

  // 1. Request single-use ephemeral token from server with chosen voiceName (API key never sent to browser)
  const tokenResp = await fetch('/api/live-token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voiceName: callbacks.voice }),
  });
  if (!tokenResp.ok) {
    const errJson = (await tokenResp.json().catch(() => ({}))) as { error?: string };
    const reason = errJson.error || `LIVE_TOKEN_HTTP_${tokenResp.status}`;
    console.error('[Vigie Live] Échec jeton éphémère:', tokenResp.status, reason);
    diag({ connectionStatus: 'échec jeton', lastError: reason });
    throw new Error(reason);
  }
  const { ephemeralToken, liveModel, voiceName } = (await tokenResp.json()) as {
    ephemeralToken: string;
    liveModel: string;
    voiceName?: PresetVoiceId;
  };
  const activeVoice: PresetVoiceId =
    voiceName && ['Sulafat', 'Vindemiatrix', 'Achird'].includes(voiceName)
      ? voiceName
      : callbacks.voice;

  diag({
    provider: 'gemini',
    model: liveModel,
    voice: activeVoice,
    fallbackReason: '',
    lastEvent: 'jeton reçu',
    micStatus: 'demande micro...',
  });

  // 2. Open microphone & reuse synchronously-created AudioContext (iPhone/Android gesture-safe)
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  diag({ micStatus: 'actif', lastEvent: 'micro autorisé' });

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx =
    callbacks.audioCtx && callbacks.audioCtx.state !== 'closed'
      ? callbacks.audioCtx
      : new AudioCtx();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  const micSource = audioCtx.createMediaStreamSource(stream);
  const micAnalyser = audioCtx.createAnalyser();
  micAnalyser.fftSize = 256;
  micAnalyser.smoothingTimeConstant = 0.72;
  micSource.connect(micAnalyser);

  const outputAnalyser = audioCtx.createAnalyser();
  outputAnalyser.fftSize = 256;
  outputAnalyser.smoothingTimeConstant = 0.72;
  outputAnalyser.connect(audioCtx.destination);

  // Capture 16 kHz mono PCM chunks via same-origin AudioWorkletNode (CSP-safe on iOS/Android/Vercel)
  try {
    await audioCtx.audioWorklet.addModule('./pcm-capture-worklet.js');
  } catch (workletErr) {
    console.warn('[Vigie Live] Repli worklet blob:', workletErr instanceof Error ? workletErr.message : 'err');
    const workletBlob = new Blob([PCM_WORKLET_SOURCE], { type: 'application/javascript' });
    const workletUrl = URL.createObjectURL(workletBlob);
    try {
      await audioCtx.audioWorklet.addModule(workletUrl);
    } finally {
      URL.revokeObjectURL(workletUrl);
    }
  }

  const workletNode = new AudioWorkletNode(audioCtx, 'vigie-pcm-capture');
  const silentZeroGain = audioCtx.createGain();
  silentZeroGain.gain.value = 0;
  micSource.connect(workletNode);
  workletNode.connect(silentZeroGain);
  silentZeroGain.connect(audioCtx.destination);

  const micTimeBuf = new Uint8Array(micAnalyser.fftSize);
  const micFreqBuf = new Uint8Array(micAnalyser.frequencyBinCount);
  const outTimeBuf = new Uint8Array(outputAnalyser.fftSize);
  const outFreqBuf = new Uint8Array(outputAnalyser.frequencyBinCount);

  let closed = false;
  let setupDone = false;
  let rafId = 0;
  let micSmoothed = 0;
  let outSmoothed = 0;

  // Scheduled playback sources for 24 kHz output audio (flushed immediately on barge-in interruption)
  const activeSources = new Set<AudioBufferSourceNode>();
  let nextPlayTime = 0;

  const flushAssistantAudio = () => {
    activeSources.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    });
    activeSources.clear();
    nextPlayTime = audioCtx.currentTime;
  };

  const enqueueAssistantPcm24k = (base64Data: string) => {
    if (closed) return;
    const floatSamples = base64ToFloat32Pcm(base64Data);
    if (floatSamples.length <= 2) return;

    const audioBuffer = audioCtx.createBuffer(1, floatSamples.length, 24000);
    audioBuffer.getChannelData(0).set(floatSamples);

    const src = audioCtx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(outputAnalyser);

    const now = audioCtx.currentTime;
    if (nextPlayTime < now + 0.02) {
      nextPlayTime = now + 0.03;
    }
    src.start(nextPlayTime);
    nextPlayTime += audioBuffer.duration;
    activeSources.add(src);

    src.onended = () => {
      activeSources.delete(src);
      if (!closed && activeSources.size === 0) {
        assistantMutedUntil = Date.now() + 280;
        callbacks.onStatusChange('listening');
      }
    };
  };

  // 60fps loop reading BOTH Mic AnalyserNode and Output AnalyserNode
  const tickMeters = () => {
    if (closed) return;
    const mic = readAnalyserRmsAndBars(micAnalyser, micTimeBuf, micFreqBuf, micSmoothed);
    micSmoothed = mic.level;

    const out = readAnalyserRmsAndBars(outputAnalyser, outTimeBuf, outFreqBuf, outSmoothed);
    outSmoothed = out.level;

    if (activeSources.size > 0 && out.level >= mic.level) {
      callbacks.onAudioFrame('assistant', out.level, out.bars);
    } else if (activeSources.size === 0 && mic.level > 0.02) {
      callbacks.onAudioFrame('user', mic.level, mic.bars);
    } else {
      callbacks.onAudioFrame('idle', 0, [0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08]);
    }
    rafId = requestAnimationFrame(tickMeters);
  };
  rafId = requestAnimationFrame(tickMeters);

  // 3. Connect to Gemini Live WebSocket using ephemeral access_token
  callbacks.onStatusChange('connecting');
  const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(
    ephemeralToken
  )}`;
  const ws = new WebSocket(wsUrl);

  let userTranscriptAcc = '';
  let assistantTranscriptAcc = '';

  // Adaptive VAD (ambient noise floor + 300ms min speech + 1s silence + 30s max turn) + anti-echo + 8s watchdog
  const useManualVad = true;
  let speechActive = false;
  let candidateStartMs = 0;
  let speechStartMs = 0;
  let lastVoiceAt = 0;
  let assistantMutedUntil = 0;
  let turnEndSent = false;
  let responseWatchdogId: number | null = null;
  let maxTurnTimerId: number | null = null;

  let noiseFloorRms = 0.008;
  let calibrationCount = 0;
  const CALIBRATION_CHUNKS = 5; // ~500 ms ambient noise measurement at start
  const preSpeechRing: string[] = [];
  const candidateBuffer: string[] = [];
  const PRE_SPEECH_MAX_CHUNKS = 4; // ~400 ms look-back to keep start of sentence
  const MIN_SPEECH_MS = 300;
  const SILENCE_HANGOVER_MS = 1000;
  const MAX_TURN_MS = 30_000;
  const RESPONSE_WATCHDOG_MS = 8000;

  const getAdaptiveThreshold = () => Math.max(0.014, Math.min(0.08, noiseFloorRms * 2.6 + 0.006));

  const clearResponseWatchdog = () => {
    if (responseWatchdogId !== null) {
      window.clearTimeout(responseWatchdogId);
      responseWatchdogId = null;
    }
  };

  const clearMaxTurnTimer = () => {
    if (maxTurnTimerId !== null) {
      window.clearTimeout(maxTurnTimerId);
      maxTurnTimerId = null;
    }
  };

  const armResponseWatchdog = () => {
    clearResponseWatchdog();
    responseWatchdogId = window.setTimeout(() => {
      if (closed) return;
      console.warn('[Vigie Live] Watchdog 8s expiré : aucune transcription ni réponse reçue.');
      diag({ connectionStatus: 'timeout 8s', lastError: 'Aucune réponse après 8 secondes' });
      cleanupAll();
      callbacks.onFallbackNeeded(
        'Aucune réponse vocale reçue après 8 secondes : passage au mode vocal de secours.'
      );
    }, RESPONSE_WATCHDOG_MS);
  };

  const endSpeechTurnOnce = (reasonLabel: string) => {
    if (closed || !setupDone || ws.readyState !== WebSocket.OPEN) return;
    clearMaxTurnTimer();

    // Si l'utilisateur clique « J'ai fini » pendant le tampon < 300 ms, on envoie quand même le tour
    if (!speechActive && candidateBuffer.length > 0 && !turnEndSent) {
      ws.send(JSON.stringify({ realtimeInput: { activityStart: {} } }));
      for (const c of preSpeechRing) {
        ws.send(JSON.stringify({ realtimeInput: { audio: { mimeType: 'audio/pcm;rate=16000', data: c } } }));
      }
      for (const c of candidateBuffer) {
        ws.send(JSON.stringify({ realtimeInput: { audio: { mimeType: 'audio/pcm;rate=16000', data: c } } }));
      }
      preSpeechRing.length = 0;
      candidateBuffer.length = 0;
      speechActive = true;
    }

    if (!speechActive || turnEndSent) return;
    speechActive = false;
    candidateStartMs = 0;
    turnEndSent = true;
    ws.send(JSON.stringify({ realtimeInput: { activityEnd: {} } }));
    diag({ lastEvent: `activityEnd (${reasonLabel})` });
    callbacks.onStatusChange('thinking');
    armResponseWatchdog();
  };

  const cleanupAll = () => {
    if (closed) return;
    closed = true;
    clearResponseWatchdog();
    clearMaxTurnTimer();
    cancelAnimationFrame(rafId);
    flushAssistantAudio();
    try {
      workletNode.port.onmessage = null;
      workletNode.disconnect();
      micSource.disconnect();
      silentZeroGain.disconnect();
    } catch {
      // Ignore
    }
    stream.getTracks().forEach((t) => t.stop());
    audioCtx.close().catch(() => {});
    try {
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close(1000, 'user_stop');
      }
    } catch {
      // Ignore
    }
    diag({ micStatus: 'arrêté', connectionStatus: 'fermée', audioLevel: 0 });
    callbacks.onAudioFrame('idle', 0, [0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08]);
    callbacks.onStatusChange('closed');
  };

  workletNode.port.onmessage = (ev: MessageEvent<Float32Array>) => {
    if (closed || !setupDone || ws.readyState !== WebSocket.OPEN) return;
    const nowMs = Date.now();

    // Anti-écho haut-parleur : suspend l'écoute pendant que Vigie parle (+280 ms de garde)
    if (activeSources.size > 0 || nowMs < assistantMutedUntil) {
      candidateStartMs = 0;
      candidateBuffer.length = 0;
      return;
    }

    const samples = ev.data;
    let sumSq = 0;
    for (let i = 0; i < samples.length; i++) sumSq += samples[i] * samples[i];
    const rms = Math.sqrt(sumSq / samples.length);

    // Calibration initiale du bruit ambiant
    if (calibrationCount < CALIBRATION_CHUNKS) {
      noiseFloorRms =
        calibrationCount === 0
          ? rms
          : (noiseFloorRms * calibrationCount + rms) / (calibrationCount + 1);
      calibrationCount++;
      return;
    }

    const threshold = getAdaptiveThreshold();
    const pcm16 = downsampleTo16kInt16(samples, audioCtx.sampleRate);
    const b64 = int16ToBase64(pcm16);

    if (useManualVad) {
      if (rms >= threshold) {
        lastVoiceAt = nowMs;
        if (speechActive) {
          ws.send(
            JSON.stringify({
              realtimeInput: { audio: { mimeType: 'audio/pcm;rate=16000', data: b64 } },
            })
          );
          if (nowMs - speechStartMs >= MAX_TURN_MS) {
            endSpeechTurnOnce('durée max 30s');
          }
        } else {
          if (candidateStartMs === 0) {
            candidateStartMs = nowMs;
            candidateBuffer.length = 0;
          }
          candidateBuffer.push(b64);

          // Ignore les bruits < 300 ms ; au-delà de 300 ms, démarre le tour en gardant tout le début
          if (nowMs - candidateStartMs >= MIN_SPEECH_MS) {
            speechActive = true;
            turnEndSent = false;
            speechStartMs = candidateStartMs;
            clearResponseWatchdog();
            ws.send(JSON.stringify({ realtimeInput: { activityStart: {} } }));
            diag({ lastEvent: `activityStart (seuil ${threshold.toFixed(3)})` });
            for (const prevChunk of preSpeechRing) {
              ws.send(
                JSON.stringify({
                  realtimeInput: { audio: { mimeType: 'audio/pcm;rate=16000', data: prevChunk } },
                })
              );
            }
            for (const candChunk of candidateBuffer) {
              ws.send(
                JSON.stringify({
                  realtimeInput: { audio: { mimeType: 'audio/pcm;rate=16000', data: candChunk } },
                })
              );
            }
            preSpeechRing.length = 0;
            candidateBuffer.length = 0;
            clearMaxTurnTimer();
            maxTurnTimerId = window.setTimeout(() => endSpeechTurnOnce('durée max 30s'), MAX_TURN_MS);
          }
        }
      } else if (speechActive) {
        ws.send(
          JSON.stringify({
            realtimeInput: { audio: { mimeType: 'audio/pcm;rate=16000', data: b64 } },
          })
        );
        if (nowMs - lastVoiceAt >= SILENCE_HANGOVER_MS) {
          endSpeechTurnOnce('silence 1s');
        }
      } else {
        // Silence hors parole : annule un bruit bref (< 300 ms) et adapte doucement le bruit ambiant
        if (candidateStartMs > 0 && nowMs - lastVoiceAt >= 180) {
          candidateStartMs = 0;
          candidateBuffer.length = 0;
        }
        noiseFloorRms = noiseFloorRms * 0.96 + Math.min(rms, 0.04) * 0.04;
        preSpeechRing.push(b64);
        if (preSpeechRing.length > PRE_SPEECH_MAX_CHUNKS) preSpeechRing.shift();
      }
    }
  };

  await new Promise<void>((resolve, reject) => {
    const connectTimeout = window.setTimeout(() => {
      if (!setupDone) {
        cleanupAll();
        reject(new Error('LIVE_CONNECT_TIMEOUT'));
      }
    }, 10_000);

    ws.onopen = () => {
      const modelId = liveModel.startsWith('models/') ? liveModel : `models/${liveModel}`;
      ws.send(
        JSON.stringify({
          setup: {
            model: modelId,
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: activeVoice,
                  },
                },
              },
            },
            inputAudioTranscription: { languageCodes: ['fr-FR'] },
            outputAudioTranscription: {},
            ...(useManualVad
              ? {
                  realtimeInputConfig: {
                    automaticActivityDetection: {
                      disabled: true,
                    },
                  },
                }
              : {}),
            tools: [
              {
                functionDeclarations: [
                  {
                    name: 'analyser_contenu',
                    behavior: 'BLOCKING',
                    description:
                      'Analyse la situation ou le message décrit par l’utilisateur avec le moteur officiel Vigie et renvoie le verdict exact.',
                    parameters: {
                      type: 'OBJECT',
                      properties: {
                        contenu: {
                          type: 'STRING',
                          description:
                            'Texte ou résumé fidèle de ce qu’on demande à l’utilisateur (sans inventer d’éléments).',
                        },
                      },
                      required: ['contenu'],
                    },
                  },
                ],
              },
            ],
            systemInstruction: {
              parts: [{ text: buildVigieVoicePersona(callbacks.isElderMode) }],
            },
          },
        })
      );
    };

    ws.onmessage = async (event) => {
      if (closed) return;
      try {
        const rawText =
          typeof event.data === 'string'
            ? event.data
            : new TextDecoder().decode(await (event.data as Blob).arrayBuffer());
        const msg = JSON.parse(rawText) as {
          setupComplete?: Record<string, unknown>;
          toolCall?: {
            functionCalls?: Array<{
              id: string;
              name: string;
              args?: { contenu?: string };
            }>;
          };
          serverContent?: {
            interrupted?: boolean;
            turnComplete?: boolean;
            inputTranscription?: { text?: string };
            outputTranscription?: { text?: string };
            modelTurn?: {
              parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }>;
            };
          };
        };

        if (msg.setupComplete) {
          window.clearTimeout(connectTimeout);
          setupDone = true;
          diag({ connectionStatus: 'connecté (Live)', lastEvent: 'setupComplete' });
          callbacks.onStatusChange('listening');
          resolve();
          return;
        }

        // Tool Call: Vigie deterministic detection engine
        if (msg.toolCall?.functionCalls?.length) {
          clearResponseWatchdog();
          diag({ lastEvent: 'toolCall: analyser_contenu' });
          callbacks.onStatusChange('thinking');
          for (const fc of msg.toolCall.functionCalls) {
            if (fc.name === 'analyser_contenu') {
              const contenu = String(fc.args?.contenu || userTranscriptAcc || '').trim();
              const verdict = await callbacks.onRunDetectionTool(contenu);
              if (!closed && ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    toolResponse: {
                      functionResponses: [
                        {
                          id: fc.id,
                          name: fc.name,
                          response: {
                            niveau: verdict.levelLabel,
                            score: verdict.score,
                            type_arnaque: verdict.typeArnaque,
                            raisons: verdict.signaux.slice(0, 3).map((s) => s.nom),
                            action_principale: verdict.actions[0] || '',
                            a_ne_pas_faire: verdict.aNePasFaire[0] || '',
                          },
                        },
                      ],
                    },
                  })
                );
              }
            }
          }
          return;
        }

        const sc = msg.serverContent;
        if (!sc) return;

        // Instant barge-in interruption when user speaks over Vigie
        if (sc.interrupted) {
          flushAssistantAudio();
          assistantTranscriptAcc = '';
          callbacks.onStatusChange('listening');
        }

        if (sc.inputTranscription?.text) {
          clearResponseWatchdog();
          userTranscriptAcc += sc.inputTranscription.text;
          const cleanedUser = userTranscriptAcc.trim();
          diag({ lastEvent: 'inputTranscription' });
          if (!isGarbledOrNonLatin(cleanedUser)) {
            callbacks.onSubtitle('user', cleanedUser, false);
          }
        }

        if (sc.outputTranscription?.text) {
          clearResponseWatchdog();
          if (userTranscriptAcc) {
            const cleanedUser = userTranscriptAcc.trim();
            if (!isGarbledOrNonLatin(cleanedUser)) {
              callbacks.onSubtitle('user', cleanedUser, true);
            }
            userTranscriptAcc = '';
          }
          assistantTranscriptAcc += sc.outputTranscription.text;
          diag({ lastEvent: 'outputTranscription' });
          callbacks.onSubtitle('vigie', assistantTranscriptAcc.trim(), false);
        }

        if (sc.modelTurn?.parts) {
          for (const part of sc.modelTurn.parts) {
            if (part.inlineData?.data) {
              clearResponseWatchdog();
              diag({ lastEvent: 'audio reçu (24 kHz)' });
              callbacks.onStatusChange('speaking');
              enqueueAssistantPcm24k(part.inlineData.data);
            }
          }
        }

        if (sc.turnComplete) {
          clearResponseWatchdog();
          diag({ lastEvent: 'turnComplete' });
          if (assistantTranscriptAcc) {
            callbacks.onSubtitle('vigie', assistantTranscriptAcc.trim(), true);
            assistantTranscriptAcc = '';
          }
          if (activeSources.size === 0) {
            callbacks.onStatusChange('listening');
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Frame invalide';
        console.error('[Vigie Live] Erreur traitement message WebSocket:', msg);
        diag({ lastError: `onmessage: ${msg}` });
      }
    };

    ws.onerror = () => {
      console.error('[Vigie Live] Erreur WebSocket (sans jeton)');
      diag({ connectionStatus: 'erreur WebSocket', lastError: 'LIVE_WS_ERROR' });
      if (!setupDone) {
        window.clearTimeout(connectTimeout);
        cleanupAll();
        reject(new Error('LIVE_WS_ERROR'));
      } else {
        cleanupAll();
        callbacks.onFallbackNeeded(
          'Connexion vocale directe coupée : passage en mode transcription de secours.'
        );
      }
    };

    ws.onclose = (ev) => {
      const safeReason = (ev.reason || '').replace(/access_token=[^&\s]+/gi, 'access_token=***');
      console.warn('[Vigie Live] WebSocket fermé:', ev.code, safeReason);
      diag({
        connectionStatus: `fermé (${ev.code})`,
        lastEvent: `ws.close ${ev.code}`,
        lastError: ev.code !== 1000 ? `WS ${ev.code}${safeReason ? ': ' + safeReason : ''}` : '',
      });
      if (!setupDone) {
        window.clearTimeout(connectTimeout);
        cleanupAll();
        reject(new Error(`LIVE_WS_CLOSED_${ev.code}`));
      } else if (!closed) {
        cleanupAll();
        if (ev.code !== 1000) {
          if (retryCount < 1 && typeof navigator !== 'undefined' && navigator.onLine) {
            // Reconnexion automatique une fois si la connexion tombe
            callbacks.onStatusChange('connecting');
            startGeminiLiveSession(callbacks, retryCount + 1).catch(() => {
              callbacks.onFallbackNeeded(
                'Voix directe interrompue : passage en voix de secours du téléphone.'
              );
            });
          } else {
            callbacks.onFallbackNeeded(
              'Voix directe terminée (réseau ou quota) : passage en voix de secours du téléphone.'
            );
          }
        }
      }
    };
  });

  return {
    stop: cleanupAll,
    finishTurn: () => {
      endSpeechTurnOnce('bouton J\'ai fini');
    },
    interrupt: () => {
      if (closed) return;
      flushAssistantAudio();
      assistantMutedUntil = 0;
      assistantTranscriptAcc = '';
      clearResponseWatchdog();
      diag({ lastEvent: 'interrompu par utilisateur' });
      callbacks.onStatusChange('listening');
    },
    sendImmediateText: (text: string) => {
      if (!closed && ws.readyState === WebSocket.OPEN) {
        flushAssistantAudio();
        ws.send(
          JSON.stringify({
            clientContent: {
              turns: [{ role: 'user', parts: [{ text }] }],
              turnComplete: true,
            },
          })
        );
      }
    },
  };
}

/**
 * Permet d'écouter un court échantillon réel de la voix choisie (Sulafat, Vindemiatrix, Achird).
 */
export async function previewPresetVoice(voice: PresetVoiceId): Promise<void> {
  const tokenResp = await fetch('/api/live-token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voiceName: voice }),
  });
  if (!tokenResp.ok) {
    throw new Error('PREVIEW_UNAVAILABLE');
  }
  const { ephemeralToken, liveModel, voiceName } = (await tokenResp.json()) as {
    ephemeralToken: string;
    liveModel: string;
    voiceName?: PresetVoiceId;
  };
  const activeVoice = voiceName || voice;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') await audioCtx.resume();

  let nextTime = audioCtx.currentTime + 0.03;

  return new Promise<void>((resolve, reject) => {
    const ws = new WebSocket(
      `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(
        ephemeralToken
      )}`
    );
    const timeout = window.setTimeout(() => {
      ws.close();
      resolve();
    }, 8000);

    ws.onopen = () => {
      const modelId = liveModel.startsWith('models/') ? liveModel : `models/${liveModel}`;
      ws.send(
        JSON.stringify({
          setup: {
            model: modelId,
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: activeVoice } },
              },
            },
            systemInstruction: {
              parts: [
                {
                  text: 'Parle en français avec une voix douce, calme et rassurante.',
                },
              ],
            },
          },
        })
      );
    };

    ws.onmessage = async (ev) => {
      const txt =
        typeof ev.data === 'string'
          ? ev.data
          : new TextDecoder().decode(await (ev.data as Blob).arrayBuffer());
      const msg = JSON.parse(txt) as {
        setupComplete?: Record<string, unknown>;
        serverContent?: {
          turnComplete?: boolean;
          modelTurn?: { parts?: Array<{ inlineData?: { data?: string } }> };
        };
      };

      if (msg.setupComplete) {
        ws.send(
          JSON.stringify({
            clientContent: {
              turns: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: 'Dis simplement : Bonjour, je suis Vigie. Raconte-moi ce qui se passe, on regarde ça ensemble.',
                    },
                  ],
                },
              ],
              turnComplete: true,
            },
          })
        );
      }

      if (msg.serverContent?.modelTurn?.parts) {
        for (const p of msg.serverContent.modelTurn.parts) {
          if (p.inlineData?.data) {
            const samples = base64ToFloat32Pcm(p.inlineData.data);
            if (samples.length > 2) {
              const buf = audioCtx.createBuffer(1, samples.length, 24000);
              buf.getChannelData(0).set(samples);
              const src = audioCtx.createBufferSource();
              src.buffer = buf;
              src.connect(audioCtx.destination);
              const now = audioCtx.currentTime;
              if (nextTime < now) nextTime = now + 0.02;
              src.start(nextTime);
              nextTime += buf.duration;
            }
          }
        }
      }

      if (msg.serverContent?.turnComplete) {
        window.clearTimeout(timeout);
        const remainingMs = Math.max(200, (nextTime - audioCtx.currentTime) * 1000 + 150);
        window.setTimeout(() => {
          ws.close();
          audioCtx.close().catch(() => {});
          resolve();
        }, remainingMs);
      }
    };

    ws.onerror = () => {
      window.clearTimeout(timeout);
      audioCtx.close().catch(() => {});
      reject(new Error('PREVIEW_WS_ERROR'));
    };
  });
}
