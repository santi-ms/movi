import { ChevronRight, MapPinOff, Power, TriangleAlert } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useNow } from '@/hooks/useNow';
import { count, duration, greeting, money, plural } from '@/lib/format';
import { brand, radius, useTheme } from '@/theme';

import { panelStyles } from './parts';

export type TodaySummary = { total: number; trips: number } | null;

function TodayCard({ today, onPress }: { today: TodaySummary; onPress: () => void }) {
  const t = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      accessibilityLabel={today ? `Importe registrado hoy ${money(today.total)} en ${plural(today.trips, 'viaje', 'viajes')}. Ver actividad` : 'Ver actividad'}
      style={[styles.today, { backgroundColor: t.bgSubtle }]}>
      <View style={panelStyles.flex}>
        <Text variant="caption" color="textTertiary">
          Importe de hoy
        </Text>
        <Text variant="title2" tabular>
          {today ? money(today.total) : '—'}
        </Text>
      </View>
      <View style={styles.todayRight}>
        <Text variant="subhead" weight="bold" tabular>
          {today ? `${count(today.trips)} ${today.trips === 1 ? 'viaje' : 'viajes'}` : ''}
        </Text>
        <ChevronRight size={18} color={t.textTertiary} strokeWidth={2.4} />
      </View>
    </PressableScale>
  );
}

export function OfflinePanel({
  firstName,
  today,
  locationDenied,
  connecting,
  onConnect,
  onEarnings,
}: {
  firstName: string;
  today: TodaySummary;
  locationDenied: boolean;
  connecting: boolean;
  onConnect: () => void;
  onEarnings: () => void;
}) {
  const t = useTheme();
  return (
    <Animated.View entering={FadeIn.duration(220)} style={panelStyles.body}>
      <View style={panelStyles.head}>
        <Text variant="title2" accessibilityRole="header">
          {greeting()}, {firstName}
        </Text>
        <Text variant="subhead" color="textSecondary">
          Estás desconectado. Conectate para recibir viajes cerca tuyo.
        </Text>
      </View>
      {locationDenied ? (
        <View style={[styles.warn, { backgroundColor: t.dangerSoft }]}>
          <MapPinOff size={18} color={t.danger} strokeWidth={2.3} />
          <Text variant="footnote" weight="semibold" style={panelStyles.flex}>
            Sin permiso de ubicación no podés recibir pedidos. Activalo en Ajustes.
          </Text>
        </View>
      ) : null}
      <TodayCard today={today} onPress={onEarnings} />
      <Button title="Conectarme" icon={Power} variant="primary" onPress={onConnect} loading={connecting} testID="shift-connect" />
    </Animated.View>
  );
}

function Pulse({ delay }: { delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(delay, withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), -1)));
  }, [p, delay]);
  const style = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - p.value), transform: [{ scale: 0.5 + p.value * 1.5 }] }));
  return <Animated.View style={[styles.ring, { backgroundColor: brand.yellow }, style]} />;
}

export function IdlePanel({
  onlineSince,
  today,
  backgroundOff,
  disconnecting,
  onDisconnect,
  onEarnings,
}: {
  onlineSince: string | null;
  today: TodaySummary;
  backgroundOff: boolean;
  disconnecting: boolean;
  onDisconnect: () => void;
  onEarnings: () => void;
}) {
  const t = useTheme();
  const now = useNow(30_000);
  const online = onlineSince ? Math.max(60, (now - Date.parse(onlineSince)) / 1000) : null;
  return (
    <Animated.View entering={FadeIn.duration(220)} style={panelStyles.body}>
      <View style={panelStyles.row}>
        <View style={styles.radar} accessibilityElementsHidden>
          <Pulse delay={0} />
          <Pulse delay={1100} />
          <View style={[styles.core, { backgroundColor: brand.yellow }]} />
        </View>
        <View style={panelStyles.flex} accessibilityLiveRegion="polite">
          <Text variant="title3" accessibilityRole="header">Buscando viajes cerca</Text>
          <Text variant="subhead" color="textSecondary">
            {online ? `En línea hace ${duration(online)}` : 'En línea'} · Dejá la app abierta
          </Text>
        </View>
      </View>
      {backgroundOff ? (
        <View style={[styles.warn, { backgroundColor: t.accentSoft }]}>
          <TriangleAlert size={18} color={t.text} strokeWidth={2.3} />
          <Text variant="footnote" weight="semibold" style={panelStyles.flex}>
            Si abrís Waze o Google Maps, el pasajero deja de ver tu auto. Permití la ubicación “Siempre” en Ajustes.
          </Text>
        </View>
      ) : null}
      <TodayCard today={today} onPress={onEarnings} />
      <Button title="Desconectarme" variant="secondary" onPress={onDisconnect} loading={disconnecting} testID="shift-disconnect" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  today: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.md },
  todayRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  warn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderRadius: radius.md },
  radar: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 52, height: 52, borderRadius: 26 },
  core: { width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: '#fff' },
});
