import { Image } from 'expo-image';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import scene from '../../../assets/illustrations/scene/scene.json';

// Escena de bienvenida por capas (arte de Codex, design/layers, R-026), convertida a WebP recortado (236 KB en total).
// Cada pieza está ubicada en % del lienzo de 1536×1024 y lleva su punto de apoyo (`originX/Y`, en % de su caja).
const files = {
  road: require('../../../assets/illustrations/scene/01-road.webp'),
  buildings: require('../../../assets/illustrations/scene/02-buildings.webp'),
  tree: require('../../../assets/illustrations/scene/03-tree.webp'),
  lamp: require('../../../assets/illustrations/scene/04-lamp.webp'),
  shadows: require('../../../assets/illustrations/scene/05-shadows.webp'),
  'woman-body': require('../../../assets/illustrations/scene/06-woman-body.webp'),
  'waving-arm': require('../../../assets/illustrations/scene/07-waving-arm.webp'),
  'wheel-front': require('../../../assets/illustrations/scene/10-wheel-front.webp'),
  'wheel-rear': require('../../../assets/illustrations/scene/11-wheel-rear.webp'),
  'car-body': require('../../../assets/illustrations/scene/09-car-body.webp'),
  driver: require('../../../assets/illustrations/scene/08-driver.webp'),
} as const;

export const SCENE_RATIO = scene.canvas[0] / scene.canvas[1];
type Name = keyof typeof files;
type SceneLayer = (typeof scene.layers)[number] & { name: Name };
const layer = (name: Name) => scene.layers.find((l) => l.name === name) as SceneLayer;

type Motion = {
  /** Entrada: 0 = fuera de escena, 1 = en su lugar. */
  progress: SharedValue<number>;
  /** Desplazamiento inicial (px) que se recorre con `progress`. */
  from?: [number, number];
  fade?: boolean;
  /** Giro alrededor del punto de apoyo: `turn` va de 0 a 1 y se multiplica por `degrees`. */
  turn?: SharedValue<number>;
  /** Ángulo (en múltiplos de `degrees`) que corresponde a `turn` = 0 y a `turn` = 1: [-1, 1] oscila a ambos lados, [0, 1] parte del reposo. */
  turnRange?: [number, number];
  degrees?: number;
  /** Profundidad al deslizar: cuántos px sube la capa mientras el scroll recorre `viewportH`. */
  depth?: number;
};

function Piece({ name, width, height, scrollY, viewportH, motion }: { name: Name; width: number; height: number; scrollY: SharedValue<number>; viewportH: number; motion: Motion }) {
  const l = layer(name);
  const w = (l.width / 100) * width;
  const h = (l.height / 100) * height;
  // Offset del punto de apoyo respecto del centro de la caja: así el giro se hace desde ahí y no desde el medio.
  const ox = (l.originX / 100) * w - w / 2;
  const oy = (l.originY / 100) * h - h / 2;
  const { progress, from = [0, 0], fade = false, turn, turnRange = [-1, 1], degrees = 0, depth = 0 } = motion;
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    const lift = depth ? interpolate(scrollY.value, [0, viewportH], [0, -depth * width], Extrapolation.CLAMP) : 0;
    const angle = turn ? interpolate(turn.value, [0, 1], turnRange) * degrees : 0;
    return {
      opacity: fade ? p : 1,
      transform: [
        { translateX: from[0] * (1 - p) },
        { translateY: from[1] * (1 - p) + lift },
        { translateX: ox },
        { translateY: oy },
        { rotate: `${angle}deg` },
        { translateX: -ox },
        { translateY: -oy },
      ],
    };
  });
  return (
    <Animated.View
      style={[{ position: 'absolute', left: `${l.left}%`, top: `${l.top}%`, width: w, height: h }, style]}
      pointerEvents="none">
      <Image source={files[name]} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />
    </Animated.View>
  );
}

