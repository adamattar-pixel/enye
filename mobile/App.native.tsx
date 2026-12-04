import { useEffect, useState } from 'react';
import { ActivityIndicator, SafeAreaView, StyleSheet, useColorScheme } from 'react-native';
import * as SQLite from 'expo-sqlite';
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

      setDb(database);
    })().catch((error) => {
      // Pas d'écran d'erreur dédié pour l'instant : on évite au moins
      // le rejet de promesse silencieux.
      console.error('Initialisation de la base échouée', error);
    });
  }, []);

  if (!db) {
    return (
      <SafeAreaView style={[styles.loading, { backgroundColor: loadingTheme.cardBackground }]}>
        <ActivityIndicator color={loadingTheme.buttonFilled} />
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
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
