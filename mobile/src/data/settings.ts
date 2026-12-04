import type { LexisDb } from './dbTypes';
import type { ConjugationTense } from '../conjugation/types';

export interface AppSettings {
  newCardsPerDay: number;
  reviewCapPerDay: number;
  windowStartHour: number;
  windowStartMinute: number;
  windowEndHour: number;
  windowEndMinute: number;
  /** Notifications iPhone (Decision 017) : activation et intervalle FIXE
   * (minutes) entre deux cartes dans la fenêtre ci-dessus. */
  notificationsEnabled: boolean;
  notificationIntervalMinutes: number;
  /** Tags exclus de l'introduction de nouveaux mots (voir docs/PLAN.md /
   * "activer ou désactiver des thèmes"). N'affecte pas les mots déjà en
   * apprentissage/révision — seulement quels mots deviennent "nouveaux"
   * à l'avenir, pour ne jamais faire disparaître une carte en cours. */
  disabledTags: string[];
  /** Niveaux CECRL exclus du vocabulaire (A1/A2/B1/B2) — demandé
   * explicitement (10/09/2026), avec une sémantique volontairement
   * différente de `disabledTags` : un niveau désactivé exclut TOUTES les
   * cartes de ce niveau, y compris celles déjà en apprentissage/révision
   * (même logique que `disabledTenses` en conjugaison), pas seulement les
   * nouvelles — c'est explicitement ce qui a été demandé ("je n'aurais
   * pas de mots de difficulté B1"). Voir `getDueCardsSplit` (database.ts). */
  disabledLevels: string[];
  /** Bascule manuelle clair/sombre (bouton en haut à droite), en plus du
   * réglage système. `'system'` suit `useColorScheme()` comme avant ;
   * `'light'`/`'dark'` force la palette correspondante quel que soit le
   * réglage iOS. */
  themeOverride: 'system' | 'light' | 'dark';
  /** Rythme de l'onglet Conjugaison — séparé de `newCardsPerDay`/
   * `reviewCapPerDay` (vocabulaire) plutôt que partagé, pour que les
   * deux entraînements aient chacun leur propre budget quotidien sans
   * se disputer les mêmes créneaux. Valeurs par défaut identiques au
   * vocabulaire (8 + 22) faute de retour utilisateur spécifique — à
   * ajuster séparément si besoin, voir docs/AUDIT.md. */
  conjugationNewCardsPerDay: number;
  conjugationReviewCapPerDay: number;
  /** Temps/modes exclus de la conjugaison — demandé explicitement
   * (06/09/2026) : contrairement à `disabledTags` (qui n'affecte que
   * l'introduction de NOUVELLES cartes), désactiver un temps ici l'exclut
   * complètement des cartes proposées, y compris celles déjà en
   * apprentissage/révision — l'utilisateur veut ne plus JAMAIS voir ce
   * temps tant qu'il reste désactivé, pas seulement freiner son
   * introduction. Voir `getDueConjugationCardsSplit` (database.ts). */
  disabledTenses: ConjugationTense[];
  /** Rythme de l'onglet Compréhension orale — même logique de budget
   * séparé que la conjugaison, mais plus bas par défaut (5 + 15) : le
   * volume de segments disponibles dépend entièrement des vidéos que
   * l'utilisateur ajoute lui-même (pas de contenu bundlé), donc un
   * budget aussi élevé que le vocabulaire n'aurait pas de sens tant que
   * la bibliothèque est petite. Voir docs/PLAN.md. */
  listeningNewSegmentsPerDay: number;
  listeningReviewCapPerDay: number;
  /** Rythme des onglets Expressions et Compréhension écrite (21/08/2026)
   * — même logique de budget séparé que la conjugaison, mêmes valeurs
   * par défaut (8 + 22) faute de retour utilisateur spécifique : les deux
   * domaines ont un contenu bundlé de taille comparable à la conjugaison
   * (pas dépendant de l'ajout manuel de l'utilisateur comme l'écoute). */
  expressionNewCardsPerDay: number;
  expressionReviewCapPerDay: number;
  readingNewCardsPerDay: number;
  readingReviewCapPerDay: number;
}

/** Réglages validés (voir docs/PLAN.md, "Décisions validées avec l'utilisateur"). */
export const defaultSettings: AppSettings = {
  newCardsPerDay: 8,
  reviewCapPerDay: 22,
  windowStartHour: 10,
  windowStartMinute: 0,
  windowEndHour: 18,
  windowEndMinute: 0,
  notificationsEnabled: true,
  notificationIntervalMinutes: 30,
  disabledTags: [],
  disabledLevels: [],
  themeOverride: 'system',
  conjugationNewCardsPerDay: 8,
  conjugationReviewCapPerDay: 22,
  disabledTenses: [],
  listeningNewSegmentsPerDay: 5,
  listeningReviewCapPerDay: 15,
  expressionNewCardsPerDay: 8,
  expressionReviewCapPerDay: 22,
  readingNewCardsPerDay: 8,
  readingReviewCapPerDay: 22,
};

const SETTINGS_KEY = 'app';

export async function getSettings(db: LexisDb): Promise<AppSettings> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?;', SETTINGS_KEY);
  if (!row) return defaultSettings;

  try {
    const stored = JSON.parse(row.value) as Partial<AppSettings>;
    // Fusionné avec les valeurs par défaut plutôt que remplacé, pour
    // qu'un futur nouveau champ de réglage ait toujours une valeur même
    // si l'utilisateur a une base créée avant son ajout.
    return { ...defaultSettings, ...stored };
  } catch {
    return defaultSettings;
  }
}

export async function saveSettings(db: LexisDb, settings: AppSettings): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
    SETTINGS_KEY,
    JSON.stringify(settings)
  );
}
