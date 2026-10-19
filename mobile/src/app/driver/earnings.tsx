import { useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Feedback } from '@/driver/components/Feedback';
import { Button } from '@/components/ui/Button';
import { Card, Divider, ListRow } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/driver/lib/api';
import { argentinaDay } from '@/driver/lib/forms';
import { distance, longDate, money, plural, shortDateTime } from '@/lib/format';
import { useTheme } from '@/theme';

export default function Earnings() {
  const t = useTheme();
  const [day, setDay] = useState(argentinaDay());
  const query = useQuery({ queryKey: ['driver', 'earnings', day], queryFn: () => api.earnings(day), staleTime: 0 });
  const data = query.data;
  // Una propina puede llegar después del cobro: al volver a esta pantalla se vuelve a pedir el día.
  const refetchDay = query.refetch;
  useFocusEffect(useCallback(() => { void refetchDay(); }, [refetchDay]));
  const changeDay = (offset: number) => setDay(argentinaDay(offset, new Date(`${day}T12:00:00-03:00`)));
  const confirmed = data?.rides.filter((ride) => ride.paymentStatus === 'paid').reduce((sum, ride) => sum + ride.fare, 0) ?? 0;
  return <Screen title="Tu actividad" subtitle="Importes de viajes, sin descontar comisiones. Fecha de Argentina." contentGap={20}>
    <View style={{ gap: 10 }}><Text align="center" weight="semibold">{longDate(`${day}T12:00:00-03:00`)}</Text><View style={{ flexDirection: 'row', gap: 8 }}><Button title="Anterior" variant="secondary" size="md" style={{ flex: 1 }} onPress={() => changeDay(-1)} /><Button title="Siguiente" variant="secondary" size="md" style={{ flex: 1 }} disabled={day >= argentinaDay()} onPress={() => changeDay(1)} /></View></View>
    <Feedback loading={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {data ? <>
      <View style={{ backgroundColor: t.bgSubtle, borderRadius: 28, padding: 24, gap: 8 }}><Text variant="overline" color="textSecondary">IMPORTE REGISTRADO · ARS</Text><Text variant="title1" tabular>{money(data.totals.total)}</Text><Text color="textSecondary">{plural(data.totals.trips, 'viaje', 'viajes')} · {distance(data.totals.distanceM)}</Text></View>
      <Card style={{ paddingHorizontal: 16 }}><ListRow title="Tarifas" trailing={<Text>{money(data.totals.fares)}</Text>} /><Divider /><ListRow title="Propinas registradas" trailing={<Text>{money(data.totals.tips)}</Text>} /><Divider /><ListRow title="Efectivo" trailing={<Text>{money(data.totals.cash)}</Text>} /><Divider /><ListRow title="Mercado Pago" trailing={<Text>{money(data.totals.mercadopago)}</Text>} />{data.totals.collected !== undefined ? <><Divider /><ListRow title="Cobrado y confirmado" trailing={<Text weight="bold">{money(data.totals.collected)}</Text>} /></> : null}{data.totals.outstanding ? <><Divider /><ListRow title="Falta confirmar" subtitle="Propinas cargadas después del cobro" trailing={<Text weight="bold">{money(data.totals.outstanding)}</Text>} /></> : null}</Card>
      <Text variant="footnote" color="textSecondary">Tarifas de viajes con pago marcado como confirmado: {money(confirmed)}. Las propinas se muestran por separado y requieren conciliación. La liquidación sigue pendiente.</Text>
      <Text variant="title3">Viajes del día</Text>
      {!data.rides.length ? <Text color="textSecondary">No hay viajes completados en esta fecha.</Text> : data.rides.map((ride) => <ListRow key={ride.id} title={ride.destinationTitle} subtitle={`${shortDateTime(ride.completedAt)} · ${ride.paymentStatus === 'paid' ? 'Confirmado' : 'Pendiente'}`} trailing={<Text weight="bold">{money(ride.total)}</Text>} onPress={() => router.push({ pathname: '/driver/history/[id]', params: { id: ride.id } })} />)}
    </> : null}
    <Button title="Ver todo el historial" variant="secondary" onPress={() => router.push('/driver/history')} />
  </Screen>;
}
