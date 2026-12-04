/** Extension de contenu de notification (carte aux couleurs Sol y Sombra
 * quand on déplie la notification). Voir docs/DECISIONS.md Decision 017. */
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'notification-content',
  name: 'LexisNotificationContent',
  displayName: 'Lexis',
  deploymentTarget: '15.1',
  entitlements: {
    // Même App Group que l'app (app.json → ios.entitlements) : c'est par là
    // que l'extension transmet la note donnée depuis l'écran verrouillé.
    'com.apple.security.application-groups': ['group.com.lexis.mobile'],
  },
};
