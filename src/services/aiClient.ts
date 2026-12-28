import {
  buildFinalVerdict,
  evaluateLocalRules,
  prepareInput,
} from '../engine/detectionEngine';
import type { AIAnalysisJSON, DemandeDetectee, DetectionVerdict } from '../types/vigie';

export interface AnalyzeOptions {
  text: string;
  imageBase64?: string;
  imageMimeType?: string;
  allowExternalAI: boolean;
  localReportedNumbers: string[];
  userConfirmed?: DemandeDetectee[];
  onDiagnostic?: (info: {
    provider: 'gemini' | 'groq' | 'local';
    fallbackReason?: string;
    error?: string;
  }) => void;
}

export async function runVigieAnalysis(options: AnalyzeOptions): Promise<DetectionVerdict> {
  const prepared = prepareInput(options.text || '');
  const local = evaluateLocalRules(prepared, options.localReportedNumbers);

  let aiResult: AIAnalysisJSON | null = null;
  let provider: 'gemini' | 'groq' | 'local' = 'local';
  let fallbackReason: string | undefined;

  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (!isOnline) {
    fallbackReason = 'Hors ligne : analyse par règles locales.';
    options.onDiagnostic?.({ provider: 'local', fallbackReason });
  } else if (options.allowExternalAI && (prepared.maskedTextForAI || options.imageBase64)) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 14_000);
    try {
      const resp = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          maskedText: prepared.maskedTextForAI,
          imageBase64: options.imageBase64,
          imageMimeType: options.imageMimeType,
        }),
      });

      const data = (await resp.json().catch((parseErr) => {
        console.warn('[Vigie AI] Réponse JSON invalide de /api/analyze:', parseErr instanceof Error ? parseErr.message : 'parse');
        return {};
      })) as {
        provider?: 'gemini' | 'groq' | 'local';
        fallbackReason?: string;
        error?: string;
        analysis?: AIAnalysisJSON;
      };

      if (resp.ok && data.analysis) {
        aiResult = data.analysis;
        provider = data.provider === 'groq' ? 'groq' : 'gemini';
        fallbackReason = data.fallbackReason;
        options.onDiagnostic?.({ provider, fallbackReason });
      } else {
        fallbackReason = data.error || data.fallbackReason || `Serveur IA indisponible (HTTP ${resp.status})`;
        console.warn('[Vigie AI] Bascule en mode local:', fallbackReason);
        options.onDiagnostic?.({ provider: 'local', fallbackReason, error: fallbackReason });
      }
    } catch (err) {
      fallbackReason =
        err instanceof Error && err.name === 'AbortError'
          ? 'Délai dépassé : analyse par règles locales.'
          : 'Erreur réseau : analyse par règles locales.';
      console.error('[Vigie AI] Échec appel /api/analyze:', err instanceof Error ? err.message : 'network');
      options.onDiagnostic?.({ provider: 'local', fallbackReason, error: fallbackReason });
    } finally {
      window.clearTimeout(timeout);
    }
  }

  return buildFinalVerdict(prepared, local, aiResult, provider, options.userConfirmed || []);
}
