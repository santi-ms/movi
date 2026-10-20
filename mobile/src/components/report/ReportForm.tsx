import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { config } from '@/config';
import { haptic } from '@/lib/haptics';
import { radius, useTheme } from '@/theme';

export type ReportType = 'safety' | 'payment' | 'service' | 'technical' | 'other';
export type ReportInput = { type: ReportType; note?: string };

const TYPES: { value: ReportType; label: string; hint: (audience: 'rider' | 'driver') => string }[] = [
  { value: 'safety', label: 'Seguridad', hint: () => 'Me sentí inseguro/a o pasó algo grave' },
  { value: 'payment', label: 'Cobro o pago', hint: () => 'Un importe o un cobro que no corresponde' },
  { value: 'service', label: 'El viaje o la otra persona', hint: (a) => (a === 'rider' ? 'El trato, el conductor o el vehículo' : 'El trato o el pasajero') },
  { value: 'technical', label: 'Un problema de la app', hint: () => 'Algo no funcionó como esperaba' },
  { value: 'other', label: 'Otro motivo', hint: () => 'Contanos con tus palabras' },
];

/** Elegir qué pasó y, si querés, contarlo. Lo comparten el pasajero y el conductor. */
export function ReportForm({ audience, busy, error, onSubmit }: { audience: 'rider' | 'driver'; busy: boolean; error: string | null; onSubmit: (input: ReportInput) => void }) {
  const t = useTheme();
  const [type, setType] = useState<ReportType | null>(null);
  const [note, setNote] = useState('');
  const clean = note.trim();
  const noteTooShort = clean.length > 0 && clean.length < 10;

  return (
    <View style={styles.root}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Qué pasó" style={styles.list}>
        {TYPES.map((o) => {
          const selected = type === o.value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${o.label}. ${o.hint(audience)}`}
              onPress={() => {
                haptic.tap();
                setType(o.value);
              }}
              style={[styles.row, { backgroundColor: t.bgSubtle, borderColor: selected ? t.text : 'transparent' }]}
            >
              <View style={styles.texts}>
                <Text variant="headline">{o.label}</Text>
                <Text variant="footnote" color="textSecondary">
                  {o.hint(audience)}
                </Text>
              </View>
              <View style={[styles.dot, { borderColor: selected ? t.text : t.border, backgroundColor: selected ? t.text : 'transparent' }]}>
                {selected ? <Check size={14} color={t.bg} strokeWidth={3} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      {type === 'safety' ? (
        <View style={[styles.alert, { backgroundColor: t.bgSubtle }]}>
          <Text variant="subhead">Si estás en peligro ahora, no esperes: llamá al {config.emergencyNumber}.</Text>
          <Button title={`Llamar al ${config.emergencyNumber}`} variant="danger" size="sm" onPress={() => Linking.openURL(`tel:${config.emergencyNumber}`).catch(() => {})} />
        </View>
      ) : null}

      <TextField
        label="Contanos qué pasó (opcional)"
        value={note}
        onChangeText={setNote}
        placeholder="Lo que nos cuentes lo lee el equipo de MOVI"
        maxLength={1000}
        multiline
        error={noteTooShort ? 'Escribí al menos 10 letras o dejalo vacío.' : null}
        style={styles.input}
      />

      {error ? (
        <Text variant="subhead" color="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      <Button title="Enviar reporte" loading={busy} disabled={!type || noteTooShort} onPress={() => type && onSubmit({ type, note: clean || undefined })} />
      <Text variant="caption" color="textTertiary" align="center">
        El equipo de MOVI lo revisa. No es un canal de emergencia.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14 },
  list: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1.5 },
  texts: { flex: 1, gap: 2 },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  alert: { gap: 10, padding: 14, borderRadius: radius.md },
  input: { minHeight: 80, textAlignVertical: 'top', paddingTop: 12 },
});
