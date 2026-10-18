import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { RefreshControl } from 'react-native';
import { Feedback } from '@/driver/components/Feedback';
import { Button } from '@/components/ui/Button';
import { ListRow, Divider } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/driver/lib/api';
import { money, shortDateTime } from '@/lib/format';

export default function History() {
  const history = useInfiniteQuery({ queryKey: ['driver', 'history'], initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => api.history(pageParam), getNextPageParam: (page) => page.nextCursor ?? undefined });
  const rides = history.data?.pages.flatMap((page) => page.rides);
  return <Screen title="Tus viajes" subtitle="Completados y cancelados, del más reciente al más antiguo." contentGap={8} scrollProps={{ refreshControl: <RefreshControl refreshing={history.isRefetching && !history.isFetchingNextPage} onRefresh={() => void history.refetch()} /> }}>
    <Feedback loading={history.isPending} error={history.error} empty={!history.isPending && !rides?.length ? 'Todavía no tenés viajes en tu historial.' : undefined} retry={() => void history.refetch()} />
    {rides?.map((ride) => <ListRow key={ride.id} title={ride.destinationTitle} subtitle={`${shortDateTime(ride.requestedAt)} · ${ride.status === 'canceled' ? 'Cancelado' : ride.paymentStatus === 'paid' ? 'Pago confirmado' : 'Pago pendiente'}`} trailing={<Text variant="headline">{ride.status === 'canceled' ? '—' : money(ride.fare + ride.tip)}</Text>} onPress={() => router.push({ pathname: '/driver/history/[id]', params: { id: ride.id } })} />)}
    {rides?.length ? <Divider /> : null}
    {history.hasNextPage ? <Button title="Ver más viajes" variant="secondary" loading={history.isFetchingNextPage} onPress={() => void history.fetchNextPage()} /> : null}
  </Screen>;
}
