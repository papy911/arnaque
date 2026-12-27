import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Flag,
  MessageCircle,
  PhoneCall,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { EMERGENCY_LINKS, OFFICIAL_CONTACTS } from '../config/officialContacts';
import { type AppLang, t } from '../i18n/i18n';
import {
  playPromptAudio,
  resolveVerdictAudioId,
  stopAllAudio,
} from '../services/wolofAudioService';
import type { DemandeDetectee, DetectionVerdict, TrustedPerson } from '../types/vigie';
import { downloadEvidenceReport } from '../utils/evidenceReport';

interface VerdictModalProps {
  verdict: DetectionVerdict | null;
  trustedPerson: TrustedPerson;
  ttsRate: number;
  lang: AppLang;
  /** Inline panel for tablet 2-column or desktop dashboard */
  inlinePanel?: boolean;
  /** Skip auto audio when verdict came from an active Gemini Live session */
  suppressAutoVoice?: boolean;
  onClose: () => void;
  onReportNumberLocally: (phone: string) => void;
  onReportToCommunity: (verdict: DetectionVerdict) => Promise<void>;
  onAnswerMissingInfo: (answerText: string, confirmedDemand?: DemandeDetectee) => void;
  onSpeechStateChange?: (speaking: boolean, level: number) => void;
}

const SAFETY_NET_QUESTIONS: Array<{
  id: 'q_ask_code' | 'q_ask_money' | 'q_ask_dial' | 'q_ask_install';
  demand: DemandeDetectee;
}> = [
  { id: 'q_ask_code', demand: 'code' },
  { id: 'q_ask_money', demand: 'argent' },
  { id: 'q_ask_dial', demand: 'composer' },
  { id: 'q_ask_install', demand: 'installer' },
];

