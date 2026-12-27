export interface OfficialContact {
  id: string;
  name: string;
  channel: string;
  note: string;
  url?: string;
}

export const OFFICIAL_CONTACTS: OfficialContact[] = [
  {
    id: 'police-17',
    name: 'Police Secours Sénégal',
    channel: '17',
    note: 'Urgence immédiate et dépôt de plainte',
  },
  {
    id: 'police-vert',
    name: 'Police Nationale (Numéro vert)',
    channel: '800 00 17 00',
    note: 'Appel gratuit pour signaler une infraction',
  },
  {
    id: 'cyber-dgpn',
    name: 'Division Cybersécurité (DGPN)',
    channel: 'https://signalementcyber.dgpn.sn/',
    note: 'Portail officiel de signalement en ligne',
    url: 'https://signalementcyber.dgpn.sn/',
  },
  {
    id: 'orange-money',
    name: 'Orange Money Sénégal',
    channel: '#144# (solde) · 1444 (service client)',
    note: 'Vérifiez toujours votre solde réel par #144#',
  },
  {
    id: 'wave',
    name: 'Wave Sénégal',
    channel: 'Support dans l’application officielle Wave',
    note: 'Wave ne vous demandera jamais votre code secret par appel ou SMS',
  },
];

export const EMERGENCY_LINKS = {
  policePhone: 'tel:17',
  policeGreenPhone: 'tel:800001700',
  cyberPortal: 'https://signalementcyber.dgpn.sn/',
};
