import { Volume2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AppLang } from '../i18n/i18n';
import { playPromptAudio } from '../services/wolofAudioService';

interface ActionRowButtonProps {
  icon: ReactNode;
  label: string;
  audioFrText?: string;
  audioId?: string;
  lang: AppLang;
  ttsRate: number;
  voiceReplyEnabled?: boolean;
  vibrationEnabled?: boolean;
  onClick: () => void;
  variant?: 'primary' | 'surface' | 'danger' | 'subtle';
  size?: 'lg' | 'xl';
  className?: string;
  ariaPressed?: boolean;
  disabled?: boolean;
}

/**
 * Bouton accessible standard de Vigie :
 * variables CSS thématiques, 48 px min, texte qui passe à la ligne sans déborder,
 * icône + libellé + haut-parleur d'écoute indépendant.
 */
export function ActionRowButton({
  icon,
  label,
  audioFrText,
  audioId,
  lang,
  ttsRate,
  voiceReplyEnabled = true,
  vibrationEnabled = true,
  onClick,
  variant = 'surface',
  size = 'lg',
  className = '',
  ariaPressed,
  disabled = false,
}: ActionRowButtonProps) {
  const triggerHaptic = () => {
    if (!vibrationEnabled) return;
    try {
      navigator.vibrate?.(10);
    } catch {
      // Ignore
    }
  };

  const containerCls = {
    primary: 'v-btn-primary',
    danger: 'v-btn-danger',
    surface: 'v-btn-surface',
    subtle: 'v-btn-subtle',
  }[variant];

  const speakerCls =
    variant === 'primary' || variant === 'danger'
      ? 'bg-white/20 text-white hover:bg-white/30'
      : 'v-card-alt hover:opacity-85';

  return (
    <div
      className={`flex w-full min-w-0 items-center justify-between gap-2 rounded-2xl shadow-xs transition-transform active:scale-[0.98] ${
        size === 'xl' ? 'min-h-[4rem] p-2' : 'min-h-[3.5rem] p-1.5'
      } ${containerCls} ${disabled ? 'opacity-50' : ''} ${className}`}
    >
      <button
        type="button"
        disabled={disabled}
        aria-pressed={ariaPressed}
        onClick={() => {
          triggerHaptic();
          onClick();
        }}
        className="flex min-h-[48px] min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-1.5 text-left cursor-pointer disabled:cursor-not-allowed"
      >
        <span className="shrink-0" aria-hidden="true">
          {icon}
        </span>
        <span className="vigie-btn-text min-w-0 flex-1 text-left">{label}</span>
      </button>

      {voiceReplyEnabled && (
        <button
          type="button"
          aria-label={`Écouter : ${label}`}
          onClick={(e) => {
            e.stopPropagation();
            triggerHaptic();
            playPromptAudio(audioId, audioFrText || label, lang, ttsRate);
          }}
          className={`flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl transition cursor-pointer ${speakerCls}`}
        >
          <Volume2 className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
