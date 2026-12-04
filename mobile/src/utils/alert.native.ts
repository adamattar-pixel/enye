import { Alert } from 'react-native';
import type { AlertButtonSpec } from './alertTypes';

export type { AlertButtonSpec };

/**
 * Version iPhone de `alert.ts` : `window.alert`/`window.confirm` n'existent
 * pas sur React Native natif, où `Alert.alert` est la vraie boîte de
 * dialogue iOS (la version desktop existe parce que celle de
 * `react-native-web` est un no-op — voir `alert.ts`). Même signature pour
 * que les écrans n'aient rien à changer.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButtonSpec[]): void {
  Alert.alert(
    title,
    message,
    buttons?.map((button) => ({
      text: button.text,
      style: button.style,
      onPress: () => {
        void button.onPress?.();
      },
    }))
  );
}
