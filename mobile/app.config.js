/**
 * Config Expo dynamique, par-dessus `app.json`. Ajoute l'extension de
 * notification (cible Xcode générée par `@bacons/apple-targets` depuis
 * `targets/`) sauf si `LEXIS_NO_EXTENSION=1` — profil EAS de secours
 * `production-safe` (voir eas.json) si le build de l'extension Swift
 * échoue : l'app marche alors avec les boutons de notification standard.
 */
module.exports = ({ config }) => {
  const withExtension = process.env.LEXIS_NO_EXTENSION !== '1';
  // Optionnel : le Team ID Apple (developer.apple.com → Membership). Sans
  // lui EAS signe quand même via son propre compte lié ; le plugin de
  // cible avertit seulement qu'il est absent.
  const appleTeamId = process.env.APPLE_TEAM_ID ?? 'R7ST644NRA';
  return {
    ...config,
    ios: appleTeamId ? { ...config.ios, appleTeamId } : config.ios,
    plugins: withExtension ? [...(config.plugins ?? []), '@bacons/apple-targets'] : config.plugins,
  };
};
