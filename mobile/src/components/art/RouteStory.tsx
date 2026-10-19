import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { TopDownCar } from '@/components/art/Vehicles';
import { Text } from '@/components/ui/Text';
import { brand, gutter } from '@/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

// ---------- Recorrido de la historia ----------
// Una calle con curvas, en un lienzo de 300×360. Los tramos son curvas de Bézier; la tabla de muestras de abajo permite
// saber, para cualquier avance entre 0 y 1, dónde está el auto y hacia dónde mira (todo en el hilo de la interfaz).
type Pt = [number, number];
const SEGMENTS: [Pt, Pt, Pt, Pt][] = [
  [[50, 320], [50, 250], [200, 270], [200, 200]],
  [[200, 200], [200, 130], [70, 150], [70, 90]],
  [[70, 90], [70, 50], [150, 40], [230, 50]],
];
const ROUTE_D = 'M50 320 C50 250 200 270 200 200 C200 130 70 150 70 90 C70 50 150 40 230 50';
const bezier = (s: [Pt, Pt, Pt, Pt], t: number): Pt => {
  const u = 1 - t;
  return [
    u * u * u * s[0][0] + 3 * u * u * t * s[1][0] + 3 * u * t * t * s[2][0] + t * t * t * s[3][0],
    u * u * u * s[0][1] + 3 * u * u * t * s[1][1] + 3 * u * t * t * s[2][1] + t * t * t * s[3][1],
  ];
};

const dense: Pt[] = [];
for (const segment of SEGMENTS) for (let i = 0; i <= 40; i++) dense.push(bezier(segment, i / 40));
const lengths = [0];
for (let i = 1; i < dense.length; i++) lengths.push(lengths[i - 1]! + Math.hypot(dense[i]![0] - dense[i - 1]![0], dense[i]![1] - dense[i - 1]![1]));
const LENGTH = lengths[lengths.length - 1]!;

const STEPS = 60;
const T: number[] = [];
const X: number[] = [];
const Y: number[] = [];
const HEADING: number[] = [];
for (let k = 0; k <= STEPS; k++) {
  const target = (LENGTH * k) / STEPS;
  let i = 1;
  while (i < lengths.length - 1 && lengths[i]! < target) i++;
  const [x0, y0] = dense[i - 1]!;
  const [x1, y1] = dense[i]!;
  const span = lengths[i]! - lengths[i - 1]!;
  const f = span > 0 ? (target - lengths[i - 1]!) / span : 0;
  T.push(k / STEPS);
  X.push(x0 + (x1 - x0) * f);
  Y.push(y0 + (y1 - y0) * f);
  // 0° = hacia arriba, como el resto de los autos del mapa
  HEADING.push((Math.atan2(x1 - x0, -(y1 - y0)) * 180) / Math.PI);
}
const END: Pt = [X[STEPS]!, Y[STEPS]!];

const VIEW_W = 300;
const VIEW_H = 360;
const CAPTIONS = [
  { title: 'Elegís a dónde vas', body: 'Buscás el destino y listo: sin llamar ni explicar.' },
  { title: 'Ves el precio antes de subir', body: 'Precio cerrado, sin tarifa dinámica y sin sorpresas.' },
  { title: 'Seguís el viaje en vivo', body: 'Ves el auto llegar y compartís tu PIN al subir.' },
];

/** Un paso de la historia: aparece cuando el avance entra en su tercio y el último se queda. */
function Caption({ index, progress, title, body }: { index: number; progress: SharedValue<number>; title: string; body: string }) {
  const style = useAnimatedStyle(() => {
    const start = index / 3;
    const end = (index + 1) / 3;
    const show = interpolate(progress.value, [start, start + 0.08, end - 0.04, end], [0, 1, 1, index === 2 ? 1 : 0], Extrapolation.CLAMP);
    return { opacity: show, transform: [{ translateY: (1 - show) * 14 }] };
  });
  return (
    <Animated.View style={[styles.caption, style]}>
      <Text variant="title3" color={brand.ink}>
        {title}
      </Text>
      <Text variant="subhead" color="#4A3E12">
        {body}
      </Text>
    </Animated.View>
  );
}

