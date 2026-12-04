/** Fenêtre quotidienne d'envoi des notifications (heure locale). */
export interface DailyWindow {
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
}

/** Plafond iOS : 64 notifications locales en attente — on reste en
 * dessous avec de la marge (voir `queue.ts`). */
export const MAX_PENDING_NOTIFICATIONS = 60;

/** Marge minimale avant le premier créneau, pour ne pas programmer une
 * notification « dans le passé » au moment où l'appel est fait. */
const MIN_LEAD_MS = 10_000;

/**
 * Créneaux d'envoi à intervalle FIXE, alignés sur le début de fenêtre
 * (ex. 10:00, 10:30, 11:00… jusqu'à 18:00 inclus pour 30 min) — pas
 * d'aléa : l'utilisateur veut un intervalle précis (Decision 017). Les
 * créneaux sont stables d'un recalcul à l'autre (grille ancrée sur
 * l'heure de début), donc recharger la file ne décale jamais les
 * horaires, seulement quelle carte tombe sur quel créneau.
 *
 * Renvoie au plus `count` dates strictement futures, jour après jour.
 * Une fenêtre invalide (fin ≤ début) ou un intervalle < 1 min renvoie [].
 */
export function planSlots(now: Date, window: DailyWindow, intervalMinutes: number, count: number): Date[] {
  const startTotal = window.startHour * 60 + window.startMinute;
  const endTotal = window.endHour * 60 + window.endMinute;
  if (!(intervalMinutes >= 1) || endTotal <= startTotal || count <= 0) return [];

  const slots: Date[] = [];
  const earliest = now.getTime() + MIN_LEAD_MS;
  // Plafond de sécurité : 400 jours suffisent largement pour 60 créneaux
  // même avec un intervalle de plusieurs heures.
  for (let dayOffset = 0; dayOffset < 400 && slots.length < count; dayOffset++) {
    for (let minute = startTotal; minute <= endTotal && slots.length < count; minute += intervalMinutes) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, 0, minute, 0, 0);
      if (date.getTime() >= earliest) slots.push(date);
    }
  }
  return slots;
}

/** Alterne deux listes (a0, b0, a1, b1…) ; quand l'une est épuisée, le
 * reste de l'autre suit. Sert à mélanger vocabulaire et conjugaison. */
export function interleave<T>(a: T[], b: T[]): T[] {
  const result: T[] = [];
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i++) {
    if (i < a.length) result.push(a[i]);
    if (i < b.length) result.push(b[i]);
  }
  return result;
}
