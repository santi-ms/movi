import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Feedback, errorMessage } from '@/driver/components/Feedback';
import { FormScreen } from '@/driver/components/FormScreen';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { SHIFT_KEY } from '@/driver/features/shift/hooks';
import { api } from '@/driver/lib/api';

export default function Pin() {
  const { rideId } = useLocalSearchParams<{ rideId: string }>();
  const [pin, setPin] = useState('');
  const client = useQueryClient();
  const ride = useQuery({ queryKey: ['driver', 'ride', rideId], queryFn: () => api.ride(rideId), enabled: Boolean(rideId), refetchInterval: 5000 });
  const start = useMutation({ mutationFn: () => api.start(rideId, pin), onSuccess: ({ ride: value }) => {
    client.setQueryData(['driver', 'ride', rideId], { ride: value });
    void client.invalidateQueries({ queryKey: SHIFT_KEY }); router.replace('/driver/home');
  }, onError: () => { setPin(''); void ride.refetch(); } });
  const value = ride.data?.ride;
  const canStart = value?.status === 'arrived' && value.pinAttemptsLeft > 0;
  return <FormScreen title="Confirmá el PIN" subtitle="Pedile al pasajero los 4 números que aparecen en su app antes de iniciar el viaje." back="close" contentGap={20} footer={<Button title="Iniciar viaje" disabled={!canStart || pin.length !== 4} loading={start.isPending} onPress={() => start.mutate()} />}>
    <Feedback loading={ride.isPending && Boolean(rideId)} error={ride.error} empty={!rideId ? 'No encontramos el viaje. Volvé al inicio.' : undefined} retry={() => void ride.refetch()} />
    {value ? <><Text variant="headline">{value.rider.firstName} · {value.origin.title}</Text>
      {canStart ? <><TextField label="PIN del pasajero" placeholder="0000" keyboardType="number-pad" value={pin} maxLength={4} onChangeText={(s) => setPin(s.replace(/\D/g, '').slice(0, 4))} style={{ fontSize: 32, lineHeight: 40, letterSpacing: 12 }} />{start.error ? null : <Text color="textSecondary">{value.pinAttemptsLeft === 1 ? 'Te queda 1 intento.' : `Te quedan ${value.pinAttemptsLeft} intentos.`}</Text>}</> : <><Text color="textSecondary">{value.pinAttemptsLeft === 0 ? 'Se alcanzó el límite de intentos. No vuelvas a probar: consultá ayuda.' : 'El estado del viaje cambió. Volvé al inicio para continuar.'}</Text><Button title="Volver al viaje" variant="secondary" onPress={() => router.replace('/driver/home')} /><Button title="Consultar ayuda" variant="ghost" onPress={() => router.push('/driver/help')} /></>}
    </> : null}
    {start.error ? <Text color="danger" accessibilityRole="alert">{errorMessage(start.error)}</Text> : null}
  </FormScreen>;
}
