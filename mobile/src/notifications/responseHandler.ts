import * as Notifications from 'expo-notifications';
import {
  getConjugationCardById,
  getWordWithCard,
  logConjugationReview,
  logReview,
  updateCard,
  updateConjugationCard,
} from '../data/database';
import type { LexisDb } from '../data/dbTypes';
import { getSettings } from '../data/settings';
import { review } from '../sm2/engine';
import type { SM2Grade } from '../sm2/types';
import { GRADE_ACTIONS, GRADE_CATEGORY, REVEAL_ACTION } from './categories';
import type { NotificationPayload } from './queue';
import { refillNotificationQueue } from './queue';

const ACTION_TO_GRADE: Record<string, SM2Grade> = {
  [GRADE_ACTIONS.again]: 'again',
  [GRADE_ACTIONS.hard]: 'hard',
  [GRADE_ACTIONS.good]: 'good',
  [GRADE_ACTIONS.easy]: 'easy',
};

export type NotificationOutcome =
  | { kind: 'ignored' }
  | { kind: 'revealed'; cardId: string }
  | { kind: 'graded'; cardId: string; grade: SM2Grade };

/** Applique une note à la bonne carte selon son domaine. `false` si la
 * carte n'existe plus (contenu retiré entre-temps). */
async function gradeCard(db: LexisDb, payload: NotificationPayload, grade: SM2Grade, now: Date): Promise<boolean> {
  if (payload.domain === 'vocab') {
    const row = await getWordWithCard(db, payload.cardId);
    if (!row) return false;
    await updateCard(db, payload.cardId, review(row.card, grade, now));
    await logReview(db, payload.cardId, grade, now);
    return true;
  }
  const row = await getConjugationCardById(db, payload.cardId);
  if (!row) return false;
  await updateConjugationCard(db, payload.cardId, review(row.card, grade, now));
  await logConjugationReview(db, payload.cardId, grade, now);
  return true;
}

/** Traite un tap sur un bouton de notification :
 * - « Ver respuesta » → 2e notification (la réponse + 4 boutons de note),
 *   construite depuis le payload, sans toucher la base ;
 * - une note → SM-2 + journal, puis rechargement de la file.
 * Ne plante jamais sur une action/un payload inconnu : `ignored`. */
export async function handleNotificationResponse(
  db: LexisDb,
  response: Notifications.NotificationResponse,
  now: Date = new Date()
): Promise<NotificationOutcome> {
  const payload = response.notification.request.content.data as Partial<NotificationPayload> | undefined;
  if (!payload?.cardId || (payload.domain !== 'vocab' && payload.domain !== 'conjugation')) return { kind: 'ignored' };
  const full = payload as NotificationPayload;

  if (response.actionIdentifier === REVEAL_ACTION) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: full.answerTitle,
        body: full.answerBody,
        categoryIdentifier: GRADE_CATEGORY,
        data: full,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 1, repeats: false },
    });
    return { kind: 'revealed', cardId: full.cardId };
  }

  const grade = ACTION_TO_GRADE[response.actionIdentifier];
  if (!grade) return { kind: 'ignored' };
  if (!(await gradeCard(db, full, grade, now))) return { kind: 'ignored' };

  await refillNotificationQueue(db, await getSettings(db), now);
  return { kind: 'graded', cardId: full.cardId, grade };
}
