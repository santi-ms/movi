import * as Device from 'expo-device';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, FlaskConical } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/ui/IconButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { toast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api';
import { finishAuth } from '@/lib/auth';
import { prettyPhone } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { useSocialLink } from '@/store/social-link';
import { useSession } from '@/store/session';
import { gutter, radius, useTheme } from '@/theme';

const LENGTH = 6;

function Caret() {
  const t = useTheme();
  const blink = useSharedValue(1);
  useEffect(() => {
    blink.set(withRepeat(withSequence(withTiming(0, { duration: 450 }), withTiming(1, { duration: 450 })), -1));
  }, [blink]);
  const style = useAnimatedStyle(() => ({ opacity: blink.value }));
  return <Animated.View style={[styles.caret, { backgroundColor: t.text }, style]} />;
}

export default function CodeScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ phone: string; devCode?: string; resendAfter?: string; from?: string }>();
  const setSession = useSession((s) => s.setSession);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState(params.devCode || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(Number(params.resendAfter ?? 30));
  const shake = useSharedValue(0);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const verify = async (value: string) => {
    setBusy(true);
    setError(null);
    try {
      // Si se entró con Google o Apple, el vínculo viaja con el código: la API lo guarda recién cuando el SMS es correcto
      const res = await api.verifyOtp(params.phone, value, Device.modelName ?? undefined, useSocialLink.getState().link?.linkToken);
      useSocialLink.getState().clearLink();
      haptic.success();
      setSession(res.token, res.user);
      if (res.isNew || !res.user.firstName) router.replace({ pathname: '/auth/name', params: { from: params.from ?? '' } });
      else finishAuth(params.from);
    } catch (e) {
      haptic.error();
      if (e instanceof ApiError && e.code === 'link_token_invalid') {
        // El paso de Google o Apple venció (15 minutos): hay que volver a elegir cómo ingresar
        useSocialLink.getState().clear();
        router.dismissTo({ pathname: '/auth/methods', params: { mode: 'rider', from: params.from ?? '' } });
        return;
      }
      shake.set(withSequence(
        withTiming(-12, { duration: 50 }),
        withRepeat(withTiming(12, { duration: 70 }), 4, true),
        withTiming(0, { duration: 50 }),
      ));
      setError(e instanceof ApiError ? e.message : 'No pudimos verificar el código.');
      setCode('');
      input.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const onChange = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, LENGTH);
    setError(null);
    setCode(digits);
    if (digits.length > code.length) haptic.select();
    if (digits.length === LENGTH && !busy) verify(digits);
  };

  const resend = async () => {
    try {
      const res = await api.startOtp(params.phone);
      setWait(res.resendAfterS);
      setDevCode(res.devCode ?? '');
      toast.info('Te mandamos un código nuevo');
    } catch (e) {
      toast.error('No pudimos reenviar', e instanceof ApiError ? e.message : undefined);
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.root, { backgroundColor: t.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.top, { paddingTop: insets.top + 6 }]}>
        <IconButton icon={ChevronLeft} label="Volver" onPress={() => router.back()} size={44} />
      </View>

      <View style={styles.body}>
        <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={styles.titles}>
          <Text variant="title1" accessibilityRole="header">
            Ingresá el código
          </Text>
          <Text variant="callout" color="textSecondary">
            Lo enviamos al <Text variant="callout" weight="bold">{prettyPhone(params.phone)}</Text>
          </Text>
        </Animated.View>

        <Pressable onPress={() => input.current?.focus()} accessibilityLabel={`Código de verificación, ${code.length} de 6 dígitos`}>
          <Animated.View style={[styles.boxes, shakeStyle]}>
            {Array.from({ length: LENGTH }).map((_, i) => {
              const char = code[i];
              const active = i === code.length && !busy;
              return (
                <View
                  key={i}
                  style={[
                    styles.box,
                    { backgroundColor: t.bgSubtle, borderColor: error ? t.danger : active ? t.text : 'transparent' },
                  ]}>
                  {char ? (
                    <Animated.View entering={ZoomIn.springify().stiffness(220).damping(30)}>
                      <Text variant="title1" tabular>
                        {char}
                      </Text>
                    </Animated.View>
                  ) : active ? (
                    <Caret />
                  ) : null}
                </View>
              );
            })}
          </Animated.View>
        </Pressable>

        <TextInput
          ref={input}
          value={code}
          onChangeText={onChange}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          autoFocus
          maxLength={LENGTH}
          caretHidden
          style={styles.hidden}
          testID="code-input"
        />

        {error ? (
          <Animated.View entering={FadeIn}>
            <Text variant="footnote" color="danger" accessibilityLiveRegion="assertive">
              {error}
            </Text>
          </Animated.View>
        ) : null}

        {devCode ? (
          <Animated.View entering={FadeInDown.delay(200).springify().stiffness(220).damping(30)}>
            <PressableScale onPress={() => onChange(devCode)} style={[styles.dev, { backgroundColor: t.accentSoft }]}>
              <FlaskConical size={18} color={t.text} />
              <View style={styles.devText}>
                <Text variant="footnote" weight="bold">
                  Modo desarrollo: {devCode}
                </Text>
                <Text variant="caption" weight="medium" color="textSecondary">
                  Sin SMS configurados. Tocá para completar.
                </Text>
              </View>
            </PressableScale>
          </Animated.View>
        ) : null}
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        {wait > 0 ? (
          <Text variant="subhead" color="textTertiary" align="center" tabular>
            Podés pedir otro código en 0:{String(wait).padStart(2, '0')}
          </Text>
        ) : (
          <PressableScale onPress={resend} style={styles.resend}>
            <Text variant="subhead" weight="bold" align="center">
              Reenviar código
            </Text>
          </PressableScale>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { paddingHorizontal: gutter - 6 },
  body: { flex: 1, paddingHorizontal: gutter, paddingTop: 12, gap: 20 },
  titles: { gap: 8 },
  boxes: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  box: {
    flex: 1,
    aspectRatio: 0.82,
    maxHeight: 70,
    borderRadius: radius.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caret: { width: 2, height: 28, borderRadius: 1 },
  hidden: { position: 'absolute', opacity: 0, height: 1, width: 1 },
  dev: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md },
  devText: { flex: 1, gap: 2 },
  footer: { paddingHorizontal: gutter },
  resend: { paddingVertical: 12 },
});
