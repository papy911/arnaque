import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  HelpCircle,
  Palette,
  RotateCcw,
  Shield,
  Smile,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  CLOTHES_COLOR_SWATCHES,
  DEFAULT_GUARDIAN,
  EYE_COLOR_SWATCHES,
  GUARDIAN_ACCESSORY_OPTIONS,
  GUARDIAN_APPEARANCE_OPTIONS,
  GUARDIAN_EYE_OPTIONS,
  GUARDIAN_INTENSITY_OPTIONS,
  GUARDIAN_MOUTH_OPTIONS,
  GUIDE_BG_OPTIONS,
  HAIR_COLOR_SWATCHES,
  SKIN_TONE_SWATCHES,
  type GuideCharacterType,
  type GuardianConfig,
} from '../config/guardian';
import { EMERGENCY_LINKS, OFFICIAL_CONTACTS } from '../config/officialContacts';
import {
  type AppPreferences,
  type ResolvedThemeResult,
  type SphereSizeOption,
  type SphereStyleOption,
  THEME_PRESETS,
  type TextScaleOption,
  type ThemeMode,
  type ThemePalette,
} from '../config/themes';
import { type AppLang, hasMissingWolofTranslations } from '../i18n/i18n';
import {
  PRESET_VOICES,
  type PresetVoiceId,
  previewPresetVoice,
} from '../services/geminiLiveService';
import { speakText } from '../services/voiceService';
import type { HistoryEntry, TrustedPerson } from '../types/vigie';
import { GuideCharacter } from './GuideCharacter';
import { VigieSphere } from './VigieSphere';

interface BurgerMenuProps {
  isOpen: boolean;
  onClose: () => void;
  prefs: AppPreferences;
  resolvedTheme: ResolvedThemeResult;
  onChangePrefs: (next: AppPreferences) => void;
  guardian: GuardianConfig;
  onChangeGuardian: (next: GuardianConfig) => void;
  elderMode: boolean;
  onToggleElderMode: () => void;
  lang: AppLang;
  onSelectLang: (lang: AppLang) => void;
  liveVoice: PresetVoiceId;
  onChangeLiveVoice: (voice: PresetVoiceId) => void;
  ttsRate: number;
  onChangeTtsRate: (rate: number) => void;
  trustedPerson: TrustedPerson;
  onSaveTrustedPerson: (person: TrustedPerson) => void;
  history: HistoryEntry[];
  onOpenHistory: () => void;
  onReplayTutorial: () => void;
  onDeleteAllData: () => void;
}

type SectionKey =
  | 'guardian'
  | 'appearance'
  | 'voice'
  | 'language'
  | 'accessibility'
  | 'security'
  | 'data'
  | 'help';

