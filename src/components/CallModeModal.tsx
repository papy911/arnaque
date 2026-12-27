import { PhoneOff, ShieldAlert, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { speakText, stopSpeaking } from '../services/voiceService';

interface CallModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  ttsRate: number;
  isDark: boolean;
}

const QUESTIONS = [
  'On te demande un code secret, PIN ou code reçu par SMS ?',
  'On te demande d’envoyer de l’argent ou de renvoyer un dépôt ?',
  'On te demande de composer un numéro ou un code avec * ou # ?',
  'On te demande d’installer une application ou de partager ton écran ?',
];

export function CallModeModal({ isOpen, onClose, ttsRate, isDark }: CallModeModalProps) {
  const [step, setStep] = useState(0);
  const [hangUpNow, setHangUpNow] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setStep(0);
      setHangUpNow(false);
      stopSpeaking();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleYes = () => {
    setHangUpNow(true);
    try {
      navigator.vibrate?.([200, 80, 200]);
    } catch {
      // Ignore
    }
    speakText('Raccroche maintenant. Ne donne rien.', ttsRate);
  };

  const handleNo = () => {
    if (step < QUESTIONS.length - 1) {
      setStep((s) => s + 1);
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/65 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="On m'appelle en ce moment"
    >
      <div
        className={`w-full max-w-lg rounded-t-3xl border p-6 shadow-2xl sm:rounded-3xl ${
          hangUpNow
            ? 'border-red-700 bg-red-600 text-white'
            : isDark
              ? 'border-slate-700 bg-slate-900 text-slate-100'
              : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between">
          <span
            className={`text-base font-bold  ${
              hangUpNow ? 'text-red-100' : 'text-blue-600 dark:text-blue-400'
            }`}
          >
            {hangUpNow ? 'Danger immédiat' : `Question ${step + 1} sur ${QUESTIONS.length}`}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className={`flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl cursor-pointer ${
              hangUpNow
                ? 'bg-red-700 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-200'
                  : 'bg-slate-100 text-slate-700'
            }`}
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {hangUpNow ? (
          <div className="mt-6 space-y-5 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white text-red-600">
              <PhoneOff className="h-10 w-10" />
            </div>
            <h2 className="text-3xl font-extrabold text-white">Raccroche maintenant</h2>
            <p className="text-lg text-white/95">
              C’est un piège. Coupe l’appel tout de suite et ne rappelle pas ce numéro.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[58px] w-full rounded-2xl bg-white px-6 text-lg font-extrabold text-red-700 shadow-sm cursor-pointer"
            >
              J’ai raccroché
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-1 h-7 w-7 shrink-0 text-orange-600" />
              <h2 className="text-2xl font-extrabold leading-snug">{QUESTIONS[step]}</h2>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleYes}
                className="min-h-[60px] rounded-2xl bg-red-600 px-6 text-xl font-bold text-white hover:bg-red-700 cursor-pointer"
              >
                Oui
              </button>
              <button
                type="button"
                onClick={handleNo}
                className="min-h-[60px] rounded-2xl bg-green-600 px-6 text-xl font-bold text-white hover:bg-green-700 cursor-pointer"
              >
                {step < QUESTIONS.length - 1 ? 'Non' : 'Non, aucun de ces points'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
