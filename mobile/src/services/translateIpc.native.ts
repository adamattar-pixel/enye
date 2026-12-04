import { isTranslationAvailable, translateSentence as translateDirect } from './translate';

/**
 * Version iPhone de `translateIpc.ts` : pas de CORS sur natif, donc appel
 * direct à `translate.ts` (même signature async que la version desktop).
 * Limite connue : la clé DeepL (`EXPO_PUBLIC_*`) est embarquée dans le
 * binaire donc extractible — acceptable pour un usage perso, à ne pas
 * réutiliser pour une distribution publique.
 */
export function translateSentence(text: string): Promise<string | null> {
  return translateDirect(text);
}

export function checkTranslationAvailable(): Promise<boolean> {
  return Promise.resolve(isTranslationAvailable());
}
