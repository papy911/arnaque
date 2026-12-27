export type ThemeMode = 'light' | 'dark' | 'auto';
export type TextScaleOption = 'normal' | 'large' | 'xlarge';
export type SphereStyleOption = '3d' | '2d';
export type SphereSizeOption = 'compact' | 'normal' | 'large';

export interface ThemePalette {
  primary: string;
  secondary: string;
  bg: string;
  card: string;
  text: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  light: ThemePalette;
  dark: ThemePalette;
}

/**
 * 6 thèmes prêts (Vigie par défaut + 5 thèmes), chacun en clair et en sombre.
 */
export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'vigie',
    name: 'Vigie (défaut)',
    description: 'Blanc cassé, bleu confiance et vert sarcelle',
    light: {
      primary: '#1D4ED8',
      secondary: '#0F766E',
      bg: '#F7F8FA',
      card: '#FFFFFF',
      text: '#0B192C',
    },
    dark: {
      primary: '#60A5FA',
      secondary: '#2DD4BF',
      bg: '#0B1220',
      card: '#131E32',
      text: '#F1F5F9',
    },
  },
  {
    id: 'ocean',
    name: 'Océan',
    description: 'Bleu profond et brume claire',
    light: {
      primary: '#0369A1',
      secondary: '#0284C7',
      bg: '#F0F7FB',
      card: '#FFFFFF',
      text: '#0C2233',
    },
    dark: {
      primary: '#38BDF8',
      secondary: '#22D3EE',
      bg: '#081826',
      card: '#0F273B',
      text: '#ECFEFF',
    },
  },
  {
    id: 'savane',
    name: 'Savane',
    description: 'Terre chaude et sable doux',
    light: {
      primary: '#9A3412',
      secondary: '#0F766E',
      bg: '#FAF6F1',
      card: '#FFFFFF',
      text: '#231710',
    },
    dark: {
      primary: '#FB923C',
      secondary: '#2DD4BF',
      bg: '#1A1410',
      card: '#261D17',
      text: '#FAF3EC',
    },
  },
  {
    id: 'emeraude',
    name: 'Émeraude',
    description: 'Vert sobre et ardoise',
    light: {
      primary: '#047857',
      secondary: '#1D4ED8',
      bg: '#F2F8F5',
      card: '#FFFFFF',
      text: '#0E241C',
    },
    dark: {
      primary: '#34D399',
      secondary: '#60A5FA',
      bg: '#0A1914',
      card: '#122921',
      text: '#ECFDF5',
    },
  },
  {
    id: 'ardoise',
    name: 'Ardoise',
    description: 'Neutre élégant et lisible',
    light: {
      primary: '#334155',
      secondary: '#1D4ED8',
      bg: '#F4F5F7',
      card: '#FFFFFF',
      text: '#0F172A',
    },
    dark: {
      primary: '#CBD5E1',
      secondary: '#60A5FA',
      bg: '#0F141A',
      card: '#1A222C',
      text: '#F8FAFC',
    },
  },
  {
    id: 'solaire',
    name: 'Solaire',
    description: 'Ambre doux et bleu nuit',
    light: {
      primary: '#B45309',
      secondary: '#1E40AF',
      bg: '#FBF8F2',
      card: '#FFFFFF',
      text: '#1C1917',
    },
    dark: {
      primary: '#FBBF24',
      secondary: '#60A5FA',
      bg: '#18140F',
      card: '#241E16',
      text: '#FEFCE8',
    },
  },
];

export interface AppPreferences {
  themeId: string;
  themeMode: ThemeMode;
  customColors: ThemePalette | null;
  textScale: TextScaleOption;
  animationsEnabled: boolean;
  sphereStyle: SphereStyleOption;
  sphereSize: SphereSizeOption;
  subtitlesEnabled: boolean;
  voiceReplyEnabled: boolean;
  highContrast: boolean;
  vibrationEnabled: boolean;
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  themeId: 'vigie',
  themeMode: 'light',
  customColors: null,
  textScale: 'normal',
  animationsEnabled: true,
  sphereStyle: '3d',
  sphereSize: 'normal',
  subtitlesEnabled: true,
  voiceReplyEnabled: true,
  highContrast: false,
  vibrationEnabled: true,
};

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [11, 25, 44];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Retourne une couleur de texte garantie >= 4.5:1 sur `bgHex`.
 */
