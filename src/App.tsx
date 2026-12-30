import {
  AlertOctagon,
  ArrowLeft,
  BookOpen,
  Briefcase,
  ClipboardPaste,
  FileAudio,
  FileText,
  History,
  Home,
  ImagePlus,
  KeyRound,
  LayoutDashboard,
  Menu,
  Mic,
  MoreHorizontal,
  PhoneIncoming,
  PhoneOff,
  QrCode,
  RotateCcw,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActionRowButton } from './components/ActionRowButton';
import { BurgerMenu } from './components/BurgerMenu';
import { CallModeModal } from './components/CallModeModal';
import { CitizenToolsModal, type CitizenToolId } from './components/CitizenToolsModal';
import { DesktopDashboard } from './components/DesktopDashboard';
import { EmergencyModal } from './components/EmergencyModal';
import { GuideCharacter } from './components/GuideCharacter';
import { OnboardingModal } from './components/OnboardingModal';
import {
  HistoryView,
  type ServerAIStatus,
  TopModals,
  type TopModalTab,
  TrainingView,
} from './components/SecondaryModals';
import { VerdictModal } from './components/VerdictModal';
import { VigieSphere } from './components/VigieSphere';
import { DEFAULT_GUARDIAN, type GuardianConfig } from './config/guardian';
import {
  type AppPreferences,
  applyThemeToDocument,
  DEFAULT_PREFERENCES,
  resolveTheme,
} from './config/themes';
import { containsSensitiveDictation } from './engine/detectionEngine';
import { FR_STRINGS } from './i18n/fr';
import { type AppLang, hasMissingWolofTranslations, t } from './i18n/i18n';
import { runVigieAnalysis } from './services/aiClient';
import { detectActiveCampaign, submitCommunityReport } from './services/communitySync';
import {
  type LiveVoiceSession,
  type PresetVoiceId,
  startGeminiLiveSession,
  type VoiceDiagnosticSnapshot,
} from './services/geminiLiveService';
import {
  addHistoryEntry,
  addReportedNumber,
  clearHistory,
  deleteAllLocalData,
  loadAIConsent,
  loadAppLang,
  loadCheckupScore,
  loadCommunityReports,
  loadDemoEnabled,
  loadElderMode,
  loadGuardianConfig,
  loadHistory,
  loadLangChosen,
  loadLiveVoice,
  loadOnboardingDone,
  loadPreferences,
  loadReportedNumbers,
  loadTheme,
  loadTrainingMistakes,
  loadTrainingStats,
  loadTrustedPerson,
  loadTtsRate,
  recordTrainingMistake,
  saveAIConsent,
  saveAppLang,
  saveCheckupScore,
  saveDemoEnabled,
  saveElderMode,
  saveGuardianConfig,
  saveLangChosen,
  saveLiveVoice,
  saveOnboardingDone,
  savePreferences,
  saveTheme,
  saveTrainingStats,
  saveTrustedPerson,
  saveTtsRate,
} from './services/localStore';
import { startMicRecording, stopSpeaking, type MicSession } from './services/voiceService';
import { playPromptAudio, repeatLastAudio, stopAllAudio } from './services/wolofAudioService';
import type {
  CommunityReport,
  DemandeDetectee,
  DetectionVerdict,
  HistoryEntry,
  SphereState,
  TrustedPerson,
} from './types/vigie';

type BottomTab = 'verify' | 'training' | 'history';
type ViewportTier = 'mobile' | 'tablet' | 'desktop';

function getViewportTier(): ViewportTier {
  if (typeof window === 'undefined') return 'mobile';
  if (window.innerWidth >= 1024) return 'desktop';
  if (window.innerWidth >= 600) return 'tablet';
  return 'mobile';
}

