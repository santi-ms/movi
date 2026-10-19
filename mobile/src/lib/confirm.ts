import { Alert, Platform } from 'react-native';

type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
};

/**
 * Pregunta antes de una acción delicada. En iOS y Android es el aviso nativo; en la vista web de
 * pruebas, donde `Alert` no hace nada, usa el diálogo del navegador (así los flujos se pueden probar).
 */
export function confirmAction({ title, message, confirmLabel, cancelLabel = 'Cancelar', destructive = true, onConfirm }: ConfirmOptions) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(`${title}

${message}`)) void onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: cancelLabel, style: 'cancel' },
    { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => void onConfirm() },
  ]);
}
