import {
  Briefcase,
  CheckCircle2,
  FileAudio,
  KeyRound,
  QrCode,
  Shield,
  ShieldAlert,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { SCAM_FACT_SHEETS } from '../data/scamFactSheets';
import { speakText, stopSpeaking } from '../services/voiceService';
import type { TrustedPerson } from '../types/vigie';

export type CitizenToolId =
  | null
  | 'qr'
  | 'voice_note'
  | 'seller_job'
  | 'checkup'
  | 'family_guide'
  | 'fact_sheets';

interface CitizenToolsModalProps {
  activeTool: CitizenToolId;
  onClose: () => void;
  isDark: boolean;
  ttsRate: number;
  trustedPerson: TrustedPerson;
  onSaveTrustedPerson: (p: TrustedPerson) => void;
  checkupScore: number | null;
  onSaveCheckupScore: (score: number) => void;
  onAnalyzeTextOrQr: (text: string, source: 'qr' | 'voice_note') => void;
  onAnalyzeSellerOrJobImage: (base64: string, mimeType: string, kind: 'vendeur' | 'emploi') => void;
}

const PHONE_CHECKUP_QUESTIONS = [
  {
    q: 'Ton téléphone a-t-il un verrouillage d’écran actif (code, empreinte ou visage) ?',
    fix: 'Active un code de verrouillage dans les Paramètres de sécurité du téléphone.',
  },
  {
    q: 'Ton code secret Wave ou Orange Money est-il différent de ton année de naissance et de 1234 ?',
    fix: 'Change ton code PIN pour 4 chiffres impossibles à deviner par un inconnu.',
  },
  {
    q: 'La vérification en deux étapes (code PIN) est-elle activée sur ton WhatsApp ?',
    fix: 'Dans WhatsApp : Paramètres → Compte → Vérification en deux étapes → Activer.',
  },
  {
    q: 'Refuses-tu toujours d’installer des applications (.apk) reçues par lien ou WhatsApp ?',
    fix: 'N’installe des applications que depuis le Play Store ou l’App Store officiel.',
  },
  {
    q: 'Vérifies-tu toujours ton vrai solde (#144# ou appli Wave) avant de renvoyer un « dépôt par erreur » ?',
    fix: 'Ne te fie jamais à un SMS seul : ouvre toujours l’application officielle.',
  },
  {
    q: 'As-tu défini un mot secret avec ta famille en cas d’appel urgent demandant de l’argent ?',
    fix: 'Choisis un mot secret familial dans l’outil « Un proche demande de l’argent ».',
  },
  {
    q: 'Ta carte SIM a-t-elle un code PIN personnalisé (pas 0000) contre le vol ou échange de SIM ?',
    fix: 'Modifie le code PIN SIM dans Paramètres → Sécurité → Verrouillage carte SIM.',
  },
  {
    q: 'Les mises à jour automatiques de ton téléphone et de tes applications sont-elles activées ?',
    fix: 'Active les mises à jour automatiques sur le Play Store / App Store en Wi-Fi.',
  },
];

async function decodeAudioFileToWav16kBase64(file: File): Promise<string> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const arr = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr.slice(0));
    const targetRate = 16000;
    const frames = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineAudioContext(1, frames, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    const samples = rendered.getChannelData(0);

    const wav = new ArrayBuffer(44 + samples.length * 2);
    const v = new DataView(wav);
    const w = (off: number, s: string) => {
      for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
    };
    w(0, 'RIFF');
    v.setUint32(4, 36 + samples.length * 2, true);
    w(8, 'WAVE');
    w(12, 'fmt ');
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, targetRate, true);
    v.setUint32(28, targetRate * 2, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    w(36, 'data');
    v.setUint32(40, samples.length * 2, true);
    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      v.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }

    const blob = new Blob([wav], { type: 'audio/wav' });
    return await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onloadend = () => resolve(typeof r.result === 'string' ? r.result : '');
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  } finally {
    ctx.close().catch(() => {});
  }
}