/**
 * Historia que avanza con el scroll: la ruta se dibuja, el auto la recorre y los tres pasos aparecen uno por uno.
 * `scrollY` es el desplazamiento del scroll que la contiene y `viewportH` el alto visible. Con "reducir movimiento"
 * activado en el sistema se muestra el recorrido completo, sin animación.
 */
export function RouteStory({ scrollY, viewportH }: { scrollY: SharedValue<number>; viewportH: number }) {
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [top, setTop] = useState(0);
  const cardW = Math.min(width - gutter * 2, 380);
  const cardH = (cardW * VIEW_H) / VIEW_W;
  const k = cardW / VIEW_W;

  // Avance 0→1 mientras la tarjeta cruza la pantalla (empieza al asomar y termina cuando llega al centro).
  const progress = useDerivedValue(() =>
    reduced ? 1 : interpolate(scrollY.value, [top - viewportH * 0.85, top - viewportH * 0.15 + cardH * 0.3], [0, 1], Extrapolation.CLAMP),
  );

  const drawn = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - progress.value) }));
  const car = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.04], [0, 1], Extrapolation.CLAMP),
    transform: [
      { translateX: interpolate(progress.value, T, X) * k - 18 },
      { translateY: interpolate(progress.value, T, Y) * k - 18 },
      { rotate: `${interpolate(progress.value, T, HEADING)}deg` },
    ],
  }));
  const pin = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.88, 0.97], [0, 1], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(progress.value, [0.9, 1], [0.4, 1], Extrapolation.CLAMP) }],
  }));

  return (
    <View style={styles.wrap} onLayout={(e) => setTop(e.nativeEvent.layout.y)}>
      <Text variant="overline" color="#584810" style={styles.kicker}>
        Así funciona
      </Text>
      <View style={[styles.card, { width: cardW, height: cardH }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={cardW} height={cardH} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}>
          {[60, 120, 180, 240, 300].map((v) => (
            <Line key={`h${v}`} x1={0} x2={VIEW_W} y1={v} y2={v} stroke="#EFE7CC" strokeWidth={3} />
          ))}
          {[60, 120, 180, 240].map((v) => (
            <Line key={`v${v}`} y1={0} y2={VIEW_H} x1={v} x2={v} stroke="#EFE7CC" strokeWidth={3} />
          ))}
          <Path d={ROUTE_D} stroke="#E4DAB8" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <AnimatedPath
            d={ROUTE_D}
            stroke={brand.ink}
            strokeWidth={12}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray={LENGTH}
            animatedProps={drawn}
          />
          <Circle cx={50} cy={320} r={14} fill="#FFFFFF" stroke={brand.ink} strokeWidth={7} />
        </Svg>
        <Animated.View style={[styles.pin, { left: END[0] * k - 20, top: END[1] * k - 20 }, pin]}>
          <View style={styles.pinOuter}>
            <View style={styles.pinInner} />
          </View>
        </Animated.View>
        <Animated.View style={[styles.car, car]}>
          <TopDownCar size={36} />
        </Animated.View>
      </View>
      <View style={[styles.captions, { width: cardW }]}>
        {CAPTIONS.map((c, i) => (
          <Caption key={c.title} index={i} progress={progress} title={c.title} body={c.body} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 14, paddingTop: 28, paddingBottom: 40 },
  kicker: { alignSelf: 'flex-start' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 32, overflow: 'hidden' },
  pin: { position: 'absolute', width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  pinOuter: { width: 34, height: 34, borderRadius: 17, backgroundColor: brand.ink, alignItems: 'center', justifyContent: 'center' },
  pinInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: brand.yellow },
  car: { position: 'absolute', left: 0, top: 0, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  captions: { height: 92 },
  caption: { position: 'absolute', left: 0, right: 0, top: 0, gap: 4 },
});
