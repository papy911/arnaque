import type { CommunityAlert, ScamReport } from '../types/scam';

export const SENEGAL_ZONES = [
  'Dakar - Plateau',
  'Dakar - Parcelles Assainies',
  'Dakar - Médina',
  'Pikine',
  'Guédiawaye',
  'Rufisque',
  'Thiès',
  'Mbour',
  'Saint-Louis',
  'Touba',
  'Kaolack',
  'Ziguinchor',
  'En ligne / National',
];

export const INITIAL_REPORTS: ScamReport[] = [
  {
    id: 'rep-101',
    type: 'mobile_money',
    phone: '+221 77 458 92 10',
    zone: 'Dakar - Parcelles Assainies',
    description:
      "Un faux agent Wave m'a appelé en disant qu'un transfert de 75 000 FCFA était bloqué et m'a demandé mon code secret à 4 chiffres pour le débloquer.",
    createdAt: '2026-12-18T08:15:00Z',
    reporterName: 'Moussa D.',
    status: 'published',
    confirmations: 14,
  },
  {
    id: 'rep-102',
    type: 'phishing',
    phone: '+221 78 312 44 09',
    linkOrAccount: 'https://wave-sn-bonus.com/cadeau',
    zone: 'En ligne / National',
    description:
      'SMS reçu promettant un bonus de 50 000 FCFA pour la fin d’année avec un lien demandant numéro et code PIN Wave.',
    createdAt: '2026-12-17T19:40:00Z',
    reporterName: 'Aminata S.',
    status: 'published',
    confirmations: 29,
  },
  {
    id: 'rep-103',
    type: 'fake_job',
    phone: '+221 76 890 12 34',
    linkOrAccount: 'recrutement-port-dakar.info',
    zone: 'Dakar - Plateau',
    description:
      'Fausse offre de recrutement au Port Autonome de Dakar sur WhatsApp. On exige 15 000 FCFA par Orange Money pour "frais de dossier et visite médicale".',
    createdAt: '2026-12-17T14:20:00Z',
    reporterName: 'Ibrahima N.',
    status: 'published',
    confirmations: 19,
  },
  {
    id: 'rep-104',
    type: 'fake_sale',
    phone: '+221 70 554 18 77',
    linkOrAccount: '@Dakar_Electro_Promo (Instagram)',
    zone: 'Thiès',
    description:
      "Vente d'iPhone 14 Pro à 180 000 FCFA. Le vendeur demande un acompte de 40 000 FCFA par Wave avant d'envoyer le colis par Jakarta, puis bloque l'acheteur.",
    createdAt: '2026-12-16T16:10:00Z',
    reporterName: 'Fatou B.',
    status: 'published',
    confirmations: 8,
  },
  {
    id: 'rep-105',
    type: 'phone_sms',
    phone: '+221 77 901 33 21',
    zone: 'Pikine',
    description:
      "Faux SMS Orange Money : 'Vous avez reçu 45 000 FCFA'. Quelques secondes après, la personne appelle en pleurant pour demander de renvoyer l'argent par erreur.",
    createdAt: '2026-12-15T11:05:00Z',
    reporterName: 'Cheikh T.',
    status: 'published',
    confirmations: 22,
  },
  {
    id: 'rep-106',
    type: 'fake_account',
    phone: '+221 78 602 19 88',
    linkOrAccount: 'Facebook: Aide Sociale Sénégal Officiel',
    zone: 'Saint-Louis',
    description:
      'Page Facebook usurpant une ONG internationale pour proposer des bourses et subventions contre un transfert de frais d’activation.',
    createdAt: '2026-12-14T09:30:00Z',
    reporterName: 'Khady M.',
    status: 'published',
    confirmations: 11,
  },
];

