export type GuideCharacterType = 'awa' | 'moussa' | 'robot';
export type GuardianAppearance = 'robot' | 'face_sphere' | 'living_shield' | 'simple_sphere';
export type GuardianEyeShape = 'round' | 'happy' | 'visor';
export type GuardianMouthShape = 'smile' | 'line' | 'dot';
export type GuardianAccessory = 'none' | 'antenna' | 'cap' | 'headphones';
export type GuardianAnimIntensity = 'low' | 'normal' | 'high';
export type GuideHeadwear = 'none' | 'scarf' | 'beanie';
export type GuideBgStyle = 'theme' | 'soft_blue' | 'soft_sand' | 'soft_green';
export type GuideFraming = 'bust' | 'portrait';

export interface GuardianConfig {
  characterType: GuideCharacterType;
  name: string;
  /** Personnalisation commune & guides humains SVG (Awa / Moussa) */
  skinTone: string;
  hairColor: string;
  eyeColor: string;
  clothesColor: string;
  glasses: boolean;
  headwear: GuideHeadwear;
  bgStyle: GuideBgStyle;
  framing: GuideFraming;
  /** Personnalisation spécifique au robot 3D */
  appearance: GuardianAppearance;
  bodyColor: string;
  accentColor: string;
  eyeShape: GuardianEyeShape;
  mouthShape: GuardianMouthShape;
  accessory: GuardianAccessory;
  animIntensity: GuardianAnimIntensity;
}

export const DEFAULT_GUARDIAN: GuardianConfig = {
  characterType: 'awa',
  name: 'Awa',
  skinTone: '#B87A4B',
  hairColor: '#1E1612',
  eyeColor: '#2B1B12',
  clothesColor: '#1D4ED8',
  glasses: false,
  headwear: 'none',
  bgStyle: 'soft_blue',
  framing: 'bust',
  appearance: 'robot',
  bodyColor: '#E2E8F0',
  accentColor: '#1D4ED8',
  eyeShape: 'round',
  mouthShape: 'smile',
  accessory: 'antenna',
  animIntensity: 'normal',
};

export const SKIN_TONE_SWATCHES = ['#D8A47F', '#B87A4B', '#965F38', '#734426', '#4F2D19'];
export const HAIR_COLOR_SWATCHES = ['#1E1612', '#3B281E', '#5B3A29', '#4A4E57'];
export const EYE_COLOR_SWATCHES = ['#2B1B12', '#4E342E', '#1E3A5F', '#2E4C3E'];
export const CLOTHES_COLOR_SWATCHES = ['#1D4ED8', '#0F766E', '#334155', '#9A3412', '#047857'];

export const GUIDE_BG_OPTIONS: Array<{ id: GuideBgStyle; label: string; css: string }> = [
  { id: 'theme', label: 'Thème', css: 'var(--v-card-alt)' },
  { id: 'soft_blue', label: 'Bleu doux', css: '#DBEAFE' },
  { id: 'soft_sand', label: 'Sable', css: '#F5EBDC' },
  { id: 'soft_green', label: 'Vert doux', css: '#DCFCE7' },
];

export const GUARDIAN_APPEARANCE_OPTIONS: Array<{ id: GuardianAppearance; label: string }> = [
  { id: 'robot', label: 'Robot gardien' },
  { id: 'face_sphere', label: 'Sphère visage' },
  { id: 'living_shield', label: 'Bouclier vivant' },
  { id: 'simple_sphere', label: 'Sphère simple' },
];

export const GUARDIAN_EYE_OPTIONS: Array<{ id: GuardianEyeShape; label: string }> = [
  { id: 'round', label: 'Ronds' },
  { id: 'happy', label: 'Joyeux' },
  { id: 'visor', label: 'Visière' },
];

export const GUARDIAN_MOUTH_OPTIONS: Array<{ id: GuardianMouthShape; label: string }> = [
  { id: 'smile', label: 'Sourire' },
  { id: 'line', label: 'Droite' },
  { id: 'dot', label: 'Petite' },
];

export const GUARDIAN_ACCESSORY_OPTIONS: Array<{ id: GuardianAccessory; label: string }> = [
  { id: 'none', label: 'Aucun' },
  { id: 'antenna', label: 'Antenne' },
  { id: 'cap', label: 'Casquette' },
  { id: 'headphones', label: 'Casque' },
];

export const GUARDIAN_INTENSITY_OPTIONS: Array<{ id: GuardianAnimIntensity; label: string }> = [
  { id: 'low', label: 'Douce' },
  { id: 'normal', label: 'Normale' },
  { id: 'high', label: 'Vive' },
];
