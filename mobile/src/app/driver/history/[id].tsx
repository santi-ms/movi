import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Feedback } from '@/driver/components/Feedback';
import { Button } from '@/components/ui/Button';
import { Card, Divider, ListRow } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/driver/lib/api';
import { distance, duration, money, shortDateTime } from '@/lib/format';
import { useTheme } from '@/theme';

export default function RideDetail() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery({ queryKey: ['driver', 'ride', id], queryFn: () => api.ride(id), enabled: Boolean(id) });
  const ride = query.data?.ride;
  const canceled = ride?.status === 'canceled';
  return <Screen title="Detalle del viaje" contentGap={20}>
    <Feedback loading={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {ride ? <>
      <View style={{ padding: 24, borderRadius: 24, backgroundColor: t.bgSubtle, gap: 8 }}><Text variant="overline" color="textSecondary">{canceled ? 'VIAJE CANCELADO' : 'IMPORTE DEL VIAJE · ARS'}</Text><Text variant="title1">{canceled ? 'Cancelado' : money(ride.price + ride.tip)}</Text><Text color="textSecondary">{ride.completedAt || ride.canceledAt ? shortDateTime((ride.completedAt ?? ride.canceledAt)!) : 'En curso'}</Text></View>
      <View style={{ gap: 14 }}><Text variant="overline" color="textSecondary">RECORRIDO</Text><Text variant="headline">Desde · {ride.origin.title}</Text><Text variant="headline">Hasta · {ride.destination.title}</Text><Text color="textSecondary">{ride.rideTypeName} · {distance(ride.distanceM)} · {duration(ride.durationS)} estimados</Text></View>
      {canceled ? <Text color="textSecondary">{ride.cancelReason ?? 'Viaje cancelado'}</Text> : <Card style={{ paddingHorizontal: 16 }}>
        <ListRow title="Tarifa" trailing={<Text>{money(ride.price)}</Text>} /><Divider /><ListRow title="Propina registrada" trailing={<Text>{money(ride.tip)}</Text>} /><Divider /><ListRow title="Total registrado" trailing={<Text weight="bold">{money(ride.price + ride.tip)}</Text>} /><Divider />
        <ListRow title={ride.paymentMethod === 'cash' ? 'Efectivo' : 'Mercado Pago'} subtitle={ride.paymentStatus === 'paid' ? 'Pago marcado como confirmado' : ride.paymentStatus === 'failed' ? 'Pago fallido' : 'Pago pendiente de confirmación'} />
      </Card>}
      {!canceled ? <Text variant="footnote" color="textSecondary">Este detalle no es una factura ni una liquidación. Las propinas registradas y el estado del pago requieren conciliación. No se dedujeron comisiones.</Text> : null}
      {ride.rating ? <Text>Calificación recibida: {ride.rating} de 5</Text> : null}
      <Text variant="caption" color="textSecondary" selectable>Referencia: {ride.id}</Text>
      <Button title="Reportar un problema" variant="secondary" onPress={() => router.push({ pathname: '/driver/report', params: { rideId: ride.id } })} />
      <Button title={`Bloquear a ${ride.rider.firstName}`} variant="secondary" onPress={() => router.push({ pathname: '/driver/block', params: { rideId: ride.id } })} />
      <Button title="Ayuda con este viaje" variant="secondary" onPress={() => router.push({ pathname: '/driver/help', params: { rideId: ride.id } })} />
    </> : null}
  </Screen>;
}
