import type { Word } from '../data/types';

/** Carte de notification vocabulaire : on lit le français et on devine le
 * mot espagnol (demandé le 2026-12-04). `french` vient de
 * `wordsFr.json` ; un mot ajouté par l'utilisateur n'y figure pas — on
 * retombe alors sur l'anglais plutôt que de ne rien notifier. */
export function buildVocabCardText(word: Word, french: string | undefined) {
  const prompt = french ?? word.english;
  const article = word.gender === 'féminin' ? ' (f.)' : word.gender === 'masculin' ? ' (m.)' : '';
  return {
    questionTitle: prompt,
    questionBody: `Quel est le mot espagnol ? Touche « Ver respuesta ».`,
    detail: word.partOfSpeech,
    answerTitle: `${word.spanish}${article}`,
    answerBody: `${prompt} · ${word.english}\n${word.exampleEs}\n${word.exampleEn}`,
  };
}
