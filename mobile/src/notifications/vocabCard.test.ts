import type { Word } from '../data/types';
import { buildVocabCardText } from './vocabCard';
import wordsFr from './wordsFr.json';
import wordsJson from '../data/words.json';

const casa = { id: 'casa', spanish: 'casa', english: 'house', partOfSpeech: 'nom', gender: 'féminin', exampleEs: 'Es mi casa.', exampleEn: 'It is my house.' } as Word;

describe('buildVocabCardText', () => {
  it('pose la question en français et révèle le mot espagnol avec son genre', () => {
    const card = buildVocabCardText(casa, 'maison');
    expect(card.questionTitle).toBe('maison');
    expect(card.answerTitle).toBe('casa (f.)');
    expect(card.answerBody).toContain('Es mi casa.');
  });

  it("retombe sur l'anglais pour un mot sans traduction française", () => {
    expect(buildVocabCardText(casa, undefined).questionTitle).toBe('house');
  });
});

describe('wordsFr.json', () => {
  it('couvre tous les mots du bundle avec une traduction non vide', () => {
    const fr = wordsFr as Record<string, string>;
    const missing = (wordsJson as { id: string }[]).filter((w) => !fr[w.id]?.trim()).map((w) => w.id);
    expect(missing).toEqual([]);
  });
});
