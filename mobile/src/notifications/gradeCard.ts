import {
  getConjugationCardById,
  getWordWithCard,
  logConjugationReview,
  logReview,
  updateCard,
  updateConjugationCard,
} from '../data/database';
import type { LexisDb } from '../data/dbTypes';
import { review } from '../sm2/engine';
import type { SM2Grade } from '../sm2/types';

export type NotificationDomain = 'vocab' | 'conjugation';

/** Applique une note SM-2 à la bonne carte selon son domaine (même
 * séquence que les sessions : `review` → mise à jour → journal). `false`
 * si la carte n'existe plus (contenu retiré entre-temps). */
export async function gradeCard(
  db: LexisDb,
  domain: NotificationDomain,
  cardId: string,
  grade: SM2Grade,
  at: Date
): Promise<boolean> {
  if (domain === 'vocab') {
    const row = await getWordWithCard(db, cardId);
    if (!row) return false;
    await updateCard(db, cardId, review(row.card, grade, at));
    await logReview(db, cardId, grade, at);
    return true;
  }
  const row = await getConjugationCardById(db, cardId);
  if (!row) return false;
  await updateConjugationCard(db, cardId, review(row.card, grade, at));
  await logConjugationReview(db, cardId, grade, at);
  return true;
}

export const VALID_GRADES: readonly SM2Grade[] = ['again', 'hard', 'good', 'easy'];

export function parseGrade(value: string | null | undefined): SM2Grade | null {
  return VALID_GRADES.find((g) => g === value) ?? null;
}
