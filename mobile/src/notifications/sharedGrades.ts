import { ExtensionStorage } from '@bacons/apple-targets';
import { deleteScheduledNotification, getFiredScheduledNotifications } from '../data/database';
import type { LexisDb } from '../data/dbTypes';
import { gradeCard, parseGrade } from './gradeCard';

/** App Group partagé avec l'extension de notification (voir
 * `targets/notification-content/` et `app.json` → entitlements). */
export const APP_GROUP = 'group.com.lexis.mobile';

const storage = new ExtensionStorage(APP_GROUP);

export const gradeKey = (notificationId: string) => `grade.${notificationId}`;
export const gradeAtKey = (notificationId: string) => `gradeAt.${notificationId}`;

/** Lit la note que l'extension a écrite pour cette notification, si elle
 * existe, avec l'heure du tap (pour journaliser la vraie date). */
export function readSharedGrade(notificationId: string): { grade: string; at: Date } | null {
  const grade = storage.get(gradeKey(notificationId));
  if (!grade) return null;
  const rawAt = Number(storage.get(gradeAtKey(notificationId)));
  return { grade, at: Number.isFinite(rawAt) && rawAt > 0 ? new Date(rawAt * 1000) : new Date() };
}

export function clearSharedGrade(notificationId: string): void {
  storage.remove(gradeKey(notificationId));
  storage.remove(gradeAtKey(notificationId));
}

/** Applique toutes les notes données depuis l'écran verrouillé (écrites
 * par l'extension) qui n'ont pas encore été prises en compte. Idempotent :
 * la ligne miroir est supprimée en même temps que la note est appliquée,
 * donc un second passage (ou la transmission de l'action à l'app) ne
 * compte jamais deux fois. Renvoie le nombre de notes appliquées. */
export async function drainSharedGrades(db: LexisDb, now: Date = new Date()): Promise<number> {
  const fired = await getFiredScheduledNotifications(db, now);
  let applied = 0;
  for (const row of fired) {
    const shared = readSharedGrade(row.id);
    if (!shared) continue;
    const grade = parseGrade(shared.grade);
    if (grade && (await gradeCard(db, row.domain, row.cardId, grade, shared.at))) applied++;
    await deleteScheduledNotification(db, row.id);
    clearSharedGrade(row.id);
  }
  return applied;
}
