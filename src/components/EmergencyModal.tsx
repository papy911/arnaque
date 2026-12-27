import {
  ArrowLeft,
  CheckSquare,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Lock,
  PhoneCall,
  Smartphone,
  Square,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { EMERGENCY_LINKS, OFFICIAL_CONTACTS } from '../config/officialContacts';

interface EmergencyModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark: boolean;
  onRecoveryStatusChange?: (hasPendingRecovery: boolean) => void;
}

type EmergencySituation = null | 'code_given' | 'money_sent' | 'app_or_link';

interface TimedStep {
  id: string;
  windowLabel: string;
  title: string;
  detail: string;
}

const STEPS_BY_SITUATION: Record<Exclude<EmergencySituation, null>, TimedStep[]> = {
  code_given: [
    {
      id: 'c1',
      windowLabel: '0 – 2 min',
      title: 'Change ton code secret immédiatement',
      detail: 'Ouvre ton application officielle (Wave, Orange Money ou banque) et modifie ton code PIN.',
    },
    {
      id: 'c2',
      windowLabel: '2 – 5 min',
      title: 'Appelle le service client officiel',
      detail: 'Demande la déconnexion des autres appareils et vérifie les dernières opérations.',
    },
    {
      id: 'c3',
      windowLabel: '5 – 15 min',
      title: 'Garde les captures et signale à la police',
      detail: 'Note l’heure, le numéro de l’appelant et prépare le brouillon de plainte ci-dessous.',
    },
  ],
  money_sent: [
    {
      id: 'm1',
      windowLabel: '0 – 3 min',
      title: 'Appelle tout de suite le service officiel avec la référence',
      detail:
        'Demande le blocage conservatoire de la transaction. Le remboursement n’est pas garanti, mais chaque minute compte.',
    },
    {
      id: 'm2',
      windowLabel: '3 – 10 min',
      title: 'Fais une capture du reçu et des messages',
      detail: 'Conserve le numéro destinataire, le montant exact, l’heure et l’identifiant du transfert.',
    },
    {
      id: 'm3',
      windowLabel: 'Aujourd’hui',
      title: 'Dépose un signalement officiel à la police',
      detail: 'Utilise le brouillon de plainte ci-dessous au commissariat ou sur signalementcyber.dgpn.sn.',
    },
  ],
  app_or_link: [
    {
      id: 'a1',
      windowLabel: 'Immédiat',
      title: 'Coupe le Wi-Fi et les données mobiles',
      detail: 'Active le mode avion pour empêcher une application piégée d’envoyer tes informations.',
    },
    {
      id: 'a2',
      windowLabel: '2 – 10 min',
      title: 'Désinstalle l’application suspecte',
      detail: 'Supprime tout fichier .apk ou application de prise en main à distance installée récemment.',
    },
    {
      id: 'a3',
      windowLabel: '10 – 20 min',
      title: 'Change tes codes depuis un autre téléphone sûr',
      detail: 'Fais vérifier ton appareil par un technicien de confiance avant de te reconnecter.',
    },
  ],
};

