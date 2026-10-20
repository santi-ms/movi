import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Ban, CircleHelp, Flag, Receipt, Star } from 'lucide-react-native';
import { Share, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { RouteSketch } from '@/components/art/RouteSketch';
import { Avatar } from '@/components/ui/Avatar';
import { Card, Divider, ListRow } from '@/components/ui/ListRow';
import { Plate } from '@/components/ui/Plate';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { paymentInfo, StopsSummary } from '@/features/ride/parts';
import { api } from '@/lib/api';
import { clock, distance, duration, longDate, money } from '@/lib/format';
import { openSupport, support } from '@/lib/support';
import { brand, useTheme } from '@/theme';

export default function RideDetail() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading } = useQuery({ queryKey: ['ride', id], queryFn: () => api.ride(id) });
  const ride = data?.ride;

  if (isLoading || !ride) {
    return (
      <Screen title="Detalle del viaje">
        <View style={{ gap: 12 }}>
          <Skeleton height={180} rounded={20} />
          <Skeleton width="60%" height={18} />
          <Skeleton width="40%" height={14} />
        </View>
      </Screen>
    );
  }

  const fare = ride.finalPrice ?? ride.priceEstimate;
  const completed = ride.status === 'completed';
  const d = ride.driver;

  const receipt = () =>
    Share.share({
      message: [
        `Recibo MOVI · ${longDate(ride.requestedAt)}`,
        `${ride.origin.title} → ${ride.destination.title}`,
        `${ride.rideTypeName} · ${distance(ride.distanceM)} · ${duration(ride.durationS)}`,
        `Tarifa: ${money(fare)}`,
        ride.tip ? `Propina: ${money(ride.tip)}` : null,
        `Total: ${money(fare + ride.tip)} (${paymentInfo[ride.paymentMethod].label})`,
        `ID: ${ride.id}`,
      ]
        .filter(Boolean)
        .join('\n'),
    });

  return (
    <Screen title={ride.destination.title} subtitle={`${longDate(ride.requestedAt)} · ${clock(ride.requestedAt)}`} contentGap={16}>
      <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={[styles.hero, { backgroundColor: t.bgSubtle }]}>
        <RouteSketch polyline={ride.polyline} size={180} faded={!completed} />
      </Animated.View>

      <Card style={styles.card}>
        <StopsSummary origin={ride.origin} destination={ride.destination} />
        <Divider />
        <View style={styles.lines}>
          <Line label={`${ride.rideTypeName} · ${distance(ride.distanceM)} · ${duration(ride.durationS)}`} value={completed ? money(fare) : '—'} />
          {ride.tip ? <Line label="Propina" value={money(ride.tip)} /> : null}
          <Line label={paymentInfo[ride.paymentMethod].label} value={completed ? money(fare + ride.tip) : 'Sin cargo'} strong />
        </View>
        {!completed ? (
          <Text variant="footnote" color="textSecondary">
            {ride.status === 'canceled' ? `Cancelado${ride.cancelReason ? `: ${ride.cancelReason}` : ''}.` : 'No se encontró conductor.'}
          </Text>
        ) : null}
      </Card>

      {d ? (
        <Card style={styles.card}>
          <View style={styles.driver}>
            <Avatar firstName={d.firstName} lastName={d.lastName} size={48} />
            <View style={styles.flex}>
              <Text variant="headline">
                {d.firstName} {d.lastName}
              </Text>
              <Text variant="footnote" color="textSecondary">
                {d.vehicle.make} {d.vehicle.model} · {d.vehicle.color}
              </Text>
            </View>
            <Plate plate={d.vehicle.plate} size="sm" />
          </View>
          {ride.rating ? (
            <View style={styles.stars} accessibilityLabel={`Calificaste con ${ride.rating} estrellas`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} size={18} color={brand.yellowDeep} fill={n <= ride.rating! ? brand.yellow : 'transparent'} />
              ))}
              {ride.ratingTags.length ? (
                <Text variant="footnote" color="textSecondary" style={{ marginLeft: 6 }} numberOfLines={1}>
                  {ride.ratingTags.join(' · ')}
                </Text>
              ) : null}
            </View>
          ) : completed ? (
            <Text variant="subhead" weight="bold" onPress={() => router.push({ pathname: '/rate', params: { rideId: ride.id } })}>
              Calificar este viaje →
            </Text>
          ) : null}
        </Card>
      ) : null}

      <View>
        {completed ? <ListRow icon={Receipt} title="Compartir recibo" onPress={receipt} /> : null}
        <ListRow icon={Flag} title="Reportar un problema" subtitle="Se lo mostramos al equipo de MOVI" onPress={() => router.push({ pathname: '/report', params: { rideId: ride.id } })} />
        {d ? (
          <ListRow icon={Ban} title={`Bloquear a ${d.firstName}`} subtitle="No va a volver a coincidir con vos" onPress={() => router.push({ pathname: '/block', params: { rideId: ride.id } })} />
        ) : null}
        {support.available ? (
          <ListRow
            icon={CircleHelp}
            title="Ayuda con este viaje"
            subtitle={support.channelLabel}
            onPress={() => openSupport(`Hola, necesito ayuda con el viaje ${ride.id}`)}
          />
        ) : null}
      </View>
    </Screen>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.line}>
      <Text variant={strong ? 'headline' : 'subhead'} color={strong ? 'text' : 'textSecondary'} style={styles.flex} numberOfLines={1}>
        {label}
      </Text>
      <Text variant={strong ? 'headline' : 'subhead'} weight={strong ? 'extrabold' : 'semibold'} tabular>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', justifyContent: 'center', borderRadius: 24, paddingVertical: 20 },
  card: { padding: 16, gap: 14 },
  lines: { gap: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  driver: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stars: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