/** Grupo que se mueve entero (la mujer con su brazo, el auto con sus ruedas y su conductor). */
function Group({ progress, x, scrollY, viewportH, depth, width, children }: { progress: SharedValue<number>; x: number; scrollY: SharedValue<number>; viewportH: number; depth: number; width: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x * (1 - progress.value) },
      { translateY: interpolate(scrollY.value, [0, viewportH], [0, -depth * width], Extrapolation.CLAMP) },
    ],
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      {children}
    </Animated.View>
  );
}

/**
 * La escena se arma por partes (entra el fondo, llega la mujer, llega el auto), la mano saluda cada tanto, el árbol y el
 * farol se mecen y, al deslizar, cada capa sube a distinta velocidad. Con "reducir movimiento" queda armada y quieta.
 * Decorativa: el significado va en el texto que la acompaña.
 */
export function SceneHero({ width, scrollY, viewportH }: { width: number; scrollY: SharedValue<number>; viewportH: number }) {
  const reduced = useReducedMotion();
  const height = width / SCENE_RATIO;
  const set = useSharedValue(reduced ? 1 : 0);
  const womanIn = useSharedValue(reduced ? 1 : 0);
  const carIn = useSharedValue(reduced ? 1 : 0);
  const shadowsIn = useSharedValue(reduced ? 1 : 0);
  const wave = useSharedValue(0);
  const sway = useSharedValue(0.5);

  useEffect(() => {
    if (reduced) return;
    const out = Easing.out(Easing.cubic);
    set.set(withDelay(250, withTiming(1, { duration: 800, easing: out })));
    womanIn.set(withDelay(750, withTiming(1, { duration: 900, easing: out })));
    carIn.set(withDelay(950, withTiming(1, { duration: 1500, easing: out })));
    shadowsIn.set(withDelay(1650, withTiming(1, { duration: 600 })));
    // Saluda seis veces cuando llega el auto y repite cada 3,2 s
    const burst = withRepeat(withSequence(withTiming(1, { duration: 280 }), withTiming(0, { duration: 280 })), 6);
    wave.set(withDelay(2550, withRepeat(withSequence(burst, withTiming(0, { duration: 3200 })), -1)));
    sway.set(withRepeat(withSequence(withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 3200, easing: Easing.inOut(Easing.quad) })), -1));
  }, [reduced, set, womanIn, carIn, shadowsIn, wave, sway]);

  const common = { width, height, scrollY, viewportH };
  const rise = (n: number): [number, number] => [0, n * height];
  return (
    <View style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Piece name="road" {...common} motion={{ progress: set, fade: true }} />
      <Piece name="buildings" {...common} motion={{ progress: set, fade: true, from: rise(0.14), depth: 0.03 }} />
      <Piece name="tree" {...common} motion={{ progress: set, fade: true, from: rise(0.12), turn: sway, degrees: 1.4, depth: 0.06 }} />
      <Piece name="lamp" {...common} motion={{ progress: set, fade: true, from: rise(0.1), turn: sway, degrees: -0.8, depth: 0.06 }} />
      <Piece name="shadows" {...common} motion={{ progress: shadowsIn, fade: true, depth: 0.02 }} />
      <Group progress={womanIn} x={-0.18 * width} scrollY={scrollY} viewportH={viewportH} depth={0.035} width={width}>
        <Piece name="woman-body" {...common} motion={{ progress: womanIn, fade: true }} />
        <Piece name="waving-arm" {...common} motion={{ progress: womanIn, fade: true, turn: wave, turnRange: [0, 1], degrees: 16 }} />
      </Group>
      <Group progress={carIn} x={0.7 * width} scrollY={scrollY} viewportH={viewportH} depth={0.08} width={width}>
        <Piece name="wheel-front" {...common} motion={{ progress: carIn }} />
        <Piece name="wheel-rear" {...common} motion={{ progress: carIn }} />
        <Piece name="car-body" {...common} motion={{ progress: carIn }} />
        <Piece name="driver" {...common} motion={{ progress: carIn }} />
      </Group>
    </View>
  );
}