export const INITIAL_ALERTS: CommunityAlert[] = [
  {
    id: 'alt-1',
    title: 'Vague de faux SMS "Bonus Wave 50 000 FCFA"',
    type: 'phishing',
    method: 'SMS + Lien de hameçonnage',
    zone: 'Dakar, Pikine & Guédiawaye',
    date: "Aujourd'hui · 08:30",
    riskLevel: 'high',
    reportsCount: 43,
    indicator: 'wave-sn-bonus.com / +221 78 312 44 09',
    summary:
      'Des SMS circulent promettant un cadeau de fin d’année Wave. Le lien imite l’interface officielle pour voler votre code secret.',
    details:
      'Les victimes reçoivent un message urgent indiquant qu’elles ont gagné 50 000 FCFA et doivent cliquer avant minuit. Le site demande le numéro de téléphone, le code PIN et le code de validation SMS.',
    preventionTips: [
      'Wave ne distribue jamais de bonus via des liens externes (.com / .xyz).',
      'Vérifiez toujours l’adresse exacte et utilisez uniquement l’application officielle Wave.',
      'Ne saisissez jamais votre code PIN sur un site web.',
    ],
  },
  {
    id: 'alt-2',
    title: 'Arnaque au "faux dépôt par erreur" sur Orange Money',
    type: 'mobile_money',
    method: 'Faux SMS imitant OrangeMoney + Appel pressant',
    zone: 'Dakar & Thiès',
    date: 'Hier · 18:45',
    riskLevel: 'high',
    reportsCount: 31,
    indicator: '+221 77 901 33 21',
    summary:
      'Un escroc envoie un faux SMS de réception d’argent puis appelle pour supplier qu’on lui renvoie la somme.',
    details:
      'Le SMS provient d’un numéro classique (+221 77...) et non du canal officiel. L’appelant met la pression émotionnelle ("c’est pour les médicaments de ma mère") pour que vous transfériez votre propre argent sans vérifier votre solde réel.',
    preventionTips: [
      'Consultez toujours votre solde réel via #144# ou l’application officielle avant tout renvoi.',
      'Vérifiez l’expéditeur du SMS : un vrai dépôt ne vient jamais d’un numéro personnel.',
      'En cas de doute, raccrochez et vérifiez votre historique de transactions.',
    ],
  },
  {
    id: 'alt-3',
    title: 'Faux recrutements "Port Autonome & Projets Pétrole"',
    type: 'fake_job',
    method: 'Annonces WhatsApp + Frais de dossier par Wave',
    zone: 'Dakar - Plateau & Rufisque',
    date: '16 Déc. 2026',
    riskLevel: 'high',
    reportsCount: 19,
    indicator: '+221 76 890 12 34',
    summary:
      'Des groupes WhatsApp diffusent de fausses offres d’embauche bien payées exigeant 15 000 FCFA pour la constitution du dossier.',
    details:
      'Les arnaqueurs utilisent des logos volés d’entreprises publiques sénégalaises et promettent un contrat immédiat sans entretien après paiement de frais administratifs.',
    preventionTips: [
      'Un employeur sérieux ne demande jamais d’argent par Wave ou Orange Money pour recruter.',
      'Vérifiez les offres directement sur le site officiel de l’entreprise.',
      'Méfiez-vous des promesses d’embauche immédiate sans entretien.',
    ],
  },
  {
    id: 'alt-4',
    title: 'Faux vendeurs de téléphones à prix cassés',
    type: 'fake_sale',
    method: 'Instagram / Facebook Marketplace + Acompte exigé',
    zone: 'Mbour, Thiès & Dakar',
    date: '15 Déc. 2026',
    riskLevel: 'moderate',
    reportsCount: 12,
    indicator: '+221 70 554 18 77 / @Dakar_Electro_Promo',
    summary:
      'Des comptes publient des iPhone et motos à moitié prix en exigeant un acompte avant la livraison.',
    details:
      'Une fois l’acompte envoyé pour "réserver le livreur", le vendeur supprime la conversation et bloque la victime.',
    preventionTips: [
      'Privilégiez le paiement à la livraison après vérification du produit.',
      'Méfiez-vous des prix anormalement bas par rapport au marché sénégalais.',
      'Ne payez jamais d’avance à un vendeur inconnu sans boutique physique vérifiable.',
    ],
  },
];

export const AI_SAMPLE_MESSAGES = [
  {
    id: 'sample-wave',
    label: 'Faux SMS Wave (Bonus)',
    channel: 'SMS',
    text: "FELICITATIONS ! Vous avez gagne un bonus de 50.000 FCFA avec Wave Senegal. Cliquez vite sur https://wave-sn-bonus.com et entrez votre code secret pour recevoir l'argent aujourd'hui.",
  },
  {
    id: 'sample-om',
    label: 'Faux agent Orange Money',
    channel: 'WhatsApp',
    text: 'Bonjour cher client, ici le service client Orange Money. Votre compte va être bloqué dans 2 heures. Envoyez immédiatement votre code PIN à 4 chiffres et le code OTP reçu par SMS pour confirmer votre identité.',
  },
  {
    id: 'sample-job',
    label: 'Fausse offre emploi Dakar',
    channel: 'WhatsApp',
    text: 'URGENT : Recrutement immédiat de 50 agents au Port de Dakar, salaire 350.000 FCFA sans diplôme ni entretien. Envoyez 15.000 FCFA par Wave au 76 890 12 34 pour les frais de dossier avant ce soir.',
  },
  {
    id: 'sample-safe',
    label: 'Message normal (exemple sûr)',
    channel: 'WhatsApp',
    text: 'Salam Pape, on se retrouve demain à 10h devant la station Total des Parcelles pour finaliser le dossier du projet. Appelle-moi quand tu arrives.',
  },
];
