import { AnimatePresence, motion } from 'framer-motion';
import { MessageSquare, Mic, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type AppLang, t } from '../i18n/i18n';
import { playPromptAudio, stopAllAudio } from '../services/wolofAudioService';

interface OnboardingModalProps {
  isOpen: boolean;
  initialLangChosen: boolean;
  lang: AppLang;
  onSelectLang: (lang: AppLang) => void;
  onComplete: () => void;
  ttsRate: number;
}

const DEMO_DURATION_MS = 20_000;
const STEP_MS = DEMO_DURATION_MS / 3;

export function OnboardingModal({
  isOpen,
  initialLangChosen,
  lang,
  onSelectLang,
  onComplete,
  ttsRate,
}: OnboardingModalProps) {
  const [phase, setPhase] = useState<'language' | 'demo'>(
    initialLangChosen ? 'demo' : 'language'
  );
  const [step, setStep] = useState(0);
  const [voiceOn, setVoiceOn] = useState(true);
  const [progress, setProgress] = useState(0);

  const slides = [
    {
      icon: <Mic className="h-9 w-9 text-[#1D4ED8]" aria-hidden="true" />,
      title: t('demo_title_1', lang),
      body: t('demo_body_1', lang),
      frNarration: `${t('demo_title_1', 'fr')} ${t('demo_body_1', 'fr')}`,
      audioId: 'btn_speak',
    },
    {
      icon: <MessageSquare className="h-9 w-9 text-[#1D4ED8]" aria-hidden="true" />,
      title: t('demo_title_2', lang),
      body: t('demo_body_2', lang),
      frNarration: `${t('demo_title_2', 'fr')} ${t('demo_body_2', 'fr')}`,
      audioId: 'btn_message',
    },
    {
      icon: <ShieldCheck className="h-9 w-9 text-[#15803D]" aria-hidden="true" />,
      title: t('demo_title_3', lang),
      body: t('demo_body_3', lang),
      frNarration: `${t('demo_title_3', 'fr')} ${t('demo_body_3', 'fr')}`,
      audioId: 'home_welcome',
    },
  ];

  // Auto-advance the 20-second guided demo
  useEffect(() => {
    if (!isOpen || phase !== 'demo') return;

    const start = Date.now();
    const tick = window.setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, (elapsed / DEMO_DURATION_MS) * 100);
      setProgress(pct);
      const computedStep = Math.min(2, Math.floor(elapsed / STEP_MS));
      setStep(computedStep);
      if (elapsed >= DEMO_DURATION_MS) {
        window.clearInterval(tick);
      }
    }, 150);

    return () => window.clearInterval(tick);
  }, [isOpen, phase]);

  // Play narration on step change
  useEffect(() => {
    if (!isOpen || phase !== 'demo' || !voiceOn) return;
    const current = slides[step];
    playPromptAudio(current.audioId, current.frNarration, lang, ttsRate);
    return () => stopAllAudio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, phase, step, voiceOn, lang]);

  if (!isOpen) return null;

  const current = slides[step];

  const handleChooseLanguage = (chosen: AppLang) => {
    try {
      navigator.vibrate?.(12);
    } catch {
      // Ignore
    }
    stopAllAudio();
    onSelectLang(chosen);
    setStep(0);
    setProgress(0);
    setPhase('demo');
  };

  const handleSkip = () => {
    stopAllAudio();
    onComplete();
  };

  const handleNext = () => {
    stopAllAudio();
    if (step < slides.length - 1) {
      setStep((s) => s + 1);
      setProgress(((step + 1) / slides.length) * 100);
    } else {
      onComplete();
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192C]/65 p-4"
        role="dialog"
        aria-modal="true"
        aria-label={phase === 'language' ? 'Choisir la langue' : 'Démonstration Vigie'}
      >
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="w-full max-w-md rounded-3xl border border-slate-200 bg-[#F7F8FA] p-6 text-left text-[#0B192C] shadow-xl"
        >
          {phase === 'language' ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1D4ED8] text-white">
                  <ShieldCheck className="h-7 w-7" aria-hidden="true" />
                </div>
                <div>
                  <h1 className="vigie-title text-[#0B192C]">Vigie</h1>
                  <p className="vigie-meta text-slate-600">{t('lang_choose_title', 'fr')}</p>
                </div>
              </div>

              <p className="vigie-body text-[#0B192C]">{t('lang_choose_sub', 'fr')}</p>

              {/* Deux grands boutons avec haut-parleur : Français et Wolof */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 rounded-2xl border-2 border-[#1D4ED8] bg-white p-2">
                  <button
                    type="button"
                    onClick={() => handleChooseLanguage('fr')}
                    className="flex min-h-[64px] flex-1 items-center gap-3 rounded-xl px-4 text-left cursor-pointer"
                  >
                    <span className="vigie-verdict-word text-[#0B192C]">Français</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Écouter Français"
                    onClick={() => playPromptAudio('lang_fr', 'Français', 'fr', ttsRate)}
                    className="flex min-h-[52px] min-w-[52px] items-center justify-center rounded-xl bg-[#EFF3F8] text-[#0B192C] hover:bg-blue-100 cursor-pointer"
                  >
                    <Volume2 className="h-6 w-6" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-2 rounded-2xl border-2 border-[#0B192C]/30 bg-white p-2">
                  <button
                    type="button"
                    onClick={() => handleChooseLanguage('wo')}
                    className="flex min-h-[64px] flex-1 items-center gap-3 rounded-xl px-4 text-left cursor-pointer"
                  >
                    <span className="vigie-verdict-word text-[#0B192C]">Wolof</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Écouter Wolof"
                    onClick={() => playPromptAudio('lang_wo', 'Wolof', 'wo', ttsRate)}
                    className="flex min-h-[52px] min-w-[52px] items-center justify-center rounded-xl bg-[#EFF3F8] text-[#0B192C] hover:bg-blue-100 cursor-pointer"
                  >
                    <Volume2 className="h-6 w-6" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <span className="vigie-meta rounded-full bg-blue-100 px-3 py-1 font-semibold text-[#1D4ED8]">
                  {step + 1} / {slides.length} · 20 s
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (voiceOn) stopAllAudio();
                      setVoiceOn((v) => !v);
                    }}
                    aria-label={voiceOn ? 'Couper la voix' : 'Activer la voix'}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white text-[#0B192C] cursor-pointer"
                  >
                    {voiceOn ? (
                      <Volume2 className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleSkip}
                    className="vigie-meta min-h-[44px] rounded-xl px-3 font-semibold text-[#0B192C] hover:bg-slate-200 cursor-pointer"
                  >
                    {t('btn_skip', lang)}
                  </button>
                </div>
              </div>

              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 border border-blue-200">
                {current.icon}
              </div>

              <div className="space-y-2">
                <h2 className="vigie-title text-[#0B192C]">{current.title}</h2>
                <p className="vigie-body text-[#0B192C]/85">{current.body}</p>
              </div>

              {/* Barre de progression 20 secondes */}
              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
                role="progressbar"
                aria-valuenow={Math.round(progress)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-[#1D4ED8] transition-all duration-150"
                  style={{ width: `${Math.max(10, progress)}%` }}
                />
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="vigie-btn-text min-h-[56px] w-full rounded-2xl bg-[#1D4ED8] px-6 text-white hover:bg-[#1E40AF] active:scale-[0.98] cursor-pointer"
              >
                {step < slides.length - 1 ? t('btn_next', lang) : t('btn_start', lang)}
              </button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
