import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { BlockedList } from '@/components/block/BlockedList';
import { Screen } from '@/components/ui/Screen';
import { toast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api';
import { confirmAction } from '@/lib/confirm';

/** Conductores que bloqueaste. Desbloquear los vuelve a hacer elegibles para tus pedidos. */
export default function Blocked() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['blocks'], queryFn: api.blocks });
  const unblock = useMutation({
    mutationFn: (id: string) => api.unblock(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['blocks'] });
      toast.info('Conductor desbloqueado');
    },
    onError: (e) => toast.error('No pudimos desbloquearlo', e instanceof ApiError ? e.message : 'Probá de nuevo en un rato.'),
  });

  const items = query.data?.blocks.map((b) => ({
    id: b.id,
    firstName: b.driver.firstName,
    title: b.driver.firstName,
    subtitle: `${b.driver.vehicle.make} ${b.driver.vehicle.model}\n${b.driver.vehicle.plate}`,
  }));

  return (
    <Screen title="Personas bloqueadas" subtitle="Conductores que no querés volver a ver." contentGap={16}>
      <BlockedList
        items={items}
        loading={query.isPending}
        error={query.error ? (query.error instanceof ApiError ? query.error.message : 'No pudimos cargar la lista.') : null}
        emptyText="No bloqueaste a nadie. Podés bloquear a un conductor desde el detalle de un viaje."
        busyId={unblock.isPending ? (unblock.variables ?? null) : null}
        onRetry={() => void query.refetch()}
        onUnblock={(item) =>
          confirmAction({
            title: `¿Desbloquear a ${item.title}?`,
            message: 'Podría volver a recibir tus pedidos.',
            confirmLabel: 'Desbloquear',
            destructive: false,
            onConfirm: () => unblock.mutateAsync(item.id).then(() => undefined, () => undefined),
          })
        }
      />
    </Screen>
  );
}
