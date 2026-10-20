import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Car, ChevronLeft, ChevronRight, MapPin, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Wordmark } from '@/components/art/Logo';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { openLegal, support } from '@/lib/support';
import { usePrefs } from '@/store/prefs';
import { brand, gutter, motion } from '@/theme';

const enter = (i: number) => FadeInDown.delay(120 + i * 80).springify().stiffness(220).damping(30).damping(motion.gentle.damping).stiffness(motion.gentle.stiffness);

/** Una opción grande: ícono, título, una línea de explicación y la flecha. */
function Choice({ icon: Icon, title, description, onPress, testID }: { icon: LucideIcon; title: string; description: string; onPress: () => void; testID: string }) {
  return (
    <PressableScale onPress={onPress} feedback="press" testID={testID} accessibilityLabel={`${title}. ${description}`} style={styles.choice}>
      <View style={styles.choiceIcon}>
        <Icon size={26} color={brand.yellow} strokeWidth={2.2} />
      </View>
      <View style={styles.choiceText}>
        <Text variant="title3" color={brand.ink}>
          {title}
        </Text>
        <Text variant="subhead" color="#4A3E12">
          {description}
        </Text>
      </View>
      <ChevronRight size={22} color={brand.ink} strokeWidth={2.4} />
    </PressableScale>
  );
}

/**
 * Primera pantalla: solo el registro, con los dos caminos (viajar o manejar) y la opción de iniciar sesión si ya hay
 * cuenta. Registrarse e ingresar es lo mismo (celular + código), así que "Iniciar sesión" solo pregunta con qué modo.
 */
export default function Welcome() {
  const insets = useSafeAreaInsets();
  const markWelcomeSeen = usePrefs((s) => s.markWelcomeSeen);
  const [step, setStep] = useState<'start' | 'login'>('start');

  // La bienvenida solo se da por vista al pasar a mirar precios sin cuenta: quien deja el registro a medias la vuelve a ver.
  const asRider = () => router.push({ pathname: '/auth/methods', params: { mode: 'rider' } });
  const asDriver = () => router.push({ pathname: '/auth/methods', params: { mode: 'driver' } });

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        alwaysBounceVertical={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={styles.header}>
          <Wordmark size={30} />
        </Animated.View>

        <View style={styles.main}>
          {step === 'start' ? (
            <Animated.View key="start" entering={FadeIn.duration(220)} style={styles.stack}>
              <Animated.View entering={enter(0)} style={styles.titles} accessibilityLiveRegion="polite">
                <Text variant="display" color={brand.ink} accessibilityRole="header">
                  Bienvenido{'\n'}a MOVI
                </Text>
                <Text variant="body" color="#4A3E12">
                  Elegí cómo querés empezar.
                </Text>
              </Animated.View>
              <Animated.View entering={enter(1)} style={styles.options}>
                <Choice icon={MapPin} title="Quiero viajar" description="Pedí auto, moto o remis con el precio cerrado antes de subir." onPress={asRider} testID="welcome-rider" />
                <Choice icon={Car} title="Quiero manejar" description="Registrate como conductor. Revisamos tu cuenta antes de empezar." onPress={asDriver} testID="welcome-driver" />
              </Animated.View>
            </Animated.View>
          ) : (
            <Animated.View key="login" entering={FadeIn.duration(220)} style={styles.stack}>
              <View style={styles.titles} accessibilityLiveRegion="polite">
                <Text variant="display" color={brand.ink} accessibilityRole="header">
                  Iniciar{'\n'}sesión
                </Text>
                <Text variant="body" color="#4A3E12">
                  ¿Con qué cuenta querés entrar?
                </Text>
              </View>
              <View style={styles.options}>
                <Choice icon={MapPin} title="Entrar como pasajero" description="Pedí y seguí tus viajes." onPress={asRider} testID="welcome-login-rider" />
                <Choice icon={Car} title="Entrar como conductor" description="Tus viajes y tus importes." onPress={asDriver} testID="welcome-login-driver" />
              </View>
            </Animated.View>
          )}
        </View>

        <Animated.View entering={enter(2)} style={styles.footer}>
          {step === 'start' ? (
            <>
              <Text variant="subhead" weight="medium" color="#4A3E12" align="center">
                ¿Ya tenés cuenta?
              </Text>
              <Button title="Iniciar sesión" variant="inkGhost" style={styles.outline} onPress={() => setStep('login')} testID="welcome-login" />
              <Button
                title="Ver precios sin cuenta"
                variant="inkGhost"
                size="md"
                onPress={() => {
                  markWelcomeSeen();
                  router.replace('/permissions');
                }}
                testID="welcome-guest"
              />
            </>
          ) : (
            <Button title="Volver" icon={ChevronLeft} variant="inkGhost" onPress={() => setStep('start')} testID="welcome-back" />
          )}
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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.yellow },
  content: { flexGrow: 1, paddingHorizontal: gutter, gap: 24 },
  header: { alignItems: 'flex-start' },
  main: { flex: 1, justifyContent: 'center' },
  stack: { gap: 28 },
  titles: { gap: 10 },
  options: { gap: 12 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#FFFFFF', borderRadius: 26, paddingVertical: 18, paddingHorizontal: 16, minHeight: 92 },
  choiceIcon: { width: 52, height: 52, borderRadius: 18, backgroundColor: brand.ink, alignItems: 'center', justifyContent: 'center' },
  choiceText: { flex: 1, gap: 2 },
  footer: { gap: 8 },
  outline: { borderWidth: 2, borderColor: brand.ink },
  legal: { marginTop: 6, paddingHorizontal: 12 },
});
