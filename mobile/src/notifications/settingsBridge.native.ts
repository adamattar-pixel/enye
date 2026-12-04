import * as Notifications from 'expo-notifications';
import type { LexisDb } from '../data/dbTypes';
import { getSettings } from '../data/settings';
import { buildNotificationCards } from './cards';
import { REVIEW_CATEGORY, ensurePermissions } from './categories';
import type { NotificationPayload } from './queue';
import { syncNotifications } from './sync';

export const NOTIFICATIONS_SUPPORTED = true;

export interface NotificationStatus {
  permission: 'granted' | 'denied' | 'undetermined';
  pending: number;
  next: Date | null;
}

/** Après un changement de réglages (fenêtre, intervalle, activation) :
 * replanifie la file avec les nouvelles valeurs. */
export async function afterSettingsSaved(db: LexisDb): Promise<void> {
  await syncNotifications(db);
}

export async function getNotificationStatus(db: LexisDb): Promise<NotificationStatus> {
  const [permissions, pending, next] = await Promise.all([
    Notifications.getPermissionsAsync(),
    Notifications.getAllScheduledNotificationsAsync(),
    db.getFirstAsync<{ fire_date: string | null }>(
      'SELECT MIN(fire_date) AS fire_date FROM scheduled_notifications WHERE fire_date > ?;',
      new Date().toISOString()
    ),
  ]);
  return {
    permission: permissions.granted ? 'granted' : permissions.canAskAgain ? 'undetermined' : 'denied',
    pending: pending.length,
    next: next?.fire_date ? new Date(next.fire_date) : null,
  };
}

/** Programme tout de suite (dans 5 s) la notification d'une vraie carte
 * due, par le même chemin que les notifications normales (miroir en base
 * inclus) — sert à vérifier la carte dépliée et les boutons sans attendre
 * 10h. Renvoie un message à afficher. */
export async function sendTestNotification(db: LexisDb): Promise<string> {
  if (!(await ensurePermissions())) {
    return 'Notifications refusées : active-les dans Réglages iOS → Lexis → Notifications.';
  }
  const now = new Date();
  const [card] = await buildNotificationCards(db, await getSettings(db), now, 1);
  if (!card) return 'Aucune carte due pour le moment : pas de notification de test possible.';

  const fireDate = new Date(now.getTime() + 5000);
  const id = `lx-test-${now.getTime()}`;
  const payload: NotificationPayload = {
    domain: card.domain,
    cardId: card.cardId,
    detail: card.detail,
    answerTitle: card.answerTitle,
    answerBody: card.answerBody,
  };
  await db.runAsync(
    'INSERT OR REPLACE INTO scheduled_notifications (id, domain, card_id, fire_date) VALUES (?, ?, ?, ?);',
    id,
    card.domain,
    card.cardId,
    fireDate.toISOString()
  );
  await Notifications.scheduleNotificationAsync({
    identifier: id,
    content: { title: card.questionTitle, body: card.questionBody, categoryIdentifier: REVIEW_CATEGORY, data: payload },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireDate },
  });
  return 'Notification de test programmée dans 5 secondes : verrouille l’écran puis déplie-la (appui long).';
}
