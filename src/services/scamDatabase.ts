import { INITIAL_ALERTS, INITIAL_REPORTS } from '../data/mockData';
import type { CommunityAlert, ScamReport, ScamType, VerificationResult } from '../types/scam';

const REPORTS_STORAGE_KEY = 'alerte_arnaque_sn_reports_v1';

/**
 * Normalizes phone numbers (+221 77 123 45 67 -> 221771234567) or URLs/handles for matching.
 */
export function normalizeIdentifier(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  const digitsOnly = cleaned.replace(/[^\d]/g, '');

  // If it looks like a Senegalese phone number (9 digits starting with 7/3 or 12 digits starting with 221)
  if (/^(221)?(7[05678]|33)\d{7}$/.test(digitsOnly)) {
    return digitsOnly.startsWith('221') ? digitsOnly : `221${digitsOnly}`;
  }

  return cleaned
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '');
}

export function formatSenegalPhone(input: string): string {
  const digits = input.replace(/[^\d]/g, '');
  const local = digits.startsWith('221') ? digits.slice(3) : digits;
  if (local.length === 9) {
    return `+221 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 7)} ${local.slice(7, 9)}`;
  }
  return input.trim();
}

export function loadReports(): ScamReport[] {
  try {
    const raw = localStorage.getItem(REPORTS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(INITIAL_REPORTS));
      return INITIAL_REPORTS;
    }
    const parsed = JSON.parse(raw) as ScamReport[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_REPORTS;
  } catch {
    return INITIAL_REPORTS;
  }
}

export function saveReport(
  input: Omit<ScamReport, 'id' | 'createdAt' | 'status' | 'confirmations'>
): ScamReport {
  const current = loadReports();
  const newReport: ScamReport = {
    ...input,
    phone: input.phone ? formatSenegalPhone(input.phone) : undefined,
    id: `rep-${Date.now()}`,
    createdAt: new Date().toISOString(),
    status: 'published',
    confirmations: 1,
  };
  const updated = [newReport, ...current];
  try {
    localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors in prototype
  }
  return newReport;
}

export function confirmReportByIdentifier(query: string): ScamReport[] {
  const normalized = normalizeIdentifier(query);
  const current = loadReports();
  let matched = false;
  const updated = current.map((rep) => {
    const normPhone = rep.phone ? normalizeIdentifier(rep.phone) : '';
    const normLink = rep.linkOrAccount ? normalizeIdentifier(rep.linkOrAccount) : '';
    if (
      (normPhone && (normPhone === normalized || normPhone.includes(normalized))) ||
      (normLink && (normLink.includes(normalized) || normalized.includes(normLink)))
    ) {
      matched = true;
      return { ...rep, confirmations: rep.confirmations + 1 };
    }
    return rep;
  });
  if (matched) {
    try {
      localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
  }
  return updated;
}

export function loadCommunityAlerts(): CommunityAlert[] {
  return INITIAL_ALERTS;
}

/**
 * Checks a phone number, URL, or social handle against known community reports.
 * Never presents absence of reports as proof of safety.
 */
export function verifyIdentifier(query: string, reports: ScamReport[]): VerificationResult {
  const normalizedQuery = normalizeIdentifier(query);
  const disclaimer =
    "Important : L'absence de signalement dans notre base communautaire ne constitue en aucun cas une preuve de sécurité. AlerteArnaque.sn n'est pas connecté aux bases des opérateurs téléphoniques ni aux autorités.";

  if (!normalizedQuery) {
    return {
      query,
      normalizedQuery: '',
      riskLevel: 'none',
      reportCount: 0,
      matchedTypes: [],
      summary: 'Veuillez saisir un numéro, un lien ou un identifiant à vérifier.',
      details: [],
      disclaimer,
    };
  }

  const matchedReports = reports.filter((rep) => {
    const normPhone = rep.phone ? normalizeIdentifier(rep.phone) : '';
    const normLink = rep.linkOrAccount ? normalizeIdentifier(rep.linkOrAccount) : '';
    return (
      (normPhone && (normPhone === normalizedQuery || normPhone.includes(normalizedQuery))) ||
      (normLink && (normLink.includes(normalizedQuery) || normalizedQuery.includes(normLink)))
    );
  });

  if (matchedReports.length > 0) {
    const totalConfirmations = matchedReports.reduce((acc, r) => acc + r.confirmations, 0);
    const matchedTypes = Array.from(new Set(matchedReports.map((r) => r.type))) as ScamType[];
    const isHigh = matchedReports.length >= 2 || totalConfirmations >= 10;

    return {
      query,
      normalizedQuery,
      riskLevel: isHigh ? 'high' : 'moderate',
      reportCount: totalConfirmations,
      lastReportedAt: matchedReports[0].createdAt,
      matchedTypes,
      summary: isHigh
        ? `Alerte : cet identifiant figure dans ${matchedReports.length} dossier(s) communautaire(s) (${totalConfirmations} signalements cumulés). Évitez tout transfert d'argent ou partage de code.`
        : `Vigilance recommandée : cet identifiant a fait l'objet de signalements récents (${totalConfirmations} confirmation(s)).`,
      details: matchedReports.map((r) => `${r.zone} — ${r.description}`),
      disclaimer,
    };
  }

  // Heuristic check for suspicious URL patterns even if not yet reported
  const looksLikePhishingUrl =
    /(wave-|orange-?money|bonus|cadeau|loterie|recrutement).*\.(com|xyz|info|top)/i.test(
      normalizedQuery
    ) || /bit\.ly|tinyurl/i.test(normalizedQuery);

  if (looksLikePhishingUrl) {
    return {
      query,
      normalizedQuery,
      riskLevel: 'moderate',
      reportCount: 0,
      matchedTypes: ['phishing'],
      summary:
        'Aucun signalement enregistré pour ce lien exact, mais son nom de domaine présente des caractéristiques fréquemment utilisées pour le hameçonnage (phishing).',
      details: [
        'Le lien utilise des mots-clés sensibles (bonus, wave, orange, recrutement) hors des domaines officiels.',
      ],
      disclaimer,
    };
  }

  return {
    query,
    normalizedQuery,
    riskLevel: 'none',
    reportCount: 0,
    matchedTypes: [],
    summary:
      "Aucune alerte connue pour le moment dans la base communautaire. Cela ne signifie pas que cet interlocuteur est sûr : restez vigilant et ne versez jamais d'acompte ni de code secret.",
    details: [],
    disclaimer,
  };
}
