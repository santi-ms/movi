import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';

import { BlockConfirm } from '@/components/block/BlockConfirm';
import { SheetScreen } from '@/components/ui/SheetScreen';
import { toast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api';

/** Bloquear al conductor de un viaje: no vuelve a coincidir con esta persona en el despacho. */
export default function BlockSheet() {
  const { rideId } = useLocalSearchParams<{ rideId?: string }>();
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['ride', rideId], queryFn: () => api.ride(rideId!), enabled: Boolean(rideId) });
  const name = data?.ride.driver?.firstName ?? 'este conductor';
  const block = useMutation({
    mutationFn: () => api.blockDriver(rideId!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['blocks'] });
      toast.success('Conductor bloqueado', 'Lo podés desbloquear desde Tu cuenta.');
      router.back();
    },
  });
  const error = block.error ? (block.error instanceof ApiError ? block.error.message : 'No pudimos bloquearlo. Probá de nuevo.') : null;

  return (
    <SheetScreen title={`¿Bloquear a ${name}?`} subtitle="No va a volver a coincidir con vos.">
      <BlockConfirm audience="rider" name={name} busy={block.isPending} error={error} onConfirm={() => block.mutate()} onCancel={() => router.back()} />
    </SheetScreen>
  );
}
