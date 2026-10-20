import { Ban } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { radius, useTheme } from '@/theme';

const POINTS: Record<'rider' | 'driver', string[]> = {
  rider: [
    'No va a recibir tus pedidos y no lo vas a ver en el mapa.',
    'No se entera de que lo bloqueaste.',
    'Si ahora tenés un viaje con esta persona, sigue como estaba.',
    'Podés deshacerlo cuando quieras desde Tu cuenta, en Personas bloqueadas.',
  ],
  driver: [
    'No vas a recibir los pedidos de esta persona.',
    'No se entera de que la bloqueaste.',
    'Si ahora tenés un viaje con ella, sigue como estaba.',
    'Podés deshacerlo cuando quieras desde Tu cuenta, en Pasajeros bloqueados.',
  ],
};

/** Qué pasa al bloquear a alguien y el botón para confirmarlo. Lo comparten el pasajero y el conductor. */
export function BlockConfirm({
  audience,
  name,
  busy,
  error,
  onConfirm,
  onCancel,
}: {
  audience: 'rider' | 'driver';
  name: string;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useTheme();
  return (
    <View style={styles.root}>
      <View style={[styles.points, { backgroundColor: t.bgSubtle }]}>
        {POINTS[audience].map((p) => (
          <View key={p} style={styles.point}>
            <Text variant="subhead" color="textSecondary" style={styles.bullet}>
              •
            </Text>
            <Text variant="subhead" style={styles.flex}>
              {p}
            </Text>
          </View>
        ))}
      </View>
      {error ? (
        <Text variant="subhead" color="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button title={`Bloquear a ${name}`} icon={Ban} variant="danger" loading={busy} onPress={onConfirm} />
      <Button title="Ahora no" variant="secondary" disabled={busy} onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14 },
  points: { gap: 10, padding: 16, borderRadius: radius.md },
  point: { flexDirection: 'row', gap: 8 },
  bullet: { width: 10 },
  flex: { flex: 1 },
});
