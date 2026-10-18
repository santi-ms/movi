import { MapPin } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import type { Place } from '@/lib/types';
import { gutter, radius, useTheme } from '@/theme';

export function PickPanel({
  target,
  place,
  loading,
  onConfirm,
  onCancel,
}: {
  target: 'origin' | 'destination';
  place: Place | null;
  loading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useTheme();
  return (
    <Animated.View entering={FadeIn.duration(200)} style={styles.body}>
      <Text variant="title3">{target === 'origin' ? '¿Dónde te buscamos?' : '¿A dónde vas?'}</Text>
      <Text variant="subhead" color="textSecondary" style={styles.hint}>
        Mové el mapa hasta dejar el punto en el lugar exacto.
      </Text>
      <View style={[styles.address, { backgroundColor: t.bgSubtle }]} accessibilityLiveRegion="polite">
        <MapPin size={20} color={t.text} strokeWidth={2.3} />
        {loading || !place ? (
          <View style={styles.flex}>
            <Skeleton width="60%" height={15} />
            <Skeleton width="40%" height={11} style={{ marginTop: 6 }} />
          </View>
        ) : (
          <View style={styles.flex}>
            <Text variant="headline" numberOfLines={1}>
              {place.title}
            </Text>
            {place.subtitle ? (
              <Text variant="footnote" color="textSecondary" numberOfLines={1}>
                {place.subtitle}
              </Text>
            ) : null}
          </View>
        )}
      </View>
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onCancel} style={styles.flex} />
        <Button title={target === 'origin' ? 'Confirmar origen' : 'Confirmar destino'} onPress={onConfirm} disabled={!place || loading} style={styles.grow} testID="pick-confirm" />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: gutter, gap: 12, paddingTop: 4 },
  hint: { marginTop: -6 },
  flex: { flex: 1 },
  grow: { flex: 2 },
  address: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, minHeight: 64 },
  actions: { flexDirection: 'row', gap: 10 },
});
