export interface ScamFactSheet {
  id: string;
  title: string;
  badge: string;
  howItWorks: string;
  goldenRule: string;
}

/**
 * Fiches pratiques embarquées dans le bundle PWA : 100 % consultables hors ligne avec lecture audio.
 */
export const SCAM_FACT_SHEETS: ScamFactSheet[] = [
  {
    id: 'sheet-faux-depot',
    title: 'Le faux dépôt Wave ou Orange Money',
    badge: 'Très fréquent',
    howItWorks:
      'Tu reçois un faux SMS de dépôt envoyé depuis un numéro ordinaire, puis un inconnu t’appelle en panique pour te supplier de lui renvoyer l’argent.',
    goldenRule:
      'Ne renvoie jamais rien sur la foi d’un SMS. Ouvre ton application officielle ou tape #144# pour vérifier si ton vrai solde a augmenté.',
  },
  {
    id: 'sheet-faux-code-ussd',
    title: 'Le faux code d’annulation (*144#…)',
    badge: 'Piège USSD',
    howItWorks:
      'Un faux agent te demande de taper un long code commençant par étoile 144 dièse en prétendant annuler une erreur ou débloquer un bonus.',
    goldenRule:
      'Ce code est en réalité un transfert de ton propre argent vers l’arnaqueur. Ne compose jamais un code dicté au téléphone.',
  },
  {
    id: 'sheet-faux-agent-otp',
    title: 'Le faux agent qui demande le code secret ou SMS',
    badge: 'Danger maximal',
    howItWorks:
      'Une personne polie se présente comme le support Wave, Orange ou ta banque et demande ton code PIN ou le code à chiffres reçu par SMS.',
    goldenRule:
      'Aucun vrai agent n’a besoin de ton code secret ni de ton code SMS. Raccroche immédiatement.',
  },
  {
    id: 'sheet-voix-clonee-proche',
    title: 'Le proche en urgence ou la voix clonée par IA',
    badge: 'Nouveau risque IA',
    howItWorks:
      'Tu reçois un message « C’est mon nouveau numéro » ou un appel avec une voix qui ressemble à celle d’un parent demandant de l’argent en secret.',
    goldenRule:
      'Coupe l’appel, rappelle ton proche sur son ancien numéro habituel, et demande-lui votre mot secret familial.',
  },
  {
    id: 'sheet-lien-apk',
    title: 'Match gratuit, film gratuit et fichiers .apk',
    badge: 'Téléphone espionné',
    howItWorks:
      'Un lien WhatsApp promet un match des Lions en direct, un film ou un gain facile si tu installes une application (.apk) ou remplis un formulaire.',
    goldenRule:
      'N’installe jamais une application envoyée par lien ou WhatsApp. Elle peut lire tes notifications et tes codes.',
  },
  {
    id: 'sheet-faux-emploi',
    title: 'Faux recrutement et frais de dossier',
    badge: 'Emploi & Prêts',
    howItWorks:
      'On te promet un emploi bien payé sans entretien ou un prêt rapide, mais il faut d’abord payer 10 000 ou 20 000 FCFA par Wave.',
    goldenRule:
      'On ne paie jamais pour obtenir un vrai travail ni pour débloquer un prêt ou un gain.',
  },
];
