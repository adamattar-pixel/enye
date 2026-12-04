import type { LexisDb } from '../data/dbTypes';

/** Desktop/web : pas de notifications locales (voir `settingsBridge.native.ts`).
 * Même API des deux côtés pour que `SettingsScreen` reste unique. */
export const NOTIFICATIONS_SUPPORTED = false;

export interface NotificationStatus {
  permission: 'granted' | 'denied' | 'undetermined';
  pending: number;
  next: Date | null;
}

export async function afterSettingsSaved(_db: LexisDb): Promise<void> {}

export async function getNotificationStatus(_db: LexisDb): Promise<NotificationStatus> {
  return { permission: 'undetermined', pending: 0, next: null };
}

export async function sendTestNotification(_db: LexisDb): Promise<string> {
  return 'Les notifications ne sont disponibles que sur iPhone.';
}
