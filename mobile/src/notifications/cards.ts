import { getConjugationVerb } from '../conjugation/data';
import { TENSE_LABELS, personLabelsForTense } from '../conjugation/types';
import { getDueCardsSplit, getDueConjugationCardsSplit } from '../data/database';
import type { LexisDb } from '../data/dbTypes';
import type { AppSettings } from '../data/settings';
import { interleave } from './plan';

export type NotificationDomain = 'vocab' | 'conjugation';

/** Une carte prête à être notifiée : question (1re notification) et
 * réponse (2e notification, après « Voir la réponse »). Tout est embarqué
 * dans la notification elle-même pour que la révélation ne dépende ni de
 * la base ni d'un réveil de l'app. */
export interface NotificationCard {
  domain: NotificationDomain;
  /** Id SM-2 : id du mot, ou `verbId:tense:person`. */
  cardId: string;
  questionTitle: string;
  questionBody: string;
  /** Ligne de contexte pour la carte personnalisée (ex. le temps de conjugaison). */
  detail: string;
  answerTitle: string;
  answerBody: string;
}

/** Cartes dues vocabulaire + conjugaison, alternées, plafonnées à `limit`.
 * Réutilise les sélecteurs des sessions de révision (mêmes plafonds
 * nouvelles/révisions, mêmes filtres thèmes/niveaux/temps désactivés). */
export async function buildNotificationCards(
  db: LexisDb,
  settings: AppSettings,
  now: Date,
  limit: number
): Promise<NotificationCard[]> {
  const [vocabRows, conjugationRows] = await Promise.all([
    getDueCardsSplit(db, now, settings),
    getDueConjugationCardsSplit(db, now, settings),
  ]);

  const vocab: NotificationCard[] = vocabRows.map(({ word }) => ({
    domain: 'vocab',
    cardId: word.id,
    questionTitle: word.spanish,
    questionBody: 'Toca «Ver respuesta» para revelar.',
    detail: word.partOfSpeech,
    answerTitle: `${word.spanish} → ${word.english}`,
    answerBody: `${word.exampleEs}\n${word.exampleEn}`,
  }));

  const conjugation: NotificationCard[] = [];
  for (const row of conjugationRows) {
    const verb = getConjugationVerb(row.verbId);
    const form = verb?.forms[row.tense]?.[row.person];
    // Contenu absent du bundle (verbe retiré) : on saute plutôt que de
    // notifier une carte sans réponse.
    if (!verb || !form) continue;
    const person = personLabelsForTense(row.tense)[row.person];
    conjugation.push({
      domain: 'conjugation',
      cardId: row.cardId,
      questionTitle: `${verb.infinitive} · ${person}`,
      questionBody: `${TENSE_LABELS[row.tense]}\nToca «Ver respuesta» para revelar.`,
      detail: TENSE_LABELS[row.tense],
      answerTitle: `${person} ${form}`,
      answerBody: `${verb.infinitive} (${verb.english}) · ${TENSE_LABELS[row.tense]}`,
    });
  }

  return interleave(vocab, conjugation).slice(0, limit);
}
