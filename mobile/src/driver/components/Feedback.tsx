import { ActivityIndicator, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { ApiError } from '@/driver/lib/api';
import { useTheme } from '@/theme';

export const errorMessage = (error: unknown) => error instanceof ApiError ? error.message : 'No pudimos completar la operación. Intentá de nuevo.';

export function Feedback({ loading, error, empty, retry }: { loading?: boolean; error?: unknown; empty?: string; retry?: () => void }) {
  const t = useTheme();
  if (!loading && !error && !empty) return null;
  return <View style={{ paddingVertical: 28, gap: 16 }} accessibilityLiveRegion="polite">
    {loading ? <><ActivityIndicator color={t.text} /><Text align="center" color="textSecondary">Cargando…</Text></> : <>
      <Text align="center" color={error ? 'danger' : 'textSecondary'}>{error ? errorMessage(error) : empty}</Text>
      {error && retry ? <Button title="Volver a intentar" variant="secondary" onPress={retry} /> : null}
    </>}
  </View>;
}
