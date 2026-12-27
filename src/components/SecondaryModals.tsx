import {
  Award,
  CheckCircle2,
  ExternalLink,
  Flag,
  KeyRound,
  Moon,
  PhoneCall,
  Sparkles,
  Sun,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { FR_STRINGS } from '../i18n/fr';
import { disputeCommunityReport } from '../services/communitySync';
import {
  PRESET_VOICES,
  type PresetVoiceId,
  previewPresetVoice,
} from '../services/geminiLiveService';
import { speakText, stopSpeaking } from '../services/voiceService';
import type { CommunityReport, HistoryEntry, TrainingCase, TrustedPerson } from '../types/vigie';

export interface ServerAIStatus {
  geminiConfigured: boolean;
  groqConfigured: boolean;
  geminiModel: string;
  geminiLiveModel?: string;
  groqTextModel: string;
  groqSttModel: string;
  isLocalDev: boolean;
}

const LOCAL_TRAINING_CASES: TrainingCase[] = [
  {
    id: 'tr-1',
    channel: 'SMS',
    content:
      'Service client Wave : votre compte sera bloqué dans 1h. Donnez votre code PIN à 4 chiffres pour le garder actif.',
    isScam: true,
    explanation: 'Arnaque ! Wave ne demande jamais ton code PIN par SMS ou téléphone.',
    topic: 'Demande de code secret par faux agent',
  },
  {
    id: 'tr-2',
    channel: 'Notification Wave',
    content: 'Vous avez reçu 15 000 FCFA de Fatou Ndiaye. Nouveau solde disponible dans votre appli.',
    isScam: false,
    explanation: 'Vrai message d’information : aucun lien suspect ni demande de code.',
    topic: 'Notification normale de réception',
  },
  {
    id: 'tr-3',
    channel: 'Appel + SMS',
    content:
      'Je vous ai envoyé 50 000 FCFA par erreur sur Orange Money, renvoyez-moi vite la somme s’il vous plaît.',
    isScam: true,
    explanation:
      'Arnaque classique ! Vérifie toujours ton vrai solde avec #144# avant de renvoyer quoi que ce soit.',
    topic: 'Faux dépôt envoyé par erreur',
  },
  {
    id: 'tr-4',
    channel: 'WhatsApp',
    content:
      'Recrutement au Port de Dakar sans entretien ! Payez 10 000 FCFA par Wave pour les frais de dossier.',
    isScam: true,
    explanation: 'Fausse offre d’emploi : un vrai employeur ne demande jamais de frais par Wave.',
    topic: 'Faux recrutement avec frais de dossier',
  },
  {
    id: 'tr-5',
    channel: 'SMS officiel',
    content:
      'Rappel Orange Money : ne partagez jamais votre code secret ou OTP avec une personne au téléphone.',
    isScam: false,
    explanation: 'C’est un vrai message de prévention qui ne demande ni code ni argent.',
    topic: 'Message officiel de prévention',
  },
];

const CALL_SIMULATION_EXERCISES = [
  {
    id: 'sim-1',
    callerTitle: 'Inconnu en pleurs (« Faux dépôt Wave »)',
    callerLine:
      '« Allô pardon ! Je viens de t’envoyer 65 000 francs par erreur pour l’ordonnance de ma mère à l’hôpital, tu as reçu le SMS ? Renvoie-moi vite s’il te plaît ! »',
    choices: [
      {
        label: 'Je lui renvoie tout de suite les 65 000 F pour l’aider.',
        correct: false,
        coaching:
          'Danger ! Tu enverrais ton propre argent. Le SMS reçu vient souvent d’un numéro personnel et ton solde n’a pas bougé.',
      },
      {
        label: 'Je raccroche, j’ouvre moi-même mon appli Wave pour vérifier mon vrai solde.',
        correct: true,
        coaching:
          'Bravo ! Toujours raccrocher et contrôler ton vrai solde dans l’application officielle avant toute décision.',
      },
      {
        label: 'Je tape le code *144# qu’il me dicte pour annuler.',
        correct: false,
        coaching:
          'Surtout pas ! Un code dicté au téléphone sert en réalité à transférer ton argent.',
      },
    ],
  },
  {
    id: 'sim-2',
    callerTitle: 'Faux agent sécurité (« Blocage de compte »)',
    callerLine:
      '« Bonjour, service sécurité mobile money. Une connexion suspecte est détectée. Lisez-moi le code à 4 chiffres qui vient d’arriver par SMS pour bloquer le pirate. »',
    choices: [
      {
        label: 'Je lui lis vite le code SMS pour protéger mon compte.',
        correct: false,
        coaching:
          'Piège ! Ce code SMS permet justement à l’escroc d’entrer dans ton compte.',
      },
      {
        label: 'Je refuse de donner le code et je raccroche immédiatement.',
        correct: true,
        coaching:
          'Excellent réflexe ! Aucun vrai service sécurité ne demande jamais un code reçu par SMS.',
      },
    ],
  },
];

/* 1. Inline Training Tab View (AI Adaptive Quiz + Scammer Call Simulation Exercise) */
export function TrainingView({
  isDark,
  ttsRate,
  trainingStats,
  trainingMistakes,
  onRecordTraining,
}: {
  isDark: boolean;
  ttsRate: number;
  trainingStats: { answered: number; correct: number };
  trainingMistakes: string[];
  onRecordTraining: (isCorrect: boolean, topic?: string) => void;
}) {
  const [mode, setMode] = useState<'quiz' | 'call_sim'>('quiz');
  const [quizIndex, setQuizIndex] = useState(0);
  const [aiCase, setAiCase] = useState<TrainingCase | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [chosenAnswer, setChosenAnswer] = useState<boolean | null>(null);

  const [simIndex, setSimIndex] = useState(0);
  const [simChoiceIdx, setSimChoiceIdx] = useState<number | null>(null);

  const difficulty = trainingStats.correct >= 7 ? 3 : trainingStats.correct >= 3 ? 2 : 1;
  const currentQuiz = aiCase || LOCAL_TRAINING_CASES[quizIndex % LOCAL_TRAINING_CASES.length];
  const currentSim = CALL_SIMULATION_EXERCISES[simIndex % CALL_SIMULATION_EXERCISES.length];

  const cardClass = isDark
    ? 'border-slate-700 bg-slate-900 text-slate-100'
    : 'border-slate-200 bg-white text-slate-900';

  const generateNextWithAI = async () => {
    setChosenAnswer(null);
    setLoadingAi(true);
    try {
      const resp = await fetch('/api/generate-training', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          difficulty,
          focusTopic: trainingMistakes[0] || '',
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          item?: {
            channel: string;
            content: string;
            isScam: boolean;
            explanation: string;
            topic: string;
          };
        };
        if (data.item?.content) {
          setAiCase({
            id: `ai-${Date.now()}`,
            ...data.item,
          });
          setLoadingAi(false);
          return;
        }
      }
    } catch {
      // Fallback to local pool
    }
    setAiCase(null);
    setQuizIndex((i) => i + 1);
    setLoadingAi(false);
  };

  return (
    <div className="mx-auto w-full max-w-xl space-y-5 py-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">M’entraîner</h1>
        <span className="rounded-full bg-blue-600/10 px-3.5 py-1 text-base font-bold text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
          Niveau {difficulty}/3 · Score {trainingStats.correct}/{trainingStats.answered}
        </span>
      </div>

      {/* Mode Switcher: Quiz vs Simulated Call Exercise */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setMode('quiz')}
          className={`min-h-[50px] rounded-xl font-bold cursor-pointer ${
            mode === 'quiz'
              ? 'bg-blue-600 text-white'
              : `border ${cardClass}`
          }`}
        >
          Vrai ou arnaque ?
        </button>
        <button
          type="button"
          onClick={() => setMode('call_sim')}
          className={`min-h-[50px] rounded-xl font-bold cursor-pointer ${
            mode === 'call_sim'
              ? 'bg-blue-600 text-white'
              : `border ${cardClass}`
          }`}
        >
          Simulation d’appel
        </button>
      </div>

      {mode === 'quiz' ? (
        <>
          <div className={`rounded-3xl border p-6 shadow-xs ${cardClass}`}>
            <div className="flex items-center justify-between">
              <span className="text-base font-bold  text-blue-600 dark:text-blue-400">
                {currentQuiz.channel} {aiCase ? '· Généré par IA' : ''}
              </span>
              <button
                type="button"
                onClick={generateNextWithAI}
                disabled={loadingAi}
                className="inline-flex items-center gap-1 text-base font-bold text-blue-600 underline dark:text-blue-400 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{loadingAi ? 'Création IA…' : 'Nouveau cas IA'}</span>
              </button>
            </div>
            <p className="mt-3 text-xl font-medium leading-relaxed">« {currentQuiz.content} »</p>
          </div>

          {chosenAnswer === null ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setChosenAnswer(false);
                  onRecordTraining(!currentQuiz.isScam, currentQuiz.topic);
                }}
                className="min-h-[60px] rounded-2xl bg-green-600 px-5 text-lg font-bold text-white shadow-xs hover:bg-green-700 cursor-pointer"
              >
                Vrai message
              </button>
              <button
                type="button"
                onClick={() => {
                  setChosenAnswer(true);
                  onRecordTraining(currentQuiz.isScam, currentQuiz.topic);
                }}
                className="min-h-[60px] rounded-2xl bg-red-600 px-5 text-lg font-bold text-white shadow-xs hover:bg-red-700 cursor-pointer"
              >
                Arnaque
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className={`flex items-start gap-3 rounded-2xl border p-4 ${
                  chosenAnswer === currentQuiz.isScam
                    ? 'border-green-300 bg-green-50 text-green-950 dark:border-green-500/40 dark:bg-green-950/40 dark:text-green-100'
                    : 'border-red-300 bg-red-50 text-red-950 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-100'
                }`}
              >
                {chosenAnswer === currentQuiz.isScam ? (
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-green-600" />
                ) : (
                  <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
                )}
                <p className="text-lg font-medium">{currentQuiz.explanation}</p>
              </div>

              <button
                type="button"
                disabled={loadingAi}
                onClick={generateNextWithAI}
                className="min-h-[58px] w-full rounded-2xl bg-blue-600 px-6 text-lg font-bold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {loadingAi ? 'Préparation de la question suivante…' : 'Question suivante'}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          {/* Clearly marked EXERCICE */}
          <div className="rounded-2xl border-2 border-orange-400 bg-orange-50 p-3.5 text-center text-base font-extrabold  text-orange-900 dark:bg-orange-950/60 dark:text-orange-200">
            EXERCICE — Simulation d’entraînement (faux appel)
          </div>

          <div className={`rounded-3xl border p-6 space-y-3 ${cardClass}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-bold text-orange-600">
                <PhoneCall className="h-5 w-5" />
                {currentSim.callerTitle}
              </span>
              <button
                type="button"
                onClick={() => speakText(currentSim.callerLine, ttsRate)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-base font-bold text-white cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                <span>Écouter l’appel</span>
              </button>
            </div>
            <p className="text-lg leading-relaxed">{currentSim.callerLine}</p>
          </div>

          <div className="space-y-2.5">
            {currentSim.choices.map((ch, idx) => {
              const selected = simChoiceIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={simChoiceIdx !== null}
                  onClick={() => {
                    setSimChoiceIdx(idx);
                    onRecordTraining(ch.correct, currentSim.callerTitle);
                  }}
                  className={`w-full min-h-[56px] rounded-2xl border p-4 text-left text-base font-bold transition cursor-pointer ${
                    selected
                      ? ch.correct
                        ? 'border-green-500 bg-green-50 text-green-950 dark:bg-green-950/50 dark:text-green-100'
                        : 'border-red-500 bg-red-50 text-red-950 dark:bg-red-950/50 dark:text-red-100'
                      : cardClass
                  }`}
                >
                  {ch.label}
                </button>
              );
            })}
          </div>

          {simChoiceIdx !== null && (
            <div className="space-y-3">
              <div className={`rounded-2xl border p-4 text-base font-semibold ${cardClass}`}>
                {currentSim.choices[simChoiceIdx].coaching}
              </div>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setSimChoiceIdx(null);
                  setSimIndex((i) => i + 1);
                }}
                className="min-h-[56px] w-full rounded-2xl bg-blue-600 px-6 text-lg font-bold text-white cursor-pointer"
              >
                Simulation suivante
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* 2. Inline History + Weekly Digest + Community Moderation/Dispute View */
export function HistoryView({
  isDark,
  history,
  trainingMistakes,
  communityReports,
  onUpdateCommunityReports,
  onClearHistory,
  onSelectHistory,
}: {
  isDark: boolean;
  history: HistoryEntry[];
  trainingMistakes: string[];
  communityReports: CommunityReport[];
  onUpdateCommunityReports: (next: CommunityReport[]) => void;
  onClearHistory: () => void;
  onSelectHistory: (entry: HistoryEntry) => void;
}) {
  const [disputingId, setDisputingId] = useState<string | null>(null);
  const [disputeText, setDisputeText] = useState('');

  const cardClass = isDark
    ? 'border-slate-700 bg-slate-900 text-slate-100'
    : 'border-slate-200 bg-white text-slate-900';

  // Weekly Digest (last 7 days real figures)
  const sevenDaysAgo = Date.now() - 7 * 86_400_000;
  const recentWeek = history.filter(
    (h) => !h.isDemo && new Date(h.verdict.createdAt).getTime() >= sevenDaysAgo
  );
  const dangersAvoidedWeek = recentWeek.filter((h) => h.verdict.level === 'danger').length;
  const personalizedLesson = trainingMistakes[0]
    ? `Point à renforcer suite à tes exercices : « ${trainingMistakes[0]} » — vérifie toujours hors du message reçu avant d’agir.`
    : 'Règle de la semaine : ne compose jamais un code commençant par *144# dicté par un inconnu.';

  return (
    <div className="mx-auto w-full max-w-xl space-y-6 py-4 text-left">
      {/* Weekly Digest Card */}
      <section className="rounded-3xl border border-blue-200 bg-blue-50/80 p-5 text-slate-900 dark:border-blue-500/30 dark:bg-blue-950/35 dark:text-slate-100 space-y-2">
        <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
          <Award className="h-5 w-5" />
          <h2 className="text-lg font-extrabold">Mon bilan des 7 derniers jours</h2>
        </div>
        <p className="text-base font-semibold">
          {recentWeek.length} vérification(s) effectuée(s) ·{' '}
          <strong>{dangersAvoidedWeek} danger(s) évité(s)</strong>
        </p>
        <p className="text-base opacity-90">{personalizedLesson}</p>
      </section>

      {/* Personal Local History */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-extrabold">{FR_STRINGS.tabs.history}</h1>
            <p className="text-base opacity-75">Conservé uniquement sur cet appareil</p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 text-base font-bold text-red-700 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Effacer</span>
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className={`rounded-3xl border p-6 text-center text-base opacity-80 ${cardClass}`}>
            Aucune vérification personnelle enregistrée.
          </div>
        ) : (
          <div className="space-y-2.5">
            {history.map((item) => {
              const badgeColor =
                item.verdict.level === 'danger'
                  ? 'bg-red-100 text-red-800 dark:bg-red-500/25 dark:text-red-200'
                  : item.verdict.level === 'caution'
                    ? 'bg-orange-100 text-orange-800 dark:bg-orange-500/25 dark:text-orange-200'
                    : 'bg-green-100 text-green-800 dark:bg-green-500/25 dark:text-green-200';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectHistory(item)}
                  className={`w-full rounded-2xl border p-4 text-left shadow-2xs transition hover:border-blue-500 cursor-pointer ${cardClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full px-3 py-0.5 text-base font-bold ${badgeColor}`}>
                      {item.verdict.levelLabel}
                    </span>
                    <span className="text-base font-bold opacity-70">{item.verdict.score}/100</span>
                  </div>
                  <p className="mt-2 truncate text-base font-medium">
                    {item.verdict.prepared.originalText || 'Capture d’écran vérifiée'}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Community Reports with Moderation Threshold & Right of Contestation */}
      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-extrabold">Campagnes signalées à la communauté</h2>
          <p className="text-base opacity-75">
            Messages anonymisés · un numéro n’apparaît qu’après au moins 3 signalements modérés
          </p>
        </div>

        <div className="space-y-2.5">
          {communityReports.map((rep) => {
            const canShowPhone =
              rep.moderationStatus === 'approved' && rep.reportersCount >= 3 && rep.phoneDisplay;
            return (
              <div key={rep.id} className={`rounded-2xl border p-4 space-y-2 ${cardClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-base font-extrabold text-blue-600 dark:text-blue-400">
                    {rep.typeArnaque}
                    {rep.isDemo ? ' · Démo' : ''}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-base font-bold ${
                      rep.moderationStatus === 'disputed'
                        ? 'bg-slate-200 text-slate-700'
                        : rep.moderationStatus === 'pending'
                          ? 'bg-orange-100 text-orange-800'
                          : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {rep.moderationStatus === 'disputed'
                      ? 'Contesté (en révision)'
                      : rep.moderationStatus === 'pending'
                        ? 'En attente de modération'
                        : `Signalé par ${rep.reportersCount} personnes`}
                  </span>
                </div>

                {canShowPhone && (
                  <p className="text-base font-bold">
                    Numéro : {rep.phoneDisplay} (signalé par {rep.reportersCount} personnes)
                  </p>
                )}

                <p className="text-base opacity-85">« {rep.anonymizedExcerpt} »</p>

                {rep.moderationStatus !== 'disputed' && (
                  <div>
                    {disputingId === rep.id ? (
                      <div className="mt-2 flex gap-2">
                        <input
                          type="text"
                          value={disputeText}
                          onChange={(e) => setDisputeText(e.target.value)}
                          placeholder="Motif de contestation (ex : numéro légitime)"
                          className="min-h-[42px] flex-1 rounded-xl border border-slate-300 px-3 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const updated = disputeCommunityReport(rep.id, disputeText);
                            onUpdateCommunityReports(updated);
                            setDisputingId(null);
                            setDisputeText('');
                          }}
                          className="min-h-[42px] rounded-xl bg-blue-600 px-3 text-base font-bold text-white cursor-pointer"
                        >
                          Envoyer
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDisputingId(rep.id)}
                        className="inline-flex items-center gap-1 text-base font-bold text-slate-500 underline hover:text-slate-800 dark:text-slate-400 cursor-pointer"
                      >
                        <Flag className="h-3 w-3" />
                        <span>Contester ce signalement</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* 3. Top Modals: Trusted Person (with Family Circle) & Settings (with 3 Live Voices, Elder Mode, Data Wipe) */
export type TopModalTab = null | 'trusted' | 'settings';

interface TopModalsProps {
  activeModal: TopModalTab;
  onClose: () => void;
  isDark: boolean;
  trustedPerson: TrustedPerson;
  onSaveTrustedPerson: (person: TrustedPerson) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  ttsRate: number;
  onChangeTtsRate: (rate: number) => void;
  liveVoice: PresetVoiceId;
  onChangeLiveVoice: (voice: PresetVoiceId) => void;
  elderMode: boolean;
  onToggleElderMode: () => void;
  aiConsent: 'accepted' | 'declined' | null;
  onChangeAiConsent: (status: 'accepted' | 'declined') => void;
  reportedCount: number;
  serverStatus: ServerAIStatus;
  onRefreshServerStatus: () => Promise<void>;
  onDeleteAllData: () => void;
}

export function TopModals({
  activeModal,
  onClose,
  isDark,
  trustedPerson,
  onSaveTrustedPerson,
  theme,
  onToggleTheme,
  ttsRate,
  onChangeTtsRate,
  liveVoice,
  onChangeLiveVoice,
  elderMode,
  onToggleElderMode,
  aiConsent,
  onChangeAiConsent,
  reportedCount,
  serverStatus,
  onRefreshServerStatus,
  onDeleteAllData,
}: TopModalsProps) {
  const [trustedName, setTrustedName] = useState(trustedPerson.name);
  const [trustedPhone, setTrustedPhone] = useState(trustedPerson.phone);
  const [secretWord, setSecretWord] = useState(trustedPerson.familySecretWord || '');
  const [circleOptIn, setCircleOptIn] = useState(Boolean(trustedPerson.circleOptIn));
  const [savedMsg, setSavedMsg] = useState(false);

  const [previewingVoice, setPreviewingVoice] = useState<PresetVoiceId | null>(null);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [groqKeyInput, setGroqKeyInput] = useState('');
  const [aiSaveState, setAiSaveState] = useState<'idle' | 'testing' | 'ok' | 'error'>('idle');
  const [aiTestMsg, setAiTestMsg] = useState('');
  const [confirmWipe, setConfirmWipe] = useState(false);

  if (!activeModal) return null;

  const sheetClass = isDark
    ? 'border-slate-700 bg-slate-900 text-slate-100'
    : 'border-slate-200 bg-white text-slate-900';

  const inputClass = isDark
    ? 'border-slate-700 bg-slate-800 text-white'
    : 'border-slate-300 bg-white text-slate-900';

  const handleTestVoice = async (v: PresetVoiceId) => {
    setPreviewingVoice(v);
    try {
      await previewPresetVoice(v);
    } catch {
      speakText(
        'Bonjour, je suis Vigie. Raconte-moi ce qui se passe, on regarde ça ensemble.',
        0.92
      );
    } finally {
      setPreviewingVoice(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        activeModal === 'trusted' ? FR_STRINGS.topActions.trusted : FR_STRINGS.topActions.settings
      }
    >
      <div
        className={`max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border p-6 shadow-2xl sm:rounded-3xl ${sheetClass}`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-700">
          <h2 className="text-xl font-extrabold">
            {activeModal === 'trusted'
              ? 'Cercle familial & Personne de confiance'
              : FR_STRINGS.topActions.settings}
          </h2>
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

        {activeModal === 'trusted' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSaveTrustedPerson({
                name: trustedName.trim(),
                phone: trustedPhone.trim(),
                familySecretWord: secretWord.trim(),
                circleOptIn,
              });
              setSavedMsg(true);
              setTimeout(() => setSavedMsg(false), 2500);
            }}
            className="mt-5 space-y-4"
          >
            <div className="flex items-start gap-3 rounded-2xl bg-blue-50 p-4 text-base text-blue-950 dark:bg-blue-950/40 dark:text-blue-100">
              <Users className="mt-0.5 h-6 w-6 shrink-0 text-blue-600" />
              <p>
                Cercle familial : en cas de danger, Vigie prépare automatiquement l’alerte pour ce
                proche. Aucune alerte ne part jamais sans ta confirmation.
              </p>
            </div>

            <div>
              <label className="block text-base font-bold">Prénom ou lien</label>
              <input
                type="text"
                value={trustedName}
                onChange={(e) => setTrustedName(e.target.value)}
                placeholder="Ex : Grande sœur Awa"
                className={`mt-1.5 min-h-[54px] w-full rounded-xl border px-4 text-base ${inputClass}`}
              />
            </div>

            <div>
              <label className="block text-base font-bold">Numéro WhatsApp / SMS</label>
              <input
                type="tel"
                value={trustedPhone}
                onChange={(e) => setTrustedPhone(e.target.value)}
                placeholder="+221 77 123 45 67"
                className={`mt-1.5 min-h-[54px] w-full rounded-xl border px-4 text-base ${inputClass}`}
              />
            </div>

            <div>
              <label className="block text-base font-bold">
                Mot secret familial (contre les voix clonées)
              </label>
              <input
                type="text"
                value={secretWord}
                onChange={(e) => setSecretWord(e.target.value)}
                placeholder="Ex : Baobab de Thiès"
                className={`mt-1.5 min-h-[54px] w-full rounded-xl border px-4 text-base ${inputClass}`}
              />
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-3.5 dark:border-slate-700">
              <input
                type="checkbox"
                checked={circleOptIn}
                onChange={(e) => setCircleOptIn(e.target.checked)}
                className="mt-1 h-5 w-5 accent-blue-600"
              />
              <span className="text-base font-semibold">
                Activer le cercle familial : préparer automatiquement le message d’alerte en cas de
                danger (je confirme toujours l’envoi).
              </span>
            </label>

            {savedMsg && (
              <p className="text-base font-bold text-green-600">Enregistré sur cet appareil.</p>
            )}

            <button
              type="submit"
              className="min-h-[56px] w-full rounded-2xl bg-blue-600 px-6 text-lg font-bold text-white hover:bg-blue-700 cursor-pointer"
            >
              Enregistrer
            </button>
          </form>
        )}

        {activeModal === 'settings' && (
          <div className="mt-5 space-y-5 text-base">
            {/* 3 Preset Reassuring Voices */}
            <div
              className={`rounded-2xl border p-4 space-y-3 ${
                isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <p className="font-extrabold">Voix de Vigie (Gemini Live)</p>
              <div className="space-y-2">
                {PRESET_VOICES.map((v) => {
                  const active = liveVoice === v.id;
                  return (
                    <div
                      key={v.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                        active
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                          : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onChangeLiveVoice(v.id)}
                        className="flex-1 text-left cursor-pointer"
                      >
                        <p className="font-bold">{v.label}</p>
                        <p className="text-base opacity-75">{v.description}</p>
                      </button>
                      <button
                        type="button"
                        disabled={previewingVoice !== null}
                        onClick={() => handleTestVoice(v.id)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-base font-bold text-white disabled:opacity-50 cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4" />
                        <span>{previewingVoice === v.id ? 'Écoute…' : 'Écouter'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Elder Mode ("Mode aîné") */}
            <div
              className={`flex items-center justify-between gap-3 rounded-2xl border p-4 ${
                isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div>
                <p className="font-extrabold">Mode aîné (simplifié)</p>
                <p className="text-base opacity-80">
                  Très gros texte, voix plus lente et 2 boutons seulement
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleElderMode}
                className={`min-h-[48px] rounded-xl px-4 font-bold cursor-pointer ${
                  elderMode
                    ? 'bg-green-600 text-white'
                    : 'border border-slate-300 bg-white text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white'
                }`}
              >
                {elderMode ? 'Activé' : 'Activer'}
              </button>
            </div>

            {/* Theme */}
            <div
              className={`flex items-center justify-between rounded-2xl border p-4 ${
                isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div>
                <p className="font-bold">Thème</p>
                <p className="text-base opacity-75">
                  {theme === 'light' ? 'Clair (par défaut)' : 'Sombre'}
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-blue-600 px-4 font-bold text-white cursor-pointer"
              >
                {theme === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
                <span>{theme === 'light' ? 'Mode sombre' : 'Mode clair'}</span>
              </button>
            </div>

            {/* Backup TTS Speed */}
            <div
              className={`rounded-2xl border p-4 space-y-3 ${
                isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold">
                  Vitesse voix de secours ({ttsRate.toFixed(2)}x)
                </span>
                <button
                  type="button"
                  onClick={stopSpeaking}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-base font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white cursor-pointer"
                >
                  <VolumeX className="h-4 w-4" />
                  <span>Stop</span>
                </button>
              </div>
              <input
                type="range"
                min="0.75"
                max="1.25"
                step="0.05"
                value={ttsRate}
                onChange={(e) => onChangeTtsRate(parseFloat(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>

            {/* Live Server AI Status & Local Key Setup */}
            <div
              className={`rounded-2xl border p-4 space-y-3 ${
                isDark ? 'border-slate-700 bg-slate-800' : 'border-blue-200 bg-blue-50/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-extrabold">
                  <Sparkles className="h-5 w-5 text-blue-600" />
                  IA serveur ({serverStatus.geminiLiveModel || 'gemini-3.8-live'})
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-base font-bold ${
                    serverStatus.geminiConfigured || serverStatus.groqConfigured
                      ? 'bg-green-100 text-green-800'
                      : 'bg-orange-100 text-orange-800'
                  }`}
                >
                  {serverStatus.geminiConfigured || serverStatus.groqConfigured
                    ? 'IA active'
                    : 'Clé requise'}
                </span>
              </div>

              <p className="text-base opacity-85">
                Information vie privée : sur l’offre gratuite de l’API Gemini, la voix et les
                messages envoyés (codes et numéros masqués) peuvent être utilisés par Google pour
                améliorer ses produits.
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeAiConsent('accepted')}
                  className={`min-h-[46px] rounded-xl text-base font-bold cursor-pointer ${
                    aiConsent === 'accepted'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-300 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  IA autorisée
                </button>
                <button
                  type="button"
                  onClick={() => onChangeAiConsent('declined')}
                  className={`min-h-[46px] rounded-xl text-base font-bold cursor-pointer ${
                    aiConsent !== 'accepted'
                      ? 'bg-orange-600 text-white'
                      : 'border border-slate-300 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  Local seul
                </button>
              </div>

              {serverStatus.isLocalDev && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setAiSaveState('testing');
                    setAiTestMsg('Mise à jour serveur (.env.local) et test…');
                    try {
                      if (geminiKeyInput.trim() || groqKeyInput.trim()) {
                        const saveResp = await fetch('/api/local-keys', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            geminiKey: geminiKeyInput.trim(),
                            groqKey: groqKeyInput.trim(),
                          }),
                        });
                        if (!saveResp.ok) throw new Error('Échec écriture .env.local');
                        setGeminiKeyInput('');
                        setGroqKeyInput('');
                      }
                      await onRefreshServerStatus();
                      onChangeAiConsent('accepted');
                      const testResp = await fetch('/api/analyze', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          maskedText: 'Service client Wave : envoyez votre code secret.',
                        }),
                      });
                      if (testResp.ok) {
                        setAiSaveState('ok');
                        setAiTestMsg('IA connectée et opérationnelle !');
                      } else {
                        setAiSaveState('error');
                        setAiTestMsg('Clé invalide ou quota dépassé.');
                      }
                    } catch {
                      setAiSaveState('error');
                      setAiTestMsg('Impossible de joindre le serveur IA.');
                    }
                  }}
                  className="space-y-2.5 border-t border-slate-200 pt-3 dark:border-slate-700"
                >
                  <div className="flex items-center justify-between text-base font-bold">
                    <label htmlFor="gemini-key-input">Clé Gemini (.env.local)</label>
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 underline"
                    >
                      <span>Clé gratuite</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <input
                    id="gemini-key-input"
                    type="password"
                    value={geminiKeyInput}
                    onChange={(e) => setGeminiKeyInput(e.target.value)}
                    placeholder={
                      serverStatus.geminiConfigured ? 'Clé active (coller pour changer)' : 'Clé Gemini'
                    }
                    className={`min-h-[46px] w-full rounded-xl border px-3 text-base ${inputClass}`}
                  />
                  <input
                    type="password"
                    value={groqKeyInput}
                    onChange={(e) => setGroqKeyInput(e.target.value)}
                    placeholder={
                      serverStatus.groqConfigured
                        ? 'Clé Groq active'
                        : 'Clé Groq optionnelle (secours)'
                    }
                    className={`min-h-[46px] w-full rounded-xl border px-3 text-base ${inputClass}`}
                  />
                  {aiTestMsg && <p className="text-base font-bold text-blue-600">{aiTestMsg}</p>}
                  <button
                    type="submit"
                    disabled={aiSaveState === 'testing'}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-base font-bold text-white cursor-pointer"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>Enregistrer et tester</span>
                  </button>
                </form>
              )}
            </div>

            {/* 1-Tap Full Data Wipe */}
            <div className="rounded-2xl border border-red-300 bg-red-50/70 p-4 dark:border-red-500/40 dark:bg-red-950/30 space-y-2">
              <p className="text-base font-bold text-red-900 dark:text-red-200">
                Vie privée ({reportedCount} numéro(s) localement)
              </p>
              {!confirmWipe ? (
                <button
                  type="button"
                  onClick={() => setConfirmWipe(true)}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-red-600 px-4 text-base font-bold text-white cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Supprimer toutes mes données locales</span>
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteAllData();
                      setConfirmWipe(false);
                      onClose();
                    }}
                    className="min-h-[46px] flex-1 rounded-xl bg-red-600 px-3 text-base font-bold text-white cursor-pointer"
                  >
                    Confirmer la suppression
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmWipe(false)}
                    className="min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-base font-bold text-slate-800 cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
