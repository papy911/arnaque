import { WOLOF_AUDIO_SLOTS } from '../config/wolofAudioManifest';
import type { AppLang } from '../i18n/i18n';
import type { DetectionVerdict } from '../types/vigie';
import { speakText, stopSpeaking } from './voiceService';

let currentHtmlAudio: HTMLAudioElement | null = null;
let lastSpokenPayload: { audioId?: string; frText: string; lang: AppLang; rate: number } | null = null;

export function stopAllAudio(): void {
  stopSpeaking();
  if (currentHtmlAudio) {
    try {
      currentHtmlAudio.pause();
      currentHtmlAudio.currentTime = 0;
    } catch {
      // Ignore
    }
    currentHtmlAudio = null;
  }
}

/**
 * Classifie un verdict vers l'identifiant d'enregistrement humain wolof correspondant.
 */
export function resolveVerdictAudioId(verdict: DetectionVerdict): string {
  if (verdict.level === 'safe') return 'verdict_safe';
  if (verdict.level === 'caution') return 'verdict_caution';

  const t = verdict.typeArnaque.toLowerCase();
  if (verdict.demandeDetectee === 'code' || t.includes('code secret')) {
    return 'verdict_danger_code_secret';
  }
  if (verdict.demandeDetectee === 'composer' || t.includes('annulation') || t.includes('ussd')) {
    return 'verdict_danger_code_etoile';
  }
  if (t.includes('dépôt') || t.includes('erreur')) {
    return 'verdict_danger_faux_depot';
  }
  if (verdict.demandeDetectee === 'installer' || t.includes('lien') || t.includes('application')) {
    return 'verdict_danger_lien_piege';
  }
  if (t.includes('emploi') || t.includes('frais') || t.includes('gain') || t.includes('prêt')) {
    return 'verdict_danger_faux_emploi';
  }
  if (t.includes('proche') || t.includes('voix')) {
    return 'verdict_danger_faux_proche';
  }
  return 'verdict_danger_autre';
}

/**
 * En mode Wolof : tente de lire le fichier audio humain hors ligne ./audio/wo/<audioId>.mp3.
 * Si le fichier n'a pas encore été fourni par l'utilisateur, replie proprement sur la lecture française.
 */
export function playPromptAudio(
  audioId: string | undefined,
  frText: string,
  lang: AppLang,
  rate = 0.95,
  onEnd?: () => void
): void {
  stopAllAudio();
  lastSpokenPayload = { audioId, frText, lang, rate };

  if (lang === 'wo' && audioId) {
    const slot = WOLOF_AUDIO_SLOTS.find((s) => s.id === audioId);
    const src = slot ? `./${slot.file}` : `./audio/wo/${audioId}.mp3`;
    try {
      const audio = new Audio(src);
      currentHtmlAudio = audio;
      audio.onended = () => {
        currentHtmlAudio = null;
        onEnd?.();
      };
      audio.onerror = () => {
        currentHtmlAudio = null;
        // Fichier audio wolof non encore déposé : repli sur SpeechSynthesis français
        speakText(frText, rate, undefined, onEnd);
      };
      audio.play().catch(() => {
        currentHtmlAudio = null;
        speakText(frText, rate, undefined, onEnd);
      });
      return;
    } catch {
      // Fallback below
    }
  }

  speakText(frText, rate, undefined, onEnd);
}

export function repeatLastAudio(): boolean {
  if (!lastSpokenPayload) return false;
  playPromptAudio(
    lastSpokenPayload.audioId,
    lastSpokenPayload.frText,
    lastSpokenPayload.lang,
    lastSpokenPayload.rate
  );
  return true;
}
