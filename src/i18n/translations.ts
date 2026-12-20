import type { Language, ScamType } from '../types/scam';

export const SCAM_TYPE_LABELS: Record<Language, Record<ScamType, string>> = {
  fr: {
    mobile_money: 'Arnaque Wave / Orange Money',
    phishing: 'Lien frauduleux / Phishing',
    fake_job: "Fausse offre d'emploi",
    fake_sale: 'Fausse vente en ligne',
    fake_account: 'Faux compte réseaux sociaux',
    phone_sms: 'Appel ou SMS suspect',
  },
  wo: {
    mobile_money: 'Nax bu Wave / Orange Money',
    phishing: 'Lien bu baaxul (Phishing)',
    fake_job: 'Liggeey bu dul dëgg',
    fake_sale: 'Njaay ci internet bu dul dëgg',
    fake_account: 'Kontu réseau social bu dul dëgg',
    phone_sms: 'Woote walla SMS bu jaaduwul',
  },
};

export const UI_TEXT: Record<
  Language,
  {
    brandTagline: string;
    nav: {
      dashboard: string;
      report: string;
      verify: string;
      assistant: string;
      alerts: string;
      awareness: string;
      profile: string;
    };
    heroBadge: string;
    heroTitle: string;
    heroSubtitle: string;
    quickCheckPlaceholder: string;
    quickCheckBtn: string;
    reportBtn: string;
    aiBtn: string;
    disclaimer: string;
    stats: {
      totalReports: string;
      suspectNumbers: string;
      fraudLinks: string;
      communityProtected: string;
    };
    wolofTipTitle: string;
    wolofTipBody: string;
  }
> = {
  fr: {
    brandTagline: 'Plateforme citoyenne anti-arnaque · Sénégal',
    nav: {
      dashboard: 'Tableau de bord',
      report: 'Signaler',
      verify: 'Vérifier',
      assistant: 'Assistant IA',
      alerts: 'Alertes',
      awareness: 'Sensibilisation',
      profile: 'Profil',
    },
    heroBadge: 'Veille citoyenne & Protection numérique au Sénégal',
    heroTitle: 'Vérifiez avant de payer. Signalez pour protéger.',
    heroSubtitle:
      'Détectez les arnaques Wave, Orange Money, faux recrutements et liens frauduleux grâce à la vigilance communautaire et à notre assistant IA.',
    quickCheckPlaceholder: 'Ex: +221 77 458 92 10 ou wave-sn-bonus.com',
    quickCheckBtn: 'Vérifier maintenant',
    reportBtn: 'Signaler une arnaque',
    aiBtn: 'Analyser un message (IA)',
    disclaimer:
      "Plateforme communautaire d'information et de prévention. Nous n'effectuons aucune vérification officielle auprès des opérateurs téléphoniques, de Wave, d'Orange Money ou des autorités.",
    stats: {
      totalReports: 'Signalements enregistrés',
      suspectNumbers: 'Numéros suspects signalés',
      fraudLinks: 'Liens & comptes signalés',
      communityProtected: 'Citoyens sensibilisés',
    },
    wolofTipTitle: 'Rappel de sécurité (Wolof)',
    wolofTipBody:
      '« Code PIN sa bopp la ! » — Kenn du la laaj sa code secret Wave walla Orange Money ngir jox la xaalis.',
  },
  wo: {
    brandTagline: 'Aar sa bopp, aar askan wi · Sénégal',
    nav: {
      dashboard: 'Kër gi',
      report: 'Yëgle',
      verify: 'Seet',
      assistant: 'Ndimbal IA',
      alerts: 'Alerte yi',
      awareness: 'Xam-xam',
      profile: 'Sama kont',
    },
    heroBadge: 'Aar sa bopp ci nax yi ci Sénégal',
    heroTitle: 'Seetal bala ngay joxe xaalis. Yëgleel ngir aar ñépp.',
    heroSubtitle:
      'Fexe ba xam nax yu Wave, Orange Money, liggeey yu dul dëgg ak lien yu baaxul ak ndimbalu askan wi ak IA.',
    quickCheckPlaceholder: 'Misaal: +221 77 458 92 10 walla wave-sn-bonus.com',
    quickCheckBtn: 'Seet léegi',
    reportBtn: 'Yëgle ab nax',
    aiBtn: 'Seet ab bataaxal (IA)',
    disclaimer:
      'Plataform bu askan wi ngir yëgle ak moytu nax yi. Duñu jëfandikoo ak opérateur yi walla nguur gi ngir seet ci anam bu ofisiel.',
    stats: {
      totalReports: 'Yëgle yi ñu bind',
      suspectNumbers: 'Nimero yu ñu jàppale',
      fraudLinks: 'Lien ak kont yu baaxul',
      communityProtected: 'Nit ñi ñu jàngal',
    },
    wolofTipTitle: 'Moytul bu baax !',
    wolofTipBody:
      '« Code PIN sa bopp la ! » — Kenn du la laaj sa code secret Wave walla Orange Money ngir jox la xaalis.',
  },
};