export function EmergencyModal({
  isOpen,
  onClose,
  isDark,
  onRecoveryStatusChange,
}: EmergencyModalProps) {
  const [situation, setSituation] = useState<EmergencySituation>(null);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Fields for draft police complaint
  const [amount, setAmount] = useState('');
  const [scammerPhone, setScammerPhone] = useState('');
  const [txRef, setTxRef] = useState('');
  const [copiedComplaint, setCopiedComplaint] = useState(false);

  useEffect(() => {
    if (!startedAt) return;
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);

  useEffect(() => {
    if (!situation) {
      onRecoveryStatusChange?.(false);
      return;
    }
    const steps = STEPS_BY_SITUATION[situation];
    const allDone = steps.every((s) => checkedIds[s.id]);
    onRecoveryStatusChange?.(!allDone);
  }, [situation, checkedIds, onRecoveryStatusChange]);

  if (!isOpen) return null;

  const selectSituation = (next: Exclude<EmergencySituation, null>) => {
    setSituation(next);
    setCheckedIds({});
    if (!startedAt) {
      setStartedAt(Date.now());
      setElapsedSec(0);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const buildComplaintDraft = () => {
    const kind =
      situation === 'code_given'
        ? 'divulgation sous tromperie d’un code confidentiel'
        : situation === 'money_sent'
          ? 'escroquerie par transfert d’argent mobile'
          : 'tentative d’intrusion par lien ou application malveillante';

    return [
      'OBJET : Déclaration d’escroquerie numérique / cybercriminalité',
      `Date et heure de rédaction : ${new Date().toLocaleString('fr-SN')}`,
      '',
      'Madame, Monsieur l’Officier de Police Judiciaire,',
      '',
      `Je soussigné(e) [NOM ET PRÉNOM], titulaire du numéro [MON NUMÉRO], déclare avoir été victime le ${new Date().toLocaleDateString(
        'fr-SN'
      )} d’une ${kind}.`,
      '',
      'Éléments factuels conservés :',
      `- Numéro ou compte utilisé par l’auteur présumé : ${scammerPhone.trim() || '[À COMPLÉTER]'}`,
      `- Montant concerné : ${amount.trim() || '[À COMPLÉTER]'}`,
      `- Référence de transaction : ${txRef.trim() || '[À COMPLÉTER]'}`,
      '',
      'J’ai immédiatement engagé les démarches de sécurisation auprès de mon opérateur et conservé les captures d’écran correspondantes en pièces jointes.',
      '',
      'Signature : ____________________',
    ].join('\n');
  };

  const downloadComplaint = () => {
    const blob = new Blob([buildComplaintDraft()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brouillon-plainte-vigie-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const cardBg = isDark
    ? 'border-slate-700 bg-slate-900 text-slate-100'
    : 'border-slate-200 bg-white text-slate-900';

  const subCardBg = isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-50';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/65 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Assistant de récupération d'urgence"
    >
      <div
        className={`max-h-[93dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border p-6 shadow-2xl sm:rounded-3xl ${cardBg}`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-700">
          <div>
            <h2 className="text-xl font-extrabold">Assistant de récupération</h2>
            <p className="text-base opacity-75">Sans jugement · une action minutée à la fois</p>
          </div>
          <div className="flex items-center gap-2">
            {startedAt && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-base font-extrabold text-red-800 dark:bg-red-950 dark:text-red-200">
                <Clock className="h-4 w-4" />
                {formatTimer(elapsedSec)}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className={`flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl cursor-pointer ${
                isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
              }`}
            >
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        {!situation ? (
          <div className="mt-5 space-y-3">
            <p className="text-lg font-medium">Choisis ce qui vient de se passer :</p>

            <button
              type="button"
              onClick={() => selectSituation('code_given')}
              className={`flex min-h-[64px] w-full items-center gap-4 rounded-2xl border p-4 text-left transition hover:border-red-500 cursor-pointer ${subCardBg}`}
            >
              <Lock className="h-7 w-7 shrink-0 text-red-600" />
              <span className="text-lg font-bold">J’ai donné mon code secret ou OTP</span>
            </button>

            <button
              type="button"
              onClick={() => selectSituation('money_sent')}
              className={`flex min-h-[64px] w-full items-center gap-4 rounded-2xl border p-4 text-left transition hover:border-orange-500 cursor-pointer ${subCardBg}`}
            >
              <Wallet className="h-7 w-7 shrink-0 text-orange-600" />
              <span className="text-lg font-bold">J’ai déjà envoyé de l’argent</span>
            </button>

            <button
              type="button"
              onClick={() => selectSituation('app_or_link')}
              className={`flex min-h-[64px] w-full items-center gap-4 rounded-2xl border p-4 text-left transition hover:border-blue-500 cursor-pointer ${subCardBg}`}
            >
              <Smartphone className="h-7 w-7 shrink-0 text-blue-600" />
              <span className="text-lg font-bold">
                J’ai ouvert un lien ou installé une application
              </span>
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <button
              type="button"
              onClick={() => setSituation(null)}
              className="inline-flex min-h-[44px] items-center gap-2 text-base font-bold text-blue-600 dark:text-blue-400 cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
              Changer de situation
            </button>

            {/* Timed Checklist */}
            <div className="space-y-3">
              {STEPS_BY_SITUATION[situation].map((step) => {
                const done = Boolean(checkedIds[step.id]);
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() =>
                      setCheckedIds((prev) => ({ ...prev, [step.id]: !prev[step.id] }))
                    }
                    className={`flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition cursor-pointer ${
                      done
                        ? 'border-green-400 bg-green-50/80 dark:bg-green-950/30'
                        : subCardBg
                    }`}
                  >
                    {done ? (
                      <CheckSquare className="mt-1 h-6 w-6 shrink-0 text-green-600" />
                    ) : (
                      <Square className="mt-1 h-6 w-6 shrink-0 text-blue-600" />
                    )}
                    <div className="space-y-1">
                      <span className="inline-block rounded-full bg-blue-600/10 px-2.5 py-0.5 text-base font-extrabold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                        Priorité {step.windowLabel}
                      </span>
                      <h3 className={`text-lg font-extrabold ${done ? 'line-through opacity-70' : ''}`}>
                        {step.title}
                      </h3>
                      <p className="text-base opacity-85">{step.detail}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Draft Police Complaint Generator */}
            <div className={`rounded-2xl border p-5 space-y-3 ${subCardBg}`}>
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-600" />
                <h3 className="text-lg font-extrabold">Préparer mon brouillon de plainte</h3>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <input
                  type="tel"
                  value={scammerPhone}
                  onChange={(e) => setScammerPhone(e.target.value)}
                  placeholder="Numéro suspect"
                  className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Montant (FCFA)"
                  className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={txRef}
                  onChange={(e) => setTxRef(e.target.value)}
                  placeholder="Réf. transfert"
                  className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(buildComplaintDraft()).catch(() => {});
                    setCopiedComplaint(true);
                    setTimeout(() => setCopiedComplaint(false), 2200);
                  }}
                  className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-base font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white cursor-pointer"
                >
                  <Copy className="h-4 w-4" />
                  <span>{copiedComplaint ? 'Brouillon copié' : 'Copier la plainte'}</span>
                </button>
                <button
                  type="button"
                  onClick={downloadComplaint}
                  className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-base font-bold text-white cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>Télécharger (.txt)</span>
                </button>
              </div>
            </div>

            {/* Official Police & Operator Contacts */}
            <div className={`rounded-2xl border p-5 space-y-3 ${subCardBg}`}>
              <h3 className="text-lg font-extrabold">Contacts officiels au Sénégal</h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <a
                  href={EMERGENCY_LINKS.policePhone}
                  className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-red-600 px-4 font-bold text-white"
                >
                  <PhoneCall className="h-5 w-5" />
                  <span>Police : 17</span>
                </a>
                <a
                  href={EMERGENCY_LINKS.policeGreenPhone}
                  className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                >
                  <PhoneCall className="h-5 w-5" />
                  <span>800 00 17 00</span>
                </a>
              </div>

              <a
                href={EMERGENCY_LINKS.cyberPortal}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 font-bold text-white"
              >
                <ExternalLink className="h-5 w-5" />
                <span>signalementcyber.dgpn.sn</span>
              </a>

              <div className="pt-1 space-y-1 text-base opacity-85">
                {OFFICIAL_CONTACTS.slice(3).map((c) => (
                  <p key={c.id}>
                    <strong>{c.name}</strong> : {c.channel}
                  </p>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
