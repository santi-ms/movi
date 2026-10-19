import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { FormScreen } from '@/driver/components/FormScreen';
import { errorMessage } from '@/driver/components/Feedback';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/driver/lib/api';
import { useSession } from '@/driver/store/session';

export default function DeleteAccount() {
  const [confirmation, setConfirmation] = useState('');
  const remove = useMutation({ mutationFn: api.deleteMe, onSuccess: () => useSession.getState().signOut() });
  return <FormScreen title="Eliminar tu cuenta" subtitle="Esta acción es permanente." contentGap={20} footer={<Button title="Eliminar cuenta definitivamente" variant="danger" disabled={confirmation !== 'ELIMINAR'} loading={remove.isPending} onPress={() => remove.mutate()} />}>
    <Text>Se eliminan tu cuenta, la ficha del conductor, el vehículo y las sesiones. Se detiene la ubicación. Los viajes anteriores quedan sin vínculo con tu ficha de conductor. Tu cuenta de pasajero, si la tenés, se elimina aparte desde el modo pasajero.</Text>
    <Text color="textSecondary">No podés eliminar la cuenta durante un viaje activo. La eliminación no implica que se borren todos los registros de viajes ni los mensajes: consultá el alcance y la política de retención en Ayuda y privacidad.</Text>
    <TextField label="Escribí ELIMINAR para confirmar" autoCapitalize="characters" autoCorrect={false} value={confirmation} onChangeText={setConfirmation} />
    {remove.error ? <Text color="danger" accessibilityRole="alert">{errorMessage(remove.error)}</Text> : null}
  </FormScreen>;
}
