import {
  AlertOctagon,
  ArrowLeft,
  CheckCircle2,
  Lock,
  PhoneCall,
  ShieldAlert,
  Volume2,
  Wallet,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { PageId } from '../types/scam';
import { speakText, stopSpeaking } from '../utils/citizenHelpers';

interface EmergencySOSModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (page: PageId) => void;
}

type SosScenario = null | 'pin_asked' | 'fake_deposit' | 'already_scammed';

export function EmergencySOSModal({ isOpen, onClose, onNavigate }: EmergencySOSModalProps) {
  const [scenario, setScenario] = useState<SosScenario>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    stopSpeaking();
    setScenario(null);
    onClose();
  };

  const handleGoReport = () => {
    stopSpeaking();
    setScenario(null);
    onClose();
    onNavigate('report');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={handleClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-7 animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <AlertOctagon className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B192C]">
                Aide d’urgence — Que se passe-t-il ?
              </h2>
              <p className="text-xs text-slate-500">Choisissez votre situation en 1 clic</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scenario Picker */}
        {!scenario && (
          <div className="mt-5 space-y-3">
            <button
              type="button"
              onClick={() => setScenario('pin_asked')}
              className="flex w-full items-center gap-4 rounded-2xl border-2 border-slate-200 bg-white p-4 text-left transition hover:border-rose-400 hover:bg-rose-50/40 cursor-pointer"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <Lock className="h-6 w-6" />
              </div>
              <div>
                <p className="font-display text-base font-bold text-[#0B192C]">
                  On me demande mon code PIN ou un code reçu par SMS
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Quelqu’un prétend être agent Wave ou Orange Money
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setScenario('fake_deposit')}
              className="flex w-full items-center gap-4 rounded-2xl border-2 border-slate-200 bg-white p-4 text-left transition hover:border-amber-400 hover:bg-amber-50/40 cursor-pointer"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Wallet className="h-6 w-6" />
              </div>
              <div>
                <p className="font-display text-base font-bold text-[#0B192C]">
                  On me dit « Je t’ai envoyé de l’argent par erreur, renvoie-le »
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  J’ai reçu un SMS de dépôt puis un appel pressant
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setScenario('already_scammed')}
              className="flex w-full items-center gap-4 rounded-2xl border-2 border-rose-200 bg-rose-50/50 p-4 text-left transition hover:border-rose-500 cursor-pointer"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div>
                <p className="font-display text-base font-bold text-rose-950">
                  J’ai déjà envoyé de l’argent ou donné mon code !
                </p>
                <p className="mt-0.5 text-xs text-rose-800">
                  Réflexes immédiats pour limiter les dégâts
                </p>
              </div>
            </button>
          </div>
        )}

        {/* Scenario Details */}
        {scenario === 'pin_asked' && (
          <div className="mt-5 space-y-4">
            <button
              type="button"
              onClick={() => setScenario(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B192C] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Retour
            </button>

            <div className="rounded-2xl bg-rose-600 p-5 text-white">
              <p className="font-display text-xl font-extrabold">
                STOP ! Raccrochez immédiatement !
              </p>
              <p className="mt-1.5 text-sm text-rose-100">
                C’est une arnaque à 100 %. Ni Wave, ni Orange Money, ni aucune banque ne vous
                demandera jamais votre code secret.
              </p>
              <button
                type="button"
                onClick={() =>
                  speakText(
                    'Stop ! Raccrochez immédiatement. Ni Wave ni Orange Money ne vous demandera jamais votre code secret.'
                  )
                }
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/30 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                Écouter le conseil
              </button>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleGoReport}
                className="flex-1 rounded-xl bg-[#0B192C] px-4 py-3 text-sm font-semibold text-white hover:bg-[#132c4d] cursor-pointer"
              >
                Signaler ce numéro maintenant
              </button>
            </div>
          </div>
        )}

        {scenario === 'fake_deposit' && (
          <div className="mt-5 space-y-4">
            <button
              type="button"
              onClick={() => setScenario(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B192C] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Retour
            </button>

            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5">
              <p className="font-display text-lg font-bold text-amber-950">
                Ne renvoyez rien avant de vérifier votre vrai solde !
              </p>
              <ul className="mt-3 space-y-2 text-sm text-amber-900">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>Ouvrez vous-même l’application Wave ou composez #144# pour Orange Money.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>Si votre solde n’a pas augmenté, le SMS était un faux !</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>Bloquez le numéro et signalez-le sur AlerteArnaque.sn.</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={handleGoReport}
              className="w-full rounded-xl bg-[#0B192C] px-4 py-3 text-sm font-semibold text-white hover:bg-[#132c4d] cursor-pointer"
            >
              Signaler ce numéro suspect
            </button>
          </div>
        )}

        {scenario === 'already_scammed' && (
          <div className="mt-5 space-y-4">
            <button
              type="button"
              onClick={() => setScenario(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B192C] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Retour
            </button>

            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 space-y-3">
              <p className="font-display text-lg font-bold text-rose-950">
                Agissez vite (dans les prochaines minutes) :
              </p>
              <ol className="list-decimal pl-5 space-y-2 text-sm text-rose-900">
                <li>
                  <strong>Changez immédiatement votre code PIN</strong> Wave / Orange Money si vous
                  l’avez partagé.
                </li>
                <li>
                  <strong>Appelez le service client officiel</strong> : Wave (numéro officiel dans
                  l’app) ou Orange Money (1444) pour bloquer le compte si besoin.
                </li>
                <li>
                  <strong>Faites des captures d’écran</strong> des messages, du numéro et du reçu
                  de transaction.
                </li>
                <li>
                  <strong>Déposez plainte</strong> au commissariat le plus proche ou auprès de la
                  Division Spéciale de Cybersécurité (Dakar).
                </li>
              </ol>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-slate-100 p-3 text-xs text-slate-700">
              <PhoneCall className="h-4 w-4 shrink-0 text-[#0B192C]" />
              <span>
                Numéro utile : Police Secours Sénégal <strong>17</strong> · Gendarmerie{' '}
                <strong>800 00 20 20</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={handleGoReport}
              className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-500 cursor-pointer"
            >
              Signaler l’arnaqueur pour protéger les autres
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
