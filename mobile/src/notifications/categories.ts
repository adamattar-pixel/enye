import * as Notifications from 'expo-notifications';

/** 1re notification (la question) : un bouton pour révéler. */
export const REVIEW_CATEGORY = 'review';
export const REVEAL_ACTION = 'reveal';

/** 2e notification (la réponse), programmée depuis le handler de la 1re. */
export const GRADE_CATEGORY = 'grade';
export const GRADE_ACTIONS = { again: 'again', hard: 'hard', good: 'good', easy: 'easy' } as const;

export async function ensurePermissions(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return requested.granted;
}

/** Boutons natifs iOS (repli standard). `opensAppToForeground: false` :
 * l'action est traitée sans ouvrir l'app. La version aux couleurs de
 * l'app (extension de contenu) viendra en plus de celle-ci. */
export async function registerCategories(): Promise<void> {
  await Notifications.setNotificationCategoryAsync(REVIEW_CATEGORY, [
    { identifier: REVEAL_ACTION, buttonTitle: 'Ver respuesta', options: { opensAppToForeground: false } },
  ]);
  await Notifications.setNotificationCategoryAsync(GRADE_CATEGORY, [
    { identifier: GRADE_ACTIONS.again, buttonTitle: 'Otra vez', options: { opensAppToForeground: false } },
    { identifier: GRADE_ACTIONS.hard, buttonTitle: 'Difícil', options: { opensAppToForeground: false } },
    { identifier: GRADE_ACTIONS.good, buttonTitle: 'Bien', options: { opensAppToForeground: false } },
    { identifier: GRADE_ACTIONS.easy, buttonTitle: 'Fácil', options: { opensAppToForeground: false } },
  ]);
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});
