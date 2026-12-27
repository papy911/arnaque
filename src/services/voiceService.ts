/**
 * Pipeline vocal Vigie :
 * 1) AudioContext + resume() au premier geste + getUserMedia -> AnalyserNode (60fps lissé + amplifié)
 * 2) MediaRecorder -> décodage Web Audio -> conversion universelle en WAV PCM 16 kHz mono (accepté à 100 % par Gemini & Groq Whisper sur Chrome, Android et iPhone Safari)
 * 3) SpeechSynthesis avec rythme simulé entre onstart et onend + impulsion à chaque onboundary pour animer la sphère 3D.
 */

let speechAnimRaf = 0;
let boundaryImpulse = 0;

export function speakText(
  text: string,
  rate = 1.0,
  onStart?: () => void,
  onEnd?: () => void,
  onLevel?: (level01: number) => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onLevel?.(0);
    onEnd?.();
    return false;
  }

  try {
    stopSpeaking();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'fr-FR';
    utterance.rate = Math.min(1.4, Math.max(0.7, rate));

    const startSimulatedRhythm = () => {
      const startTime = performance.now();
      const loop = (now: number) => {
        const t = (now - startTime) * 0.001;
        const baseWave =
          0.28 +
          0.22 * Math.abs(Math.sin(t * 7.5)) +
          0.14 * Math.abs(Math.sin(t * 13.3 + 0.8));
        boundaryImpulse *= 0.86;
        const level = Math.min(1, baseWave + boundaryImpulse);
        onLevel?.(level);
        speechAnimRaf = requestAnimationFrame(loop);
      };
      speechAnimRaf = requestAnimationFrame(loop);
    };

    const cleanup = () => {
      if (speechAnimRaf) {
        cancelAnimationFrame(speechAnimRaf);
        speechAnimRaf = 0;
      }
      boundaryImpulse = 0;
      onLevel?.(0);
    };

    utterance.onstart = () => {
      onStart?.();
      startSimulatedRhythm();
    };

    utterance.onboundary = () => {
      boundaryImpulse = 0.48;
    };

    utterance.onend = () => {
      cleanup();
      onEnd?.();
    };

    utterance.onerror = () => {
      cleanup();
      onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onLevel?.(0);
    onEnd?.();
    return false;
  }
}

export function stopSpeaking(): void {
  if (speechAnimRaf) {
    cancelAnimationFrame(speechAnimRaf);
    speechAnimRaf = 0;
  }
  boundaryImpulse = 0;
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore errors
  }
}

/**
 * Convertit un AudioBuffer en Blob WAV PCM 16 bits mono 16 kHz standard et léger.
 */