export function BurgerMenu({
  isOpen,
  onClose,
  prefs,
  resolvedTheme,
  onChangePrefs,
  guardian,
  onChangeGuardian,
  elderMode,
  onToggleElderMode,
  lang,
  onSelectLang,
  liveVoice,
  onChangeLiveVoice,
  ttsRate,
  onChangeTtsRate,
  trustedPerson,
  onSaveTrustedPerson,
  history,
  onOpenHistory,
  onReplayTutorial,
  onDeleteAllData,
}: BurgerMenuProps) {
  const [openSection, setOpenSection] = useState<SectionKey | null>('guardian');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [trustedDraft, setTrustedDraft] = useState<TrustedPerson>(trustedPerson);
  const [savedNotice, setSavedNotice] = useState('');
  const [voicePreviewing, setVoicePreviewing] = useState<PresetVoiceId | null>(null);
  const [voicePreviewNotice, setVoicePreviewNotice] = useState('');
  const previewLevelRef = useRef(0);
  const previewBarsRef = useRef<number[]>([0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]);

  useEffect(() => {
    setTrustedDraft(trustedPerson);
  }, [trustedPerson, isOpen]);

  // Fermeture par la touche Échap
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const toggle = (key: SectionKey) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  const updateColor = (field: keyof ThemePalette, value: string) => {
    const base = prefs.customColors || resolvedTheme.palette;
    onChangePrefs({
      ...prefs,
      customColors: { ...base, [field]: value },
    });
  };

  const handleExportHistory = () => {
    const blob = new Blob([JSON.stringify(history, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vigie-historique-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderSection = (key: SectionKey, title: string, icon: ReactNode, content: ReactNode) => {
    const isExpanded = openSection === key;
    return (
      <section className="v-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => toggle(key)}
          aria-expanded={isExpanded}
          className="flex min-h-[52px] w-full items-center justify-between gap-2 px-4 py-3 text-left font-semibold cursor-pointer"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="shrink-0" aria-hidden="true" style={{ color: 'var(--v-primary)' }}>
              {icon}
            </span>
            <span className="vigie-btn-text">{title}</span>
          </span>
          {isExpanded ? (
            <ChevronUp className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
        </button>
        {isExpanded && (
          <div
            className="space-y-4 border-t px-4 py-4"
            style={{ borderColor: 'var(--v-border)' }}
          >
            {content}
          </div>
        )}
      </section>
    );
  };

  const modeChoices: Array<{ id: ThemeMode; label: string }> = [
    { id: 'light', label: 'Clair' },
    { id: 'dark', label: 'Sombre' },
    { id: 'auto', label: 'Auto' },
  ];

  const textScaleChoices: Array<{ id: TextScaleOption; label: string }> = [
    { id: 'normal', label: 'Normal' },
    { id: 'large', label: 'Grand' },
    { id: 'xlarge', label: 'Très grand' },
  ];

  const sphereStyleChoices: Array<{ id: SphereStyleOption; label: string }> = [
    { id: '3d', label: '3D' },
    { id: '2d', label: '2D simple' },
  ];

  const sphereSizeChoices: Array<{ id: SphereSizeOption; label: string }> = [
    { id: 'compact', label: 'Petite' },
    { id: 'normal', label: 'Normale' },
    { id: 'large', label: 'Grande' },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Menu et réglages"
        >
          {/* Fond cliquable pour fermer */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50"
          />

          {/* Panneau coulissant */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: prefs.animationsEnabled ? 0.24 : 0, ease: 'easeOut' }}
            className="v-page relative z-10 flex h-[100dvh] w-full max-w-md flex-col shadow-2xl"
            style={{ borderLeft: '1px solid var(--v-border)' }}
          >
            {/* En-tête fixe avec Retour + Croix */}
            <div
              className="safe-top flex items-center justify-between gap-2 border-b px-4 py-3"
              style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-card)' }}
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Retour"
                className="v-btn-subtle flex min-h-[48px] items-center gap-1.5 rounded-xl px-3 font-semibold cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                <span className="vigie-meta">Retour</span>
              </button>

              <h2 className="vigie-title min-w-0 truncate">Menu</h2>

              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer le menu"
                className="v-btn-subtle flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl cursor-pointer"
              >
                <X className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>

            {/* Sections repliables */}
            <div className="safe-bottom flex-1 space-y-3 overflow-y-auto p-4">
              {/* 0. Mon guide */}
              {renderSection(
                'guardian',
                'Mon guide',
                <Smile className="h-5 w-5" />,
                <div className="space-y-4">
                  {/* Aperçu en direct */}
                  <div className="v-card-alt flex flex-col items-center rounded-2xl p-3">
                    {guardian.characterType === 'robot' ? (
                      <VigieSphere
                        state="idle"
                        audioLevelRef={previewLevelRef}
                        audioBarsRef={previewBarsRef}
                        reducedMotion={!prefs.animationsEnabled}
                        sphereStyle={prefs.sphereStyle}
                        sphereSize={prefs.sphereSize}
                        guardian={guardian}
                        previewOnly
                      />
                    ) : (
                      <GuideCharacter
                        state="idle"
                        guardian={guardian}
                        audioLevelRef={previewLevelRef}
                        audioBarsRef={previewBarsRef}
                        reducedMotion={!prefs.animationsEnabled}
                        sphereSize={prefs.sphereSize}
                        previewOnly
                      />
                    )}
                    <p className="vigie-meta mt-1" style={{ color: 'var(--v-text-muted)' }}>
                      {guardian.characterType === 'robot'
                        ? 'Robot gardien · IA'
                        : 'Guide animé'}
                    </p>
                  </div>

                  {/* Choix Awa / Moussa / Robot avec voix liée automatiquement */}
                  <div className="space-y-2">
                    <p className="vigie-meta font-semibold">Choisir mon guide</p>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'awa', label: 'Awa', name: 'Awa', voice: 'Sulafat' },
                          { id: 'moussa', label: 'Moussa', name: 'Moussa', voice: 'Achird' },
                          { id: 'robot', label: 'Robot', name: 'Vigie', voice: 'Sulafat' },
                        ] as Array<{ id: GuideCharacterType; label: string; name: string; voice: PresetVoiceId }>
                      ).map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            onChangeGuardian({
                              ...guardian,
                              characterType: g.id,
                              name: g.name,
                            });
                            onChangeLiveVoice(g.voice);
                          }}
                          className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                            guardian.characterType === g.id ? 'v-btn-primary' : 'v-btn-subtle'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="min-w-0 flex-1 space-y-1">
                      <span className="vigie-meta font-semibold">Nom du guide</span>
                      <input
                        type="text"
                        value={guardian.name}
                        maxLength={24}
                        onChange={(e) => onChangeGuardian({ ...guardian, name: e.target.value })}
                        placeholder="Awa"
                        className="min-h-[48px] w-full rounded-xl border px-3"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        onChangeGuardian(DEFAULT_GUARDIAN);
                        onChangeLiveVoice('Sulafat');
                      }}
                      className="v-btn-subtle mt-6 flex min-h-[48px] items-center gap-1 rounded-xl px-3 font-semibold cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Réinitialiser</span>
                    </button>
                  </div>

                  {/* Options propres aux guides humains Awa / Moussa */}
                  {guardian.characterType !== 'robot' ? (
                    <>
                      <div className="space-y-2">
                        <p className="vigie-meta font-semibold">Teinte de peau</p>
                        <div className="flex flex-wrap gap-2">
                          {SKIN_TONE_SWATCHES.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`Peau ${hex}`}
                              onClick={() => onChangeGuardian({ ...guardian, skinTone: hex })}
                              className="h-10 w-10 rounded-full border-2 cursor-pointer"
                              style={{
                                backgroundColor: hex,
                                borderColor:
                                  guardian.skinTone === hex ? 'var(--v-primary)' : 'var(--v-border)',
                              }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="vigie-meta font-semibold">Couleur des cheveux</p>
                        <div className="flex flex-wrap gap-2">
                          {HAIR_COLOR_SWATCHES.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`Cheveux ${hex}`}
                              onClick={() => onChangeGuardian({ ...guardian, hairColor: hex })}
                              className="h-10 w-10 rounded-full border-2 cursor-pointer"
                              style={{
                                backgroundColor: hex,
                                borderColor:
                                  guardian.hairColor === hex ? 'var(--v-primary)' : 'var(--v-border)',
                              }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="vigie-meta font-semibold">Couleur des yeux</p>
                        <div className="flex flex-wrap gap-2">
                          {EYE_COLOR_SWATCHES.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`Yeux ${hex}`}
                              onClick={() => onChangeGuardian({ ...guardian, eyeColor: hex })}
                              className="h-10 w-10 rounded-full border-2 cursor-pointer"
                              style={{
                                backgroundColor: hex,
                                borderColor:
                                  guardian.eyeColor === hex ? 'var(--v-primary)' : 'var(--v-border)',
                              }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="vigie-meta font-semibold">Couleur des vêtements</p>
                        <div className="flex flex-wrap gap-2">
                          {CLOTHES_COLOR_SWATCHES.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`Vêtements ${hex}`}
                              onClick={() => onChangeGuardian({ ...guardian, clothesColor: hex })}
                              className="h-10 w-10 rounded-full border-2 cursor-pointer"
                              style={{
                                backgroundColor: hex,
                                borderColor:
                                  guardian.clothesColor === hex ? 'var(--v-primary)' : 'var(--v-border)',
                              }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="vigie-meta font-semibold">Coiffure / couvre-chef</p>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              { id: 'none', label: 'Naturel' },
                              { id: 'scarf', label: 'Voile' },
                              { id: 'beanie', label: 'Bonnet' },
                            ] as const
                          ).map((hw) => (
                            <button
                              key={hw.id}
                              type="button"
                              onClick={() => onChangeGuardian({ ...guardian, headwear: hw.id })}
                              className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                                guardian.headwear === hw.id ? 'v-btn-primary' : 'v-btn-subtle'
                              }`}
                            >
                              {hw.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <label className="v-card-alt flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-xl px-3">
                        <span className="vigie-meta font-semibold">Lunettes</span>
                        <input
                          type="checkbox"
                          checked={guardian.glasses}
                          onChange={(e) =>
                            onChangeGuardian({ ...guardian, glasses: e.target.checked })
                          }
                          className="h-6 w-6"
                          style={{ accentColor: 'var(--v-primary)' }}
                        />
                      </label>

                      <div className="space-y-2">
                        <p className="vigie-meta font-semibold">Fond</p>
                        <div className="grid grid-cols-2 gap-2">
                          {GUIDE_BG_OPTIONS.map((bg) => (
                            <button
                              key={bg.id}
                              type="button"
                              onClick={() => onChangeGuardian({ ...guardian, bgStyle: bg.id })}
                              className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                                guardian.bgStyle === bg.id ? 'v-btn-primary' : 'v-btn-subtle'
                              }`}
                            >
                              {bg.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="vigie-meta font-semibold">Cadrage</p>
                        <div className="grid grid-cols-2 gap-2">
                          {(
                            [
                              { id: 'bust', label: 'Buste' },
                              { id: 'portrait', label: 'Portrait' },
                            ] as const
                          ).map((fr) => (
                            <button
                              key={fr.id}
                              type="button"
                              onClick={() => onChangeGuardian({ ...guardian, framing: fr.id })}
                              className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                                guardian.framing === fr.id ? 'v-btn-primary' : 'v-btn-subtle'
                              }`}
                            >
                              {fr.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <p className="vigie-meta font-semibold">Apparence robot</p>
                        <div className="grid grid-cols-2 gap-2">
                          {GUARDIAN_APPEARANCE_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onChangeGuardian({ ...guardian, appearance: opt.id })}
                              className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                                guardian.appearance === opt.id ? 'v-btn-primary' : 'v-btn-subtle'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <label className="v-card-alt flex min-h-[48px] items-center justify-between gap-2 rounded-xl px-3 cursor-pointer">
                          <span className="vigie-meta">Corps</span>
                          <input
                            type="color"
                            value={guardian.bodyColor}
                            onChange={(e) => onChangeGuardian({ ...guardian, bodyColor: e.target.value })}
                            className="h-8 w-10 cursor-pointer border-0 bg-transparent p-0"
                          />
                        </label>
                        <label className="v-card-alt flex min-h-[48px] items-center justify-between gap-2 rounded-xl px-3 cursor-pointer">
                          <span className="vigie-meta">Énergie</span>
                          <input
                            type="color"
                            value={guardian.accentColor}
                            onChange={(e) => onChangeGuardian({ ...guardian, accentColor: e.target.value })}
                            className="h-8 w-10 cursor-pointer border-0 bg-transparent p-0"
                          />
                        </label>
                      </div>

                      <div className="space-y-2">
                        <p className="vigie-meta font-semibold">Yeux</p>
                        <div className="grid grid-cols-3 gap-2">
                          {GUARDIAN_EYE_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onChangeGuardian({ ...guardian, eyeShape: opt.id })}
                              className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                                guardian.eyeShape === opt.id ? 'v-btn-primary' : 'v-btn-subtle'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="vigie-meta font-semibold">Bouche</p>
                        <div className="grid grid-cols-3 gap-2">
                          {GUARDIAN_MOUTH_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onChangeGuardian({ ...guardian, mouthShape: opt.id })}
                              className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                                guardian.mouthShape === opt.id ? 'v-btn-primary' : 'v-btn-subtle'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="vigie-meta font-semibold">Accessoire</p>
                        <div className="grid grid-cols-2 gap-2">
                          {GUARDIAN_ACCESSORY_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onChangeGuardian({ ...guardian, accessory: opt.id })}
                              className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                                guardian.accessory === opt.id ? 'v-btn-primary' : 'v-btn-subtle'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  <div className="space-y-2">
                    <p className="vigie-meta font-semibold">Intensité des gestes</p>
                    <div className="grid grid-cols-3 gap-2">
                      {GUARDIAN_INTENSITY_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChangeGuardian({ ...guardian, animIntensity: opt.id })}
                          className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                            guardian.animIntensity === opt.id ? 'v-btn-primary' : 'v-btn-subtle'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 1. Apparence */}
              {renderSection(
                'appearance',
                'Apparence',
                <Palette className="h-5 w-5" />,
                <div className="space-y-4">
                  {/* Clair / Sombre / Automatique */}
                  <div className="space-y-2">
                    <p className="vigie-meta font-semibold">Mode d’écran</p>
                    <div className="grid grid-cols-3 gap-2">
                      {modeChoices.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onChangePrefs({ ...prefs, themeMode: m.id })}
                          className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                            prefs.themeMode === m.id ? 'v-btn-primary' : 'v-btn-subtle'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 6 thèmes prêts */}
                  <div className="space-y-2">
                    <p className="vigie-meta font-semibold">Thèmes prêts</p>
                    <div className="grid grid-cols-2 gap-2">
                      {THEME_PRESETS.map((preset) => {
                        const swatch = resolvedTheme.isDark ? preset.dark : preset.light;
                        const active = !prefs.customColors && prefs.themeId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              onChangePrefs({
                                ...prefs,
                                themeId: preset.id,
                                customColors: null,
                              })
                            }
                            className={`flex min-h-[52px] items-center gap-2 rounded-xl px-3 py-2 text-left font-semibold cursor-pointer ${
                              active ? 'v-btn-primary' : 'v-btn-subtle'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className="h-5 w-5 shrink-0 rounded-full border border-white/60"
                              style={{ backgroundColor: swatch.primary }}
                            />
                            <span className="vigie-meta min-w-0 leading-tight">{preset.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Éditeur de couleurs libre + aperçu + garde contraste */}
                  <div className="v-card-alt space-y-3 rounded-xl p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="vigie-meta font-semibold">Couleurs libres</p>
                      <button
                        type="button"
                        onClick={() =>
                          onChangePrefs({
                            ...prefs,
                            themeId: 'vigie',
                            customColors: null,
                          })
                        }
                        className="v-btn-surface flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 text-base font-semibold cursor-pointer"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>Réinitialiser</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {(
                        [
                          { k: 'primary', label: 'Principale' },
                          { k: 'secondary', label: 'Secondaire' },
                          { k: 'bg', label: 'Fond' },
                          { k: 'card', label: 'Cartes' },
                          { k: 'text', label: 'Texte' },
                        ] as const
                      ).map(({ k, label }) => (
                        <label
                          key={k}
                          className="flex min-h-[48px] items-center justify-between gap-2 rounded-lg px-2 v-card cursor-pointer"
                        >
                          <span className="vigie-meta">{label}</span>
                          <input
                            type="color"
                            value={
                              (prefs.customColors || resolvedTheme.palette)[k]
                            }
                            onChange={(e) => updateColor(k, e.target.value)}
                            className="h-8 w-10 cursor-pointer border-0 bg-transparent p-0"
                          />
                        </label>
                      ))}
                    </div>

                    {/* Aperçu instantané */}
                    <div
                      className="rounded-xl border p-3"
                      style={{
                        backgroundColor: resolvedTheme.palette.card,
                        color: resolvedTheme.palette.text,
                        borderColor: resolvedTheme.border,
                      }}
                    >
                      <p className="vigie-meta font-semibold">Aperçu du contraste</p>
                      <span
                        className="mt-2 inline-block rounded-lg px-3 py-1 font-semibold"
                        style={{
                          backgroundColor: resolvedTheme.palette.primary,
                          color: resolvedTheme.primaryText,
                        }}
                      >
                        Bouton exemple
                      </span>
                    </div>

                    {resolvedTheme.contrastWarning && (
                      <p
                        role="status"
                        className="rounded-lg border p-2.5 vigie-meta font-semibold"
                        style={{ borderColor: 'var(--v-caution)', color: 'var(--v-caution)' }}
                      >
                        {resolvedTheme.contrastWarning}
                      </p>
                    )}
                  </div>

                  {/* Taille du texte */}
                  <div className="space-y-2">
                    <p className="vigie-meta font-semibold">Taille du texte</p>
                    <div className="grid grid-cols-3 gap-2">
                      {textScaleChoices.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => onChangePrefs({ ...prefs, textScale: s.id })}
                          className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                            prefs.textScale === s.id ? 'v-btn-primary' : 'v-btn-subtle'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Animations */}
                  <label className="v-card-alt flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-xl px-3">
                    <span className="vigie-meta font-semibold">Animations</span>
                    <input
                      type="checkbox"
                      checked={prefs.animationsEnabled}
                      onChange={(e) =>
                        onChangePrefs({ ...prefs, animationsEnabled: e.target.checked })
                      }
                      className="h-6 w-6"
                      style={{ accentColor: 'var(--v-primary)' }}
                    />
                  </label>

                  {/* Style et taille de la sphère */}
                  <div className="space-y-2">
                    <p className="vigie-meta font-semibold">Style de la sphère</p>
                    <div className="grid grid-cols-2 gap-2">
                      {sphereStyleChoices.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => onChangePrefs({ ...prefs, sphereStyle: s.id })}
                          className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                            prefs.sphereStyle === s.id ? 'v-btn-primary' : 'v-btn-subtle'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="vigie-meta font-semibold">Taille de la sphère</p>
                    <div className="grid grid-cols-3 gap-2">
                      {sphereSizeChoices.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => onChangePrefs({ ...prefs, sphereSize: s.id })}
                          className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                            prefs.sphereSize === s.id ? 'v-btn-primary' : 'v-btn-subtle'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 2. Voix */}
              {renderSection(
                'voice',
                'Voix',
                <Volume2 className="h-5 w-5" />,
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="vigie-meta font-semibold">Choix de la voix</p>
                    {PRESET_VOICES.map((v) => (
                      <div
                        key={v.id}
                        className="v-card-alt flex items-center justify-between gap-2 rounded-xl p-2"
                      >
                        <button
                          type="button"
                          onClick={() => onChangeLiveVoice(v.id)}
                          className={`min-h-[48px] flex-1 rounded-lg px-3 text-left font-semibold cursor-pointer ${
                            liveVoice === v.id ? 'v-btn-primary' : ''
                          }`}
                        >
                          {v.label}
                        </button>
                        <button
                          type="button"
                          disabled={voicePreviewing === v.id}
                          aria-label={`Écouter ${v.label}`}
                          onClick={async () => {
                            setVoicePreviewNotice('');
                            setVoicePreviewing(v.id);
                            try {
                              await previewPresetVoice(v.id);
                            } catch {
                              setVoicePreviewNotice(
                                'Voix directe indisponible : écoute via la voix de secours du téléphone.'
                              );
                              speakText(
                                `Bonjour, je suis Vigie. Voix de secours pour ${v.label}.`,
                                ttsRate
                              );
                            } finally {
                              setVoicePreviewing(null);
                            }
                          }}
                          className="v-btn-surface flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg cursor-pointer disabled:opacity-50"
                        >
                          <Volume2 className="h-5 w-5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                    {voicePreviewNotice && (
                      <p className="vigie-meta font-semibold" style={{ color: 'var(--v-caution)' }}>
                        {voicePreviewNotice}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="vigie-meta font-semibold">Vitesse de la voix</p>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { val: 0.8, label: 'Lente' },
                        { val: 0.95, label: 'Normale' },
                        { val: 1.1, label: 'Rapide' },
                      ].map((sp) => (
                        <button
                          key={sp.val}
                          type="button"
                          onClick={() => onChangeTtsRate(sp.val)}
                          className={`min-h-[48px] rounded-xl px-2 font-semibold cursor-pointer ${
                            Math.abs(ttsRate - sp.val) < 0.05
                              ? 'v-btn-primary'
                              : 'v-btn-subtle'
                          }`}
                        >
                          {sp.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="v-card-alt flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-xl px-3">
                    <span className="vigie-meta font-semibold">Sous-titres affichés</span>
                    <input
                      type="checkbox"
                      checked={prefs.subtitlesEnabled}
                      onChange={(e) =>
                        onChangePrefs({ ...prefs, subtitlesEnabled: e.target.checked })
                      }
                      className="h-6 w-6"
                      style={{ accentColor: 'var(--v-primary)' }}
                    />
                  </label>

                  <label className="v-card-alt flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-xl px-3">
                    <span className="vigie-meta font-semibold">Réponse vocale activée</span>
                    <input
                      type="checkbox"
                      checked={prefs.voiceReplyEnabled}
                      onChange={(e) =>
                        onChangePrefs({ ...prefs, voiceReplyEnabled: e.target.checked })
                      }
                      className="h-6 w-6"
                      style={{ accentColor: 'var(--v-primary)' }}
                    />
                  </label>
                </div>
              )}

              {/* 3. Langue */}
              {renderSection(
                'language',
                'Langue',
                <span className="font-bold">FR</span>,
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectLang('fr')}
                    className={`min-h-[52px] rounded-xl px-3 font-semibold cursor-pointer ${
                      lang === 'fr' ? 'v-btn-primary' : 'v-btn-subtle'
                    }`}
                  >
                    Français
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectLang('wo')}
                    className={`min-h-[52px] rounded-xl px-3 font-semibold cursor-pointer ${
                      lang === 'wo' ? 'v-btn-primary' : 'v-btn-subtle'
                    }`}
                  >
                    <span>Wolof</span>
                    {hasMissingWolofTranslations() && (
                      <span className="block text-[11px] font-normal opacity-80">
                        bientôt disponible
                      </span>
                    )}
                  </button>
                </div>
              )}

              {/* 4. Accessibilité */}
              {renderSection(
                'accessibility',
                'Accessibilité',
                <Shield className="h-5 w-5" />,
                <div className="space-y-3">
                  <label className="v-card-alt flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-xl px-3">
                    <span className="vigie-meta font-semibold">Mode aîné (+25 %)</span>
                    <input
                      type="checkbox"
                      checked={elderMode}
                      onChange={onToggleElderMode}
                      className="h-6 w-6"
                      style={{ accentColor: 'var(--v-primary)' }}
                    />
                  </label>

                  <label className="v-card-alt flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-xl px-3">
                    <span className="vigie-meta font-semibold">Fort contraste</span>
                    <input
                      type="checkbox"
                      checked={prefs.highContrast}
                      onChange={(e) =>
                        onChangePrefs({ ...prefs, highContrast: e.target.checked })
                      }
                      className="h-6 w-6"
                      style={{ accentColor: 'var(--v-primary)' }}
                    />
                  </label>

                  <label className="v-card-alt flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-xl px-3">
                    <span className="vigie-meta font-semibold">Vibration légère</span>
                    <input
                      type="checkbox"
                      checked={prefs.vibrationEnabled}
                      onChange={(e) =>
                        onChangePrefs({ ...prefs, vibrationEnabled: e.target.checked })
                      }
                      className="h-6 w-6"
                      style={{ accentColor: 'var(--v-primary)' }}
                    />
                  </label>
                </div>
              )}

              {/* 5. Sécurité */}
              {renderSection(
                'security',
                'Sécurité',
                <Shield className="h-5 w-5" />,
                <div className="space-y-3">
                  <label className="block space-y-1">
                    <span className="vigie-meta font-semibold">Personne de confiance</span>
                    <input
                      type="text"
                      value={trustedDraft.name}
                      onChange={(e) =>
                        setTrustedDraft({ ...trustedDraft, name: e.target.value })
                      }
                      placeholder="Nom (ex : Maman, Moussa)"
                      className="min-h-[48px] w-full rounded-xl border px-3"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="vigie-meta font-semibold">Numéro de téléphone</span>
                    <input
                      type="tel"
                      value={trustedDraft.phone}
                      onChange={(e) =>
                        setTrustedDraft({ ...trustedDraft, phone: e.target.value })
                      }
                      placeholder="+221 77 000 00 00"
                      className="min-h-[48px] w-full rounded-xl border px-3"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="vigie-meta font-semibold">Mot secret familial</span>
                    <input
                      type="text"
                      value={trustedDraft.familySecretWord || ''}
                      onChange={(e) =>
                        setTrustedDraft({
                          ...trustedDraft,
                          familySecretWord: e.target.value,
                        })
                      }
                      placeholder="Mot choisi avec la famille"
                      className="min-h-[48px] w-full rounded-xl border px-3"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      onSaveTrustedPerson(trustedDraft);
                      setSavedNotice('Enregistré sur cet appareil.');
                      window.setTimeout(() => setSavedNotice(''), 2500);
                    }}
                    className="v-btn-primary min-h-[48px] w-full rounded-xl font-semibold cursor-pointer"
                  >
                    Enregistrer
                  </button>
                  {savedNotice && <p className="vigie-meta font-semibold">{savedNotice}</p>}

                  <div className="v-card-alt space-y-1.5 rounded-xl p-3">
                    <p className="vigie-meta font-semibold">Numéros utiles</p>
                    <p className="vigie-meta">Police : 17 · Numéro vert : 800 00 17 00</p>
                    {OFFICIAL_CONTACTS.slice(3).map((c) => (
                      <p key={c.id} className="vigie-meta">
                        {c.name} : {c.channel}
                      </p>
                    ))}
                    <a
                      href={EMERGENCY_LINKS.cyberPortal}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 vigie-meta font-semibold underline"
                      style={{ color: 'var(--v-primary)' }}
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      signalementcyber.dgpn.sn
                    </a>
                  </div>
                </div>
              )}

              {/* 6. Mes données */}
              {renderSection(
                'data',
                'Mes données',
                <Download className="h-5 w-5" />,
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenHistory();
                    }}
                    className="v-btn-subtle min-h-[48px] w-full rounded-xl px-4 text-left font-semibold cursor-pointer"
                  >
                    Voir mon historique ({history.length})
                  </button>

                  <button
                    type="button"
                    onClick={handleExportHistory}
                    className="v-btn-subtle flex min-h-[48px] w-full items-center gap-2 rounded-xl px-4 font-semibold cursor-pointer"
                  >
                    <Download className="h-5 w-5" aria-hidden="true" />
                    <span>Exporter mes données</span>
                  </button>

                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="v-btn-surface flex min-h-[48px] w-full items-center gap-2 rounded-xl px-4 font-semibold cursor-pointer"
                      style={{ color: 'var(--v-danger)', borderColor: 'var(--v-danger)' }}
                    >
                      <Trash2 className="h-5 w-5" aria-hidden="true" />
                      <span>Supprimer toutes mes données</span>
                    </button>
                  ) : (
                    <div
                      className="space-y-2 rounded-xl border-2 p-3"
                      style={{ borderColor: 'var(--v-danger)' }}
                    >
                      <p className="vigie-meta font-semibold">
                        Supprimer l’historique et tous les réglages ?
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="v-btn-subtle min-h-[48px] rounded-xl font-semibold cursor-pointer"
                        >
                          Annuler
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteAllData();
                            setConfirmDelete(false);
                            onClose();
                          }}
                          className="v-btn-danger min-h-[48px] rounded-xl font-semibold cursor-pointer"
                        >
                          Supprimer
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 7. Aide */}
              {renderSection(
                'help',
                'Aide',
                <HelpCircle className="h-5 w-5" />,
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onReplayTutorial();
                    }}
                    className="v-btn-subtle min-h-[48px] w-full rounded-xl px-4 text-left font-semibold cursor-pointer"
                  >
                    Revoir le tutoriel (20 s)
                  </button>

                  <div className="v-card-alt space-y-1.5 rounded-xl p-3">
                    <p className="vigie-meta font-semibold">À propos de Vigie</p>
                    <p className="vigie-meta">
                      Vigie aide à repérer les arnaques courantes. Les données restent sur
                      votre téléphone. L’IA est appelée seulement avec votre accord.
                    </p>
                  </div>

                  <a
                    href="https://github.com/papy911/arnaque/issues"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="v-btn-subtle flex min-h-[48px] w-full items-center gap-2 rounded-xl px-4 font-semibold"
                  >
                    <ExternalLink className="h-5 w-5" aria-hidden="true" />
                    <span>Signaler un problème</span>
                  </a>
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
