import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ChevronDown } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  FadeInDown,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Wordmark } from '@/components/art/Logo';
import { RouteStory } from '@/components/art/RouteStory';
import { SCENE_RATIO, SceneHero } from '@/components/art/SceneHero';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { openLegal, support } from '@/lib/support';
import { usePrefs } from '@/store/prefs';
import { brand, gutter, motion } from '@/theme';

const enter = (i: number) => FadeInDown.delay(250 + i * 90).springify().damping(motion.gentle.damping).stiffness(motion.gentle.stiffness);

/**
 * Bienvenida: la primera pantalla es la de siempre (ilustración, titular y botones). Si se desliza hacia abajo, la
 * ilustración se aleja y aparece "Así funciona": una ruta que se dibuja y un auto que la recorre al ritmo del scroll.
 * Los botones quedan siempre a la vista.
 */
export default function Welcome() {
  const insets = useSafeAreaInsets();
  const markWelcomeSeen = usePrefs((s) => s.markWelcomeSeen);
  const reduced = useReducedMotion();
  const { width: screenW } = useWindowDimensions();
  const [artH, setArtH] = useState(260);
  const [viewH, setViewH] = useState(520);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  // La ilustración (3:2) se ajusta al espacio libre: con texto grande o pantallas chicas se achica en vez de cortarse.
  const artW = Math.max(150, Math.min(screenW - gutter * 2 - 24, (artH - 24) * SCENE_RATIO));

  // Flotación suave de la ilustración (quieta con "reducir movimiento")
  const float = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    float.set(withRepeat(withSequence(withTiming(-5, { duration: 2300, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 2300, easing: Easing.inOut(Easing.quad) })), -1));
  }, [float, reduced]);

  // Al deslizar: la ilustración sube más despacio que el contenido, se achica y se desvanece; el titular acompaña.
  const hero = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, viewH * 0.55], [1, 0.1], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(scrollY.value, [0, viewH], [0, -viewH * 0.1], Extrapolation.CLAMP) + float.value },
      { scale: interpolate(scrollY.value, [0, viewH], [1, 0.9], Extrapolation.CLAMP) },
    ],
  }));
  const copyStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, viewH * 0.5], [1, 0.2], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(scrollY.value, [0, viewH * 0.5], [0, -14], Extrapolation.CLAMP) }],
  }));
  const hint = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [0, 50], [1, 0], Extrapolation.CLAMP) }));
  const bob = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    bob.set(withRepeat(withSequence(withTiming(4, { duration: 700 }), withTiming(0, { duration: 700 })), -1));
  }, [bob, reduced]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }));

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
      <StatusBar style="dark" />
      <Animated.View entering={FadeInDown.springify()} style={styles.header}>
        <Wordmark size={30} />
      </Animated.View>

      <Animated.ScrollView
        style={styles.scroll}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        onLayout={(e) => setViewH(e.nativeEvent.layout.height)}>
        <View style={{ height: viewH }}>
          <View style={styles.art} onLayout={(e) => setArtH(e.nativeEvent.layout.height)}>
            <Animated.View style={[styles.artCard, hero]}>
              <SceneHero width={artW} scrollY={scrollY} viewportH={viewH} />
            </Animated.View>
          </View>

          <Animated.View style={[styles.copy, copyStyle]}>
            <Animated.View entering={enter(0)}>
              <Text variant="display" color={brand.ink} accessibilityRole="header">
                Tu ciudad,{'\n'}a un toque.
              </Text>
            </Animated.View>
            <Animated.View entering={enter(1)}>
              <Text variant="body" color="#4A3E12" style={styles.lead}>
                Pedí auto, moto o remis con el precio cerrado antes de subir. Sin tarifa dinámica, sin sorpresas.
              </Text>
            </Animated.View>
          </Animated.View>

          <Animated.View style={[styles.hint, hint]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text variant="caption" weight="bold" color="#584810">
              Deslizá para ver cómo funciona
            </Text>
            <Animated.View style={chevron}>
              <ChevronDown size={16} color="#584810" strokeWidth={2.6} />
            </Animated.View>
          </Animated.View>
        </View>

        <RouteStory scrollY={scrollY} viewportH={viewH} />
      </Animated.ScrollView>

      <Animated.View entering={enter(2)} style={styles.actions}>
        <Button
          title="Continuar con mi celular"
          onPress={() => {
            markWelcomeSeen();
            router.push('/auth/phone');
          }}
          variant="ink"
          testID="welcome-continue"
        />
        <Button
          title="Ver precios sin cuenta"
          variant="inkGhost"
          onPress={() => {
            markWelcomeSeen();
            router.replace('/permissions');
          }}
        />
        {support.hasLegal ? (
          <Text variant="caption" weight="medium" color="#584810" align="center" style={styles.legal}>
            Al continuar aceptás los{' '}
            <Text variant="caption" weight="bold" color={brand.ink} accessibilityRole="link" onPress={() => openLegal('terms')}>
              Términos
            </Text>{' '}
            y la{' '}
            <Text variant="caption" weight="bold" color={brand.ink} accessibilityRole="link" onPress={() => openLegal('privacy')}>
              Política de privacidad
            </Text>
            .
          </Text>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.yellow, paddingHorizontal: gutter },
  header: { alignItems: 'flex-start' },
  scroll: { flex: 1, marginHorizontal: -gutter, paddingHorizontal: gutter },
  art: { flex: 1, justifyContent: 'center', alignItems: 'center', minHeight: 120 },
  artCard: { backgroundColor: '#FFFFFF', borderRadius: 32, padding: 12, alignItems: 'center', justifyContent: 'center' },
  copy: { gap: 12, marginBottom: 10 },
  lead: { maxWidth: 340 },
  hint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 24, marginBottom: 6 },
  actions: { gap: 6 },
  legal: { marginTop: 6, paddingHorizontal: 12 },
});
