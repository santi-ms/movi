import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Wordmark } from '@/components/art/Logo';
import { Illustration } from '@/components/art/Illustration';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { openLegal, support } from '@/lib/support';
import { usePrefs } from '@/store/prefs';
import { brand, gutter, motion } from '@/theme';

const enter = (i: number) => FadeInDown.delay(250 + i * 90).springify().damping(motion.gentle.damping).stiffness(motion.gentle.stiffness);

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const markWelcomeSeen = usePrefs((s) => s.markWelcomeSeen);
  const [artH, setArtH] = useState(260);
  const { width: screenW } = useWindowDimensions();
  // La ilustración (3:2) se ajusta al espacio libre: con texto grande o pantallas chicas se achica en vez de cortarse.
  const artW = Math.max(150, Math.min(screenW - gutter * 2 - 24, (artH - 24) * (960 / 597)));

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
      <StatusBar style="dark" />
      <Animated.View entering={FadeInDown.springify()} style={styles.header}>
        <Wordmark size={30} />
      </Animated.View>

      <View style={styles.art} onLayout={(e) => setArtH(e.nativeEvent.layout.height)}>
        <View style={styles.artCard}>
          <Illustration name="welcome" width={artW} />
        </View>
      </View>

      <View style={styles.copy}>
        <Animated.View entering={enter(0)}>
          <Text variant="display" color={brand.ink}>
            Tu ciudad,{'\n'}a un toque.
          </Text>
        </Animated.View>
        <Animated.View entering={enter(1)}>
          <Text variant="body" color="#4A3E12" style={styles.lead}>
            Pedí auto, moto o remis con el precio cerrado antes de subir. Sin tarifa dinámica, sin sorpresas.
          </Text>
        </Animated.View>
      </View>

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
  art: { flex: 1, justifyContent: 'center', alignItems: 'center', minHeight: 120 },
  artCard: { backgroundColor: '#FFFFFF', borderRadius: 32, padding: 12, alignItems: 'center', justifyContent: 'center' },
  copy: { gap: 12, marginBottom: 24 },
  lead: { maxWidth: 340 },
  actions: { gap: 6 },
  legal: { marginTop: 6, paddingHorizontal: 12 },
});
