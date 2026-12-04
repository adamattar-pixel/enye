// Desktop/web (Electron) : implémentation dans `alert.desktop.ts` (séparée
// pour que ses tests, lancés par jest-expo en mode iOS, ne chargent pas
// `alert.native.ts`). Sur iPhone, Metro prend `alert.native.ts`.
export { showAlert } from './alert.desktop';
export type { AlertButtonSpec } from './alertTypes';
