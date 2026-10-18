import { router } from 'expo-router';
import { ArrowLeft, RotateCw, ShieldCheck, StickyNote, User } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition, useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';

import { VehicleArt } from '@/components/art/Vehicles';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { useNow } from '@/hooks/useNow';
import { clock, distance, duration, money } from '@/lib/format';
import type { PaymentMethod, Quote, RideOption, RideTypeId, Stop } from '@/lib/types';
import { gutter, motion, radius, useTheme } from '@/theme';

import { PaymentPill } from './parts';

type Props = {
  destination: Stop;
  quote: Quote | undefined;
  loading: boolean;
  error: string | null;
  rideType: RideTypeId;
  paymentMethod: PaymentMethod;
  note: string;
  requesting: boolean;
  onSelect: (t: RideTypeId) => void;
  onBack: () => void;
  onRetry: () => void;
  onConfirm: () => void;
};

function OptionRow({ option, selected, onPress, index, now }: { option: RideOption; selected: boolean; onPress: () => void; index: number; now: number }) {
  const t = useTheme();
  const box = useAnimatedStyle(() => ({
    borderColor: withTiming(selected ? t.text : 'transparent', { duration: 160 }),
    backgroundColor: withTiming(selected ? t.bgSubtle : t.bgElevated, { duration: 160 }),
  }));
  const art = useAnimatedStyle(() => ({ transform: [{ scale: withSpring(selected ? 1.08 : 1, motion.bouncy) }] }));
  const arrival = clock(new Date(now + option.pickupEtaMin * 60_000));

  return (
    <Animated.View entering={FadeInDown.delay(index * 60).springify().damping(18)} layout={LinearTransition.springify().damping(20)}>
      <PressableScale
        onPress={onPress}
        feedback="select"
        scaleTo={0.985}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={`${option.name}, ${money(option.price)}, llega en ${option.pickupEtaMin} minutos, ${option.seats} asientos`}
        testID={`option-${option.rideType}`}>
        <Animated.View style={[styles.option, box]}>
          <Animated.View style={[styles.art, art]}>
            <VehicleArt type={option.rideType} width={66} />
          </Animated.View>
          <View style={styles.optionTexts}>
            <View style={styles.nameRow}>
              <Text variant="headline">{option.name}</Text>
              <View style={styles.seats}>
                <User size={12} color={t.textSecondary} strokeWidth={2.6} />
                <Text variant="caption" color="textSecondary">
                  {option.seats}
                </Text>
              </View>
            </View>
            <Text variant="footnote" color="textSecondary" numberOfLines={1}>
              Llega {arrival} · {option.pickupEtaMin} min
            </Text>
            {selected ? (
              <Animated.View entering={FadeIn.duration(220)}>
                <Text variant="caption" weight="semibold" color="textTertiary" numberOfLines={1}>
                  {option.tagline}
                </Text>
              </Animated.View>
            ) : null}
          </View>
          <Animated.View entering={FadeIn.delay(150 + index * 60)}>
            <Text variant="price" tabular>
              {money(option.price)}
            </Text>
          </Animated.View>
        </Animated.View>
      </PressableScale>
    </Animated.View>
  );
}

export function OptionsPanel(p: Props) {
  const t = useTheme();
  const now = useNow(30_000);
  const selected = p.quote?.options.find((o) => o.rideType === p.rideType) ?? p.quote?.options[0];

  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.body}>
      <View style={styles.header}>
        <IconButton icon={ArrowLeft} label="Cambiar destino" onPress={p.onBack} size={40} />
        <View style={styles.flex}>
          <Text variant="title3" numberOfLines={1}>
            {p.destination.title}
          </Text>
          <Text variant="footnote" color="textSecondary">
            {p.quote ? `${distance(p.quote.distanceM)} · ${duration(p.quote.durationS)} de viaje` : 'Calculando ruta…'}
          </Text>
        </View>
      </View>

      <Animated.View layout={LinearTransition.springify()} style={styles.options}>
        {p.loading && !p.quote
          ? [0, 1, 2].map((i) => (
              <View key={i} style={styles.skeletonRow}>
                <Skeleton width={66} height={40} rounded={10} />
                <View style={[styles.flex, { gap: 8 }]}>
                  <Skeleton width="45%" height={14} />
                  <Skeleton width="70%" height={11} />
                </View>
                <Skeleton width={64} height={18} />
              </View>
            ))
          : null}

        {p.error && !p.quote ? (
          <View style={[styles.errorBox, { backgroundColor: t.dangerSoft }]}>
            <Text variant="subhead" weight="semibold" color="danger" style={styles.flex}>
              {p.error}
            </Text>
            <Button title="Reintentar" size="sm" variant="outline" icon={RotateCw} onPress={p.onRetry} />
          </View>
        ) : null}

        {p.quote?.options.map((o, i) => (
          <OptionRow key={o.rideType} option={o} index={i} now={now} selected={o.rideType === selected?.rideType} onPress={() => p.onSelect(o.rideType)} />
        ))}
      </Animated.View>

      {p.quote ? (
        <Animated.View entering={FadeIn.delay(250)} style={styles.trust}>
          <ShieldCheck size={15} color={t.success} strokeWidth={2.4} />
          <Text variant="caption" weight="semibold" color="textSecondary">
            Precio cerrado: pagás lo que ves, sin tarifa dinámica.
          </Text>
        </Animated.View>
      ) : null}

      <View style={styles.extras}>
        <PaymentPill method={p.paymentMethod} />
        <PressableScale onPress={() => router.push('/note')} style={[styles.notePill, { backgroundColor: t.bgSubtle }]} accessibilityLabel={p.note ? `Nota: ${p.note}. Editar` : 'Agregar nota para el conductor'}>
          <StickyNote size={17} color={t.text} strokeWidth={2.2} />
          <Text variant="subhead" weight="semibold" numberOfLines={1} style={styles.flexShrink}>
            {p.note ? p.note : 'Nota al conductor'}
          </Text>
        </PressableScale>
      </View>

      <Button
        title={selected ? `Pedir ${selected.name}` : 'Pedir viaje'}
        trailing={selected ? money(selected.price) : undefined}
        onPress={p.onConfirm}
        loading={p.requesting}
        disabled={!selected}
        testID="options-confirm"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: gutter, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  options: { gap: 6, marginHorizontal: -8 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radius.md + 2,
    borderWidth: 2,
  },
  art: { width: 70, alignItems: 'center' },
  optionTexts: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  seats: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 10 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, marginHorizontal: 8 },
  trust: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
  extras: { flexDirection: 'row', gap: 8 },
  notePill: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 14, borderRadius: radius.pill },
});
