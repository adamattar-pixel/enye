import * as BackgroundTask from 'expo-background-task';
import * as SQLite from 'expo-sqlite';
import * as TaskManager from 'expo-task-manager';
import { DB_NAME, migrateDbIfNeeded } from '../data/database';
import { syncNotifications } from './sync';

export const REFILL_TASK = 'lexis-refill-notifications';

/** Tâche de fond : applique les notes de l'écran verrouillé et recharge la
 * file même si l'app n'est pas ouverte, pour que les notifications
 * continuent les jours suivants. iOS décide du moment exact d'exécution
 * (pas d'heure garantie) — voir Decision 017. Doit être définie au
 * chargement du module (portée globale). */
TaskManager.defineTask(REFILL_TASK, async () => {
  try {
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    await migrateDbIfNeeded(db);
    await syncNotifications(db);
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerRefillTask(): Promise<void> {
  await BackgroundTask.registerTaskAsync(REFILL_TASK, { minimumInterval: 60 });
}
