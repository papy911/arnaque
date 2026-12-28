import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  isProviderInCooldown,
  resetProviderCooldowns,
  routeAnalysis,
  validateGroqKeyFormat,
} from './_aiRouter';
import {
  buildFinalVerdict,
  evaluateLocalRules,
  prepareInput,
} from '../src/engine/detectionEngine';

const VALID_AI_JSON = JSON.stringify({
  score_ia: 10,
  type_arnaque: 'Aucune',
  signaux: [],
  demande_detectee: 'aucune',
  informations_manquantes: [],
  explication_simple: 'Test.',
  actions: [],
  a_ne_pas_faire: [],
});

describe('Vigie AI Router — simulations de pannes & garantie de sécurité', () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    resetProviderCooldowns();
    process.env.GEMINI_API_KEY = 'fake-gemini-key';
    process.env.GROQ_API_KEY = 'gsk_fake_groq_key_123456';
    process.env.GEMINI_MODEL = 'gemini-3.1-flash-lite';
    process.env.GROQ_TEXT_MODEL = 'openai/gpt-oss-120b';
    delete process.env.GROQ_VISION_MODEL;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...origEnv };
  });

  it('1. Gemini en 429 -> bascule sur Groq, active le cooldown Gemini et ne baisse jamais le danger local', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const s = String(url);
      if (s.includes('generativelanguage.googleapis.com')) {
        return new Response('{"error":{"message":"Quota exceeded"}}', { status: 429 });
      }
      return new Response(
        JSON.stringify({ choices: [{ message: { content: VALID_AI_JSON } }] }),
        { status: 200 }
      );
    });

    const scamText = 'Donne-moi ton code secret Wave *144# pour débloquer ton compte.';
    const routed = await routeAnalysis({ maskedText: scamText });

    expect(routed.ok).toBe(true);
    expect(routed.provider).toBe('groq');
    expect(routed.fallbackReason).toContain('Quota atteint');
    expect(isProviderInCooldown('gemini')).toBe(true);

    // Même si l'IA de secours renvoie un score faible (10), les règles locales maintiennent DANGER
    const prepared = prepareInput(scamText);
    const local = evaluateLocalRules(prepared, []);
    const verdict = buildFinalVerdict(prepared, local, routed.data ?? null, routed.provider, []);
    expect(verdict.level).toBe('danger');

    // Deuxième appel : Gemini est en cooldown, donc non rappelé
    const callsBefore = fetchMock.mock.calls.length;
    await routeAnalysis({ maskedText: 'Test cooldown' });
    const newUrls = fetchMock.mock.calls.slice(callsBefore).map((c) => String(c[0]));
    expect(newUrls.some((u) => u.includes('generativelanguage.googleapis.com'))).toBe(false);
  });

  it('2. Gemini et Groq en panne (503 / 500) -> repli local avec message clair', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('{"error":"upstream down"}', { status: 503 })
    );

    const routed = await routeAnalysis({ maskedText: 'Test double panne' });
    expect(routed.ok).toBe(false);
    expect(routed.provider).toBe('local');
    expect(routed.userError).toContain('Erreur serveur du fournisseur');
  });

  it('3. Mauvaise clé (Gemini 400 API_KEY_INVALID + Groq xai- au lieu de gsk_) -> messages explicites', async () => {
    process.env.GROQ_API_KEY = 'xai-wrong-provider-key';
    expect(validateGroqKeyFormat('xai-wrong-provider-key').valid).toBe(false);

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('{"error":{"message":"API_KEY_INVALID"}}', { status: 400 })
    );

    const routed = await routeAnalysis({ maskedText: 'Test mauvaise clé' });
    expect(routed.ok).toBe(false);
    expect(routed.provider).toBe('local');
    expect(routed.userError).toContain('Clé API refusée');
    expect(routed.userError).toContain('xai-');
  });

  it('4. Hors ligne / erreur réseau -> repli local avec message réseau clair', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));

    const routed = await routeAnalysis({ maskedText: 'Test hors ligne' });
    expect(routed.ok).toBe(false);
    expect(routed.provider).toBe('local');
    expect(routed.userError).toContain('Erreur réseau');
  });
});
