import { OFFICIAL_CONTACTS } from '../config/officialContacts';
import type { DetectionVerdict } from '../types/vigie';

export function buildEvidenceText(verdict: DetectionVerdict): string {
  const lines: string[] = [
    '=== RAPPORT DE PREUVE — VIGIE SÉNÉGAL ===',
    `Date : ${new Date(verdict.createdAt).toLocaleString('fr-SN')}`,
    `Niveau détecté : ${verdict.levelLabel} (Score : ${verdict.score}/100)`,
    `Type probable : ${verdict.typeArnaque}`,
    '',
    '--- ÉLÉMENTS EXTRAITS ---',
    `Numéros détectés : ${verdict.prepared.extractedPhones.join(', ') || 'Aucun'}`,
    `Liens détectés : ${verdict.prepared.extractedLinks.join(', ') || 'Aucun'}`,
    `Montants détectés : ${verdict.prepared.extractedAmounts.join(', ') || 'Aucun'}`,
    `Références transaction : ${verdict.prepared.extractedRefs.join(', ') || 'Aucune'}`,
    '',
    '--- MESSAGE ANALYSÉ ---',
    verdict.prepared.originalText || '(Capture d’écran analysée)',
    '',
    '--- SIGNES DÉTECTÉS ---',
    ...(verdict.signaux.length
      ? verdict.signaux.map((s) => `- ${s.nom}${s.preuve ? ` (« ${s.preuve} »)` : ''}`)
      : ['- Aucun signe listé']),
    '',
    '--- CONTACTS OFFICIELS (SÉNÉGAL) ---',
    ...OFFICIAL_CONTACTS.map((c) => `- ${c.name} : ${c.channel}`),
  ];
  return lines.join('\n');
}

export function downloadEvidenceReport(verdict: DetectionVerdict): void {
  const text = buildEvidenceText(verdict);
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vigie-preuve-${new Date().toISOString().slice(0, 10)}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
