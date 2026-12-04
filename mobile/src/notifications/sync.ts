import type { LexisDb } from '../data/dbTypes';
import { getSettings } from '../data/settings';
import { refillNotificationQueue } from './queue';
import { drainSharedGrades } from './sharedGrades';

/** Point d'entrée unique pour « remettre les notifications à jour » :
 * applique d'abord les notes données depuis l'écran verrouillé (pour que
 * les cartes déjà notées ne soient pas reprogrammées), puis recharge la
 * file. Utilisé à l'ouverture, au retour au premier plan, dans la tâche de
 * fond et après chaque réponse. */
export async function syncNotifications(db: LexisDb, now: Date = new Date()): Promise<number> {
  await drainSharedGrades(db, now);
  return refillNotificationQueue(db, await getSettings(db), now);
}
