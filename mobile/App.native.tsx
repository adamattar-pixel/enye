import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, SafeAreaView, StyleSheet, Text, useColorScheme } from 'react-native';
import * as SQLite from 'expo-sqlite';
import * as Notifications from 'expo-notifications';
import { setAudioModeAsync } from 'expo-audio';
import {
  DB_NAME,
  migrateDbIfNeeded,
  importMissingWords,
  resyncWordTags,
  importMissingConjugationCards,
  importMissingExpressionCards,
  importMissingReadingCards,
} from './src/data/database';
import type { LexisDb } from './src/data/dbTypes';
import { parseWords } from './src/data/wordRepository';
import wordsJson from './src/data/words.json';
import { conjugationVerbs } from './src/conjugation/data';
import { expressions } from './src/expressions/data';
import { readingTexts } from './src/reading/data';
import { TranscriptFetcherHost } from './src/listening/TranscriptFetcher';
import { ensurePermissions, registerCategories } from './src/notifications/categories';
import { registerRefillTask } from './src/notifications/backgroundTask';
import { syncNotifications } from './src/notifications/sync';
import { handleNotificationResponse } from './src/notifications/responseHandler';
import { RootTabs } from './src/navigation/RootTabs';
import { ThemeProvider, solYSombraDark, solYSombraLight } from './src/theme/solYSombra';

/**
 * Cible iPhone (build cloud EAS, voir docs/DECISIONS.md Decision 017) —
 * `App.tsx` reste la cible desktop/web (Electron, base via IPC). Metro
 * choisit ce fichier `.native.tsx` automatiquement sur iOS.
 *
 * Contrairement au desktop (import fait dans le process principal Electron
 * avant la fenêtre), ici la base `expo-sqlite` est ouverte et alimentée
 * dans le renderer lui-même : même séquence que `electron/main.ts#initDatabase`,
 * derrière un écran de chargement. Le premier lancement importe ~6000 mots
 * et ~64k cartes de conjugaison — durée non mesurée sur iPhone (voir
 * docs/AUDIT.md), les lancements suivants ne complètent que le delta.
 *
 * Les notifications (étape 4 du plan) se brancheront ici, après le
 * `setDb`, sans retarder l'affichage.
 */
export default function App() {
  const systemScheme = useColorScheme();
  const loadingTheme = systemScheme === 'dark' ? solYSombraDark : solYSombraLight;
  const [db, setDb] = useState<LexisDb | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const database = await SQLite.openDatabaseAsync(DB_NAME);
      await migrateDbIfNeeded(database);

      const parsedWords = parseWords(wordsJson);
      await importMissingWords(database, parsedWords);
      // Ne réécrit que les tags qui diffèrent du bundle : no-op rapide
      // une fois synchronisés (voir database.ts#resyncWordTags).
      await resyncWordTags(database, parsedWords);
      await importMissingConjugationCards(database, conjugationVerbs);
      await importMissingExpressionCards(database, expressions);
      await importMissingReadingCards(database, readingTexts);

      // Bug connu d'expo-speech sur iOS : sans mode audio explicite, la
      // prononciation peut rester muette (https://github.com/expo/expo/issues/8235).
      await setAudioModeAsync({ playsInSilentMode: true });

      await registerCategories();

      // Réponse reçue pendant que l'app était tuée (relancée par le tap) :
      // les réponses « à chaud » passent par le listener plus bas.
      const lastResponse = await Notifications.getLastNotificationResponseAsync();
      if (lastResponse) await handleNotificationResponse(database, lastResponse);

      setDb(database);

      // Après l'affichage : ni la boîte de dialogue de permission ni le
      // rechargement de la file ne doivent retarder l'écran. La file n'est
      // programmée qu'une fois la permission connue. Échecs non bloquants.
      ensurePermissions()
        .then(() => syncNotifications(database))
        .catch((error) => console.warn('Rechargement des notifications échoué', error));
      registerRefillTask().catch((error) => console.warn('Tâche de fond non enregistrée', error));
    })().catch((error) => {
      console.error('Initialisation de la base échouée', error);
      setInitError(error instanceof Error ? error.message : String(error));
    });
  }, []);

  useEffect(() => {
    if (!db) return;
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      handleNotificationResponse(db, response).catch((error) => console.warn('Réponse de notification échouée', error));
    });
    // Retour au premier plan : applique les notes données depuis l'écran
    // verrouillé puis recharge la file.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        syncNotifications(db).catch((error) => console.warn('Synchronisation des notifications échouée', error));
      }
    });
    return () => {
      subscription.remove();
      appState.remove();
    };
  }, [db]);

  if (!db) {
    return (
      <SafeAreaView style={[styles.loading, { backgroundColor: loadingTheme.cardBackground }]}>
        {initError ? (
          <Text style={[styles.message, { color: loadingTheme.wordText }]}>
            {`Impossible de préparer la base de données.\n\n${initError}`}
          </Text>
        ) : (
          <>
            <ActivityIndicator color={loadingTheme.buttonFilled} />
            <Text style={[styles.message, { color: loadingTheme.metaText }]}>
              {'Préparation de ta bibliothèque…\nLe tout premier lancement peut prendre une minute.'}
            </Text>
          </>
        )}
      </SafeAreaView>
    );
  }

  return (
    <ThemeProvider db={db}>
      <RootTabs db={db} />
      <TranscriptFetcherHost />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  message: { marginTop: 16, textAlign: 'center', fontSize: 14, lineHeight: 20 },
});
