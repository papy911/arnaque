export type Language = 'fr' | 'wo';

export type PageId =
  | 'dashboard'
  | 'report'
  | 'verify'
  | 'assistant'
  | 'alerts'
  | 'awareness'
  | 'profile';

export type ScamType =
  | 'mobile_money'
  | 'phishing'
  | 'fake_job'
  | 'fake_sale'
  | 'fake_account'
  | 'phone_sms';

export type RiskLevel = 'high' | 'moderate' | 'none';

export interface ScamReport {
  id: string;
  type: ScamType;
  phone?: string;
  linkOrAccount?: string;
  zone: string;
  description: string;
  screenshotName?: string;
  screenshotPreview?: string;
  createdAt: string;
  reporterName: string;
  status: 'published' | 'under_review';
  confirmations: number;
}

export interface CommunityAlert {
  id: string;
  title: string;
  type: ScamType;
  method: string;
  zone: string;
  date: string;
  riskLevel: 'high' | 'moderate';
  reportsCount: number;
  indicator: string;
  summary: string;
  details: string;
  preventionTips: string[];
}

export interface VerificationResult {
  query: string;
  normalizedQuery: string;
  riskLevel: RiskLevel;
  reportCount: number;
  lastReportedAt?: string;
  matchedTypes: ScamType[];
  summary: string;
  details: string[];
  disclaimer: string;
}

export interface AISignal {
  id: string;
  category:
    | 'urgent_money'
    | 'easy_gain'
    | 'suspicious_link'
    | 'secret_code'
    | 'fake_identity'
    | 'offer_inconsistency';
  label: string;
  severity: 'high' | 'medium';
  explanation: string;
  matchedSnippet?: string;
}

export interface AIAnalysisResult {
  riskScore: number;
  riskLevel: 'high' | 'moderate' | 'low';
  verdictTitle: string;
  summary: string;
  signals: AISignal[];
  recommendations: string[];
  analyzedAt: string;
}

export interface UserProfile {
  isAuthenticated: boolean;
  name: string;
  phone: string;
  city: string;
  email: string;
  notificationsEnabled: boolean;
  preferredLanguage: Language;
}
