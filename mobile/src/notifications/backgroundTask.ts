// Desktop/web : pas de notifications locales ni de tâche de fond (voir
// `backgroundTask.native.ts`). `index.ts` importe ce module sur toutes les
// plateformes pour que la tâche soit définie au chargement sur iPhone ;
// la signature est dupliquée ici pour que `tsc` (qui résout ce fichier,
// pas le `.native`) et Metro voient la même API.
export async function registerRefillTask(): Promise<void> {}
