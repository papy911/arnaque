import type { DemandeDetectee, SignalItem } from '../types/vigie';

export interface WolofPatternRule {
  id: string;
  labelFr: string;
  regex: RegExp;
  weight: number;
  floor?: number;
  demande?: DemandeDetectee;
  typeArnaque?: string;
  /** true uniquement après validation explicite par l'utilisateur */
  validatedByUser: boolean;
}

/**
 * Emplacement prêt pour recevoir vos formulations wolof et mélanges wolof-français validés.
 * Aucune phrase inventée n'est mise dans l'interface (wo.json reste à "à traduire").
 * Ces motifs techniques détectent uniquement des mélanges fréquents observés dans les SMS.
 */
export const USER_VALIDATED_WOLOF_PATTERNS: WolofPatternRule[] = [
  // Ajoutez ici vos expressions validées au format :
  // { id: 'wo-user-1', labelFr: '...', regex: /.../i, weight: 30, floor: 90, demande: 'code', validatedByUser: true },
];

export const FRANCO_WOLOF_HEURISTIC_HOOKS: WolofPatternRule[] = [
  {
    id: 'fw-code-ask',
    labelFr: 'Demande de code secret (mélange wolof-français)',
    regex: /\b(?:jox|yónne|yonne|yonnee|may|bind)\s*(?:ma|nu|ma\s+ko)?\s*(?:sa\s+|le\s+|votre\s+)?(?:code|kod|otp|pin|num[ée]ro\s+secret)\b/i,
    weight: 35,
    floor: 90,
    demande: 'code',
    typeArnaque: 'Vol de code secret',
    validatedByUser: false,
  },
  {
    id: 'fw-money-return',
    labelFr: 'Demande de renvoyer de l’argent (mélange wolof-français)',
    regex: /\b(?:xaalis|xalis|koppar|argent)\b[^.!?\n]{0,45}\b(?:delloo|dello|renvo(?:ie|y)|yónne|yonne|yonnee|erreur|njumte)\b|\b(?:njumte|erreur)\b[^.!?\n]{0,45}\b(?:xaalis|xalis|koppar|wave|orange)\b/i,
    weight: 30,
    floor: 70,
    demande: 'argent',
    typeArnaque: 'Faux dépôt envoyé par erreur',
    validatedByUser: false,
  },
  {
    id: 'fw-money-send',
    labelFr: 'Demande d’envoi d’argent (mélange wolof-français)',
    regex: /\b(?:yónne|yonne|yonnee|fey|paye)\s*(?:ma|nu|ko)?\s*(?:xaalis|xalis|koppar|\d[\d\s.]*\s*(?:f|fcfa|dërëm|derem))/i,
    weight: 30,
    demande: 'argent',
    validatedByUser: false,
  },
  {
    id: 'fw-urgency',
    labelFr: 'Pression pour agir vite (mélange wolof-français)',
    regex: /\b(?:l[ée]egi\s+l[ée]egi|gaaw|gaawal|teel|ndax\s+b[ée]gg|d[ée]g[ée])\b/i,
    weight: 15,
    validatedByUser: false,
  },
  {
    id: 'fw-secret',
    labelFr: 'Demande de garder le secret (mélange wolof-français)',
    regex: /\b(?:bul\s+ko\s+wax\s+kenn|bul\s+wax\s+kenn|secret\s+la|suufu\s+loolu)\b/i,
    weight: 20,
    validatedByUser: false,
  },
  {
    id: 'fw-dial-star',
    labelFr: 'Demande de taper un code étoile (mélange wolof-français)',
    regex: /\b(?:b[ëe]sal|taper|composez?|defal)\s+(?:le\s+)?(\*[\d*#]+#?|\#\d+\#)/i,
    weight: 30,
    floor: 85,
    demande: 'composer',
    typeArnaque: 'Faux code étoile qui vole ton argent',
    validatedByUser: false,
  },
];

export interface WolofRuleEvaluation {
  score: number;
  floor: number;
  demande: DemandeDetectee;
  typeArnaque?: string;
  signaux: SignalItem[];
}

export function evaluateWolofPatterns(text: string): WolofRuleEvaluation {
  const rules = [...USER_VALIDATED_WOLOF_PATTERNS, ...FRANCO_WOLOF_HEURISTIC_HOOKS];
  let score = 0;
  let floor = 0;
  let demande: DemandeDetectee = 'aucune';
  let typeArnaque: string | undefined;
  const signaux: SignalItem[] = [];

  for (const rule of rules) {
    const match = text.match(rule.regex);
    if (match) {
      score += rule.weight;
      if (rule.floor && rule.floor > floor) floor = rule.floor;
      if (rule.demande && demande === 'aucune') demande = rule.demande;
      if (rule.typeArnaque && !typeArnaque) typeArnaque = rule.typeArnaque;
      signaux.push({
        nom: rule.labelFr,
        preuve: match[0].trim(),
        poids: rule.weight,
      });
    }
  }

  return { score, floor, demande, typeArnaque, signaux };
}
