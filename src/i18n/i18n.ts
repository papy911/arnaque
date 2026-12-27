import frDict from './fr.json';
import woDict from './wo.json';

export type AppLang = 'fr' | 'wo';
export type TranslationKey = keyof typeof frDict;

export const UNTRANSLATED_MARKER = 'à traduire';

/**
 * Retourne le texte traduit sans jamais inventer de wolof :
 * si la clé dans wo.json vaut encore "à traduire", affiche le français suivi d'un repère sobre.
 */
export function t(key: TranslationKey, lang: AppLang): string {
  if (lang === 'fr') {
    return frDict[key];
  }
  const woVal = woDict[key];
  if (woVal && woVal !== UNTRANSLATED_MARKER) {
    return woVal;
  }
  return `${frDict[key]} [à traduire]`;
}

export function isKeyUntranslatedInWolof(key: TranslationKey): boolean {
  return woDict[key] === UNTRANSLATED_MARKER;
}

export function getMissingWolofKeys(): Array<{ key: TranslationKey; fr: string }> {
  return (Object.keys(frDict) as TranslationKey[])
    .filter((k) => woDict[k] === UNTRANSLATED_MARKER)
    .map((k) => ({ key: k, fr: frDict[k] }));
}