export default function App() {
  const [viewportTier, setViewportTier] = useState<ViewportTier>(() => getViewportTier());
  const [bottomTab, setBottomTab] = useState<BottomTab>('verify');
  const [topModal, setTopModal] = useState<TopModalTab>(null);
  const [activeTool, setActiveTool] = useState<CitizenToolId>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [prefs, setPrefs] = useState<AppPreferences>(() => loadPreferences());
  const [guardian, setGuardian] = useState<GuardianConfig>(() => loadGuardianConfig());
  const [systemDarkTick, setSystemDarkTick] = useState(0);
  const [lang, setLang] = useState<AppLang>(() => loadAppLang());
  const [langChosen, setLangChosen] = useState<boolean>(() => loadLangChosen());

  const [sphereState, setSphereState] = useState<SphereState>('idle');
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [isFallbackRecording, setIsFallbackRecording] = useState(false);
  const [liveModeUsedForVerdict, setLiveModeUsedForVerdict] = useState(false);
  const [userSubtitle, setUserSubtitle] = useState('');
  const [vigieSubtitle, setVigieSubtitle] = useState('');
  const [voiceTurns, setVoiceTurns] = useState<
    Array<{ id: number; role: 'user' | 'vigie'; text: string; isFinal: boolean }>
  >([]);
  const nextTurnIdRef = useRef(1);
  const [micNotice, setMicNotice] = useState('');
  const [sensitiveAlert, setSensitiveAlert] = useState('');
  const isVoiceDebug = useMemo(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('debug') === 'voix',
    []
  );
  const [voiceDiag, setVoiceDiag] = useState<VoiceDiagnosticSnapshot>({
    micStatus: 'inactif',
    audioLevel: 0,
    connectionStatus: 'déconnecté',
    provider: 'gemini',
    model: 'gemini-3.8-live',
    voice: 'Sulafat',
    fallbackReason: '',
    lastEvent: 'aucun',
    lastError: '',
  });
  const lastDiagFrameRef = useRef(0);

  const [pasteOpen, setPasteOpen] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [confirmedDemands, setConfirmedDemands] = useState<DemandeDetectee[]>([]);
  const [pendingAction, setPendingAction] = useState<{
    text: string;
    imageBase64?: string;
    imageMimeType?: string;
    source: HistoryEntry['source'];
  } | null>(null);

  const [verdict, setVerdict] = useState<DetectionVerdict | null>(null);
  const [callModeOpen, setCallModeOpen] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [hasPendingRecovery, setHasPendingRecovery] = useState(false);
  const [recoveryReminderPulse, setRecoveryReminderPulse] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(() => !loadOnboardingDone());
  const [consentOpen, setConsentOpen] = useState(false);

  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [communityReports, setCommunityReports] = useState<CommunityReport[]>(() =>
    loadCommunityReports()
  );
  const [reportedNumbers, setReportedNumbers] = useState<string[]>(() => loadReportedNumbers());
  const [trustedPerson, setTrustedPerson] = useState<TrustedPerson>(() => loadTrustedPerson());
  const [aiConsent, setAiConsent] = useState<'accepted' | 'declined' | null>(() => loadAIConsent());
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadTheme());
  const [ttsRate, setTtsRate] = useState<number>(() => loadTtsRate());
  const [liveVoice, setLiveVoice] = useState<PresetVoiceId>(() => loadLiveVoice());
  const [elderMode, setElderMode] = useState<boolean>(() => loadElderMode());
  const [demoEnabled, setDemoEnabled] = useState<boolean>(() => loadDemoEnabled());
  const [checkupScore, setCheckupScore] = useState<number | null>(() => loadCheckupScore());
  const [trainingStats, setTrainingStats] = useState(() => loadTrainingStats());
  const [trainingMistakes, setTrainingMistakes] = useState<string[]>(() => loadTrainingMistakes());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [serverStatus, setServerStatus] = useState<ServerAIStatus>({
    geminiConfigured: false,
    groqConfigured: false,
    geminiModel: 'gemini-3.1-flash-lite',
    geminiLiveModel: 'gemini-3.8-live',
    groqTextModel: 'openai/gpt-oss-120b',
    groqSttModel: 'whisper-large-v3-turbo',
    isLocalDev: false,
  });

  // 60fps audio refs shared with R3F shader
  const audioLevelRef = useRef<number>(0);
  const audioBarsRef = useRef<number[]>([0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]);
  const liveSessionRef = useRef<LiveVoiceSession | null>(null);
  const fallbackMicRef = useRef<MicSession | null>(null);
  const isConnectingVoiceRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const resolvedTheme = useMemo(
    () => resolveTheme(prefs),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prefs, systemDarkTick]
  );
  const isDark = resolvedTheme.isDark;
  const effectiveTtsRate = elderMode ? Math.min(0.84, ttsRate) : ttsRate;

  const handleChangePrefs = (next: AppPreferences) => {
    setPrefs(next);
    savePreferences(next);
    const r = resolveTheme(next);
    setTheme(r.isDark ? 'dark' : 'light');
    saveTheme(r.isDark ? 'dark' : 'light');
  };

  const refreshServerStatus = async () => {
    try {
      const resp = await fetch('/api/status');
      if (resp.ok) {
        const data = (await resp.json()) as ServerAIStatus;
        setServerStatus(data);
      }
    } catch {
      // Ignore offline status checks
    }
  };

  useEffect(() => {
    refreshServerStatus();
  }, []);

  useEffect(() => {
    const onResize = () => setViewportTier(getViewportTier());
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    applyThemeToDocument(resolvedTheme, prefs, elderMode);
  }, [resolvedTheme, prefs, elderMode]);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = () => setSystemDarkTick((t) => t + 1);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Periodic recovery reminder while app stays open and recovery steps aren't completed
  useEffect(() => {
    if (!hasPendingRecovery) {
      setRecoveryReminderPulse(false);
      return;
    }
    const id = window.setInterval(() => {
      setRecoveryReminderPulse((p) => !p);
    }, 30_000);
    return () => window.clearInterval(id);
  }, [hasPendingRecovery]);

  const executeAnalysis = async (
    payload: {
      text: string;
      imageBase64?: string;
      imageMimeType?: string;
      source: HistoryEntry['source'];
    },
    allowExternalAI: boolean,
    extraConfirmed: DemandeDetectee[] = [],
    fromLiveTool = false
  ): Promise<DetectionVerdict> => {
    setSensitiveAlert('');
    setMicNotice('');
    setPasteOpen(false);
    if (!fromLiveTool) {
      setSphereState('thinking');
    }

    const rawVerdict = await runVigieAnalysis({
      text: payload.text,
      imageBase64: payload.imageBase64,
      imageMimeType: payload.imageMimeType,
      allowExternalAI,
      localReportedNumbers: reportedNumbers,
      userConfirmed: extraConfirmed,
      onDiagnostic: (info) => {
        if (info.fallbackReason && info.provider === 'local') {
          setMicNotice(info.fallbackReason);
        }
        if (isVoiceDebug) {
          setVoiceDiag((prev) => ({
            ...prev,
            provider: info.provider,
            fallbackReason: info.fallbackReason || prev.fallbackReason,
            lastError: info.error || prev.lastError,
            lastEvent: `analyse (${info.provider})`,
          }));
        }
      },
    });

    // Attach campaign detection ("Cette arnaque circule")
    const campaign = detectActiveCampaign(rawVerdict, communityReports);
    const enriched: DetectionVerdict = campaign
      ? { ...rawVerdict, campaignAlert: campaign }
      : rawVerdict;

    const entry: HistoryEntry = {
      id: `v-${Date.now()}`,
      verdict: enriched,
      source: payload.source,
    };
    setHistory(addHistoryEntry(entry));
    setLiveModeUsedForVerdict(fromLiveTool);
    setVerdict(enriched);
    setSphereState(enriched.level);
    return enriched;
  };

  const triggerAnalysisWithConsentCheck = (payload: {
    text: string;
    imageBase64?: string;
    imageMimeType?: string;
    source: HistoryEntry['source'];
  }) => {
    if (containsSensitiveDictation(payload.text)) {
      setSensitiveAlert(t('err_sensitive', lang));
      playPromptAudio(
        'verdict_danger_code_secret',
        t('err_sensitive', 'fr'),
        lang,
        effectiveTtsRate,
        () => setSphereState('idle')
      );
      return;
    }

    setConfirmedDemands([]);

    if (aiConsent === null) {
      setPendingAction(payload);
      setConsentOpen(true);
      return;
    }
    executeAnalysis(payload, aiConsent === 'accepted', [], false);
  };

  // Phase 3 #1: Web Share Target from WhatsApp / SMS -> automatic analysis with zero extra gesture!
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shared = [params.get('title'), params.get('text'), params.get('url')]
      .filter(Boolean)
      .join(' ')
      .trim();
    if (shared) {
      window.history.replaceState({}, '', window.location.pathname);
      setDraftText(shared);
      const consent = loadAIConsent();
      executeAnalysis({ text: shared, source: 'text' }, consent === 'accepted', [], false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fallback voice recording (WAV -> /api/transcribe -> /api/analyze -> SpeechSynthesis « voix de secours »)
  const startFallbackVoiceTurn = async (reasonBanner?: string) => {
    const notice = reasonBanner
      ? `${reasonBanner} (voix de secours du téléphone)`
      : 'Mode vocal de secours actif (voix de secours du téléphone).';
    setMicNotice(notice);
    if (isVoiceDebug) {
      setVoiceDiag((prev) => ({
        ...prev,
        provider: 'secours (STT + voix téléphone)',
        voice: 'voix de secours',
        fallbackReason: reasonBanner || 'bascule secours',
        lastEvent: 'mode voix de secours',
      }));
    }
    try {
      const session = await startMicRecording((level, bars) => {
        audioLevelRef.current = level;
        audioBarsRef.current = bars;
      });
      fallbackMicRef.current = session;
      setIsFallbackRecording(true);
      setSphereState('listening');
    } catch {
      setSphereState('idle');
      setMicNotice(FR_STRINGS.micRefused);
      if (prefs.voiceReplyEnabled) {
        playPromptAudio(undefined, FR_STRINGS.micRefused, lang, effectiveTtsRate);
      }
    }
  };

  // Phase 1 & 2: Voice-to-Voice Live Conversation (Gemini Live API + Ephemeral Token + Fallback)
  const handleToggleVoiceConversation = async () => {
    if (isConnectingVoiceRef.current) return;
    setMicNotice('');
    setSensitiveAlert('');
    stopAllAudio();
    stopSpeaking();

    // 1. End active Live session ("Terminer")
    if (isLiveActive && liveSessionRef.current) {
      liveSessionRef.current.stop();
      liveSessionRef.current = null;
      setIsLiveActive(false);
      setSphereState(verdict ? verdict.level : 'idle');
      audioLevelRef.current = 0;
      return;
    }

    // 2. End active Fallback recording
    if (isFallbackRecording && fallbackMicRef.current) {
      setIsFallbackRecording(false);
      setSphereState('thinking');
      const { text, silent, error } = await fallbackMicRef.current.stop();
      fallbackMicRef.current = null;
      audioLevelRef.current = 0;

      if (silent) {
        setSphereState('idle');
        setMicNotice(FR_STRINGS.micSilence);
        return;
      }
      if (error || !text.trim()) {
        setSphereState('idle');
        setMicNotice(error || FR_STRINGS.micSilence);
        return;
      }
      setUserSubtitle(text);
      triggerAnalysisWithConsentCheck({ text, source: 'voice' });
      return;
    }

    // Consent check before first external AI voice session
    if (aiConsent === null) {
      setPendingAction({ text: '__START_LIVE__', source: 'voice' });
      setConsentOpen(true);
      return;
    }

    // If user declined external AI or offline -> fallback mode message
    if (aiConsent === 'declined' || !isOnline || !serverStatus.geminiConfigured) {
      await startFallbackVoiceTurn(
        !isOnline
          ? 'Hors ligne : utilisation du mode vocal de secours.'
          : aiConsent === 'declined'
            ? 'Mode local actif : dictée de secours puis analyse par règles locales.'
            : 'Clé Live absente : passage en mode vocal de secours.'
      );
      return;
    }

    // Start real-time Gemini Live voice-to-voice session
    // IMPORTANT iPhone/Android : créer et réveiller AudioContext de façon synchrone dès le clic (avant tout await)
    let gestureAudioCtx: AudioContext | undefined;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      gestureAudioCtx = new AudioCtx();
      if (gestureAudioCtx.state === 'suspended') {
        void gestureAudioCtx.resume();
      }
    } catch {
      gestureAudioCtx = undefined;
    }

    isConnectingVoiceRef.current = true;
    setUserSubtitle('');
    setVigieSubtitle('');
    setVoiceTurns([]);
    setSphereState('thinking');
    try {
      const live = await startGeminiLiveSession({
        voice: liveVoice,
        isElderMode: elderMode,
        audioCtx: gestureAudioCtx,
        onDiagnostic: (patch) => {
          if (isVoiceDebug) {
            setVoiceDiag((prev) => ({ ...prev, ...patch }));
          }
        },
        onStatusChange: (st) => {
          if (st === 'connecting' || st === 'thinking') setSphereState('thinking');
          else if (st === 'listening') setSphereState('listening');
          else if (st === 'speaking') setSphereState('speaking');
          else if (st === 'closed') {
            setIsLiveActive(false);
            setSphereState('idle');
          }
        },
        onAudioFrame: (_src, level, bars) => {
          audioLevelRef.current = level;
          audioBarsRef.current = bars;
          if (isVoiceDebug) {
            const now = performance.now();
            if (now - lastDiagFrameRef.current > 120) {
              lastDiagFrameRef.current = now;
              setVoiceDiag((prev) => ({ ...prev, audioLevel: Math.round(level * 100) }));
            }
          }
        },
        onSubtitle: (role, text, isFinal) => {
          const clean = text.trim();
          if (!clean) return;
          if (role === 'user') {
            if (containsSensitiveDictation(clean)) {
              liveSessionRef.current?.stop();
              liveSessionRef.current = null;
              setIsLiveActive(false);
              setSensitiveAlert(t('err_sensitive', lang));
              playPromptAudio('verdict_danger_code_secret', t('err_sensitive', 'fr'), lang, effectiveTtsRate);
              return;
            }
            setUserSubtitle(clean);
          } else {
            setVigieSubtitle(clean);
          }
          // Une bulle par tour, mise à jour sur place sans texte répété
          setVoiceTurns((prev) => {
            const last = prev[prev.length - 1];
            if (last && last.role === role && !last.isFinal) {
              const updated = [...prev];
              updated[updated.length - 1] = { ...last, text: clean, isFinal };
              return updated;
            }
            if (last && last.role === role && last.text === clean) {
              return prev;
            }
            return [
              ...prev.slice(-9),
              { id: nextTurnIdRef.current++, role, text: clean, isFinal },
            ];
          });
        },
        onRunDetectionTool: async (contenu) => {
          return await executeAnalysis(
            { text: contenu, source: 'voice' },
            true,
            [],
            true
          );
        },
        onFallbackNeeded: (reason) => {
          liveSessionRef.current = null;
          setIsLiveActive(false);
          setMicNotice(reason);
          setSphereState('idle');
          playPromptAudio(undefined, reason, lang, effectiveTtsRate);
        },
      });
      liveSessionRef.current = live;
      setIsLiveActive(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('denied')) {
        setSphereState('idle');
        setMicNotice(FR_STRINGS.micRefused);
        if (prefs.voiceReplyEnabled) {
          playPromptAudio(undefined, FR_STRINGS.micRefused, lang, effectiveTtsRate);
        }
      } else {
        // Automatic seamless fallback to transcription + text + SpeechSynthesis
        const reasonText = msg || 'Quota Live ou réseau lent';
        await startFallbackVoiceTurn(
          `${reasonText} : bascule automatique en mode transcription + voix de secours.`
        );
      }
    } finally {
      isConnectingVoiceRef.current = false;
    }
  };

  const handleImageFile = (file: File, customLabel?: string) => {
    if (file.size > 4 * 1024 * 1024) {
      setMicNotice('Cette image dépasse 4 Mo. Choisis une capture plus légère.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = typeof reader.result === 'string' ? reader.result : '';
      if (base64) {
        triggerAnalysisWithConsentCheck({
          text: customLabel || draftText.trim() || 'Capture d’écran envoyée.',
          imageBase64: base64,
          imageMimeType: file.type || 'image/jpeg',
          source: 'image',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDesktopDropFile = async (file: File) => {
    if (file.type.startsWith('image/')) {
      handleImageFile(file);
      return;
    }
    if (file.type.startsWith('text/')) {
      const txt = await file.text();
      if (txt.trim()) {
        triggerAnalysisWithConsentCheck({ text: txt.trim(), source: 'text' });
      }
      return;
    }
    if (file.type.startsWith('audio/') || /\.(ogg|opus|m4a|mp3|wav)$/i.test(file.name)) {
      setActiveTool('voice_note');
    }
  };

  const handleSelectLanguage = (next: AppLang) => {
    setLang(next);
    saveAppLang(next);
    setLangChosen(true);
    saveLangChosen();
  };

  const isOnHomeScreen =
    bottomTab === 'verify' &&
    !menuOpen &&
    !pasteOpen &&
    !moreOpen &&
    !callModeOpen &&
    !emergencyOpen &&
    !activeTool &&
    !topModal &&
    !verdict;

  const stopActiveVoiceAndMic = () => {
    stopAllAudio();
    if (liveSessionRef.current) {
      liveSessionRef.current.stop();
      liveSessionRef.current = null;
      setIsLiveActive(false);
    }
    if (fallbackMicRef.current) {
      fallbackMicRef.current.stop().catch(() => {});
      fallbackMicRef.current = null;
      setIsFallbackRecording(false);
    }
    audioLevelRef.current = 0;
  };

  const handleGoBack = () => {
    stopAllAudio();
    if (menuOpen) return setMenuOpen(false);
    if (pasteOpen) return setPasteOpen(false);
    if (moreOpen) return setMoreOpen(false);
    if (callModeOpen) return setCallModeOpen(false);
    if (emergencyOpen) return setEmergencyOpen(false);
    if (activeTool) return setActiveTool(null);
    if (topModal) return setTopModal(null);
    if (verdict && verdict.level !== 'danger') return setVerdict(null);
    if (bottomTab !== 'verify') return setBottomTab('verify');
  };

  const handleGoHome = () => {
    stopActiveVoiceAndMic();
    setMenuOpen(false);
    setPasteOpen(false);
    setMoreOpen(false);
    setCallModeOpen(false);
    setEmergencyOpen(false);
    setActiveTool(null);
    setTopModal(null);
    if (verdict && verdict.level !== 'danger') {
      setVerdict(null);
    }
    setBottomTab('verify');
    setSphereState('idle');
  };

  // Gestion du bouton Retour matériel/gestuel d'Android sans quitter l'application
  const handleGoBackRef = useRef(handleGoBack);
  handleGoBackRef.current = handleGoBack;
  const isHomeRef = useRef(isOnHomeScreen);
  isHomeRef.current = isOnHomeScreen;

  useEffect(() => {
    if (!isOnHomeScreen) {
      try {
        window.history.pushState({ vigieOverlay: true }, '');
      } catch {
        // Ignore
      }
    }
  }, [isOnHomeScreen]);

  useEffect(() => {
    const onPopState = () => {
      if (!isHomeRef.current) {
        handleGoBackRef.current();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const statusMap = {
    idle: {
      label: isOnline ? t('status_idle', lang) : t('status_offline', lang),
      bg: 'var(--v-card)',
      fg: 'var(--v-text)',
      bd: 'var(--v-border)',
      Icon: Sparkles,
    },
    listening: {
      label: t('status_listening', lang),
      bg: 'var(--v-card)',
      fg: 'var(--v-primary)',
      bd: 'var(--v-primary)',
      Icon: Mic,
    },
    thinking: {
      label: t('status_thinking', lang),
      bg: 'var(--v-card)',
      fg: 'var(--v-primary)',
      bd: 'var(--v-primary)',
      Icon: Sparkles,
    },
    speaking: {
      label: t('status_speaking', lang),
      bg: 'var(--v-card)',
      fg: 'var(--v-primary)',
      bd: 'var(--v-primary)',
      Icon: Sparkles,
    },
    safe: {
      label: t('verdict_safe_word', lang),
      bg: 'var(--v-safe)',
      fg: '#ffffff',
      bd: 'var(--v-safe)',
      Icon: ShieldCheck,
    },
    caution: {
      label: t('verdict_caution_word', lang),
      bg: 'var(--v-caution)',
      fg: '#ffffff',
      bd: 'var(--v-caution)',
      Icon: ShieldAlert,
    },
    danger: {
      label: t('verdict_danger_word', lang),
      bg: 'var(--v-danger)',
      fg: '#ffffff',
      bd: 'var(--v-danger)',
      Icon: AlertOctagon,
    },
  }[sphereState];

  const StatusIcon = statusMap.Icon;

  const citizenToolButtons: Array<{ id: Exclude<CitizenToolId, null>; label: string; Icon: typeof QrCode }> = [
    { id: 'qr', label: t('more_qr', lang), Icon: QrCode },
    { id: 'voice_note', label: t('more_voicenote', lang), Icon: FileAudio },
    { id: 'seller_job', label: t('more_seller', lang), Icon: Briefcase },
    { id: 'checkup', label: t('more_phone_check', lang), Icon: Shield },
    { id: 'family_guide', label: t('more_secret_word', lang), Icon: KeyRound },
    { id: 'fact_sheets', label: t('more_sheets', lang), Icon: FileText },
  ];

  // Écran d'accueil ultra-simple :
  // Sphère, question courte, micro géant « Appuie et parle »,
  // 2 boutons « Message » et « Photo », bouton rouge « Au secours », et « Plus ».
  const renderVoiceAssistantCore = (compactForDesktop = false) => (
    <div className="flex w-full min-w-0 flex-col items-stretch text-left">
      <div
        aria-live="polite"
        className="vigie-meta inline-flex self-start max-w-full items-center gap-2 rounded-full border px-4 py-1.5 font-semibold"
        style={{ backgroundColor: statusMap.bg, color: statusMap.fg, borderColor: statusMap.bd }}
      >
        <StatusIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="min-w-0">{statusMap.label}</span>
      </div>

      <div className="my-1 flex justify-center">
        {guardian.characterType === 'robot' ? (
          <VigieSphere
            state={sphereState}
            audioLevelRef={audioLevelRef}
            audioBarsRef={audioBarsRef}
            reducedMotion={reducedMotion || !prefs.animationsEnabled}
            sphereStyle={prefs.sphereStyle}
            sphereSize={prefs.sphereSize}
            guardian={guardian}
            onTapSphere={handleToggleVoiceConversation}
          />
        ) : (
          <GuideCharacter
            state={sphereState}
            guardian={guardian}
            audioLevelRef={audioLevelRef}
            audioBarsRef={audioBarsRef}
            reducedMotion={reducedMotion || !prefs.animationsEnabled}
            sphereSize={prefs.sphereSize}
            onTapGuide={handleToggleVoiceConversation}
          />
        )}
      </div>

      {/* Sous-titres en direct : une bulle par tour, sans texte répété */}
      {prefs.subtitlesEnabled && (voiceTurns.length > 0 || userSubtitle || vigieSubtitle) && (
        <div className="mb-3 max-h-48 w-full space-y-2 overflow-y-auto text-left">
          {voiceTurns.length > 0 ? (
            voiceTurns.map((turn) => (
              <div
                key={turn.id}
                className={
                  turn.role === 'user'
                    ? 'v-btn-primary vigie-meta ml-auto max-w-[90%] rounded-2xl px-4 py-2.5'
                    : 'v-card vigie-meta mr-auto max-w-[92%] rounded-2xl px-4 py-2.5'
                }
              >
                {turn.text}
              </div>
            ))
          ) : (
            <>
              {userSubtitle && (
                <div className="v-btn-primary vigie-meta ml-auto max-w-[90%] rounded-2xl px-4 py-2.5">
                  {userSubtitle}
                </div>
              )}
              {vigieSubtitle && (
                <div className="v-card vigie-meta mr-auto max-w-[92%] rounded-2xl px-4 py-2.5">
                  {vigieSubtitle}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div className="flex min-w-0 items-start justify-between gap-2">
        <h1 className={compactForDesktop ? 'vigie-title min-w-0 flex-1' : 'vigie-title min-w-0 flex-1'}>
          {t('home_question', lang)}
        </h1>
        {prefs.voiceReplyEnabled && (
          <button
            type="button"
            aria-label="Écouter la question"
            onClick={() => playPromptAudio('home_welcome', t('home_question', 'fr'), lang, effectiveTtsRate)}
            className="v-btn-subtle flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl cursor-pointer"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Erreur = une phrase simple + bouton « Réessayer » */}
      {sensitiveAlert && (
        <div
          role="alert"
          className="v-card mt-3 space-y-2 rounded-2xl border-2 p-4 text-left"
          style={{ borderColor: 'var(--v-danger)', color: 'var(--v-danger)' }}
        >
          <p className="vigie-body font-semibold">{sensitiveAlert}</p>
          <button
            type="button"
            onClick={() => setSensitiveAlert('')}
            className="v-btn-danger vigie-meta min-h-[48px] rounded-xl px-4 font-semibold cursor-pointer"
          >
            {t('btn_retry', lang)}
          </button>
        </div>
      )}

      {micNotice && (
        <div
          role="status"
          className="v-card mt-3 space-y-2 rounded-2xl border-2 p-4 text-left"
          style={{ borderColor: 'var(--v-caution)' }}
        >
          <p className="vigie-body">{micNotice}</p>
          <button
            type="button"
            onClick={() => {
              setMicNotice('');
              handleToggleVoiceConversation();
            }}
            className="v-btn-primary vigie-meta min-h-[48px] rounded-xl px-4 font-semibold cursor-pointer"
          >
            {t('btn_retry', lang)}
          </button>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3">
        {/* 1. Micro géant : « Appuie et parle » */}
        <ActionRowButton
          icon={
            isLiveActive || isFallbackRecording ? (
              <PhoneOff className="h-7 w-7" />
            ) : (
              <Mic className="h-7 w-7" />
            )
          }
          label={
            isLiveActive || isFallbackRecording
              ? t('btn_stop', lang)
              : t('btn_speak', lang)
          }
          audioId="btn_speak"
          audioFrText={t('btn_speak', 'fr')}
          lang={lang}
          ttsRate={effectiveTtsRate}
          voiceReplyEnabled={prefs.voiceReplyEnabled}
          vibrationEnabled={prefs.vibrationEnabled}
          variant={isLiveActive || isFallbackRecording ? 'danger' : 'primary'}
          size="xl"
          onClick={handleToggleVoiceConversation}
        />

        {/* Contrôles directs pendant la conversation : « J'ai fini » et « Interrompre » */}
        {isLiveActive && (
          <div className="grid w-full grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => liveSessionRef.current?.finishTurn()}
              disabled={sphereState !== 'listening'}
              className="v-btn-surface vigie-btn-text min-h-[52px] rounded-2xl px-4 font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              J&apos;ai fini
            </button>
            <button
              type="button"
              onClick={() => liveSessionRef.current?.interrupt()}
              disabled={sphereState !== 'speaking'}
              className="v-btn-subtle vigie-btn-text min-h-[52px] rounded-2xl px-4 font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Interrompre
            </button>
          </div>
        )}

        {/* 2. Deux boutons : « Message » et « Photo » (en colonne sur mobile et tablette 2 colonnes) */}
        <div className="grid w-full min-w-0 grid-cols-1 gap-3 lg:grid-cols-2">
          <ActionRowButton
            icon={<ClipboardPaste className="h-6 w-6" style={{ color: 'var(--v-primary)' }} />}
            label={t('btn_message', lang)}
            audioId="btn_message"
            audioFrText="Coller un message écrit"
            lang={lang}
            ttsRate={effectiveTtsRate}
            voiceReplyEnabled={prefs.voiceReplyEnabled}
            vibrationEnabled={prefs.vibrationEnabled}
            variant="surface"
            onClick={() => setPasteOpen(true)}
          />

          <ActionRowButton
            icon={<ImagePlus className="h-6 w-6" style={{ color: 'var(--v-primary)' }} />}
            label={t('btn_photo', lang)}
            audioId="btn_photo"
            audioFrText="Envoyer une photo"
            lang={lang}
            ttsRate={effectiveTtsRate}
            voiceReplyEnabled={prefs.voiceReplyEnabled}
            vibrationEnabled={prefs.vibrationEnabled}
            variant="surface"
            onClick={() => fileInputRef.current?.click()}
          />

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImageFile(f);
              e.target.value = '';
            }}
            className="hidden"
          />
        </div>

        {/* 3. Bouton rouge : « Au secours » */}
        <ActionRowButton
          icon={<AlertOctagon className="h-6 w-6" />}
          label={t('btn_help', lang)}
          audioId="btn_help"
          audioFrText="Au secours : j’ai déjà payé ou donné mon code"
          lang={lang}
          ttsRate={effectiveTtsRate}
          voiceReplyEnabled={prefs.voiceReplyEnabled}
          vibrationEnabled={prefs.vibrationEnabled}
          variant="danger"
          onClick={() => setEmergencyOpen(true)}
        />

        {/* 4. Tout le reste dans « Plus » */}
        {!compactForDesktop && (
          <ActionRowButton
            icon={<MoreHorizontal className="h-6 w-6" style={{ color: 'var(--v-primary)' }} />}
            label={t('btn_more', lang)}
            audioId="btn_more"
            audioFrText="Plus d’outils"
            lang={lang}
            ttsRate={effectiveTtsRate}
            voiceReplyEnabled={prefs.voiceReplyEnabled}
            vibrationEnabled={prefs.vibrationEnabled}
            variant="subtle"
            onClick={() => setMoreOpen(true)}
          />
        )}
      </div>
    </div>
  );

  const inlineVerdictProps = {
    verdict,
    trustedPerson,
    ttsRate: effectiveTtsRate,
    lang,
    suppressAutoVoice: liveModeUsedForVerdict,
    onClose: () => {
      setVerdict(null);
      if (!isLiveActive) setSphereState('idle');
    },
    onReportNumberLocally: (phone: string) => {
      setReportedNumbers(addReportedNumber(phone));
    },
    onReportToCommunity: async (v: DetectionVerdict) => {
      await submitCommunityReport(v);
      setCommunityReports(loadCommunityReports());
    },
    onAnswerMissingInfo: (answerText: string, confirmedDemand?: DemandeDetectee) => {
      if (!verdict) return;
      const nextConfirmed = confirmedDemand
        ? [...confirmedDemands, confirmedDemand]
        : confirmedDemands;
      setConfirmedDemands(nextConfirmed);
      const combined = `${verdict.prepared.originalText}\nRéponse : ${answerText}`;
      executeAnalysis({ text: combined, source: 'text' }, aiConsent === 'accepted', nextConfirmed, false);
    },
    onSpeechStateChange: (speaking: boolean, level: number) => {
      if (isLiveActive) return;
      audioLevelRef.current = level;
      if (speaking) setSphereState('speaking');
      else if (verdict) setSphereState(verdict.level);
      else setSphereState('idle');
    },
  };

  return (
    <div className="v-page flex min-h-[100dvh] w-full max-w-full flex-col overflow-x-clip">
      {/* Active Recovery Reminder Banner while app stays open */}
      {hasPendingRecovery && (
        <button
          type="button"
          onClick={() => setEmergencyOpen(true)}
          className={`no-print flex w-full items-center justify-center gap-2 px-4 py-2.5 text-base font-extrabold text-white cursor-pointer ${
            recoveryReminderPulse ? 'bg-orange-600' : 'bg-red-700'
          }`}
        >
          <AlertOctagon className="h-4 w-4 shrink-0" />
          <span>
            Récupération en cours : clique ici pour poursuivre tes démarches minutées
          </span>
        </button>
      )}

      {/* =====================================================================
          PC LAYOUT (>= 1024px) : Left Sidebar + Center Dashboard + Right Voice Panel
          ===================================================================== */}
      {viewportTier === 'desktop' ? (
        <div className="flex min-h-[100dvh] flex-1">
          {/* Left Sidebar */}
          <aside
            className={`no-print flex w-64 shrink-0 flex-col justify-between border-r p-4 ${
              isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="space-y-6">
              <div className="flex items-center gap-3 px-2">
                <img
                  src="./assets/logo/logo-icone.png"
                  alt="Vigie"
                  width={40}
                  height={40}
                  className="h-10 w-10 rounded-xl border border-slate-200 bg-white object-contain p-0.5"
                />
                <div>
                  <span className="block text-xl font-extrabold leading-none">Vigie</span>
                  <span className="vigie-meta text-slate-600">Assistant vocal</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handleGoBack}
                  className="vigie-meta flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-2 font-semibold text-[#0B192C] cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>{t('nav_back', lang)}</span>
                </button>
                <button
                  type="button"
                  onClick={handleGoHome}
                  className="vigie-meta flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-2 font-semibold text-[#0B192C] cursor-pointer"
                >
                  <Home className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
                  <span>{t('nav_home', lang)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => repeatLastAudio()}
                  className="vigie-meta flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-[#EFF3F8] px-2 font-semibold text-[#0B192C] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>{t('nav_repeat', lang)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectLanguage(lang === 'fr' ? 'wo' : 'fr')}
                  className="vigie-meta flex min-h-[44px] items-center justify-center rounded-xl border border-[#1D4ED8] bg-white px-2 font-bold text-[#1D4ED8] cursor-pointer"
                >
                  {lang === 'fr' ? 'FR / WO' : 'WO / FR'}
                </button>
              </div>

              <nav aria-label="Menu PC" className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setBottomTab('verify')}
                  className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3.5 text-base font-bold cursor-pointer ${
                    bottomTab === 'verify'
                      ? 'bg-blue-600 text-white'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <LayoutDashboard className="h-5 w-5" />
                  <span>Tableau de bord</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBottomTab('training')}
                  className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3.5 text-base font-bold cursor-pointer ${
                    bottomTab === 'training'
                      ? 'bg-blue-600 text-white'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <BookOpen className="h-5 w-5" />
                  <span>M’entraîner</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBottomTab('history')}
                  className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3.5 text-base font-bold cursor-pointer ${
                    bottomTab === 'history'
                      ? 'bg-blue-600 text-white'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <History className="h-5 w-5" />
                  <span>Bilan & Communauté</span>
                </button>
              </nav>

              <div className="space-y-1 border-t border-slate-200 pt-4 dark:border-slate-800">
                <p className="px-2 text-base font-extrabold  opacity-60">
                  Outils de protection
                </p>
                {citizenToolButtons.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTool(id)}
                    className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-base font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Icon className="h-4 w-4 text-blue-600" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setTopModal('trusted')}
                className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-base font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Users className="h-4 w-4 text-blue-600" />
                <span>Cercle familial</span>
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                className="v-btn-subtle flex min-h-[48px] w-full items-center gap-2.5 rounded-xl px-3 text-base font-bold cursor-pointer"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
                <span>Menu & Réglages</span>
              </button>
              <button
                type="button"
                onClick={() => setEmergencyOpen(true)}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-3 text-base font-extrabold text-white hover:bg-red-700 cursor-pointer"
              >
                <AlertOctagon className="h-4 w-4 shrink-0" />
                <span>Urgence : déjà victime</span>
              </button>
            </div>
          </aside>

          {/* Center Dashboard / View */}
          <main className="min-w-0 flex-1 overflow-y-auto p-6">
            {bottomTab === 'verify' && (
              <DesktopDashboard
                isDark={isDark}
                realHistory={history}
                communityReports={communityReports}
                demoEnabled={demoEnabled}
                onToggleDemo={() => {
                  const next = !demoEnabled;
                  setDemoEnabled(next);
                  saveDemoEnabled(next);
                }}
                selectedVerdict={verdict}
                onSelectVerdict={(v) => {
                  setLiveModeUsedForVerdict(true);
                  setVerdict(v);
                  setSphereState(v.level);
                }}
                onDropFile={handleDesktopDropFile}
                onPasteAnalyze={(txt) =>
                  triggerAnalysisWithConsentCheck({ text: txt, source: 'text' })
                }
              />
            )}

            {bottomTab === 'training' && (
              <TrainingView
                isDark={isDark}
                ttsRate={effectiveTtsRate}
                trainingStats={trainingStats}
                trainingMistakes={trainingMistakes}
                onRecordTraining={(isCorrect, topic) => {
                  const next = {
                    answered: trainingStats.answered + 1,
                    correct: trainingStats.correct + (isCorrect ? 1 : 0),
                  };
                  setTrainingStats(next);
                  saveTrainingStats(next);
                  if (!isCorrect && topic) {
                    setTrainingMistakes(recordTrainingMistake(topic));
                  }
                }}
              />
            )}

            {bottomTab === 'history' && (
              <HistoryView
                isDark={isDark}
                history={history}
                trainingMistakes={trainingMistakes}
                communityReports={communityReports}
                onUpdateCommunityReports={setCommunityReports}
                onClearHistory={() => setHistory(clearHistory())}
                onSelectHistory={(entry) => {
                  setLiveModeUsedForVerdict(true);
                  setVerdict(entry.verdict);
                  setSphereState(entry.verdict.level);
                }}
              />
            )}
          </main>

          {/* Right Dedicated Voice Assistant & Verdict Inspector Panel */}
          <section
            aria-label="Assistant vocal en direct"
            className={`no-print flex w-[390px] shrink-0 flex-col gap-5 overflow-y-auto border-l p-5 ${
              isDark ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-white'
            }`}
          >
            {renderVoiceAssistantCore(true)}

            {verdict && verdict.level !== 'danger' && (
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <VerdictModal {...inlineVerdictProps} inlinePanel />
              </div>
            )}
          </section>
        </div>
      ) : (
        /* =====================================================================
           MOBILE (< 600px) & TABLET (600..1023px 2-Column) LAYOUTS
           ===================================================================== */
        <>
          <header
            className="safe-top sticky top-0 z-30 border-b px-3 py-2"
            style={{ backgroundColor: 'var(--v-card)', borderColor: 'var(--v-border)' }}
          >
            <div className="mx-auto flex w-full max-w-5xl min-w-0 items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                {!isOnHomeScreen ? (
                  <>
                    <button
                      type="button"
                      onClick={handleGoBack}
                      aria-label={t('nav_back', lang)}
                      className="v-btn-subtle flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl px-2 font-semibold cursor-pointer"
                    >
                      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                      <span className="hidden sm:inline vigie-meta">{t('nav_back', lang)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleGoHome}
                      aria-label={t('nav_home', lang)}
                      className="v-btn-subtle flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl px-2 font-semibold cursor-pointer"
                    >
                      <Home className="h-5 w-5" aria-hidden="true" style={{ color: 'var(--v-primary)' }} />
                      <span className="hidden sm:inline vigie-meta">{t('nav_home', lang)}</span>
                    </button>
                  </>
                ) : (
                  <span className="vigie-title truncate px-1">{guardian.name || 'Vigie'}</span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {!isOnline && (
                  <span
                    aria-label="Hors ligne"
                    className="flex min-h-[48px] min-w-[40px] items-center justify-center rounded-xl"
                    style={{ color: 'var(--v-caution)' }}
                  >
                    <WifiOff className="h-5 w-5" aria-hidden="true" />
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => repeatLastAudio()}
                  aria-label={t('nav_repeat', lang)}
                  className="v-btn-subtle flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl px-2 font-semibold cursor-pointer"
                >
                  <RotateCcw className="h-5 w-5" aria-hidden="true" />
                  <span className="hidden sm:inline vigie-meta">{t('nav_repeat', lang)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectLanguage(lang === 'fr' ? 'wo' : 'fr')}
                  aria-label="Changer la langue Français ou Wolof"
                  className="v-btn-surface flex min-h-[48px] items-center rounded-xl px-2.5 font-bold cursor-pointer vigie-meta"
                  style={{ borderColor: 'var(--v-primary)', color: 'var(--v-primary)' }}
                >
                  {lang === 'fr' ? 'FR/WO' : 'WO/FR'}
                </button>

                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  aria-label="Ouvrir le menu"
                  title="Ouvrir le menu"
                  className="v-btn-primary flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl cursor-pointer"
                >
                  <Menu className="h-6 w-6" aria-hidden="true" />
                </button>
              </div>
            </div>

            {lang === 'wo' && hasMissingWolofTranslations() && (
              <div
                className="v-card-alt mx-auto mt-2 max-w-5xl rounded-xl border px-3 py-2 text-left"
                style={{ borderColor: 'var(--v-caution)' }}
              >
                <p className="vigie-meta">
                  Wolof : bientôt disponible (textes et audios en attente — le français est affiché provisoirement).
                </p>
              </div>
            )}
          </header>

          <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-10 pt-4">
            {bottomTab === 'verify' &&
              (viewportTier === 'tablet' ? (
                /* TABLET (600–1023px): Two columns — Conversation left, Verdict & Proofs right */
                <div className="grid flex-1 grid-cols-2 items-start gap-6">
                  <div>{renderVoiceAssistantCore(false)}</div>
                  <div className="sticky top-4">
                    {verdict && verdict.level !== 'danger' ? (
                      <VerdictModal {...inlineVerdictProps} inlinePanel />
                    ) : (
                      <div
                        className={`rounded-3xl border p-6 text-left ${
                          isDark
                            ? 'border-slate-800 bg-slate-900 text-slate-200'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <h2 className="text-lg font-extrabold">Verdict et preuves</h2>
                        <p className="mt-2 text-base opacity-80">
                          Parle à Vigie, colle un message ou envoie une capture à gauche : le
                          verdict détaillé, les extraits surlignés et les actions s’afficheront ici.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* MOBILE (< 600px): Single thumb-friendly column */
                renderVoiceAssistantCore(false)
              ))}

            {bottomTab === 'training' && (
              <TrainingView
                isDark={isDark}
                ttsRate={effectiveTtsRate}
                trainingStats={trainingStats}
                trainingMistakes={trainingMistakes}
                onRecordTraining={(isCorrect, topic) => {
                  const next = {
                    answered: trainingStats.answered + 1,
                    correct: trainingStats.correct + (isCorrect ? 1 : 0),
                  };
                  setTrainingStats(next);
                  saveTrainingStats(next);
                  if (!isCorrect && topic) {
                    setTrainingMistakes(recordTrainingMistake(topic));
                  }
                }}
              />
            )}

            {bottomTab === 'history' && (
              <HistoryView
                isDark={isDark}
                history={history}
                trainingMistakes={trainingMistakes}
                communityReports={communityReports}
                onUpdateCommunityReports={setCommunityReports}
                onClearHistory={() => setHistory(clearHistory())}
                onSelectHistory={(entry) => {
                  setLiveModeUsedForVerdict(false);
                  setVerdict(entry.verdict);
                  setSphereState(entry.verdict.level);
                }}
              />
            )}
          </main>
        </>
      )}

      {/* Tiroir « Plus d’outils » : regroupe tout le reste pour garder l'accueil simple */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B192C]/60 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('more_title', lang)}
        >
          <div className="v-page max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-5 text-left shadow-2xl sm:rounded-3xl" style={{ border: '1px solid var(--v-border)' }}>
            <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--v-border)' }}>
              <h2 className="vigie-title">{t('more_title', lang)}</h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label={t('btn_close', lang)}
                className="v-btn-subtle flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl cursor-pointer"
              >
                <X className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              <ActionRowButton
                icon={<PhoneIncoming className="h-6 w-6" style={{ color: 'var(--v-primary)' }} />}
                label={t('more_call', lang)}
                lang={lang}
                ttsRate={effectiveTtsRate}
                voiceReplyEnabled={prefs.voiceReplyEnabled}
                vibrationEnabled={prefs.vibrationEnabled}
                onClick={() => {
                  setMoreOpen(false);
                  setCallModeOpen(true);
                }}
              />
              <ActionRowButton
                icon={<BookOpen className="h-6 w-6" style={{ color: 'var(--v-primary)' }} />}
                label={t('more_training', lang)}
                lang={lang}
                ttsRate={effectiveTtsRate}
                voiceReplyEnabled={prefs.voiceReplyEnabled}
                vibrationEnabled={prefs.vibrationEnabled}
                onClick={() => {
                  setMoreOpen(false);
                  setBottomTab('training');
                }}
              />
              <ActionRowButton
                icon={<History className="h-6 w-6" style={{ color: 'var(--v-primary)' }} />}
                label={t('more_history', lang)}
                lang={lang}
                ttsRate={effectiveTtsRate}
                voiceReplyEnabled={prefs.voiceReplyEnabled}
                vibrationEnabled={prefs.vibrationEnabled}
                onClick={() => {
                  setMoreOpen(false);
                  setBottomTab('history');
                }}
              />
              <ActionRowButton
                icon={<Users className="h-6 w-6" style={{ color: 'var(--v-primary)' }} />}
                label={t('more_family', lang)}
                lang={lang}
                ttsRate={effectiveTtsRate}
                voiceReplyEnabled={prefs.voiceReplyEnabled}
                vibrationEnabled={prefs.vibrationEnabled}
                onClick={() => {
                  setMoreOpen(false);
                  setTopModal('trusted');
                }}
              />
              {citizenToolButtons.map(({ id, label, Icon }) => (
                <ActionRowButton
                  key={id}
                  icon={<Icon className="h-6 w-6" style={{ color: 'var(--v-primary)' }} />}
                  label={label}
                  lang={lang}
                  ttsRate={effectiveTtsRate}
                  voiceReplyEnabled={prefs.voiceReplyEnabled}
                  vibrationEnabled={prefs.vibrationEnabled}
                  onClick={() => {
                    setMoreOpen(false);
                    setActiveTool(id);
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Paste / Keyboard Modal */}
      {pasteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Coller un message"
        >
          <div
            className={`w-full max-w-lg rounded-t-3xl border p-6 shadow-2xl sm:rounded-3xl ${
              isDark
                ? 'border-slate-700 bg-slate-900 text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold">Colle ou écris le message</h2>
              <button
                type="button"
                onClick={() => setPasteOpen(false)}
                aria-label="Fermer"
                className={`flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl cursor-pointer ${
                  isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
                }`}
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <textarea
              rows={5}
              value={draftText}
              onChange={(e) => {
                const val = e.target.value;
                setDraftText(val);
                if (containsSensitiveDictation(val)) {
                  setSensitiveAlert(FR_STRINGS.sensitiveWarning);
                } else {
                  setSensitiveAlert('');
                }
              }}
              placeholder="Colle ici le SMS, message WhatsApp, lien ou numéro à vérifier…"
              className={`mt-4 w-full rounded-2xl border p-4 text-base ${
                isDark
                  ? 'border-slate-700 bg-slate-800 text-white placeholder:text-slate-400'
                  : 'border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400'
              }`}
            />

            {sensitiveAlert && (
              <p className="mt-2 text-base font-bold text-red-600">{sensitiveAlert}</p>
            )}

            <button
              type="button"
              disabled={!draftText.trim() || !!sensitiveAlert}
              onClick={() =>
                triggerAnalysisWithConsentCheck({ text: draftText.trim(), source: 'text' })
              }
              className="mt-4 flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 text-lg font-bold text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
            >
              <Send className="h-5 w-5" />
              <span>Vérifier maintenant</span>
            </button>
          </div>
        </div>
      )}

      {/* First-Analysis AI Consent Modal (voices & messages notice for Google Free Tier) */}
      {consentOpen && pendingAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={FR_STRINGS.consent.title}
        >
          <div
            className={`w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-4 ${
              isDark
                ? 'border-slate-700 bg-slate-900 text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <h2 className="text-xl font-extrabold">{FR_STRINGS.consent.title}</h2>
            <p className="text-base leading-relaxed opacity-90">
              Ta voix, ton message ou ta capture (sans tes codes secrets ni tes numéros) sont
              envoyés à l’offre gratuite de Google Gemini, qui peut les utiliser pour améliorer ses
              produits.
            </p>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  saveAIConsent('accepted');
                  setAiConsent('accepted');
                  setConsentOpen(false);
                  const act = pendingAction;
                  setPendingAction(null);
                  if (act.text === '__START_LIVE__') {
                    setTimeout(() => handleToggleVoiceConversation(), 50);
                  } else {
                    executeAnalysis(act, true, [], false);
                  }
                }}
                className="min-h-[56px] w-full rounded-2xl bg-blue-600 px-5 text-base font-bold text-white hover:bg-blue-700 cursor-pointer"
              >
                {FR_STRINGS.consent.accept}
              </button>
              <button
                type="button"
                onClick={() => {
                  saveAIConsent('declined');
                  setAiConsent('declined');
                  setConsentOpen(false);
                  const act = pendingAction;
                  setPendingAction(null);
                  if (act.text === '__START_LIVE__') {
                    startFallbackVoiceTurn('Mode local choisi : dictée et règles locales.');
                  } else {
                    executeAnalysis(act, false, [], false);
                  }
                }}
                className={`min-h-[56px] w-full rounded-2xl border px-5 text-base font-bold cursor-pointer ${
                  isDark
                    ? 'border-slate-700 bg-slate-800 text-white'
                    : 'border-slate-300 bg-slate-100 text-slate-900'
                }`}
              >
                {FR_STRINGS.consent.decline}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Onboarding : choix FR / WO + démonstration guidée 20s */}
      <OnboardingModal
        isOpen={onboardingOpen || !langChosen}
        initialLangChosen={langChosen}
        lang={lang}
        onSelectLang={handleSelectLanguage}
        onComplete={() => {
          saveOnboardingDone();
          setOnboardingOpen(false);
        }}
        ttsRate={effectiveTtsRate}
      />

      {/* Full-Screen Modal Verdict: always shown on Mobile, and shown on Tablet/PC whenever level === 'danger' */}
      {verdict && (viewportTier === 'mobile' || verdict.level === 'danger') && (
        <VerdictModal {...inlineVerdictProps} inlinePanel={false} />
      )}

      <CallModeModal
        isOpen={callModeOpen}
        onClose={() => setCallModeOpen(false)}
        ttsRate={effectiveTtsRate}
        isDark={isDark}
      />

      <EmergencyModal
        isOpen={emergencyOpen}
        onClose={() => setEmergencyOpen(false)}
        isDark={isDark}
        onRecoveryStatusChange={setHasPendingRecovery}
      />

      <CitizenToolsModal
        activeTool={activeTool}
        onClose={() => setActiveTool(null)}
        isDark={isDark}
        ttsRate={effectiveTtsRate}
        trustedPerson={trustedPerson}
        onSaveTrustedPerson={(p) => {
          saveTrustedPerson(p);
          setTrustedPerson(p);
        }}
        checkupScore={checkupScore}
        onSaveCheckupScore={(sc) => {
          saveCheckupScore(sc);
          setCheckupScore(sc);
        }}
        onAnalyzeTextOrQr={(text, source) =>
          triggerAnalysisWithConsentCheck({ text, source })
        }
        onAnalyzeSellerOrJobImage={(base64, mimeType, kind) =>
          triggerAnalysisWithConsentCheck({
            text:
              kind === 'emploi'
                ? 'Vérifie cette offre d’emploi reçue (frais demandés, salaire irréaliste, absence d’entretien).'
                : 'Vérifie cette annonce ou ce profil de vendeur en ligne (demande d’acompte, prix trop bas, incohérences).',
            imageBase64: base64,
            imageMimeType: mimeType,
            source: 'image',
          })
        }
      />

      <BurgerMenu
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        prefs={prefs}
        resolvedTheme={resolvedTheme}
        onChangePrefs={handleChangePrefs}
        guardian={guardian}
        onChangeGuardian={(next) => {
          setGuardian(next);
          saveGuardianConfig(next);
        }}
        elderMode={elderMode}
        onToggleElderMode={() => {
          const next = !elderMode;
          setElderMode(next);
          saveElderMode(next);
        }}
        lang={lang}
        onSelectLang={handleSelectLanguage}
        liveVoice={liveVoice}
        onChangeLiveVoice={(v) => {
          setLiveVoice(v);
          saveLiveVoice(v);
        }}
        ttsRate={ttsRate}
        onChangeTtsRate={(rate) => {
          setTtsRate(rate);
          saveTtsRate(rate);
        }}
        trustedPerson={trustedPerson}
        onSaveTrustedPerson={(p) => {
          saveTrustedPerson(p);
          setTrustedPerson(p);
        }}
        history={history}
        onOpenHistory={() => setBottomTab('history')}
        onReplayTutorial={() => setOnboardingOpen(true)}
        onDeleteAllData={() => {
          deleteAllLocalData();
          setPrefs(DEFAULT_PREFERENCES);
          savePreferences(DEFAULT_PREFERENCES);
          setGuardian(DEFAULT_GUARDIAN);
          saveGuardianConfig(DEFAULT_GUARDIAN);
          setHistory([]);
          setReportedNumbers([]);
          setTrustedPerson({ name: '', phone: '', familySecretWord: '', circleOptIn: false });
          setTrainingStats({ answered: 0, correct: 0 });
          setTrainingMistakes([]);
          setCheckupScore(null);
          setVerdict(null);
        }}
      />

      <TopModals
        activeModal={topModal}
        onClose={() => setTopModal(null)}
        isDark={isDark}
        trustedPerson={trustedPerson}
        onSaveTrustedPerson={(p) => {
          saveTrustedPerson(p);
          setTrustedPerson(p);
        }}
        theme={theme}
        onToggleTheme={() => {
          const next = theme === 'light' ? 'dark' : 'light';
          setTheme(next);
          saveTheme(next);
        }}
        ttsRate={ttsRate}
        onChangeTtsRate={(rate) => {
          setTtsRate(rate);
          saveTtsRate(rate);
        }}
        liveVoice={liveVoice}
        onChangeLiveVoice={(v) => {
          setLiveVoice(v);
          saveLiveVoice(v);
        }}
        elderMode={elderMode}
        onToggleElderMode={() => {
          const next = !elderMode;
          setElderMode(next);
          saveElderMode(next);
        }}
        aiConsent={aiConsent}
        onChangeAiConsent={(status) => {
          setAiConsent(status);
          saveAIConsent(status);
        }}
        reportedCount={reportedNumbers.length}
        serverStatus={serverStatus}
        onRefreshServerStatus={refreshServerStatus}
        onDeleteAllData={() => {
          deleteAllLocalData();
          setHistory([]);
          setReportedNumbers([]);
          setTrustedPerson({ name: '', phone: '', familySecretWord: '', circleOptIn: false });
          setTrainingStats({ answered: 0, correct: 0 });
          setTrainingMistakes([]);
          setCheckupScore(null);
          setVerdict(null);
        }}
      />

      {isVoiceDebug && (
        <aside
          aria-label="Diagnostic vocal"
          className="fixed bottom-3 left-3 right-3 z-50 mx-auto max-w-lg rounded-2xl border bg-[#0b192c]/95 p-3 font-mono text-xs text-white shadow-2xl"
          style={{ borderColor: '#38bdf8' }}
        >
          <div className="mb-1.5 flex items-center justify-between font-bold text-sky-300">
            <span>DIAGNOSTIC VOIX (?debug=voix)</span>
            <span>Niveau: {voiceDiag.audioLevel}%</span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            <div>Micro : <span className="text-emerald-300">{voiceDiag.micStatus}</span></div>
            <div>Connexion : <span className="text-amber-300">{voiceDiag.connectionStatus}</span></div>
            <div>Fournisseur : <span className="text-cyan-300">{voiceDiag.provider}</span></div>
            <div>Modèle : <span className="text-sky-200">{voiceDiag.model}</span></div>
            <div>Voix : <span className="text-sky-200">{voiceDiag.voice}</span></div>
            <div className="truncate">
              Dernier événement : <span className="text-white">{voiceDiag.lastEvent}</span>
            </div>
            <div className="col-span-2 truncate">
              Raison bascule :{' '}
              <span className="text-amber-200">{voiceDiag.fallbackReason || 'aucune'}</span>
            </div>
            <div className="col-span-2 truncate">
              Dernière erreur :{' '}
              <span className={voiceDiag.lastError ? 'text-rose-400' : 'text-slate-400'}>
                {voiceDiag.lastError || 'aucune'}
              </span>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
