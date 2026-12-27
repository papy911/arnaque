import { Volume2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AppLang } from '../i18n/i18n';
import { playPromptAudio } from '../services/wolofAudioService';

interface ActionRowButtonProps {
  icon: ReactNode;
  label: string;
  /** Texte français de secours si le mp3 wolof n'est pas encore déposé */
  audioFrText?: string;
  audioId?: string;
  lang: AppLang;
  ttsRate: number;
  onClick: () => void;
  variant?: 'primary' | 'surface' | 'danger' | 'subtle';
  size?: 'lg' | 'xl';
  className?: string;
  ariaPressed?: boolean;
  disabled?: boolean;
}

/**
 * Bouton accessible standard de Vigie :
 * [Icône] [1 à 3 mots, 20 px demi-gras, aligné à gauche] + [Haut-parleur 44×44 px pour écouter].
 * Retour immédiat (micro-animation + vibration légère).
 */
export function ActionRowButton({
  icon,
  label,
  audioFrText,
  audioId,
  lang,
  ttsRate,
  onClick,
  variant = 'surface',
  size = 'lg',
  className = '',
  ariaPressed,
  disabled = false,
}: ActionRowButtonProps) {
  const triggerHaptic = () => {
    try {
      navigator.vibrate?.(10);
    } catch {
      // Ignore on unsupported devices
    }
  };

  const styles = {
    primary: 'bg-[#1D4ED8] text-white border-[#1D4ED8] hover:bg-[#1E40AF]',
    danger: 'bg-[#B91C1C] text-white border-[#B91C1C] hover:bg-[#991B1B]',
    surface: 'bg-white text-[#0B192C] border-slate-300 hover:border-[#1D4ED8]',
    subtle: 'bg-[#EFF3F8] text-[#0B192C] border-slate-200 hover:border-[#1D4ED8]',
  }[variant];

  const speakerStyles = {
    primary: 'bg-white/20 text-white hover:bg-white/30',
    danger: 'bg-white/20 text-white hover:bg-white/30',
    surface: 'bg-[#EFF3F8] text-[#0B192C] hover:bg-blue-100',
    subtle: 'bg-white text-[#0B192C] hover:bg-blue-100',
  }[variant];

  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-2xl border shadow-xs transition-transform active:scale-[0.98] ${
        size === 'xl' ? 'min-h-[4.25rem] p-2' : 'min-h-[3.75rem] p-1.5'
      } ${styles} ${disabled ? 'opacity-50' : ''} ${className}`}
    >
      <button
        type="button"
        disabled={disabled}
        aria-pressed={ariaPressed}
        onClick={() => {
          triggerHaptic();
          onClick();
        }}
        className="flex min-h-[48px] flex-1 items-center gap-3 rounded-xl px-3 text-left cursor-pointer disabled:cursor-not-allowed"
      >
        <span className="shrink-0" aria-hidden="true">
          {icon}
        </span>
        <span className="vigie-btn-text flex-1 text-left">{label}</span>
      </button>

      <button
        type="button"
        aria-label={`Écouter : ${label}`}
        onClick={(e) => {
          e.stopPropagation();
          triggerHaptic();
          playPromptAudio(audioId, audioFrText || label, lang, ttsRate);
        }}
        className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl transition cursor-pointer ${speakerStyles}`}
      >
        <Volume2 className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
