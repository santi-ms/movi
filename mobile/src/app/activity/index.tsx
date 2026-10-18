import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Car, ChevronLeft, RotateCw, Star, WifiOff } from 'lucide-react-native';
import { ActivityIndicator, RefreshControl, SectionList, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RouteSketch } from '@/components/art/RouteSketch';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { api, ApiError } from '@/lib/api';
import { money, monthLabel, shortDateTime } from '@/lib/format';
import type { RideSummary } from '@/lib/types';
import { brand, gutter, radius, useTheme } from '@/theme';

const STATUS: Record<string, string> = { canceled: 'Cancelado', no_drivers: 'Sin conductor' };

function RideRow({ ride, index }: { ride: RideSummary; index: number }) {
  const t = useTheme();
  const done = ride.status === 'completed';
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 6) * 40).springify().damping(18)}>
      <PressableScale
        onPress={() => router.push({ pathname: '/activity/[id]', params: { id: ride.id } })}
        scaleTo={0.985}
        accessibilityLabel={`${ride.destinationTitle}, ${shortDateTime(ride.requestedAt)}, ${done ? money(ride.price) : STATUS[ride.status]}`}>
        <View style={styles.row}>
          <RouteSketch polyline={ride.polyline} faded={!done} />
          <View style={styles.flex}>
            <Text variant="headline" numberOfLines={1}>
              {ride.destinationTitle}
            </Text>
            <Text variant="footnote" color="textSecondary">
              {shortDateTime(ride.requestedAt)} · {ride.rideTypeName}
            </Text>
            {done && ride.rating ? (
              <View style={styles.rated}>
                <Star size={12} color={brand.yellowDeep} fill={brand.yellow} />
                <Text variant="caption" color="textSecondary">
                  Calificaste {ride.rating}
                </Text>
              </View>
            ) : null}
          </View>
          <View style={styles.right}>
            {done ? (
              <Text variant="headline" weight="extrabold" tabular>
                {money(ride.price)}
              </Text>
            ) : (
              <View style={[styles.badge, { backgroundColor: t.bgSubtle }]}>
                <Text variant="caption" color="textSecondary">
                  {STATUS[ride.status] ?? ride.status}
                </Text>
              </View>
            )}
          </View>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

export default function Activity() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const q = useInfiniteQuery({
    queryKey: ['rides'],
    queryFn: ({ pageParam }) => api.rides(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const rides = q.data?.pages.flatMap((p) => p.rides) ?? [];
  const sections: { title: string; data: RideSummary[] }[] = [];
  for (const r of rides) {
    const title = monthLabel(r.requestedAt);
    const last = sections[sections.length - 1];
    if (last?.title === title) last.data.push(r);
    else sections.push({ title, data: [r] });
  }

  return (
    <View style={[styles.root, { backgroundColor: t.bg, paddingTop: insets.top + 6 }]}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Volver" onPress={() => router.back()} size={42} />
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(r) => r.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + 32 }}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => {
              q.refetch();
            }} tintColor={t.textSecondary} />}
        onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
        ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator style={styles.more} color={t.textSecondary} accessibilityLabel="Cargando más viajes" /> : undefined}
        ListHeaderComponent={
          <Text variant="title1" style={styles.title} accessibilityRole="header">
            Tus viajes
          </Text>
        }
        renderSectionHeader={({ section }) => (
          <Text variant="overline" color="textTertiary" style={styles.section}>
            {section.title}
          </Text>
        )}
        renderItem={({ item, index }) => <RideRow ride={item} index={index} />}
        ListEmptyComponent={
          q.isLoading ? (
            <View style={{ gap: 18, marginTop: 12 }}>
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={styles.row}>
                  <Skeleton width={64} height={64} rounded={12} />
                  <View style={[styles.flex, { gap: 8 }]}>
                    <Skeleton width="60%" height={15} />
                    <Skeleton width="40%" height={11} />
                  </View>
                </View>
              ))}
            </View>
          ) : q.isError ? (
            // Sin datos por un error: no decir "todavía no viajaste" cuando no lo sabemos.
            <Animated.View entering={FadeInDown.springify()} style={styles.empty} accessibilityLiveRegion="polite">
              <View style={[styles.emptyIcon, { backgroundColor: t.dangerSoft }]}>
                <WifiOff size={32} color={t.danger} strokeWidth={2} />
              </View>
              <Text variant="title3">No pudimos cargar tus viajes</Text>
              <Text variant="subhead" color="textSecondary" align="center">
                {q.error instanceof ApiError ? q.error.message : 'Revisá tu conexión e intentá de nuevo.'}
              </Text>
              <Button title="Reintentar" size="md" icon={RotateCw} onPress={() => q.refetch()} loading={q.isRefetching} style={{ marginTop: 8, alignSelf: 'stretch' }} />
            </Animated.View>
          ) : (
            <Animated.View entering={FadeInDown.springify()} style={styles.empty}>
              <View style={[styles.emptyIcon, { backgroundColor: t.accentSoft }]}>
                <Car size={34} color={t.text} strokeWidth={2} />
              </View>
              <Text variant="title3">Todavía no viajaste</Text>
              <Text variant="subhead" color="textSecondary" align="center">
                Cuando hagas tu primer viaje, vas a ver acá el recorrido, el precio y el recibo.
              </Text>
              <Button title="Pedir un viaje" size="md" onPress={() => router.back()} style={{ marginTop: 8, alignSelf: 'stretch' }} />
            </Animated.View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: gutter - 6, height: 48, justifyContent: 'center' },
  title: { marginTop: 8, marginBottom: 4 },
  section: { marginTop: 22, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  flex: { flex: 1, gap: 2 },
  right: { alignItems: 'flex-end' },
  rated: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill },
  empty: { alignItems: 'center', gap: 8, paddingTop: 48, paddingHorizontal: 16 },
  more: { paddingVertical: 20 },
  emptyIcon: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
});
