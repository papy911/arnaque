import { normalizePhone } from '../engine/detectionEngine';
import type { CommunityReport, DetectionVerdict } from '../types/vigie';
import { loadCommunityReports, saveCommunityReports } from './localStore';

/**
 * Génère une signature de campagne à partir du type d'arnaque, de la demande et des domaines suspects
 * afin de regrouper les signalements similaires ("Cette arnaque circule").
 */
export function computeCampaignSignature(verdict: DetectionVerdict): string {
  const domainPart = verdict.prepared.extractedLinks[0]
    ? verdict.prepared.extractedLinks[0]
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .split('/')[0]
    : '';
  const baseType = verdict.typeArnaque
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return [baseType, verdict.demandeDetectee, domainPart].filter(Boolean).join(':');
}

/**
 * Détecte si une campagne similaire circule déjà parmi les signalements communautaires.
 */
export function detectActiveCampaign(
  verdict: DetectionVerdict,
  reports: CommunityReport[]
): { count: number; label: string } | undefined {
  if (verdict.level === 'safe') return undefined;
  const sig = computeCampaignSignature(verdict);
  const normPhones = new Set(verdict.prepared.extractedPhones.map(normalizePhone));

  let total = 0;
  for (const r of reports) {
    if (r.moderationStatus === 'disputed') continue;
    const sameType =
      r.typeArnaque.toLowerCase() === verdict.typeArnaque.toLowerCase() || r.signature === sig;
    const samePhone = r.phoneNormalized ? normPhones.has(r.phoneNormalized) : false;
    if (sameType || samePhone) {
      total += r.reportersCount;
    }
  }

  if (total >= 2) {
    return {
      count: total,
      label: `Attention, cette arnaque circule en ce moment (${total} signalements similaires).`,
    };
  }
  return undefined;
}

/**
 * Soumet un signalement anonymisé à la communauté :
 * - Aucun code secret ni donnée personnelle conservé (utilise maskedTextForAI).
 * - Modération avant publication ('pending').
 * - Un numéro n'est affiché publiquement ("signalé par X personnes") qu'à partir de 3 signalements distincts.
 */
export async function submitCommunityReport(verdict: DetectionVerdict): Promise<CommunityReport> {
  const current = loadCommunityReports();
  const sig = computeCampaignSignature(verdict);
  const firstPhone = verdict.prepared.extractedPhones[0];
  const normPhone = firstPhone ? normalizePhone(firstPhone) : undefined;

  const existingIdx = current.findIndex(
    (r) =>
      (normPhone && r.phoneNormalized === normPhone) ||
      (r.signature === sig && !normPhone && !r.phoneNormalized)
  );

  let createdOrUpdated: CommunityReport;

  if (existingIdx >= 0) {
    const existing = current[existingIdx];
    const nextCount = existing.reportersCount + 1;
    createdOrUpdated = {
      ...existing,
      reportersCount: nextCount,
      moderationStatus: nextCount >= 3 ? 'approved' : existing.moderationStatus,
    };
    current[existingIdx] = createdOrUpdated;
  } else {
    createdOrUpdated = {
      id: `comm-${Date.now()}`,
      signature: sig,
      typeArnaque: verdict.typeArnaque,
      anonymizedExcerpt: verdict.prepared.maskedTextForAI.slice(0, 260) || 'Capture signalée (anonymisée)',
      phoneNormalized: normPhone,
      phoneDisplay: firstPhone,
      reportersCount: 1,
      moderationStatus: 'pending',
      createdAt: new Date().toISOString(),
    };
    current.unshift(createdOrUpdated);
  }

  saveCommunityReports(current);

  // Synchronisation optionnelle vers Supabase gratuit si configuré par l'utilisateur
  const sbUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const sbKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (sbUrl && sbKey) {
    try {
      await fetch(`${sbUrl.replace(/\/$/, '')}/rest/v1/community_reports`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          signature: createdOrUpdated.signature,
          type_arnaque: createdOrUpdated.typeArnaque,
          anonymized_excerpt: createdOrUpdated.anonymizedExcerpt,
          phone_hash: normPhone ? btoa(normPhone).slice(0, 16) : null,
          moderation_status: 'pending',
        }),
      });
    } catch {
      // Conservation locale garantie même hors ligne
    }
  }

  return createdOrUpdated;
}

/**
 * Permet de contester un signalement communautaire (droit de contestation).
 */
export function disputeCommunityReport(reportId: string, reason: string): CommunityReport[] {
  const current = loadCommunityReports().map((r) =>
    r.id === reportId
      ? {
          ...r,
          moderationStatus: 'disputed' as const,
          disputeReason: reason.trim() || 'Contestation enregistrée pour vérification',
        }
      : r
  );
  saveCommunityReports(current);
  return current;
}
