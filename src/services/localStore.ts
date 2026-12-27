import { normalizePhone } from '../engine/detectionEngine';
import { DEFAULT_GUARDIAN, type GuardianConfig } from '../config/guardian';
import { type AppPreferences, DEFAULT_PREFERENCES } from '../config/themes';
import type { PresetVoiceId } from './geminiLiveService';
import type { CommunityReport, HistoryEntry, TrustedPerson } from '../types/vigie';

const KEYS = {
  history: 'vigie_history_v1',
  reportedNumbers: 'vigie_reported_numbers_v1',
  trusted: 'vigie_trusted_person_v1',
  consent: 'vigie_ai_consent_v1',
  onboarding: 'vigie_onboarding_done_v1',
  theme: 'vigie_theme_v1',
  ttsRate: 'vigie_tts_rate_v1',
  liveVoice: 'vigie_live_voice_v1',
  elderMode: 'vigie_elder_mode_v1',
  trainingScore: 'vigie_training_score_v1',
  trainingMistakes: 'vigie_training_mistakes_v1',
  communityReports: 'vigie_community_reports_v1',
  checkupScore: 'vigie_phone_checkup_v1',
  demoEnabled: 'vigie_demo_enabled_v1',
  appLang: 'vigie_app_lang_v1',
  langChosen: 'vigie_lang_chosen_v1',
  preferences: 'vigie_preferences_v1',
  guardian: 'vigie_guardian_v1',
};

function safeGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeSet(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function deleteAllLocalData(): void {
  try {
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore
  }
}

export function loadHistory(): HistoryEntry[] {
  return safeGet<HistoryEntry[]>(KEYS.history, []);
}

export function addHistoryEntry(entry: HistoryEntry): HistoryEntry[] {
  const next = [entry, ...loadHistory()].slice(0, 80);
  safeSet(KEYS.history, next);
  return next;
}

export function clearHistory(): HistoryEntry[] {
  safeSet(KEYS.history, []);
  return [];
}

export function loadReportedNumbers(): string[] {
  return safeGet<string[]>(KEYS.reportedNumbers, []);
}

export function addReportedNumber(phone: string): string[] {
  const norm = normalizePhone(phone);
  if (!norm) return loadReportedNumbers();
  const current = loadReportedNumbers();
  if (current.some((n) => normalizePhone(n) === norm)) return current;
  const next = [phone.trim(), ...current].slice(0, 100);
  safeSet(KEYS.reportedNumbers, next);
  return next;
}

export function loadTrustedPerson(): TrustedPerson {
  return safeGet<TrustedPerson>(KEYS.trusted, {
    name: '',
    phone: '',
    familySecretWord: '',
    circleOptIn: false,
  });
}

export function saveTrustedPerson(person: TrustedPerson): void {
  safeSet(KEYS.trusted, person);
}

export function loadAIConsent(): 'accepted' | 'declined' | null {
  return safeGet<'accepted' | 'declined' | null>(KEYS.consent, null);
}

export function saveAIConsent(status: 'accepted' | 'declined'): void {
  safeSet(KEYS.consent, status);
}

export function loadOnboardingDone(): boolean {
  return safeGet<boolean>(KEYS.onboarding, false);
}

export function saveOnboardingDone(): void {
  safeSet(KEYS.onboarding, true);
}

export function loadTheme(): 'dark' | 'light' {
  return safeGet<'dark' | 'light'>(KEYS.theme, 'light');
}

export function saveTheme(theme: 'dark' | 'light'): void {
  safeSet(KEYS.theme, theme);
}

export function loadTtsRate(): number {
  return safeGet<number>(KEYS.ttsRate, 0.95);
}

export function saveTtsRate(rate: number): void {
  safeSet(KEYS.ttsRate, rate);
}

export function loadLiveVoice(): PresetVoiceId {
  const saved = safeGet<string>(KEYS.liveVoice, 'Sulafat');
  if (saved === 'Sulafat' || saved === 'Vindemiatrix' || saved === 'Achird') {
    return saved;
  }
  return 'Sulafat';
}

export function saveLiveVoice(voice: PresetVoiceId): void {
  safeSet(KEYS.liveVoice, voice);
}

export function loadElderMode(): boolean {
  return safeGet<boolean>(KEYS.elderMode, false);
}

export function saveElderMode(enabled: boolean): void {
  safeSet(KEYS.elderMode, enabled);
}

export function loadTrainingStats(): { answered: number; correct: number } {
  return safeGet<{ answered: number; correct: number }>(KEYS.trainingScore, {
    answered: 0,
    correct: 0,
  });
}

export function saveTrainingStats(stats: { answered: number; correct: number }): void {
  safeSet(KEYS.trainingScore, stats);
}

export function loadTrainingMistakes(): string[] {
  return safeGet<string[]>(KEYS.trainingMistakes, []);
}

export function recordTrainingMistake(topic: string): string[] {
  if (!topic) return loadTrainingMistakes();
  const next = [topic, ...loadTrainingMistakes()].slice(0, 15);
  safeSet(KEYS.trainingMistakes, next);
  return next;
}

export function loadCheckupScore(): number | null {
  return safeGet<number | null>(KEYS.checkupScore, null);
}

export function saveCheckupScore(score: number): void {
  safeSet(KEYS.checkupScore, score);
}

export function loadDemoEnabled(): boolean {
  return safeGet<boolean>(KEYS.demoEnabled, true);
}

export function saveDemoEnabled(enabled: boolean): void {
  safeSet(KEYS.demoEnabled, enabled);
}

export function loadAppLang(): 'fr' | 'wo' {
  return safeGet<'fr' | 'wo'>(KEYS.appLang, 'fr');
}

export function saveAppLang(lang: 'fr' | 'wo'): void {
  safeSet(KEYS.appLang, lang);
}

export function loadLangChosen(): boolean {
  return safeGet<boolean>(KEYS.langChosen, false);
}

export function saveLangChosen(): void {
  safeSet(KEYS.langChosen, true);
}

export function loadPreferences(): AppPreferences {
  const saved = safeGet<Partial<AppPreferences>>(KEYS.preferences, {});
  return { ...DEFAULT_PREFERENCES, ...saved };
}

export function savePreferences(prefs: AppPreferences): void {
  safeSet(KEYS.preferences, prefs);
}

export function loadGuardianConfig(): GuardianConfig {
  const saved = safeGet<Partial<GuardianConfig>>(KEYS.guardian, {});
  return { ...DEFAULT_GUARDIAN, ...saved };
}

export function saveGuardianConfig(cfg: GuardianConfig): void {
  safeSet(KEYS.guardian, cfg);
}

const INITIAL_DEMO_COMMUNITY: CommunityReport[] = [
  {
    id: 'demo-c1',
    signature: 'faux-depot-wave-erreur',
    typeArnaque: 'Faux dépôt par erreur',
    anonymizedExcerpt: 'Je t’ai envoyé [MONTANT] par erreur sur Wave, renvoie-moi vite sur [NUMÉRO_MASQUÉ].',
    phoneNormalized: '221770001122',
    phoneDisplay: '+221 77 000 11 22 (Démo)',
    reportersCount: 6,
    moderationStatus: 'approved',
    createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    isDemo: true,
  },
  {
    id: 'demo-c2',
    signature: 'vol-code-otp-service-client',
    typeArnaque: 'Vol de code secret / OTP',
    anonymizedExcerpt: 'Service client : donnez votre code secret à 4 chiffres pour débloquer votre compte.',
    phoneNormalized: '221780003344',
    phoneDisplay: '+221 78 000 33 44 (Démo)',
    reportersCount: 9,
    moderationStatus: 'approved',
    createdAt: new Date(Date.now() - 4 * 86_400_000).toISOString(),
    isDemo: true,
  },
  {
    id: 'demo-c3',
    signature: 'faux-emploi-frais-dossier',
    typeArnaque: 'Frais exigés pour gain, prêt ou emploi',
    anonymizedExcerpt: 'Recrutement immédiat sans entretien : envoyez 15 000 FCFA de frais de dossier par Wave.',
    reportersCount: 4,
    moderationStatus: 'approved',
    createdAt: new Date(Date.now() - 6 * 86_400_000).toISOString(),
    isDemo: true,
  },
];

export function loadCommunityReports(): CommunityReport[] {
  const saved = safeGet<CommunityReport[] | null>(KEYS.communityReports, null);
  if (!saved) {
    safeSet(KEYS.communityReports, INITIAL_DEMO_COMMUNITY);
    return INITIAL_DEMO_COMMUNITY;
  }
  return saved;
}

export function saveCommunityReports(list: CommunityReport[]): void {
  safeSet(KEYS.communityReports, list);
}
