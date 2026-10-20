import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { BlockedList } from '@/components/block/BlockedList';
import { Screen } from '@/components/ui/Screen';
import { toast } from '@/components/ui/Toast';
import { errorMessage } from '@/driver/components/Feedback';
import { api } from '@/driver/lib/api';
import { confirmAction } from '@/lib/confirm';

/** Pasajeros que bloqueaste. Desbloquear los vuelve a hacer elegibles para tus ofertas. */
export default function DriverBlocked() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['driver', 'blocks'], queryFn: api.blocks });
  const unblock = useMutation({
    mutationFn: (id: string) => api.unblock(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['driver', 'blocks'] });
      toast.info('Pasajero desbloqueado');
    },
    onError: (e) => toast.error('No pudimos desbloquearlo', errorMessage(e)),
  });

  const items = query.data?.blocks.map((b) => ({ id: b.id, firstName: b.rider.firstName, title: b.rider.firstName }));

  return (
    <Screen title="Pasajeros bloqueados" subtitle="Personas que no querés volver a llevar." contentGap={16}>
      <BlockedList
        items={items}
        loading={query.isPending}
        error={query.error ? errorMessage(query.error) : null}
        emptyText="No bloqueaste a nadie. Podés bloquear a un pasajero desde el detalle de un viaje."
        busyId={unblock.isPending ? (unblock.variables ?? null) : null}
        onRetry={() => void query.refetch()}
        onUnblock={(item) =>
          confirmAction({
            title: `¿Desbloquear a ${item.title}?`,
            message: 'Podría volver a recibir tus ofertas.',
            confirmLabel: 'Desbloquear',
            destructive: false,
            onConfirm: () => unblock.mutateAsync(item.id).then(() => undefined, () => undefined),
          })
        }
      />
    </Screen>
  );
}