async function audioBufferToWav16k(decoded: AudioBuffer): Promise<Blob> {
  const targetRate = 16000;
  const frameCount = Math.max(1, Math.ceil(decoded.duration * targetRate));
  let samples: Float32Array;

  if (typeof OfflineAudioContext !== 'undefined') {
    const offline = new OfflineAudioContext(1, frameCount, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    samples = rendered.getChannelData(0);
  } else {
    samples = decoded.getChannelData(0);
  }

  const sampleRate = typeof OfflineAudioContext !== 'undefined' ? targetRate : decoded.sampleRate;
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // 16-bit
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () =>
      resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export interface MicSession {
  stop: () => Promise<{ text: string; silent?: boolean; error?: string }>;
}

export async function startMicRecording(
  onVolumeFrame: (smoothedLevel01: number, bars: number[]) => void
): Promise<MicSession> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('UNSUPPORTED_MIC');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.72;
  source.connect(analyser);

  const timeData = new Uint8Array(analyser.fftSize);
  const freqData = new Uint8Array(analyser.frequencyBinCount);

  let rafId = 0;
  let smoothed = 0;
  let peakObserved = 0;

  const tick = () => {
    analyser.getByteTimeDomainData(timeData);
    analyser.getByteFrequencyData(freqData);

    let sumSq = 0;
    for (let i = 0; i < timeData.length; i++) {
      const centered = (timeData[i] - 128) / 128;
      sumSq += centered * centered;
    }
    const rms = Math.sqrt(sumSq / timeData.length);

    const gated = rms < 0.012 ? 0 : rms;
    const amplified = gated > 0 ? Math.min(1, Math.pow(gated * 4.5, 0.58)) : 0;

    const alpha = amplified > smoothed ? 0.36 : 0.16;
    smoothed = smoothed + (amplified - smoothed) * alpha;
    if (smoothed > peakObserved) peakObserved = smoothed;

    const bars: number[] = [];
    const bandCount = 7;
    const usefulBins = Math.min(42, freqData.length);
    const step = Math.max(1, Math.floor(usefulBins / bandCount));
    for (let b = 0; b < bandCount; b++) {
      let bSum = 0;
      for (let j = 0; j < step; j++) {
        bSum += freqData[b * step + j] || 0;
      }
      const rawBar = bSum / step / 255;
      const boostedBar = rawBar < 0.03 ? 0.08 : Math.min(1, Math.pow(rawBar * 2.1, 0.65));
      bars.push(boostedBar);
    }

    onVolumeFrame(smoothed, bars);
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  // Optional parallel Web Speech API backup in case network/API fails
  let browserTranscript = '';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let recognition: any = null;
  if (SpeechRec) {
    try {
      recognition = new SpeechRec();
      recognition.lang = 'fr-FR';
      recognition.continuous = true;
      recognition.interimResults = true;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (ev: any) => {
        let txt = '';
        for (let i = 0; i < ev.results.length; i++) {
          txt += ev.results[i][0].transcript + ' ';
        }
        browserTranscript = txt.trim();
      };
      recognition.start();
    } catch {
      recognition = null;
    }
  }

  const mimeType =
    typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm')
      ? 'audio/webm'
      : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  recorder.start(250);

  return {
    stop: () =>
      new Promise((resolve) => {
        cancelAnimationFrame(rafId);
        onVolumeFrame(0, [0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08]);
        try {
          recognition?.stop();
        } catch {
          // Ignore
        }

        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());

          if (peakObserved < 0.05 && !browserTranscript) {
            audioCtx.close().catch(() => {});
            resolve({ text: '', silent: true });
            return;
          }

          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            audioCtx.close().catch(() => {});
            if (browserTranscript) {
              resolve({ text: browserTranscript });
            } else {
              resolve({
                text: '',
                error: 'Tu es hors ligne : utilise « Coller un message » pour écrire.',
              });
            }
            return;
          }

          try {
            const rawBlob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });

            // Convert MediaRecorder WebM/MP4 to clean 16 kHz mono WAV so Gemini & Groq Whisper never reject the container
            let uploadBlob = rawBlob;
            let uploadMime = rawBlob.type || 'audio/webm';
            try {
              const arrayBuf = await rawBlob.arrayBuffer();
              const decoded = await audioCtx.decodeAudioData(arrayBuf.slice(0));
              uploadBlob = await audioBufferToWav16k(decoded);
              uploadMime = 'audio/wav';
            } catch {
              // Keep rawBlob if decodeAudioData fails
            } finally {
              audioCtx.close().catch(() => {});
            }

            const base64 = await blobToDataUrl(uploadBlob);
            const resp = await fetch('/api/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: uploadMime,
              }),
            });

            if (!resp.ok) {
              if (browserTranscript) {
                resolve({ text: browserTranscript });
                return;
              }
              resolve({
                text: '',
                error:
                  'La transcription vocale n’a pas répondu. Clique sur « Écrire mon message ».',
              });
              return;
            }

            const json = (await resp.json()) as { text?: string };
            const clean = (json.text || '').trim() || browserTranscript;
            if (!clean) {
              resolve({ text: '', silent: true });
              return;
            }
            resolve({ text: clean });
          } catch {
            audioCtx.close().catch(() => {});
            if (browserTranscript) {
              resolve({ text: browserTranscript });
              return;
            }
            resolve({
              text: '',
              error: 'Connexion trop lente pour la voix. Écris ton message au clavier.',
            });
          }
        };

        recorder.stop();
      }),
  };
}
