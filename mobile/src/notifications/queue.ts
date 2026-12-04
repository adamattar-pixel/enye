import * as Notifications from 'expo-notifications';
import type { LexisDb } from '../data/dbTypes';
import type { AppSettings } from '../data/settings';
import { buildNotificationCards } from './cards';
import { REVIEW_CATEGORY } from './categories';
import { MAX_PENDING_NOTIFICATIONS, planSlots } from './plan';

/** Payload porté par chaque notification (lu par `responseHandler.ts`). */
export interface NotificationPayload extends Record<string, unknown> {
  domain: 'vocab' | 'conjugation';
  cardId: string;
  answerTitle: string;
  answerBody: string;
}

/** Recharge la file : annule tout, replanifie les cartes dues sur la
 * grille fixe de la fenêtre (ex. 10:00–18:00 toutes les 30 min). À appeler
 * à l'ouverture, après chaque note, et depuis la tâche de fond. Renvoie le
 * nombre de notifications programmées. */
export async function refillNotificationQueue(
  db: LexisDb,
  settings: AppSettings,
  now: Date = new Date()
): Promise<number> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!settings.notificationsEnabled) return 0;

  const slots = planSlots(
    now,
    {
      startHour: settings.windowStartHour,
      startMinute: settings.windowStartMinute,
      endHour: settings.windowEndHour,
      endMinute: settings.windowEndMinute,
    },
    settings.notificationIntervalMinutes,
    MAX_PENDING_NOTIFICATIONS
  );
  if (slots.length === 0) return 0;

  const cards = await buildNotificationCards(db, settings, now, slots.length);
  const count = Math.min(cards.length, slots.length);

  await Promise.all(
    cards.slice(0, count).map((card, i) => {
      const payload: NotificationPayload = {
        domain: card.domain,
        cardId: card.cardId,
        answerTitle: card.answerTitle,
        answerBody: card.answerBody,
      };
      return Notifications.scheduleNotificationAsync({
        content: {
          title: card.questionTitle,
          body: card.questionBody,
          categoryIdentifier: REVIEW_CATEGORY,
          data: payload,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: slots[i] },
      });
    })
  );
  return count;
}
