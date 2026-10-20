import * as Location from 'expo-location';
import { router } from 'expo-router';
import { Navigation } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { usePrefs } from '@/store/prefs';
import { brand, gutter, useTheme } from '@/theme';

function Ring({ delay }: { delay: number }) {
  const t = useTheme();
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(delay, withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }), -1)));
  }, [p, delay]);
  const style = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - p.value), transform: [{ scale: 0.4 + p.value * 1.6 }] }));
  return <Animated.View style={[styles.ring, { borderColor: t.text }, style]} />;
}

export default function Permissions() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const markLocationAsked = usePrefs((s) => s.markLocationAsked);

  const done = () => {
    markLocationAsked();
    router.replace('/home');
  };

  const allow = async () => {
    await Location.requestForegroundPermissionsAsync().catch(() => null);
    done();
  };

  return (
    <View style={[styles.root, { backgroundColor: t.bg, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 12 }]}>
      <View style={styles.art} accessibilityElementsHidden>
        <Ring delay={0} />
        <Ring delay={800} />
        <Ring delay={1600} />
        <View style={[styles.core, { backgroundColor: brand.yellow }]}>
          <Navigation size={42} color={brand.ink} fill={brand.ink} strokeWidth={1.6} />
        </View>
      </View>
      <Animated.View entering={FadeInDown.delay(120).springify().stiffness(220).damping(30)} style={styles.copy}>
        <Text variant="title1" align="center" accessibilityRole="header">
          Activá tu ubicación
        </Text>
        <Text variant="body" color="textSecondary" align="center">
          Así te encontramos el conductor más cercano y no tenés que escribir desde dónde salís. Solo la usamos mientras usás MOVI.
        </Text>
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(200).springify().stiffness(220).damping(30)} style={styles.actions}>
        <Button title="Permitir ubicación" onPress={allow} testID="permissions-allow" />
        <Button title="Ahora no" variant="ghost" onPress={done} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: gutter },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 220, height: 220, borderRadius: 110, borderWidth: 1.5 },
  core: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '0deg' }] },
  copy: { gap: 12, marginBottom: 32, paddingHorizontal: 8 },
  actions: { gap: 6 },
});
