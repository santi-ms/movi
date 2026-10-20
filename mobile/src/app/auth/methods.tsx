import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ChevronLeft, Smartphone } from 'lucide-react-native';
import { useCallback, useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SocialButtons, useSocialAvailability } from '@/components/auth/SocialButtons';
import { MethodButton } from '@/components/auth/MethodButton';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { openLegal, support } from '@/lib/support';
import { usePrefs } from '@/store/prefs';
import { useSocialLink } from '@/store/social-link';
import { brand, gutter } from '@/theme';

/**
 * Cómo ingresar: Apple, Google o el código por SMS al celular. Registrarse e ingresar es lo mismo. Si este teléfono no
 * ofrece Apple ni Google (o la API no los tiene configurados), no hay nada que elegir y se sigue directo al celular.
 */
export default function Methods() {
  const insets = useSafeAreaInsets();
  const { mode, from } = useLocalSearchParams<{ mode?: string; from?: string }>();
  const driver = mode === 'driver';
  const available = useSocialAvailability();
  const any = Boolean(available && (available.apple || available.google));
  // El celular se ofrece si funciona (hay SMS, o es desarrollo/demo) o si no hay otra forma de entrar
  const showPhone = Boolean(available && (available.phone || !any));

  // Cada vez que se vuelve a esta pantalla para elegir, se olvida un ingreso externo a medias
  useFocusEffect(
    useCallback(() => {
      useSocialLink.getState().clear();
    }, []),
  );

  const withPhone = (replace = false) => {
    if (driver) {
      // El ingreso por celular del conductor vive en su propio grupo de pantallas
      usePrefs.getState().setMode('driver');
      if (replace) router.replace('/driver/auth/phone');
      else router.push('/driver/auth/phone');
      return;
    }
    const target = { pathname: '/auth/phone' as const, params: { from: from ?? '' } };
    if (replace) router.replace(target);
    else router.push(target);
  };

  useEffect(() => {
    if (available && !any) withPhone(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [available, any]);

  if (available && !any) return <View style={styles.root} />;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView alwaysBounceVertical={false} contentContainerStyle={[styles.content, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 16 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.top}>
          <IconButton icon={ChevronLeft} label="Volver" onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))} size={44} />
        </View>

        <View style={styles.main}>
          <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={styles.titles} accessibilityLiveRegion="polite">
            <Text variant="display" color={brand.ink} accessibilityRole="header">
              ¿Cómo querés{'\n'}ingresar?
            </Text>
            <Text variant="body" color="#4A3E12">
              {driver ? 'Para manejar con MOVI.' : 'Para pedir tu viaje.'}
            </Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(80).springify().stiffness(220).damping(30)} style={styles.options}>
            <SocialButtons mode={driver ? 'driver' : 'rider'} from={from} />
            {showPhone ? (
              <MethodButton label="Continuar con mi celular" tone="outline" icon={<Smartphone size={20} color={brand.ink} strokeWidth={2.3} />} testID="methods-phone" onPress={() => withPhone()} />
            ) : null}
            {any && available?.phoneRequired ? (
              <Text variant="footnote" weight="medium" color="#584810" align="center">
                Si elegís Apple o Google, te pedimos verificar tu celular una sola vez.
              </Text>
            ) : null}
          </Animated.View>
        </View>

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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.yellow },
  content: { flexGrow: 1, paddingHorizontal: gutter, gap: 20 },
  top: { marginLeft: -6, alignItems: 'flex-start' },
  main: { flex: 1, justifyContent: 'center', gap: 28 },
  titles: { gap: 10 },
  options: { gap: 12 },
  legal: { paddingHorizontal: 12 },
});