export function CitizenToolsModal({
  activeTool,
  onClose,
  isDark,
  ttsRate,
  trustedPerson,
  onSaveTrustedPerson,
  checkupScore,
  onSaveCheckupScore,
  onAnalyzeTextOrQr,
  onAnalyzeSellerOrJobImage,
}: CitizenToolsModalProps) {
  const [qrStatus, setQrStatus] = useState('');
  const [voiceNoteStatus, setVoiceNoteStatus] = useState('');
  const [voiceNoteBusy, setVoiceNoteBusy] = useState(false);
  const [sellerKind, setSellerKind] = useState<'vendeur' | 'emploi'>('vendeur');
  const [checkupAnswers, setCheckupAnswers] = useState<Record<number, boolean>>({});
  const [checkupDone, setCheckupDone] = useState(false);
  const [secretWordInput, setSecretWordInput] = useState(trustedPerson.familySecretWord || '');
  const [secretSaved, setSecretSaved] = useState(false);
  const [playingSheetId, setPlayingSheetId] = useState<string | null>(null);

  const qrInputRef = useRef<HTMLInputElement | null>(null);
  const voiceInputRef = useRef<HTMLInputElement | null>(null);
  const sellerInputRef = useRef<HTMLInputElement | null>(null);

  if (!activeTool) return null;

  const cardBg = isDark
    ? 'border-slate-700 bg-slate-900 text-slate-100'
    : 'border-slate-200 bg-white text-slate-900';

  const subBg = isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-50';

  const handleQrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrStatus('Lecture du QR code sans ouvrir le lien…');

    try {
      // 1. Native BarcodeDetector when available (Chrome Android / Desktop / Edge)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const Detector = (window as any).BarcodeDetector;
      if (Detector) {
        const bitmap = await createImageBitmap(file);
        const detector = new Detector({ formats: ['qr_code'] });
        const codes = await detector.detect(bitmap);
        if (codes?.length && codes[0].rawValue) {
          const val = String(codes[0].rawValue);
          onClose();
          onAnalyzeTextOrQr(`Contenu du QR code détecté (non ouvert) : ${val}`, 'qr');
          return;
        }
      }

      // 2. Fallback: send QR image to Vigie Vision analyzer without opening any URL
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = typeof reader.result === 'string' ? reader.result : '';
        if (base64) {
          onClose();
          onAnalyzeSellerOrJobImage(base64, file.type || 'image/png', 'vendeur');
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setQrStatus('Impossible de lire cette image QR. Essaie une photo plus nette.');
    } finally {
      e.target.value = '';
    }
  };

  const handleVoiceNoteFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setVoiceNoteStatus('Fichier audio trop lourd (maximum 6 Mo).');
      return;
    }

    setVoiceNoteBusy(true);
    setVoiceNoteStatus('Transcription et analyse de ce qui est demandé dans la note vocale…');
    try {
      const wavBase64 = await decodeAudioFileToWav16kBase64(file);
      const resp = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64: wavBase64, mimeType: 'audio/wav' }),
      });
      if (!resp.ok) {
        setVoiceNoteStatus('Impossible de transcrire la note vocale pour le moment.');
        setVoiceNoteBusy(false);
        return;
      }
      const data = (await resp.json()) as { text?: string };
      const text = (data.text || '').trim();
      if (!text) {
        setVoiceNoteStatus('Aucune parole distincte détectée dans ce fichier audio.');
        setVoiceNoteBusy(false);
        return;
      }
      setVoiceNoteBusy(false);
      onClose();
      onAnalyzeTextOrQr(`Note vocale reçue : ${text}`, 'voice_note');
    } catch {
      setVoiceNoteBusy(false);
      setVoiceNoteStatus('Format audio non pris en charge par ce navigateur.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSellerJobImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = typeof reader.result === 'string' ? reader.result : '';
      if (base64) {
        onClose();
        onAnalyzeSellerOrJobImage(base64, file.type || 'image/jpeg', sellerKind);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const titles: Record<Exclude<CitizenToolId, null>, string> = {
    qr: 'Vérifier un QR code avant ouverture',
    voice_note: 'Analyser une note vocale reçue',
    seller_job: 'Vérifier un vendeur ou une offre d’emploi',
    checkup: 'Mon téléphone est-il protégé ?',
    family_guide: 'Un proche demande de l’argent',
    fact_sheets: 'Fiches des arnaques du moment (hors ligne)',
  };

  const computedCheckupScore = PHONE_CHECKUP_QUESTIONS.reduce(
    (acc, _, idx) => acc + (checkupAnswers[idx] ? 1 : 0),
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={titles[activeTool]}
    >
      <div
        className={`max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border p-6 shadow-2xl sm:rounded-3xl ${cardBg}`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-700">
          <h2 className="text-xl font-extrabold">{titles[activeTool]}</h2>
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onClose();
            }}
            aria-label="Fermer"
            className={`flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl cursor-pointer ${
              isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
            }`}
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* 1. QR CODE */}
        {activeTool === 'qr' && (
          <div className="mt-5 space-y-4">
            <p className="text-base leading-relaxed">
              Prends en photo ou importe l’image du QR code. Vigie extrait et contrôle l’adresse{' '}
              <strong>sans jamais l’ouvrir</strong>.
            </p>
            <button
              type="button"
              onClick={() => qrInputRef.current?.click()}
              className="flex min-h-[60px] w-full items-center justify-center gap-3 rounded-2xl bg-blue-600 px-6 text-lg font-bold text-white hover:bg-blue-700 cursor-pointer"
            >
              <QrCode className="h-6 w-6" />
              <span>Photographier ou choisir un QR code</span>
            </button>
            <input
              ref={qrInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleQrImage}
              className="hidden"
            />
            {qrStatus && <p className="text-base font-semibold text-blue-600">{qrStatus}</p>}
          </div>
        )}

        {/* 2. VOICE NOTE */}
        {activeTool === 'voice_note' && (
          <div className="mt-5 space-y-4">
            <div className={`rounded-2xl border p-4 text-base ${subBg}`}>
              <strong>Honnêteté technique :</strong> Vigie transcrit la note vocale et vérifie si ce
              qui est demandé ressemble à une arnaque. Aucune application ne peut certifier à
              l’oreille si une voix est clonée par IA : rappelle toujours ton proche sur son numéro
              habituel.
            </div>
            <button
              type="button"
              disabled={voiceNoteBusy}
              onClick={() => voiceInputRef.current?.click()}
              className="flex min-h-[60px] w-full items-center justify-center gap-3 rounded-2xl bg-blue-600 px-6 text-lg font-bold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <FileAudio className="h-6 w-6" />
              <span>{voiceNoteBusy ? 'Analyse audio en cours…' : 'Importer une note vocale'}</span>
            </button>
            <input
              ref={voiceInputRef}
              type="file"
              accept="audio/*,.ogg,.opus,.m4a,.mp3,.wav"
              onChange={handleVoiceNoteFile}
              className="hidden"
            />
            {voiceNoteStatus && (
              <p className="text-base font-semibold text-blue-600">{voiceNoteStatus}</p>
            )}
          </div>
        )}

        {/* 3. SELLER / JOB VERIFIER */}
        {activeTool === 'seller_job' && (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSellerKind('vendeur')}
                className={`min-h-[52px] rounded-xl font-bold cursor-pointer ${
                  sellerKind === 'vendeur'
                    ? 'bg-blue-600 text-white'
                    : `border ${subBg}`
                }`}
              >
                Vendeur en ligne
              </button>
              <button
                type="button"
                onClick={() => setSellerKind('emploi')}
                className={`min-h-[52px] rounded-xl font-bold cursor-pointer ${
                  sellerKind === 'emploi'
                    ? 'bg-blue-600 text-white'
                    : `border ${subBg}`
                }`}
              >
                Offre d’emploi
              </button>
            </div>
            <p className="text-base">
              Envoie la capture de l’annonce, du profil ou de la discussion. Vigie cherche les
              demandes d’acompte, frais de dossier, prix irréalistes et incohérences.
            </p>
            <button
              type="button"
              onClick={() => sellerInputRef.current?.click()}
              className="flex min-h-[60px] w-full items-center justify-center gap-3 rounded-2xl bg-blue-600 px-6 text-lg font-bold text-white hover:bg-blue-700 cursor-pointer"
            >
              <Briefcase className="h-6 w-6" />
              <span>Choisir la capture à vérifier</span>
            </button>
            <input
              ref={sellerInputRef}
              type="file"
              accept="image/*"
              onChange={handleSellerJobImage}
              className="hidden"
            />
          </div>
        )}

        {/* 4. 8-QUESTION PHONE SECURITY CHECKUP */}
        {activeTool === 'checkup' && (
          <div className="mt-5 space-y-4">
            {checkupScore !== null && !checkupDone && (
              <p className="text-base font-bold text-blue-600">
                Dernier score enregistré : {checkupScore} / 8
              </p>
            )}

            <div className="space-y-3">
              {PHONE_CHECKUP_QUESTIONS.map((item, idx) => {
                const yes = Boolean(checkupAnswers[idx]);
                return (
                  <div key={idx} className={`rounded-2xl border p-4 ${subBg}`}>
                    <p className="text-base font-bold">
                      {idx + 1}. {item.q}
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCheckupAnswers((p) => ({ ...p, [idx]: true }))
                        }
                        className={`min-h-[46px] flex-1 rounded-xl font-bold cursor-pointer ${
                          yes
                            ? 'bg-green-600 text-white'
                            : 'border border-slate-300 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        Oui
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCheckupAnswers((p) => ({ ...p, [idx]: false }))
                        }
                        className={`min-h-[46px] flex-1 rounded-xl font-bold cursor-pointer ${
                          checkupAnswers[idx] === false
                            ? 'bg-orange-600 text-white'
                            : 'border border-slate-300 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        Non
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setCheckupDone(true);
                onSaveCheckupScore(computedCheckupScore);
              }}
              className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 text-lg font-bold text-white cursor-pointer"
            >
              <Shield className="h-5 w-5" />
              <span>Calculer mon niveau de protection</span>
            </button>

            {checkupDone && (
              <div className="rounded-2xl border-2 border-blue-500 bg-blue-50 p-5 text-slate-900 dark:bg-blue-950/40 dark:text-white space-y-3">
                <p className="text-xl font-extrabold">
                  Score : {computedCheckupScore} / 8
                </p>
                {computedCheckupScore === 8 ? (
                  <p className="flex items-center gap-2 text-base font-bold text-green-700 dark:text-green-300">
                    <CheckCircle2 className="h-5 w-5" />
                    Excellent ! Tes réglages essentiels sont tous activés.
                  </p>
                ) : (
                  <div className="space-y-2 text-base">
                    <p className="font-bold">Actions prioritaires à faire aujourd’hui :</p>
                    {PHONE_CHECKUP_QUESTIONS.map((item, idx) =>
                      !checkupAnswers[idx] ? (
                        <p key={idx} className="flex items-start gap-2">
                          <ShieldAlert className="mt-1 h-4 w-4 shrink-0 text-orange-600" />
                          <span>{item.fix}</span>
                        </p>
                      ) : null
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 5. FAMILY SECRET WORD & GUIDE */}
        {activeTool === 'family_guide' && (
          <div className="mt-5 space-y-4 text-base">
            <div className={`rounded-2xl border p-4 space-y-2 ${subBg}`}>
              <h3 className="text-lg font-extrabold">Les 3 réflexes quand un proche demande de l’argent</h3>
              <p>1. Même si la voix semble être la sienne, raccroche poliment.</p>
              <p>2. Rappelle-le toi-même sur son <strong>numéro habituel</strong> enregistré dans ton répertoire.</p>
              <p>3. Demande-lui votre <strong>mot secret familial</strong> avant tout transfert Wave ou Orange Money.</p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveTrustedPerson({
                  ...trustedPerson,
                  familySecretWord: secretWordInput.trim(),
                });
                setSecretSaved(true);
                setTimeout(() => setSecretSaved(false), 2400);
              }}
              className="space-y-3"
            >
              <label className="block font-bold">
                <KeyRound className="mr-1.5 inline h-4 w-4 text-blue-600" />
                Mot secret choisi avec ta famille (gardé uniquement sur ton téléphone)
              </label>
              <input
                type="text"
                value={secretWordInput}
                onChange={(e) => setSecretWordInput(e.target.value)}
                placeholder="Ex : Thiéboudienne du dimanche"
                className="min-h-[54px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
              {secretSaved && (
                <p className="font-bold text-green-600">Mot secret familial enregistré.</p>
              )}
              <button
                type="submit"
                className="min-h-[56px] w-full rounded-2xl bg-blue-600 px-6 text-lg font-bold text-white cursor-pointer"
              >
                Enregistrer mon mot secret
              </button>
            </form>
          </div>
        )}

        {/* 6. OFFLINE FACT SHEETS WITH AUDIO */}
        {activeTool === 'fact_sheets' && (
          <div className="mt-5 space-y-3">
            {SCAM_FACT_SHEETS.map((sheet) => {
              const isPlaying = playingSheetId === sheet.id;
              return (
                <article key={sheet.id} className={`rounded-2xl border p-4 space-y-2 ${subBg}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-blue-600/10 px-3 py-0.5 text-base font-extrabold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                      {sheet.badge}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (isPlaying) {
                          stopSpeaking();
                          setPlayingSheetId(null);
                        } else {
                          setPlayingSheetId(sheet.id);
                          speakText(
                            `${sheet.title}. ${sheet.howItWorks} Règle d’or : ${sheet.goldenRule}`,
                            ttsRate,
                            undefined,
                            () => setPlayingSheetId(null)
                          );
                        }
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-base font-bold text-white cursor-pointer"
                    >
                      {isPlaying ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                      <span>{isPlaying ? 'Stop' : 'Écouter'}</span>
                    </button>
                  </div>
                  <h3 className="text-lg font-extrabold">{sheet.title}</h3>
                  <p className="text-base opacity-90">{sheet.howItWorks}</p>
                  <p className="rounded-xl bg-green-50 p-3 text-base font-bold text-green-950 dark:bg-green-950/40 dark:text-green-200">
                    À retenir : {sheet.goldenRule}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
