import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { TopDownCar } from '@/components/art/Vehicles';
import { Text } from '@/components/ui/Text';
import type { LatLng, NearbyCar } from '@/lib/types';
import { brand, elevation, useTextScale, useTheme } from '@/theme';

import { MapMarker } from './MoviMap';
import { useGlide } from './useGlide';

/** Origen: círculo. Destino: cuadrado. (Convención que el usuario ya conoce.) */
export function StopPin({ coordinate, kind }: { coordinate: LatLng; kind: 'origin' | 'destination' }) {
  const t = useTheme();
  return (
    <MapMarker coordinate={coordinate} zIndex={5} size={{ width: 24, height: 24 }}>
      <Animated.View entering={ZoomIn.springify().stiffness(220).damping(30)} style={[styles.pinOuter, { backgroundColor: t.primary }, elevation(2, t), kind === 'destination' && styles.square]}>
        <View style={[styles.pinInner, { backgroundColor: t.onPrimary }, kind === 'destination' && styles.squareInner]} />
      </Animated.View>
    </MapMarker>
  );
}

/** Globo con texto arriba de un punto ("Recogida · 3 min"). */
export function PinLabel({ coordinate, title, detail }: { coordinate: LatLng; title: string; detail?: string }) {
  const t = useTheme();
  const scale = useTextScale();
  const width = Math.min(220, 26 + title.length * 7.4 + (detail ? 50 : 0)) * scale;
  return (
    <MapMarker coordinate={coordinate} anchor={{ x: 0.5, y: 1.35 }} size={{ width, height: 36 * scale }} zIndex={6}>
      <Animated.View entering={ZoomIn.springify().stiffness(220).damping(30).delay(120)} style={[styles.label, { backgroundColor: t.bgElevated }, elevation(2, t)]}>
        {detail ? (
          <View style={[styles.labelChip, { backgroundColor: t.primary }]}>
            <Text variant="caption" weight="extrabold" color="onPrimary">
              {detail}
            </Text>
          </View>
        ) : null}
        <Text variant="footnote" weight="semibold" numberOfLines={1} style={styles.labelText}>
          {title}
        </Text>
      </Animated.View>
    </MapMarker>
  );
}

/** Auto del conductor asignado: avanza suave y gira según el rumbo. */
export function DriverCar({ pose, color, moto }: { pose: (LatLng & { heading: number }) | null; color?: string; moto?: boolean }) {
  const glided = useGlide(pose);
  if (!glided) return null;
  return (
    <MapMarker coordinate={glided} zIndex={8} live size={{ width: 40, height: 40 }}>
      <View style={[styles.carBox, { transform: [{ rotate: `${glided.heading}deg` }] }]}>
        <TopDownCar color={color} size={moto ? 30 : 38} moto={moto} />
      </View>
    </MapMarker>
  );
}

function NearbyOne({ car }: { car: NearbyCar }) {
  const glided = useGlide(car, 3800);
  if (!glided) return null;
  return (
    <MapMarker coordinate={glided} zIndex={3} live size={{ width: 34, height: 34 }}>
      <View style={[styles.nearbyBox, { transform: [{ rotate: `${glided.heading}deg` }] }]}>
        <TopDownCar size={car.rideType === 'moto' ? 24 : 30} moto={car.rideType === 'moto'} color={car.rideType === 'remis' ? '#2B2E36' : car.rideType === 'xl' ? '#D9DCE2' : '#FAFAFA'} />
      </View>
    </MapMarker>
  );
}

export function NearbyCars({ cars }: { cars: NearbyCar[] }) {
  return (
    <>
      {cars.map((c) => (
        <NearbyOne key={c.id} car={c} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  pinOuter: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff' },
  pinInner: { width: 7, height: 7, borderRadius: 4 },
  square: { borderRadius: 5 },
  squareInner: { borderRadius: 1.5 },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 5,
    paddingRight: 11,
    height: 32,
    borderRadius: 16,
    maxWidth: 220,
  },
  labelChip: { paddingHorizontal: 7, height: 22, borderRadius: 11, justifyContent: 'center' },
  labelText: { flexShrink: 1 },
  carBox: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  nearbyBox: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
});

export const pinColors = { accent: brand.yellow };
