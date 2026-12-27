export type SphereState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'safe'
  | 'caution'
  | 'danger';

export type VerdictLevel = 'safe' | 'caution' | 'danger';

export type DemandeDetectee =
  | 'code'
  | 'argent'
  | 'composer'
  | 'installer'
  | 'partage_ecran'
  | 'aucune';

export interface SignalItem {
  nom: string;
  preuve: string;
  poids?: number;
}

export interface AIAnalysisJSON {
  score_ia: number;
  type_arnaque: string;
  signaux: SignalItem[];
  demande_detectee: DemandeDetectee;
  informations_manquantes: string[];
  explication_simple: string;
  actions: string[];
  a_ne_pas_faire: string[];
}

export interface PreparedInput {
  originalText: string;
  maskedTextForAI: string;
  extractedLinks: string[];
  extractedPhones: string[];
  extractedAmounts: string[];
  extractedRefs: string[];
}

export interface LocalRuleResult {
  scoreRegles: number;
  plancher: number;
  demandeDetectee: DemandeDetectee;
  signaux: SignalItem[];
  typeArnaqueProbable: string;
  isNewNumberForKnownPerson: boolean;
  hasSuspiciousLink: boolean;
  linkFindings: string[];
  hasForeignOrUnexpectedNumber: boolean;
  matchedLocalReportedNumbers: string[];
}

export interface DetectionVerdict {
  score: number;
  scoreRegles: number;
  scoreIA: number | null;
  level: VerdictLevel;
  levelLabel: string;
  isPartialAnalysis: boolean;
  aiProvider: 'gemini' | 'groq' | 'local';
  typeArnaque: string;
  demandeDetectee: DemandeDetectee;
  signaux: SignalItem[];
  explicationSimple: string;
  actions: string[];
  aNePasFaire: string[];
  informationsManquantes: string[];
  prepared: PreparedInput;
  matchedLocalReportedNumbers: string[];
  hasForeignOrUnexpectedNumber: boolean;
  linkFindings: string[];
  campaignAlert?: {
    count: number;
    label: string;
  };
  createdAt: string;
}

export interface HistoryEntry {
  id: string;
  verdict: DetectionVerdict;
  source: 'voice' | 'text' | 'image' | 'call_mode' | 'qr' | 'voice_note';
  isDemo?: boolean;
}

export interface TrustedPerson {
  name: string;
  phone: string;
  familySecretWord?: string;
  circleOptIn?: boolean;
}

export interface TrainingCase {
  id: string;
  channel: string;
  content: string;
  isScam: boolean;
  explanation: string;
  topic?: string;
}

export interface CommunityReport {
  id: string;
  signature: string;
  typeArnaque: string;
  anonymizedExcerpt: string;
  phoneNormalized?: string;
  phoneDisplay?: string;
  reportersCount: number;
  moderationStatus: 'pending' | 'approved' | 'disputed';
  disputeReason?: string;
  createdAt: string;
  isDemo?: boolean;
}
