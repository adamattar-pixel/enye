import * as Notifications from 'expo-notifications';
import { deleteScheduledNotification, getScheduledNotification } from '../data/database';
import type { LexisDb } from '../data/dbTypes';
import type { SM2Grade } from '../sm2/types';
import { GRADE_ACTIONS, GRADE_CATEGORY, REVEAL_ACTION } from './categories';
import { gradeCard, parseGrade } from './gradeCard';
import type { NotificationPayload } from './queue';
import { clearSharedGrade, readSharedGrade } from './sharedGrades';
import { syncNotifications } from './sync';

const ACTION_TO_GRADE: Record<string, SM2Grade> = {
  [GRADE_ACTIONS.again]: 'again',
  [GRADE_ACTIONS.hard]: 'hard',
  [GRADE_ACTIONS.good]: 'good',
  [GRADE_ACTIONS.easy]: 'easy',
};

/** Préfixe de la 2e notification (la réponse) du repli sans extension :
 * l'identifiant d'origine s'en déduit pour retrouver la ligne miroir. */
const ANSWER_PREFIX = 'answer:';

const LAST_RESPONSE_KEY = 'lastNotificationResponse';

/** `getLastNotificationResponseAsync()` renvoie la même réponse à chaque
 * lancement tant qu'aucune autre n'est arrivée, et le listener « à chaud »
 * peut déjà l'avoir traitée : on mémorise la dernière traitée (identifiant
 * de notification + action) pour ne jamais rejouer un « Ver respuesta ». */
async function alreadyHandled(db: LexisDb, key: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?;', LAST_RESPONSE_KEY);
  return row?.value === key;
}

async function markHandled(db: LexisDb, key: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
    LAST_RESPONSE_KEY,
    key
  );
}

export type NotificationOutcome =
  | { kind: 'ignored' }
  | { kind: 'revealed'; cardId: string }
  | { kind: 'graded'; cardId: string; grade: SM2Grade };

/** Traite un tap sur un bouton de notification (reçu quand l'app est lancée
 * ou réveillée) :
 * - « Ver respuesta » (repli sans extension) → 2e notification avec la
 *   réponse et 4 boutons, construite depuis le payload ;
 * - une note → appliquée UNE seule fois : seule la ligne miroir fait foi.
 *   Si l'extension a déjà écrit la note dans l'App Group, c'est celle-là
 *   (avec l'heure réelle du tap) qui est utilisée ; si la ligne a déjà été
 *   consommée (note déjà appliquée par `drainSharedGrades`), rien n'est refait.
 * Ne plante jamais sur une action/un payload inconnu : `ignored`. */
export async function handleNotificationResponse(
  db: LexisDb,
  response: Notifications.NotificationResponse,
  now: Date = new Date()
): Promise<NotificationOutcome> {
  const request = response.notification.request;
  const payload = request.content.data as Partial<NotificationPayload> | undefined;
  if (!payload?.cardId || (payload.domain !== 'vocab' && payload.domain !== 'conjugation')) return { kind: 'ignored' };
  const full = payload as NotificationPayload;
  const handledKey = `${request.identifier}|${response.actionIdentifier}`;
  if (await alreadyHandled(db, handledKey)) return { kind: 'ignored' };
  await markHandled(db, handledKey);
  const originalId = request.identifier.startsWith(ANSWER_PREFIX)
    ? request.identifier.slice(ANSWER_PREFIX.length)
    : request.identifier;

  if (response.actionIdentifier === REVEAL_ACTION) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${ANSWER_PREFIX}${originalId}`,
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

  const actionGrade = ACTION_TO_GRADE[response.actionIdentifier];
  if (!actionGrade) return { kind: 'ignored' };

  const row = await getScheduledNotification(db, originalId);
  if (!row) return { kind: 'ignored' }; // déjà appliquée (ou notification inconnue)

  const shared = readSharedGrade(originalId);
  const grade = parseGrade(shared?.grade) ?? actionGrade;
  const applied = await gradeCard(db, row.domain, row.cardId, grade, shared?.at ?? now);
  await deleteScheduledNotification(db, originalId);
  clearSharedGrade(originalId);
  if (!applied) return { kind: 'ignored' };

  await syncNotifications(db, now);
  return { kind: 'graded', cardId: row.cardId, grade };
}