export function VerdictModal({
  verdict,
  trustedPerson,
  ttsRate,
  lang,
  inlinePanel = false,
  suppressAutoVoice = false,
  onClose,
  onReportNumberLocally,
  onReportToCommunity,
  onAnswerMissingInfo,
  onSpeechStateChange,
}: VerdictModalProps) {
  const [understoodDanger, setUnderstoodDanger] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showMoreActions, setShowMoreActions] = useState(false);
  const [communitySent, setCommunitySent] = useState(false);
  const [askedIdx, setAskedIdx] = useState(0);

  const playVerdictAudio = (v: DetectionVerdict) => {
    const audioId = resolveVerdictAudioId(v);
    const frText =
      v.level === 'danger'
        ? `Danger, arrête tout. ${v.aNePasFaire[0] || ''} ${v.actions[0] || ''}`
        : `${v.levelLabel}. ${v.explicationSimple} ${v.actions[0] || ''}`;
    setIsSpeaking(true);
    onSpeechStateChange?.(true, 0.35);
    playPromptAudio(audioId, frText, lang, ttsRate, () => {
      setIsSpeaking(false);
      onSpeechStateChange?.(false, 0);
    });
  };

  useEffect(() => {
    setUnderstoodDanger(false);
    setCommunitySent(false);
    setShowMoreActions(false);
    setAskedIdx(0);

    if (!verdict) return;

    if (verdict.level === 'danger') {
      try {
        navigator.vibrate?.([200, 80, 200]);
      } catch {
        // Ignore
      }
      if (!suppressAutoVoice) playVerdictAudio(verdict);
    } else if (!suppressAutoVoice && !inlinePanel) {
      playVerdictAudio(verdict);
    }

    return () => {
      if (!suppressAutoVoice) {
        stopAllAudio();
        onSpeechStateChange?.(false, 0);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verdict, lang]);

  if (!verdict) return null;

  const isDanger = verdict.level === 'danger';
  const isCaution = verdict.level === 'caution';
  const canClose = !isDanger || understoodDanger;

  // Palette stricte réservée aux verdicts (contraste WCAG AA vérifié)
  const bannerBg = isDanger
    ? 'bg-[#B91C1C] text-white'
    : isCaution
      ? 'bg-[#C2410C] text-white'
      : 'bg-[#15803D] text-white';

  const wordText = isDanger
    ? t('verdict_danger_word', lang)
    : verdict.isPartialAnalysis
      ? t('verdict_partial_word', lang)
      : isCaution
        ? t('verdict_caution_word', lang)
        : t('verdict_safe_word', lang);

  // En mode Wolof ou si les infos manquent, toujours afficher le filet de sécurité Oui / Non
  const showSafetyNet =
    !isDanger &&
    (lang === 'wo' || verdict.isPartialAnalysis || verdict.informationsManquantes.length > 0) &&
    askedIdx < SAFETY_NET_QUESTIONS.length;

  const currentQuestion = showSafetyNet ? SAFETY_NET_QUESTIONS[askedIdx] : null;

  const autoPreparedMessage = `Alerte Vigie (${verdict.levelLabel}) : ${verdict.typeArnaque}. ${verdict.actions[0] || ''}`;
  const cleanTrustedPhone = trustedPerson.phone.replace(/[^\d]/g, '');
  const whatsappUrl = cleanTrustedPhone
    ? `https://wa.me/${cleanTrustedPhone}?text=${encodeURIComponent(autoPreparedMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(autoPreparedMessage)}`;
  const smsUrl = cleanTrustedPhone
    ? `sms:${trustedPerson.phone}?body=${encodeURIComponent(autoPreparedMessage)}`
    : `sms:?body=${encodeURIComponent(autoPreparedMessage)}`;

  const handleClose = () => {
    if (!canClose) return;
    stopAllAudio();
    onSpeechStateChange?.(false, 0);
    onClose();
  };

  const handleSafetyAnswer = (choice: 'yes' | 'no') => {
    if (!currentQuestion) return;
    try {
      navigator.vibrate?.(10);
    } catch {
      // Ignore
    }
    const qFr = t(currentQuestion.id, 'fr');
    setAskedIdx((i) => i + 1);
    if (choice === 'yes') {
      onAnswerMissingInfo(`${qFr} -> Oui`, currentQuestion.demand);
    }
  };

  const cardInner = (
    <div
      className={`v-page w-full overflow-hidden rounded-3xl text-left shadow-xl ${
        !inlinePanel && isDanger ? 'min-h-[100dvh] rounded-none sm:min-h-0 sm:rounded-3xl' : ''
      }`}
      style={{ border: '1px solid var(--v-border)' }}
    >
      {/* En-tête de verdict : 32 px gras + icône + haut-parleur */}
      <div className={`p-5 ${bannerBg}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white">
              {isDanger ? (
                <ShieldAlert className="h-7 w-7" aria-hidden="true" />
              ) : isCaution ? (
                <AlertTriangle className="h-7 w-7" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-7 w-7" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 className="vigie-verdict-word text-white">{wordText}</h2>
              <p className="vigie-meta mt-1 text-white/95">{verdict.typeArnaque}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              aria-label={isSpeaking ? 'Arrêter la voix' : 'Écouter le verdict'}
              onClick={() => {
                if (isSpeaking) {
                  stopAllAudio();
                  setIsSpeaking(false);
                  onSpeechStateChange?.(false, 0);
                } else {
                  playVerdictAudio(verdict);
                }
              }}
              className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl bg-white/20 text-white hover:bg-white/30 cursor-pointer"
            >
              {isSpeaking ? (
                <VolumeX className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Volume2 className="h-6 w-6" aria-hidden="true" />
              )}
            </button>

            {canClose && !inlinePanel && (
              <button
                type="button"
                aria-label={t('btn_close', lang)}
                onClick={handleClose}
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl bg-white/20 text-white hover:bg-white/30 cursor-pointer"
              >
                <X className="h-6 w-6" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Jauge simple */}
        <div className="mt-4">
          <div className="vigie-meta flex items-center justify-between font-semibold text-white">
            <span>Risque estimé</span>
            <span>{verdict.score} / 100</span>
          </div>
          <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-white/30">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${verdict.score}%` }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="h-full rounded-full bg-white"
            />
          </div>
        </div>
      </div>

      {/* Corps en 3 blocs simples */}
      <div className="space-y-4 p-5">
        {verdict.campaignAlert && (
          <div className="flex items-center gap-3 rounded-2xl border border-[#C2410C] bg-orange-50 p-4 text-[#0B192C]">
            <Radio className="h-6 w-6 shrink-0 text-[#C2410C]" aria-hidden="true" />
            <p className="vigie-meta font-semibold">{verdict.campaignAlert.label}</p>
          </div>
        )}

        {/* Filet de sécurité Oui / Non avec audio (obligatoire en Wolof ou doute) */}
        {currentQuestion && (
          <section className="space-y-3 rounded-2xl border-2 border-[#1D4ED8] bg-white p-4">
            <p className="vigie-meta font-semibold text-[#1D4ED8]">
              {t('wolof_unsure_notice', lang)}
            </p>
            <div className="flex items-start justify-between gap-2">
              <p className="vigie-title text-[#0B192C]">{t(currentQuestion.id, lang)}</p>
              <button
                type="button"
                aria-label="Écouter la question"
                onClick={() =>
                  playPromptAudio(currentQuestion.id, t(currentQuestion.id, 'fr'), lang, ttsRate)
                }
                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[#EFF3F8] text-[#0B192C] cursor-pointer"
              >
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-1 rounded-2xl border-2 border-[#B91C1C] bg-white p-1.5">
                <button
                  type="button"
                  onClick={() => handleSafetyAnswer('yes')}
                  className="vigie-btn-text min-h-[52px] flex-1 rounded-xl px-3 text-left text-[#B91C1C] cursor-pointer"
                >
                  {t('btn_yes', lang)}
                </button>
                <button
                  type="button"
                  aria-label="Écouter Oui"
                  onClick={() => playPromptAudio('btn_yes', 'Oui', lang, ttsRate)}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#EFF3F8] text-[#0B192C] cursor-pointer"
                >
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <div className="flex items-center gap-1 rounded-2xl border-2 border-[#0B192C]/25 bg-white p-1.5">
                <button
                  type="button"
                  onClick={() => handleSafetyAnswer('no')}
                  className="vigie-btn-text min-h-[52px] flex-1 rounded-xl px-3 text-left text-[#0B192C] cursor-pointer"
                >
                  {t('btn_no', lang)}
                </button>
                <button
                  type="button"
                  aria-label="Écouter Non"
                  onClick={() => playPromptAudio('btn_no', 'Non', lang, ttsRate)}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#EFF3F8] text-[#0B192C] cursor-pointer"
                >
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Bloc 1 : Ce que c'est */}
        <section className="v-card rounded-2xl p-4">
          <h3 className="vigie-title">{t('verdict_block_what', lang)}</h3>
          <p className="vigie-body mt-2">
            {verdict.explicationSimple}
            {lang === 'wo' && (
              <span className="vigie-meta mt-1 block" style={{ color: 'var(--v-text-muted)' }}>
                Explication libre en français. Audio wolof disponible en haut.
              </span>
            )}
          </p>
          {verdict.signaux.length > 0 && (
            <ul className="mt-3 space-y-2">
              {verdict.signaux.slice(0, 3).map((s, idx) => (
                <li key={idx} className="v-card-alt vigie-meta rounded-xl p-3">
                  <span className="font-semibold">{s.nom}</span>
                  {s.preuve && (
                    <span className="block" style={{ color: 'var(--v-text-muted)' }}>
                      « {s.preuve} »
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Bloc 2 : Ne fais pas */}
        <section
          className="v-card rounded-2xl border-2 p-4"
          style={{ borderColor: 'var(--v-danger)' }}
        >
          <h3 className="vigie-title" style={{ color: 'var(--v-danger)' }}>
            {t('verdict_block_dont', lang)}
          </h3>
          <ul className="mt-2 space-y-2">
            {verdict.aNePasFaire.slice(0, 3).map((item, idx) => (
              <li key={idx} className="vigie-body flex items-start gap-2">
                <span aria-hidden="true" className="font-bold" style={{ color: 'var(--v-danger)' }}>
                  ×
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Bloc 3 : Fais maintenant */}
        <section
          className="v-card rounded-2xl border-2 p-4"
          style={{ borderColor: 'var(--v-primary)' }}
        >
          <h3 className="vigie-title" style={{ color: 'var(--v-primary)' }}>
            {t('verdict_block_do', lang)}
          </h3>
          <ul className="mt-2 space-y-2">
            {verdict.actions.slice(0, 3).map((item, idx) => (
              <li key={idx} className="vigie-body flex items-start gap-2">
                <span aria-hidden="true" className="font-bold" style={{ color: 'var(--v-primary)' }}>
                  →
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Validation obligatoire en cas de Danger */}
        {isDanger && !inlinePanel && (
          <div
            className="v-card space-y-3 rounded-2xl border-2 p-4"
            style={{ borderColor: 'var(--v-danger)' }}
          >
            <label className="flex min-h-[48px] cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={understoodDanger}
                onChange={(e) => setUnderstoodDanger(e.target.checked)}
                className="h-6 w-6"
                style={{ accentColor: 'var(--v-danger)' }}
              />
              <span className="vigie-body font-semibold">{t('verdict_understood', lang)}</span>
            </label>
            <button
              type="button"
              disabled={!understoodDanger}
              onClick={handleClose}
              className="v-btn-danger vigie-btn-text min-h-[56px] w-full rounded-2xl px-6 disabled:opacity-40 cursor-pointer"
            >
              {t('btn_close', lang)}
            </button>
          </div>
        )}

        {/* Actions secondaires repliées pour garder l'écran simple */}
        <div className="rounded-2xl border border-slate-200 bg-white p-2">
          <button
            type="button"
            onClick={() => setShowMoreActions((v) => !v)}
            className="vigie-meta flex min-h-[48px] w-full items-center justify-between px-3 font-semibold text-[#0B192C] cursor-pointer"
          >
            <span>{t('btn_more', lang)} (proche, preuve, signaler)</span>
            {showMoreActions ? (
              <ChevronUp className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          {showMoreActions && (
            <div className="space-y-3 p-2 pt-3 border-t border-slate-200">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vigie-meta flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#15803D] px-4 font-semibold text-white"
                >
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  <span>WhatsApp proche</span>
                </a>
                <a
                  href={smsUrl}
                  className="vigie-meta flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 font-semibold text-[#0B192C]"
                >
                  <PhoneCall className="h-5 w-5" aria-hidden="true" />
                  <span>SMS proche</span>
                </a>
                <button
                  type="button"
                  onClick={() => downloadEvidenceReport(verdict)}
                  className="vigie-meta flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 font-semibold text-[#0B192C] cursor-pointer"
                >
                  <Download className="h-5 w-5" aria-hidden="true" />
                  <span>Télécharger preuve</span>
                </button>
                <button
                  type="button"
                  disabled={communitySent}
                  onClick={async () => {
                    await onReportToCommunity(verdict);
                    if (verdict.prepared.extractedPhones[0]) {
                      onReportNumberLocally(verdict.prepared.extractedPhones[0]);
                    }
                    setCommunitySent(true);
                  }}
                  className="vigie-meta flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 font-semibold text-white disabled:opacity-50 cursor-pointer"
                >
                  <Flag className="h-5 w-5" aria-hidden="true" />
                  <span>{communitySent ? 'Signalé' : 'Signaler'}</span>
                </button>
              </div>
              <div className="vigie-meta space-y-1 rounded-xl bg-[#EFF3F8] p-3 text-[#0B192C]">
                <p>Police : 17 · Numéro vert : 800 00 17 00</p>
                {OFFICIAL_CONTACTS.slice(3).map((c) => (
                  <p key={c.id}>
                    {c.name} : {c.channel}
                  </p>
                ))}
                <a
                  href={EMERGENCY_LINKS.cyberPortal}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] underline"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  signalementcyber.dgpn.sn
                </a>
              </div>
            </div>
          )}
        </div>

        {!isDanger && !inlinePanel && (
          <button
            type="button"
            onClick={handleClose}
            className="vigie-btn-text min-h-[56px] w-full rounded-2xl bg-[#1D4ED8] px-6 text-white hover:bg-[#1E40AF] cursor-pointer"
          >
            {t('nav_home', lang)}
          </button>
        )}
      </div>
    </div>
  );

  if (inlinePanel && !isDanger) {
    return cardInner;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-[#0B192C]/65 p-0 sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={wordText}
      >
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          className="max-h-[96dvh] w-full max-w-2xl overflow-y-auto"
        >
          {cardInner}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
