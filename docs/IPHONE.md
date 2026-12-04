# iPhone — build, install, test

Everything below is for the iPhone target (Decision 017). Nothing in it has run on a real device yet — see `docs/AUDIT.md`.

## 1. Build and install (one time, needs your Apple login)

From `mobile/`:

1. `npx eas-cli login` (Expo account, free) then `npx eas-cli init` (creates the EAS project, writes `extra.eas.projectId` into `app.json`).
2. `npm run ios:build` — EAS asks for your Apple ID, creates the certificates/provisioning profiles and registers the App Group `group.com.lexis.mobile` for the app and the extension. The bundle id `com.lexis.mobile` must be free on your account; if Apple says it is taken, change `ios.bundleIdentifier` in `app.json` **and** the App Group string in 4 places (`app.json`, `targets/notification-content/expo-target.config.js`, `NotificationViewController.swift`, `src/notifications/sharedGrades.ts`).
3. When the build finishes: `npx eas-cli submit -p ios --latest` (or use `npm run ios:release` next time, which builds and submits in one go). Then install **TestFlight** on the iPhone and accept the invitation for your own app in App Store Connect → TestFlight (internal testing, no review).
4. If the build fails inside the Swift extension, run `npm run ios:release:safe`: same app, standard notification buttons instead of the custom card.

TestFlight builds expire after 90 days: re-run `npm run ios:release` before then.

### Avoiding the 90-day TestFlight expiry (ad hoc, valid 1 year)
1. `npx eas-cli device:create` → Website, open the link on the iPhone, install the profile (Settings → Profile Downloaded).
2. `npm run ios:adhoc`, open the install link on the iPhone, then enable Settings → Privacy & Security → Developer Mode (it only appears after the first ad hoc install) and restart.
3. Redo step 2 before the distribution certificate expires (2027-12-04). Installing over the TestFlight build lost the progress (confirmed): expect a fresh start.

## 2. First launch

The first launch imports ~6 000 words and ~64 000 conjugation cards: a loading screen says so. Duration is not measured yet. Accept the notification permission when asked.

## 3. What to test (in this order)

1. App opens, the six sections work, a review session saves progress after restarting the app.
2. Réglages → Rappel → **Envoyer une notification de test**. Lock the phone within 5 s.
3. Notification: the collapsed banner shows the question. **Long-press or pull it down**: with the extension, the card in the app colours appears with a « Ver respuesta » button; tap it, the answer appears with Otra vez / Difícil / Bien / Fácil. (iOS only shows custom cards when a notification is expanded — this cannot be changed.)
4. Pick a grade, open the app: the grade is applied (Statistiques / Historique), the card is no longer due.
5. Réglages: change the interval and hours, save; Rappel shows the new number of scheduled notifications and the next time.
6. Leave the phone for a day without opening the app, then check the 10:00–18:00 notifications arrived at the chosen interval.
7. Écoute: add a video (search + captions + player), Livres: search/import, Lecture: translation if a DeepL key is configured (see below).

## 4. Known limits

- iOS runs no code at a fixed hour: notifications are scheduled ahead (max 60). If the app is not opened for several days and iOS does not wake it, the queue runs out.
- Grades given from the lock screen are written to the App Group by the extension and applied the next time the app syncs (open, return to foreground, background task, or when iOS forwards the action). They are never lost, but statistics update only then.
- DeepL: set `EXPO_PUBLIC_DEEPL_API_KEY` as an EAS secret (`npx eas-cli env:create`) before building; without it translation shows a clear "unavailable" message. The key ends up inside the app binary.
- Progress on the phone starts from zero (no PC migration).
- Vocabulary notifications show the French gloss and you guess the Spanish word (`mobile/src/notifications/wordsFr.json`, one entry per bundled word id, generated 2026-12-04 and not proofread word by word; ~195 cognates are identical in French and Spanish). Words you add yourself have no French entry and fall back to the English gloss. Conjugation notifications are unchanged (infinitive + person + tense → form).
- Disabled themes, levels and tenses (Réglages) are excluded from notifications: the queue uses the same selectors as the review sessions and is rebuilt on **Enregistrer**. Toggling them without saving changes nothing.
