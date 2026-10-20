import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';

import { BlockConfirm } from '@/components/block/BlockConfirm';
import { toast } from '@/components/ui/Toast';
import { errorMessage } from '@/driver/components/Feedback';
import { FormScreen } from '@/driver/components/FormScreen';
import { api } from '@/driver/lib/api';

/** Bloquear al pasajero de un viaje: no vuelve a coincidir con vos en el despacho. */
export default function DriverBlock() {
  const { rideId } = useLocalSearchParams<{ rideId?: string }>();
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['driver', 'ride', rideId], queryFn: () => api.ride(rideId!), enabled: Boolean(rideId) });
  const name = data?.ride.rider.firstName ?? 'este pasajero';
  const block = useMutation({
    mutationFn: () => api.blockRider(rideId!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['driver', 'blocks'] });
      toast.success('Pasajero bloqueado', 'Lo podés desbloquear desde Tu cuenta.');
      router.back();
    },
  });

  return (
    <FormScreen title={`¿Bloquear a ${name}?`} subtitle="No va a volver a coincidir con vos." back="close" contentGap={16}>
      <BlockConfirm audience="driver" name={name} busy={block.isPending} error={block.error ? errorMessage(block.error) : null} onConfirm={() => block.mutate()} onCancel={() => router.back()} />
    </FormScreen>
  );
}