export function ensureReadableColor(
  preferredHex: string,
  bgHex: string,
  minRatio = 4.5
): { color: string; corrected: boolean } {
  if (contrastRatio(preferredHex, bgHex) >= minRatio) {
    return { color: preferredHex, corrected: false };
  }
  const onDark = '#FFFFFF';
  const onLight = '#0B192C';
  const best =
    contrastRatio(onLight, bgHex) >= contrastRatio(onDark, bgHex) ? onLight : onDark;
  return { color: best, corrected: true };
}

function mixHex(a: string, b: string, weightB: number): string {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  const r = Math.round(r1 * (1 - weightB) + r2 * weightB);
  const g = Math.round(g1 * (1 - weightB) + g2 * weightB);
  const bl = Math.round(b1 * (1 - weightB) + b2 * weightB);
  return `#${[r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export interface ResolvedThemeResult {
  palette: ThemePalette;
  isDark: boolean;
  border: string;
  cardAlt: string;
  textMuted: string;
  primaryText: string;
  contrastWarning: string | null;
}

export function resolveTheme(prefs: AppPreferences): ResolvedThemeResult {
  const systemDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const isDark =
    prefs.themeMode === 'dark' || (prefs.themeMode === 'auto' && systemDark);

  const preset =
    THEME_PRESETS.find((p) => p.id === prefs.themeId) || THEME_PRESETS[0];
  const base: ThemePalette = prefs.customColors
    ? { ...prefs.customColors }
    : isDark
      ? { ...preset.dark }
      : { ...preset.light };

  const warnings: string[] = [];

  // Contrôle automatique du contraste texte / fond et texte / carte (>= 4.5:1)
  const textOnBg = ensureReadableColor(base.text, base.bg, prefs.highContrast ? 7 : 4.5);
  const textOnCard = ensureReadableColor(
    textOnBg.color,
    base.card,
    prefs.highContrast ? 7 : 4.5
  );
  if (textOnBg.corrected || textOnCard.corrected) {
    base.text = textOnCard.color;
    warnings.push('Couleur de texte ajustée automatiquement pour rester lisible (contraste ≥ 4,5:1).');
  }

  const primaryBtnText = ensureReadableColor('#FFFFFF', base.primary, 4.5);
  const border = prefs.highContrast
    ? base.text
    : mixHex(base.card, base.text, isDark ? 0.24 : 0.16);
  const cardAlt = mixHex(base.card, base.text, isDark ? 0.08 : 0.05);
  const textMuted = prefs.highContrast
    ? base.text
    : mixHex(base.text, base.bg, 0.3);

  return {
    palette: base,
    isDark,
    border,
    cardAlt,
    textMuted,
    primaryText: primaryBtnText.color,
    contrastWarning: warnings.length > 0 ? warnings.join(' ') : null,
  };
}

export function applyThemeToDocument(
  resolved: ResolvedThemeResult,
  prefs: AppPreferences,
  elderMode: boolean
): void {
  const root = document.documentElement;
  root.style.setProperty('--v-bg', resolved.palette.bg);
  root.style.setProperty('--v-card', resolved.palette.card);
  root.style.setProperty('--v-card-alt', resolved.cardAlt);
  root.style.setProperty('--v-text', resolved.palette.text);
  root.style.setProperty('--v-text-muted', resolved.textMuted);
  root.style.setProperty('--v-border', resolved.border);
  root.style.setProperty('--v-primary', resolved.palette.primary);
  root.style.setProperty('--v-primary-text', resolved.primaryText);
  root.style.setProperty('--v-secondary', resolved.palette.secondary);
  root.style.colorScheme = resolved.isDark ? 'dark' : 'light';

  root.classList.toggle('dark', resolved.isDark);
  root.classList.toggle('elder-mode', elderMode);
  root.classList.toggle('high-contrast', prefs.highContrast);
  root.classList.toggle('reduce-motion', !prefs.animationsEnabled);

  const scalePx =
    elderMode
      ? prefs.textScale === 'xlarge'
        ? 22
        : 20
      : prefs.textScale === 'xlarge'
        ? 20
        : prefs.textScale === 'large'
          ? 18
          : 16;
  root.style.fontSize = `${scalePx}px`;
}
