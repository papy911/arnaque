export interface WolofAudioSlot {
  id: string;
  file: string;
  purpose: string;
  frReference: string;
}

/**
 * Liste officielle des enregistrements humains wolof hors ligne attendus dans public/audio/wo/.
 */
export const WOLOF_AUDIO_SLOTS: WolofAudioSlot[] = [
  { id: 'lang_fr', file: 'audio/wo/lang_fr.mp3', purpose: 'Choix langue Français', frReference: 'Français' },
  { id: 'lang_wo', file: 'audio/wo/lang_wo.mp3', purpose: 'Choix langue Wolof', frReference: 'Wolof' },
  { id: 'home_welcome', file: 'audio/wo/home_welcome.mp3', purpose: 'Accueil', frReference: 'Montre-moi ou dis-moi ce qui t’arrive.' },
  { id: 'btn_speak', file: 'audio/wo/btn_speak.mp3', purpose: 'Bouton micro', frReference: 'Appuie et parle' },
  { id: 'btn_message', file: 'audio/wo/btn_message.mp3', purpose: 'Bouton message', frReference: 'Coller un message écrit' },
  { id: 'btn_photo', file: 'audio/wo/btn_photo.mp3', purpose: 'Bouton photo', frReference: 'Envoyer une photo ou capture' },
  { id: 'btn_help', file: 'audio/wo/btn_help.mp3', purpose: 'Bouton urgence', frReference: 'Au secours : j’ai déjà payé ou donné mon code' },
  { id: 'btn_more', file: 'audio/wo/btn_more.mp3', purpose: 'Bouton plus', frReference: 'Plus d’outils' },

  { id: 'q_ask_code', file: 'audio/wo/q_ask_code.mp3', purpose: 'Question sécurité 1', frReference: 'On te demande un code secret ou SMS ?' },
  { id: 'q_ask_money', file: 'audio/wo/q_ask_money.mp3', purpose: 'Question sécurité 2', frReference: 'On te demande d’envoyer ou renvoyer de l’argent ?' },
  { id: 'q_ask_dial', file: 'audio/wo/q_ask_dial.mp3', purpose: 'Question sécurité 3', frReference: 'On te demande de taper un code étoile ?' },
  { id: 'q_ask_install', file: 'audio/wo/q_ask_install.mp3', purpose: 'Question sécurité 4', frReference: 'On te demande d’installer une application ?' },
  { id: 'btn_yes', file: 'audio/wo/btn_yes.mp3', purpose: 'Réponse Oui', frReference: 'Oui' },
  { id: 'btn_no', file: 'audio/wo/btn_no.mp3', purpose: 'Réponse Non', frReference: 'Non' },

  { id: 'verdict_safe', file: 'audio/wo/verdict_safe.mp3', purpose: 'Verdict vert', frReference: 'Aucun piège visible. Garde toujours ton code secret.' },
  { id: 'verdict_caution', file: 'audio/wo/verdict_caution.mp3', purpose: 'Verdict orange', frReference: 'Prudence. Vérifie ton vrai solde ou appelle le numéro officiel.' },
  { id: 'verdict_danger_code_secret', file: 'audio/wo/verdict_danger_code_secret.mp3', purpose: 'Danger vol de code', frReference: 'Danger, arrête tout. Ne donne jamais ton code secret.' },
  { id: 'verdict_danger_faux_depot', file: 'audio/wo/verdict_danger_faux_depot.mp3', purpose: 'Danger faux dépôt', frReference: 'Danger, ne renvoie rien. Vérifie d’abord ton vrai solde.' },
  { id: 'verdict_danger_code_etoile', file: 'audio/wo/verdict_danger_code_etoile.mp3', purpose: 'Danger code étoile', frReference: 'Danger, ne tape pas ce code étoile, il transfère ton argent.' },
  { id: 'verdict_danger_lien_piege', file: 'audio/wo/verdict_danger_lien_piege.mp3', purpose: 'Danger lien/appli', frReference: 'Danger, n’ouvre pas ce lien et n’installe rien.' },
  { id: 'verdict_danger_faux_emploi', file: 'audio/wo/verdict_danger_faux_emploi.mp3', purpose: 'Danger frais d’avance', frReference: 'Danger, ne paie jamais de frais pour un travail ou un gain.' },
  { id: 'verdict_danger_faux_proche', file: 'audio/wo/verdict_danger_faux_proche.mp3', purpose: 'Danger faux proche', frReference: 'Prudence, rappelle ton proche sur son ancien numéro habituel.' },
  { id: 'verdict_danger_autre', file: 'audio/wo/verdict_danger_autre.mp3', purpose: 'Danger général', frReference: 'Danger, arrête tout. Ne paie rien et ne donne aucun code.' },

  { id: 'help_code', file: 'audio/wo/help_code.mp3', purpose: 'Urgence code donné', frReference: 'Ouvre vite ton application officielle et change ton code secret maintenant.' },
  { id: 'help_money', file: 'audio/wo/help_money.mp3', purpose: 'Urgence argent envoyé', frReference: 'Appelle tout de suite le service officiel avec la référence du transfert.' },
  { id: 'help_link', file: 'audio/wo/help_link.mp3', purpose: 'Urgence lien/appli', frReference: 'Coupe Internet tout de suite et désinstalle l’application suspecte.' }
];
