import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Lock } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { api, ApiError } from '@/lib/api';
import { typingPhone } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { useSocialLink } from '@/store/social-link';
import { gutter, radius, type as typeScale, useTheme } from '@/theme';

/** Limpia lo que pega el autocompletado de iOS ("+54 9 3755 41-2345"). */
function onlyNational(input: string) {
  let d = input.replace(/\D/g, '');
  if (d.startsWith('549')) d = d.slice(3);
  else if (d.startsWith('54') && d.length > 10) d = d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 10);
}

export default function PhoneScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { from } = useLocalSearchParams<{ from?: string }>();
  // Si se entró con Google o Apple, esta pantalla solo verifica el celular (una sola vez)
  const link = useSocialLink((s) => s.link);
  const providerName = link?.provider === 'apple' ? 'Apple' : 'Google';
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const valid = digits.length === 10;

  const submit = async () => {
    if (!valid || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.startOtp(digits);
      router.push({
        pathname: '/auth/code',
        params: { phone: res.phone, devCode: res.devCode ?? '', resendAfter: String(res.resendAfterS), from: from ?? '' },
      });
    } catch (e) {
      haptic.error();
      setError(e instanceof ApiError ? e.message : 'No pudimos enviar el código.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.root, { backgroundColor: t.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.top, { paddingTop: insets.top + 6 }]}>
        <IconButton icon={ChevronLeft} label="Volver" onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))} size={44} />
      </View>

      <View style={styles.body}>
        <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={styles.titles}>
          <Text variant="title1" accessibilityRole="header">
            {link ? 'Falta verificar tu celular' : '¿Cuál es tu celular?'}
          </Text>
          <Text variant="callout" color="textSecondary">
            {link
              ? `Entraste con ${providerName}${link.profile.firstName ? `, ${link.profile.firstName}` : ''}. Te mandamos un código por SMS, una sola vez, para confirmar que el número es tuyo.`
              : from === 'home'
                ? 'Para pedir tu viaje necesitamos tu celular. Te mandamos un código por SMS y volvés al pedido.'
                : 'Te mandamos un código por SMS para entrar. Nada de contraseñas.'}
          </Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(80).springify().stiffness(220).damping(30)} style={styles.field}>
          <View style={[styles.prefix, { backgroundColor: t.bgSubtle }]}>
            <Text style={styles.flag}>🇦🇷</Text>
            <Text variant="headline">+54 9</Text>
          </View>
          <View style={[styles.inputBox, { backgroundColor: t.bgSubtle, borderColor: error ? t.danger : 'transparent' }]}>
            <TextInput
              value={typingPhone(digits)}
              onChangeText={(v) => {
                setError(null);
                setDigits(onlyNational(v));
              }}
              onSubmitEditing={submit}
              placeholder="3755 412345"
              placeholderTextColor={t.textTertiary}
              keyboardType="number-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              autoFocus
              maxLength={14}
              selectionColor={t.text}
              accessibilityLabel="Número de celular"
              accessibilityHint="Código de área sin 0 y número sin 15"
              style={[typeScale.title3, styles.input, { color: t.text }]}
              testID="phone-input"
            />
          </View>
        </Animated.View>

        <Text variant="footnote" color={error ? 'danger' : 'textTertiary'} accessibilityLiveRegion="polite">
          {error ?? 'Código de área sin el 0 y número sin el 15.'}
        </Text>
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.secure}>
          <Lock size={14} color={t.textTertiary} />
          <Text variant="caption" weight="medium" color="textTertiary">
            Tu número solo se comparte con tu conductor durante el viaje.
          </Text>
        </View>
        <Button title="Enviar código" onPress={submit} disabled={!valid} loading={loading} testID="phone-submit" />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { paddingHorizontal: gutter - 6 },
  body: { flex: 1, paddingHorizontal: gutter, paddingTop: 12, gap: 16 },
  titles: { gap: 8, marginBottom: 8 },
  field: { flexDirection: 'row', gap: 10 },
  prefix: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: radius.md, height: 60 },
  flag: { fontSize: 20 },
  inputBox: { flex: 1, borderRadius: radius.md, borderWidth: 1.5, justifyContent: 'center', paddingHorizontal: 16, height: 60 },
  input: { height: '100%', paddingVertical: 0, letterSpacing: 0.5 },
  footer: { paddingHorizontal: gutter, gap: 12 },
  secure: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
});
