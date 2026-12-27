import type {
  AIAnalysisJSON,
  DemandeDetectee,
  DetectionVerdict,
  LocalRuleResult,
  PreparedInput,
  SignalItem,
  VerdictLevel,
} from '../types/vigie';
import { evaluateWolofPatterns } from './wolofPatterns';

const KNOWN_BRAND_DOMAINS = [
  'wave.com',
  'wave.sn',
  'orange.sn',
  'orangemoney.sn',
  'sonatel.sn',
  'gouv.sn',
  'dgpn.sn',
];

const SHORTENER_DOMAINS = ['bit.ly', 'tinyurl.com', 't.co', 'cutt.ly', 'rb.gy', 'is.gd', 'shorturl.at'];

/**
 * Normalizes a phone number for local comparison.
 */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (/^(221)?(7[05678]|33)\d{7}$/.test(digits)) {
    return digits.startsWith('221') ? digits : `221${digits}`;
  }
  return digits;
}

/**
 * Detects if the user is starting to dictate a secret code, PIN, OTP, or bank card number
 * so the assistant can interrupt them immediately.
 */
export function containsSensitiveDictation(text: string): boolean {
  const hasCodeCue =
    /\b(mon\s*code|code\s*secret|code\s*pin|pin|otp|mot\s*de\s*passe|ma\s*carte|num[ée]ro\s*de\s*carte)\b/i.test(
      text
    );
  const hasDigits = /\d{4,16}/.test(text.replace(/[\s-]/g, ''));
  return hasCodeCue && hasDigits;
}

/**
 * Step 1: Extract links, phones, amounts, transaction refs, and mask PII before sending to AI.
 */
