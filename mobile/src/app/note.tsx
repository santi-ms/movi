import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { SheetScreen } from '@/components/ui/SheetScreen';
import { TextField } from '@/components/ui/TextField';
import { useTrip } from '@/store/trip';

const QUICK = ['Estoy en la esquina', 'Casa con portón negro', 'Llevo valija', 'Voy con mascota'];

export default function NoteSheet() {
  const note = useTrip((s) => s.note);
  const setNote = useTrip((s) => s.setNote);
  const [value, setValue] = useState(note);

  return (
    <SheetScreen title="Nota para el conductor" subtitle="Ayudalo a encontrarte más rápido.">
      <TextField
        value={value}
        onChangeText={setValue}
        placeholder="Ej: casa de rejas verdes, frente a la plaza"
        maxLength={140}
        multiline
        autoFocus
        style={styles.input}
      />
      <View style={styles.chips}>
        {QUICK.map((q) => (
          <Chip key={q} label={q} selected={value === q} onPress={() => setValue(q)} />
        ))}
      </View>
      <Button
        title="Guardar nota"
        onPress={() => {
          setNote(value.trim());
          router.back();
        }}
      />
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 64, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
