import * as Notifications from 'expo-notifications';
import { replacePendingScheduledNotifications } from '../data/database';
import type { LexisDb } from '../data/dbTypes';
import type { AppSettings } from '../data/settings';
import { buildNotificationCards } from './cards';
import { REVIEW_CATEGORY } from './categories';
import { MAX_PENDING_NOTIFICATIONS, planSlots } from './plan';

/** Payload porté par chaque notification (lu par l'extension Swift et par
 * `responseHandler.ts`). Les noms de champs sont lus tels quels côté Swift
 * (`targets/notification-content/NotificationViewController.swift`). */
export interface NotificationPayload extends Record<string, unknown> {
  domain: 'vocab' | 'conjugation';
  cardId: string;
  detail: string;
  answerTitle: string;
  answerBody: string;
}

/** Identifiant stable d'une notification, dérivé de son créneau (uniques
 * car un seul créneau par instant). */
export const notificationIdForSlot = (slot: Date) => `lx-${slot.getTime()}`;

/** Recharge la file : annule les notifications en attente, replanifie les
 * cartes dues sur la grille fixe de la fenêtre (ex. 10:00–18:00 toutes les
 * 30 min) et enregistre le miroir en base. À appeler via `syncNotifications`
 * (qui applique d'abord les notes données depuis l'écran verrouillé).
 * Renvoie le nombre de notifications programmées. */
export async function refillNotificationQueue(
  db: LexisDb,
  settings: AppSettings,
  now: Date = new Date()
): Promise<number> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!settings.notificationsEnabled) {
    await replacePendingScheduledNotifications(db, [], now);
    return 0;
  }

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

  const cards = slots.length === 0 ? [] : await buildNotificationCards(db, settings, now, slots.length);
  const scheduled = cards.map((card, i) => ({ card, slot: slots[i] }));

  // Miroir AVANT la programmation : si l'app est tuée entre les deux, une
  // ligne sans notification est inoffensive (purgée), l'inverse perdrait
  // une note donnée depuis l'écran verrouillé.
  await replacePendingScheduledNotifications(
    db,
    scheduled.map(({ card, slot }) => ({
      id: notificationIdForSlot(slot),
      domain: card.domain,
      cardId: card.cardId,
      fireDate: slot,
    })),
    now
  );

  await Promise.all(
    scheduled.map(({ card, slot }) => {
      const payload: NotificationPayload = {
        domain: card.domain,
        cardId: card.cardId,
        detail: card.detail,
        answerTitle: card.answerTitle,
        answerBody: card.answerBody,
      };
      return Notifications.scheduleNotificationAsync({
        identifier: notificationIdForSlot(slot),
        content: {
          title: card.questionTitle,
          body: card.questionBody,
          categoryIdentifier: REVIEW_CATEGORY,
          data: payload,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: slot },
      });
    })
  );
  return scheduled.length;
}