export function prepareInput(rawText: string): PreparedInput {
  const originalText = rawText.trim();

  const urlMatches =
    originalText.match(/(?:https?:\/\/|www\.)[^\s,;)"'<>]+|\b[a-z0-9-]+\.(?:com|sn|xyz|top|info|net|org|apk|club|online|site)(?:\/[^\s,;)"'<>]*)?/gi) ||
    [];
  const extractedLinks = Array.from(new Set(urlMatches));

  const phoneMatches =
    originalText.match(/(?:\+|00)?\d[\d\s.-]{6,15}\d/g)?.filter((p) => {
      const digits = p.replace(/[^\d]/g, '');
      return digits.length >= 8 && digits.length <= 15 && !/^\d{4,6}$/.test(digits);
    }) || [];
  const extractedPhones = Array.from(new Set(phoneMatches.map((p) => p.trim())));

  const amountMatches =
    originalText.match(/\b\d{1,3}(?:[\s.,]\d{3})*\s*(?:fcfa|f\s*cfa|francs?|f\b)/gi) || [];
  const extractedAmounts = Array.from(new Set(amountMatches));

  const refMatches = originalText.match(/\b(?:ref|réf|id|tx|transaction)[\s:#-]*([a-z0-9-]{5,20})/gi) || [];
  const extractedRefs = Array.from(new Set(refMatches));

  // Mask sensitive data before sending to any external AI
  let masked = originalText;
  // Bank card numbers (13-19 digits)
  masked = masked.replace(/\b(?:\d[ -]*?){13,19}\b/g, '[CARTE_MASQUÉE]');
  // CNI / ID numbers near keywords
  masked = masked.replace(
    /\b(cni|passeport|carte\s*d'identité|pièce)\s*[:#-]?\s*[a-z0-9\s-]{5,20}/gi,
    '$1 [ID_MASQUÉ]'
  );
  // Secret codes / PIN / OTP digits
  masked = masked.replace(
    /\b(code\s*secret|code\s*pin|pin|otp|mot\s*de\s*passe)\s*(?:est|:|=)?\s*\d{4,8}\b/gi,
    '$1 [CODE_MASQUÉ]'
  );
  // Phone numbers
  for (const phone of extractedPhones) {
    masked = masked.split(phone).join('[NUMÉRO_MASQUÉ]');
  }

  return {
    originalText,
    maskedTextForAI: masked,
    extractedLinks,
    extractedPhones,
    extractedAmounts,
    extractedRefs,
  };
}

/**
 * Analyzes URLs statically without ever opening them.
 */
export function analyzeLinksLocally(links: string[]): { suspicious: boolean; findings: string[] } {
  const findings: string[] = [];

  for (const raw of links) {
    const clean = raw.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '');
    const domain = clean.split('/')[0];

    if (/\.apk(\?|$)/i.test(clean)) {
      findings.push(`Application piégée à ne pas installer : ${domain}`);
    }
    if (SHORTENER_DOMAINS.some((s) => domain === s || domain.endsWith(`.${s}`))) {
      findings.push(`Lien raccourci masquant la vraie destination : ${domain}`);
    }
    if (/\.(xyz|top|club|online|site|info|buzz|click)$/i.test(domain)) {
      findings.push(`Extension de domaine inhabituelle pour un service officiel : ${domain}`);
    }
    // Typosquatting or brand imitation (wave, orange, sonatel, gouv)
    const imitatesBrand =
      /(?:w[a4@]v[e3]|0range|oran[gq]e|sonat[e3]l|g0uv|banque|bonus|cadeau|promo|recrutement)/i.test(
        domain
      ) && !KNOWN_BRAND_DOMAINS.some((official) => domain === official || domain.endsWith(`.${official}`));

    if (imitatesBrand) {
      findings.push(`Domaine imitant une marque ou un service officiel : ${domain}`);
    }
  }

  return {
    suspicious: findings.length > 0,
    findings: Array.from(new Set(findings)),
  };
}

/**
 * Checks if a message is purely an official/educational warning (e.g., "Ne partagez jamais votre code")
 * rather than an active scam demand.
 */
function isEducationalWarningOnly(text: string): boolean {
  const hasAdvisory =
    /\b(ne\s+(?:partagez|donnez|communiquez|cliquez|tapez|envoyez)\s+(?:jamais|pas)|attention\s+aux\s+arnaques|sensibilisation|ne\s+vous\s+demander(?:a|ont)\s+jamais|rappel\s+de\s+s[ée]curit[ée])\b/i.test(
      text
    );
  const hasActiveDemand =
    /\b(cliquez\s+(?:ici|vite|sur)|envoyez[\s-]*(?:moi|nous|vite)|renvoyez|tapez\s+\*|composez\s+\*|installez|téléchargez|entrez\s+votre\s+code|donnez[\s-]*(?:moi|nous)\s+(?:le|votre)\s+code|frais\s+de\s+dossier|payer\s+avant)\b/i.test(
      text
    );
  return hasAdvisory && !hasActiveDemand;
}

/**
 * Step 2: Instant local heuristic rules (runs offline & in < 5ms).
 */
export function evaluateLocalRules(
  prepared: PreparedInput,
  localReportedNumbers: string[] = []
): LocalRuleResult {
  const text = prepared.originalText;
  const signaux: SignalItem[] = [];
  let scoreRegles = 0;
  let plancher = 0;
  let demandeDetectee: DemandeDetectee = 'aucune';
  let typeArnaqueProbable = 'Message à vérifier';

  const warningOnly = isEducationalWarningOnly(text);

  // Check local reported numbers & foreign numbers
  const normalizedReported = new Set(localReportedNumbers.map(normalizePhone));
  const matchedLocalReportedNumbers: string[] = [];
  let hasForeignOrUnexpectedNumber = false;

  for (const phone of prepared.extractedPhones) {
    const norm = normalizePhone(phone);
    if (normalizedReported.has(norm)) {
      matchedLocalReportedNumbers.push(phone);
    }
    const startsForeign =
      (/^\+|00/.test(phone) && !/^(?:\+|00)?221/.test(phone.replace(/[\s.-]/g, ''))) ||
      (norm.length > 9 && !norm.startsWith('221'));
    if (startsForeign) {
      hasForeignOrUnexpectedNumber = true;
    }
  }

  if (matchedLocalReportedNumbers.length > 0) {
    scoreRegles += 30;
    signaux.push({
      nom: 'Numéro déjà signalé sur cet appareil',
      preuve: matchedLocalReportedNumbers[0],
      poids: 30,
    });
  }

  if (hasForeignOrUnexpectedNumber) {
    scoreRegles += 15;
    signaux.push({
      nom: 'Indicatif étranger inattendu',
      preuve: prepared.extractedPhones.find((p) => !/221/.test(p)) || prepared.extractedPhones[0],
      poids: 15,
    });
  }

  // Link analysis
  const linkCheck = analyzeLinksLocally(prepared.extractedLinks);
  if (linkCheck.suspicious && !warningOnly) {
    scoreRegles += 30;
    signaux.push({
      nom: 'Lien suspect',
      preuve: linkCheck.findings[0],
      poids: 30,
    });
    typeArnaqueProbable = 'Lien piégé';
  }

  if (!warningOnly) {
    // 1. Secret code / PIN / OTP demand (Floor: 90)
    const codeDemandMatch = text.match(
      /(?:envoyez|donnez|communiquez|confirmez|entrez|saisissez|dictez|tapez|partagez)[^.!?\n]{0,45}\b(code\s*secret|code\s*pin|pin|otp|code\s*à\s*\d\s*chiffres|code\s*de\s*validation|mot\s*de\s*passe)\b|\b(code\s*secret|code\s*pin|otp|code\s*de\s*validation)\b[^.!?\n]{0,35}(?:pour\s+(?:débloquer|valider|confirmer|recevoir)|maintenant|vite)/i
    );
    if (codeDemandMatch) {
      plancher = Math.max(plancher, 90);
      demandeDetectee = 'code';
      scoreRegles += 35;
      typeArnaqueProbable = 'Vol de code secret';
      signaux.push({
        nom: 'Demande de code secret ou code reçu par SMS',
        preuve: codeDemandMatch[0].trim(),
        poids: 35,
      });
    }

    // 2. Dial USSD code / Install app / Screen share demand (Floor: 85)
    const dialMatch = text.match(
      /(?:composez|tapez|faites)\s+(?:le\s+)?(\*[\d*#]+#?|\#\d+\#)/i
    );
    const installMatch = text.match(
      /(?:installez|téléchargez|telechargez)\s+[^.!?\n]{0,40}\b(\.apk|anydesk|teamviewer|application|appli)\b/i
    );
    const screenShareMatch = text.match(
      /\b(partagez?\s*(?:votre|ton|l')?\s*[ée]cran|partage\s*d'[ée]cran)\b/i
    );

    if (dialMatch) {
      plancher = Math.max(plancher, 85);
      if (demandeDetectee === 'aucune') demandeDetectee = 'composer';
      scoreRegles += 30;
      typeArnaqueProbable = 'Faux code étoile';
      signaux.push({
        nom: 'Demande de taper un code étoile',
        preuve: dialMatch[0].trim(),
        poids: 30,
      });
    }
    if (installMatch) {
      plancher = Math.max(plancher, 85);
      if (demandeDetectee === 'aucune') demandeDetectee = 'installer';
      scoreRegles += 30;
      typeArnaqueProbable = 'Application piégée / prise en main';
      signaux.push({
        nom: 'Demande d’installer une application suspecte',
        preuve: installMatch[0].trim(),
        poids: 30,
      });
    }
    if (screenShareMatch) {
      plancher = Math.max(plancher, 85);
      if (demandeDetectee === 'aucune') demandeDetectee = 'partage_ecran';
      scoreRegles += 30;
      signaux.push({
        nom: 'Demande de partage d’écran',
        preuve: screenShareMatch[0].trim(),
        poids: 30,
      });
    }

    // 3. "Argent envoyé par erreur, renvoie-le" (Floor: 70)
    const wrongTransferMatch = text.match(
      /(?:envoy[ée]|transf[ée]r[ée]|d[ée]pos[ée])\s+par\s+erreur[^.!?\n]{0,60}(?:renvo(?:ie|yez)|rembours|retourn)|(?:renvo(?:ie|yez)|retourn)[^.!?\n]{0,40}par\s+erreur/i
    );
    if (wrongTransferMatch) {
      plancher = Math.max(plancher, 70);
      if (demandeDetectee === 'aucune') demandeDetectee = 'argent';
      scoreRegles += 30;
      typeArnaqueProbable = 'Faux dépôt par erreur';
      signaux.push({
        nom: 'Prétendu dépôt par erreur avec demande de renvoi',
        preuve: wrongTransferMatch[0].trim(),
        poids: 30,
      });
    }

    // 4. Demande d'argent ou frais à l'avance (30) + Floor 70 if tied to prize/loan/job
    const moneyFeeMatch = text.match(
      /\b(frais\s+de\s+dossier|frais\s+d'activation|frais\s+de\s+livraison|acompte|caution|payer\s+avant|envoyez?\s+\d[\d\s.]*\s*(?:fcfa|f\b|francs?)|envoi\s+par\s+(?:wave|orange\s*money))\b/i
    );
    const prizeLoanJobMatch = text.match(
      /\b(gain|gagn[ée]|loterie|bonus|pr[êe]t|cr[ée]dit|emploi|recrutement|embauche|bourse|subvention|investissement|doubl(?:er|e))\b/i
    );
    if (moneyFeeMatch) {
      scoreRegles += 30;
      if (demandeDetectee === 'aucune') demandeDetectee = 'argent';
      signaux.push({
        nom: 'Demande d’argent ou de frais à l’avance',
        preuve: moneyFeeMatch[0].trim(),
        poids: 30,
      });
      if (prizeLoanJobMatch) {
        plancher = Math.max(plancher, 70);
        typeArnaqueProbable = 'Frais exigés pour gain, prêt ou emploi';
      }
    }

    // 5. Urgence ou menace (15)
    const urgencyMatch = text.match(
      /\b(urgent|imm[ée]diatement|tout\s+de\s+suite|vite|avant\s+minuit|avant\s+ce\s+soir|dans\s+\d+\s*(?:minutes?|heures?)|sera\s+bloqu[ée]|suspendu|plainte|police|chantage|vid[ée]o\s+publi[ée]e)\b/i
    );
    if (urgencyMatch) {
      scoreRegles += 15;
      signaux.push({
        nom: 'Urgence ou menace',
        preuve: urgencyMatch[0].trim(),
        poids: 15,
      });
    }

    // 6. Gain ou offre trop belle (20)
    const easyGainMatch = text.match(
      /\b(f[ée]licitations|vous\s+avez\s+gagn[ée]|tirage\s+au\s+sort|million|bonus\s+gratuit|match\s+gratuit|film\s+gratuit|sans\s+entretien|sans\s+dipl[ôo]me|rendement\s+garanti|doubler\s+(?:votre|ton)\s+argent)\b/i
    );
    if (easyGainMatch) {
      scoreRegles += 20;
      signaux.push({
        nom: 'Gain ou offre trop belle pour être vraie',
        preuve: easyGainMatch[0].trim(),
        poids: 20,
      });
    }

    // 7. Demande de secret (20)
    const secretMatch = text.match(
      /\b(n'en\s+parle\s+[àa]\s+personne|ne\s+dis\s+[àa]\s+personne|garde\s+[çc]a\s+secret|reste\s+entre\s+nous|confidentiel)\b/i
    );
    if (secretMatch) {
      scoreRegles += 20;
      signaux.push({
        nom: 'Demande de garder le secret',
        preuve: secretMatch[0].trim(),
        poids: 20,
      });
    }

    // 8. Usurpation d'opérateur, banque, autorité ou proche (20)
    const impersonationMatch = text.match(
      /\b(service\s+client|agent\s+wave|support\s+wave|agent\s+orange\s+money|sonatel|banque|gendarmerie|police|minist[èe]re|port\s+de\s+dakar|douane|c'est\s+(?:ton|ta)\s+(?:fr[èe]re|s[œo]ur|oncle|tante|cousin|ami|maman|papa))\b/i
    );
    if (impersonationMatch) {
      scoreRegles += 20;
      signaux.push({
        nom: 'Usurpation possible d’un service, autorité ou proche',
        preuve: impersonationMatch[0].trim(),
        poids: 20,
      });
    }

    // 9. Nouveau numéro pour une personne connue (20)
    const newNumberMatch = text.match(
      /\b(mon\s+nouveau\s+num[ée]ro|j'ai\s+chang[ée]\s+de\s+num[ée]ro|enregistre\s+ce\s+num[ée]ro)\b/i
    );
    if (newNumberMatch) {
      scoreRegles += 20;
      signaux.push({
        nom: 'Prétendu nouveau numéro d’un proche',
        preuve: newNumberMatch[0].trim(),
        poids: 20,
      });
    }

    // 10. Extensible Wolof / Franco-Wolof rules
    const woEval = evaluateWolofPatterns(text);
    if (woEval.signaux.length > 0) {
      scoreRegles += woEval.score;
      plancher = Math.max(plancher, woEval.floor);
      if (demandeDetectee === 'aucune' && woEval.demande !== 'aucune') {
        demandeDetectee = woEval.demande;
      }
      if (woEval.typeArnaque && typeArnaqueProbable === 'Message à vérifier') {
        typeArnaqueProbable = woEval.typeArnaque;
      }
      for (const s of woEval.signaux) {
        if (!signaux.some((ex) => ex.preuve.toLowerCase() === s.preuve.toLowerCase())) {
          signaux.push(s);
        }
      }
    }
  }

  return {
    scoreRegles: Math.min(100, scoreRegles),
    plancher,
    demandeDetectee,
    signaux,
    typeArnaqueProbable,
    isNewNumberForKnownPerson: signaux.some((s) => s.nom.includes('nouveau numéro')),
    hasSuspiciousLink: linkCheck.suspicious && !warningOnly,
    linkFindings: linkCheck.findings,
    hasForeignOrUnexpectedNumber,
    matchedLocalReportedNumbers,
  };
}

/**
 * Step 4 & 5: Combines local rules + optional AI JSON into final deterministic verdict.
 */
export function buildFinalVerdict(
  prepared: PreparedInput,
  local: LocalRuleResult,
  ai: AIAnalysisJSON | null,
  aiProvider: 'gemini' | 'groq' | 'local',
  userConfirmed: DemandeDetectee[] = []
): DetectionVerdict {
  const isPartialAnalysis = ai === null;
  let plancher = local.plancher;
  let demande = local.demandeDetectee;
  let scoreRegles = local.scoreRegles;
  const confirmedSignals: SignalItem[] = [];

  // Answers given by the user to Vigie's yes/no questions are real demands, not advice.
  for (const d of userConfirmed) {
    if (d === 'code') {
      plancher = Math.max(plancher, 90);
      demande = 'code';
      confirmedSignals.push({ nom: 'Tu confirmes qu’on te demande un code', preuve: 'Ta réponse : Oui' });
    } else if (d === 'composer' || d === 'installer' || d === 'partage_ecran') {
      plancher = Math.max(plancher, 85);
      if (demande === 'aucune') demande = d;
      confirmedSignals.push({
        nom: 'Tu confirmes qu’on te demande de composer un code ou d’installer une appli',
        preuve: 'Ta réponse : Oui',
      });
    } else if (d === 'argent') {
      scoreRegles = Math.min(100, scoreRegles + 30);
      if (demande === 'aucune') demande = 'argent';
      confirmedSignals.push({ nom: 'Tu confirmes qu’on te demande de l’argent', preuve: 'Ta réponse : Oui' });
    }
  }

  if (ai && !isEducationalWarningOnly(prepared.originalText)) {
    if (ai.demande_detectee === 'code') {
      plancher = Math.max(plancher, 90);
      demande = 'code';
    } else if (
      ai.demande_detectee === 'composer' ||
      ai.demande_detectee === 'installer' ||
      ai.demande_detectee === 'partage_ecran'
    ) {
      plancher = Math.max(plancher, 85);
      if (demande === 'aucune') demande = ai.demande_detectee;
    } else if (ai.demande_detectee === 'argent' && demande === 'aucune') {
      demande = 'argent';
    }
  }

  const rawCombined =
    ai !== null ? Math.round(0.5 * scoreRegles + 0.5 * ai.score_ia) : scoreRegles;
  const score = Math.min(100, Math.max(plancher, rawCombined));

  let level: VerdictLevel = 'safe';
  let levelLabel = 'Aucun signe détecté';

  if (score >= 60) {
    level = 'danger';
    levelLabel = 'Danger, arrête-toi';
  } else if (score >= 30 || isPartialAnalysis) {
    // Rule: Without AI, never show green; display "Analyse partielle"
    level = 'caution';
    levelLabel = isPartialAnalysis ? 'Analyse partielle' : 'Prudence, vérifie avant d’agir';
  }

  const mergedSignals: SignalItem[] = [...confirmedSignals, ...local.signaux];
  if (ai?.signaux) {
    for (const s of ai.signaux) {
      if (!mergedSignals.some((existing) => existing.nom.toLowerCase() === s.nom.toLowerCase())) {
        mergedSignals.push(s);
      }
    }
  }

  const defaultActions =
    level === 'danger'
      ? [
          'Ne paie rien et ne donne aucun code.',
          'Raccroche ou bloque le contact.',
          'Vérifie par un numéro officiel ou appelle ton proche sur son numéro habituel.',
        ]
      : level === 'caution'
        ? [
            'Vérifie via un canal officiel (#144# ou appli Wave).',
            'Ne paie jamais d’avance sans certitude.',
          ]
        : [
            'Aucun signe d’arnaque repéré ici, mais reste attentif.',
            'Ne partage jamais ton code secret.',
          ];

  const defaultAvoid = [
    'Ne donne jamais ton code secret ou reçu par SMS.',
    'N’ouvre pas un lien piégé et n’installe rien.',
  ];

  const explicationSimple =
    ai?.explication_simple ||
    (level === 'danger'
      ? 'Ce message contient des signes forts d’arnaque observés au Sénégal.'
      : isPartialAnalysis
        ? 'Analyse locale effectuée sans IA externe. Vérifie toujours par un canal officiel.'
        : 'Aucun piège évident détecté, mais garde toujours tes codes secrets.');

  return {
    score,
    scoreRegles,
    scoreIA: ai ? ai.score_ia : null,
    level,
    levelLabel,
    isPartialAnalysis,
    aiProvider,
    typeArnaque: ai?.type_arnaque || local.typeArnaqueProbable,
    demandeDetectee: demande,
    signaux: mergedSignals,
    explicationSimple,
    actions: ai?.actions?.length ? ai.actions : defaultActions,
    aNePasFaire: ai?.a_ne_pas_faire?.length ? ai.a_ne_pas_faire : defaultAvoid,
    informationsManquantes: ai?.informations_manquantes || [],
    prepared,
    matchedLocalReportedNumbers: local.matchedLocalReportedNumbers,
    hasForeignOrUnexpectedNumber: local.hasForeignOrUnexpectedNumber,
    linkFindings: local.linkFindings,
    createdAt: new Date().toISOString(),
  };
}
