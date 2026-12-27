export type GuardianAppearance = 'robot' | 'face_sphere' | 'living_shield' | 'simple_sphere';
export type GuardianEyeShape = 'round' | 'happy' | 'visor';
export type GuardianMouthShape = 'smile' | 'line' | 'dot';
export type GuardianAccessory = 'none' | 'antenna' | 'cap' | 'headphones';
export type GuardianAnimIntensity = 'low' | 'normal' | 'high';

export interface GuardianConfig {
  name: string;
  appearance: GuardianAppearance;
  bodyColor: string;
  accentColor: string;
  eyeShape: GuardianEyeShape;
  mouthShape: GuardianMouthShape;
  accessory: GuardianAccessory;
  animIntensity: GuardianAnimIntensity;
}

export const DEFAULT_GUARDIAN: GuardianConfig = {
  name: 'Vigie',
  appearance: 'robot',
  bodyColor: '#E2E8F0',
  accentColor: '#1D4ED8',
  eyeShape: 'round',
  mouthShape: 'smile',
  accessory: 'antenna',
  animIntensity: 'normal',
};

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
