import type { AIAnalysisResult, AISignal, Language } from '../types/scam';

interface RuleDefinition {
  category: AISignal['category'];
  severity: 'high' | 'medium';
  patterns: RegExp[];
  label: Record<Language, string>;
  explanation: Record<Language, string>;
  weight: number;
}

const SCAM_RULES: RuleDefinition[] = [
  {
    category: 'secret_code',
    severity: 'high',
    weight: 42,
    patterns: [
      /\b(code\s*secret|code\s*pin|pin|otp|mot\s*de\s*passe|4\s*chiffres|code\s*de\s*validation)\b/i,
    ],
    label: {
      fr: 'Demande de code secret / PIN / OTP',
      wo: 'Laaj code secret / PIN / OTP',
    },
    explanation: {
      fr: 'Un message légitime (Wave, Orange Money, banque) ne demande JAMAIS votre code secret ou code OTP.',
      wo: 'Wave walla Orange Money duñu la mukk laaj sa code secret walla code OTP.',
    },
  },
  {
    category: 'suspicious_link',
    severity: 'high',
    weight: 30,
    patterns: [
      /(https?:\/\/[^\s]+|(?:wave|orange|promo|bonus|recrutement|gouv)[a-z0-9-]*\.(?:com|xyz|info|top|net|org)|bit\.ly|tinyurl)/i,
    ],
    label: {
      fr: 'Lien web douteux ou non officiel',
      wo: 'Lien internet bu jaaduwul',
    },
    explanation: {
      fr: 'Le message contient un lien externe ou raccourci qui imite potentiellement un service officiel pour voler vos données.',
      wo: 'Bataaxal bi am na lien bu mën a niroo ak sit bu ofisiel ngir sàcc say xibaar.',
    },
  },
  {
    category: 'urgent_money',
    severity: 'high',
    weight: 26,
    patterns: [
      /\b(urgent|immédiatement|immediatement|vite|avant\s*ce\s*soir|dans\s*\d+\s*heures|bloqué|bloque|dépannage|depannage|accident|hôpital|hopital)\b/i,
    ],
    label: {
      fr: 'Pression temporelle ou urgence financière',
      wo: 'Jakarloo ak gaaw-gaaw ngir joxe xaalis',
    },
    explanation: {
      fr: "Les escrocs créent un sentiment d'urgence ou de panique pour vous empêcher de réfléchir ou de vérifier.",
      wo: 'Naxkat yi dañuy def gaaw-gaaw ngir bañ nga am jot gu xalaat walla seet.',
    },
  },
  {
    category: 'easy_gain',
    severity: 'high',
    weight: 28,
    patterns: [
      /\b(félicitations|felicitations|gagné|gagne|loterie|bonus|cadeau|million|tirage|sélectionné|selectionne|subvention)\b/i,
    ],
    label: {
      fr: 'Promesse de gain facile ou de bonus',
      wo: 'Diggante xaalis bu yomb walla bonus',
    },
    explanation: {
      fr: "Les promesses d'argent gratuit, de loterie ou de bonus inattendu sont un classique du hameçonnage au Sénégal.",
      wo: 'Diggante xaalis bu ñu la may ci anam bu kenn xamul, nax la ci lu bari.',
    },
  },
  {
    category: 'fake_identity',
    severity: 'medium',
    weight: 22,
    patterns: [
      /\b(service\s*client|agent\s*wave|orange\s*money|sonatel|port\s*(autonome)?\s*de\s*dakar|ministère|ministere|douane|gendarmerie|ong|directeur)\b/i,
    ],
    label: {
      fr: "Usurpation probable d'identité ou d'organisme",
      wo: 'Niroo ak këru liggeey walla njiit',
    },
    explanation: {
      fr: "Le message prétend provenir d'un organisme connu (Wave, Orange, Port, État). Vérifiez toujours via les canaux officiels.",
      wo: 'Bataaxal bi dafay wax ne mu ngi jóge ci Wave, Orange walla nguur gi. Seetal ci numéro ofisiel bi.',
    },
  },
  {
    category: 'offer_inconsistency',
    severity: 'medium',
    weight: 25,
    patterns: [
      /\b(frais\s*de\s*dossier|acompte|payer\s*avant|sans\s*entretien|sans\s*diplôme|sans\s*diplome|envoi\s*par\s*wave|envoyer\s*\d+[\s.]*\d*\s*(fcfa|f\b))\b/i,
    ],
    label: {
      fr: 'Incohérence commerciale ou frais demandés à l’avance',
      wo: 'Laaj xaalis ci kanam (frais de dossier / acompte)',
    },
    explanation: {
      fr: "Demander un paiement préalable (frais de dossier, acompte) par Wave/OM pour un emploi ou un colis est un signal d'arnaque majeur.",
      wo: 'Laaj xaalis ci kanam ci Wave walla OM ngir liggeey walla jënd dara, màndarga bu mag ci nax la.',
    },
  },
];

