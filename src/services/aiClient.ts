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
}

export async function runVigieAnalysis(options: AnalyzeOptions): Promise<DetectionVerdict> {
  const prepared = prepareInput(options.text || '');
  const local = evaluateLocalRules(prepared, options.localReportedNumbers);

  let aiResult: AIAnalysisJSON | null = null;
  let provider: 'gemini' | 'groq' | 'local' = 'local';

  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (options.allowExternalAI && isOnline && (prepared.maskedTextForAI || options.imageBase64)) {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 14_000);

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
      window.clearTimeout(timeout);

      if (resp.ok) {
        const data = (await resp.json()) as {
          provider?: 'gemini' | 'groq';
          analysis?: AIAnalysisJSON;
        };
        if (data.analysis) {
          aiResult = data.analysis;
          provider = data.provider || 'gemini';
        }
      }
    } catch {
      // Graceful fallback to local rules ("Analyse partielle")
    }
  }

  return buildFinalVerdict(prepared, local, aiResult, provider, options.userConfirmed || []);
}
