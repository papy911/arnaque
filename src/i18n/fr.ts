export const FR_STRINGS = {
  appName: 'Vigie',
  tagline: 'Montre-moi ou dis-moi ce qui t’arrive, je te dis quoi faire.',
  homePrompt: 'Appuie et raconte-moi',
  actions: {
    speak: 'Appuyer pour parler',
    stopSpeak: 'Terminer et vérifier',
    paste: 'Coller un message',
    pasteSub: 'SMS, WhatsApp ou lien',
    screenshot: 'Envoyer une capture',
    screenshotSub: 'Photo ou image reçue',
    callMode: 'On m’appelle en ce moment',
    emergency: 'Urgence : j’ai déjà payé ou donné mon code',
  },
  tabs: {
    verify: 'Vérifier',
    training: 'M’entraîner',
    history: 'Historique',
  },
  topActions: {
    trusted: 'Personne de confiance',
    settings: 'Réglages',
  },
  thinkingSteps: [
    'Je lis le message…',
    'Je vérifie les liens et numéros…',
    'Je cherche les pièges connus…',
  ],
  quickReplies: {
    yes: 'Oui',
    no: 'Non',
    unknown: 'Je ne sais pas',
  },
  statusLabels: {
    idle: 'Prêt à t’écouter',
    listening: 'Parle, je t’écoute…',
    thinking: 'Analyse en cours…',
    speaking: 'Vigie te répond',
    safe: 'Aucun signe détecté',
    caution: 'Prudence, vérifie avant d’agir',
    danger: 'Danger, arrête-toi',
    partial: 'Analyse partielle',
  },
  dangerVoice: 'Stop. Ne paie rien, ne donne aucun code.',
  consent: {
    title: 'Accord avant l’analyse IA',
    body: 'Ton message ou ta capture (sans tes numéros ni tes codes secrets) est envoyé à un service d’IA gratuit qui peut l’utiliser pour s’améliorer.',
    accept: 'J’accepte l’analyse IA',
    decline: 'Analyser localement seulement',
  },
  sensitiveWarning:
    'Arrête : ne donne jamais ton code secret, mot de passe ou numéro de carte. Vigie a coupé la saisie pour te protéger.',
  micSilence:
    'Je n’ai entendu aucun son. Réessaie de parler près du micro ou écris ton message.',
  micRefused:
    'Le micro est bloqué ou absent. Clique sur « Coller un message » pour écrire.',
  onboarding: [
    {
      title: 'Parle ou montre',
      body: 'Appuie sur le micro pour raconter, colle un SMS ou envoie une capture d’écran.',
    },
    {
      title: 'Vigie détecte les pièges',
      body: 'Faux dépôt Wave, faux code d’annulation, lien piégé ou faux proche : Vigie vérifie tout.',
    },
    {
      title: 'Un conseil clair en 3 gestes',
      body: 'En cas de danger, Vigie t’alerte tout de suite et t’aide à prévenir un proche.',
    },
  ],
};