/**
 * Simulates an AI scam detection pipeline.
 * Designed as an async service so it can be replaced by a backend LLM API call without changing UI components.
 */
export async function analyzeMessageWithAI(
  message: string,
  language: Language = 'fr'
): Promise<AIAnalysisResult> {
  // Small simulated latency for realistic UX
  await new Promise((resolve) => setTimeout(resolve, 120));

  const trimmed = message.trim();
  const signals: AISignal[] = [];
  let rawScore = 0;

  for (const rule of SCAM_RULES) {
    for (const pattern of rule.patterns) {
      const match = trimmed.match(pattern);
      if (match) {
        rawScore += rule.weight;
        signals.push({
          id: `${rule.category}-${signals.length}`,
          category: rule.category,
          label: rule.label[language],
          severity: rule.severity,
          explanation: rule.explanation[language],
          matchedSnippet: match[0],
        });
        break;
      }
    }
  }

  // Additional heuristic: Senegalese phone number inside suspicious financial context
  const hasSnNumber = /(\+?221\s*)?(7[05678]|33)[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/.test(trimmed);
  const mentionsMoney = /\b(fcfa|francs?|wave|orange\s*money|envoyer|transfert)\b/i.test(trimmed);
  if (hasSnNumber && mentionsMoney && signals.length > 0) {
    rawScore += 10;
  }

  const riskScore = Math.min(98, Math.max(signals.length === 0 ? 8 : 22, rawScore));

  let riskLevel: AIAnalysisResult['riskLevel'] = 'low';
  if (riskScore >= 60) {
    riskLevel = 'high';
  } else if (riskScore >= 30) {
    riskLevel = 'moderate';
  }

  const verdictTitle =
    riskLevel === 'high'
      ? language === 'fr'
        ? 'Forte probabilité d’arnaque détectée'
        : 'Nax bu wér la mel'
      : riskLevel === 'moderate'
        ? language === 'fr'
          ? 'Message suspect — Prudence requise'
          : 'Bataaxal bu jaaduwul — Moytul'
        : language === 'fr'
          ? 'Aucun signal d’arnaque évident détecté'
          : 'Gisunu màndargay nax bu leer';

  const summary =
    riskLevel === 'high'
      ? language === 'fr'
        ? `Notre analyse a repéré ${signals.length} signal(aux) critique(s) typique(s) des escroqueries observées au Sénégal. Ne donnez aucune suite à ce message.`
        : `Seet bi gis na ${signals.length} màndargay nax yu ñuy faral di gis ci Sénégal. Bul tontu bataaxal bi.`
      : riskLevel === 'moderate'
        ? language === 'fr'
          ? 'Ce message contient des éléments qui méritent une vérification avant toute action ou paiement.'
          : 'Bataaxal bi am na ay mbir yu laaj nga seet bu baax bala ngay def dara.'
        : language === 'fr'
          ? "Aucun mot-clé ou schéma d'arnaque connu n'a été détecté, mais restez toujours vigilant si un inconnu vous demande de l'argent ou des informations personnelles."
          : 'Gisunu benn màndargay nax ci bataaxal bi, waaye moytul saa su nekk su kenn di laaj xaalis walla say xibaar.';

  const recommendations =
    riskLevel === 'high'
      ? language === 'fr'
        ? [
            'Ne cliquez sur aucun lien et ne rappelez pas le numéro indiqué.',
            'Ne partagez jamais votre code PIN Wave, Orange Money ou code OTP.',
            'Bloquez l’expéditeur et signalez ce message sur AlerteArnaque.sn.',
          ]
        : [
            'Bul bës benn lien te bul woote nimero bi.',
            'Bul joxe sa code PIN Wave, Orange Money walla code OTP mukk.',
            'Bloquél ki ko yonnee te yëgle ko ci AlerteArnaque.sn.',
          ]
      : riskLevel === 'moderate'
        ? language === 'fr'
          ? [
              'Vérifiez le numéro ou le lien dans notre onglet « Vérifier ».',
              'Contactez l’organisme ou la personne via un numéro officiel connu.',
              'N’envoyez jamais d’argent à l’avance sans garantie vérifiable.',
            ]
          : [
              'Seetal nimero bi walla lien bi ci « Seet ».',
              'Jokkoo ak ñoom ci nimero bu ofisiel bi nga xam.',
              'Bul yonnee xaalis ci kanam te xamuloo ku mu doon.',
            ]
        : language === 'fr'
          ? [
              'Restez prudent : l’IA est une aide à la décision, pas une garantie absolue.',
              'En cas de demande d’argent inhabituelle, appelez directement votre proche de vive voix.',
            ]
          : [
              'Moytul saa su nekk : IA bi ndimbal la rek.',
              'Su kenn laajee xaalis, woote ko ci sa bopp ngir wóor.',
            ];

  return {
    riskScore,
    riskLevel,
    verdictTitle,
    summary,
    signals,
    recommendations,
    analyzedAt: new Date().toISOString(),
  };
}
