import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/PressableScale';
import { SheetScreen } from '@/components/ui/SheetScreen';
import { Text } from '@/components/ui/Text';
import { paymentInfo } from '@/features/ride/parts';
import type { PaymentMethod } from '@/lib/types';
import { usePrefs } from '@/store/prefs';
import { partner, radius, useTheme } from '@/theme';

const METHODS: PaymentMethod[] = ['cash', 'mercadopago'];

export default function PaymentSheet() {
  const t = useTheme();
  const current = usePrefs((s) => s.paymentMethod);
  const setPaymentMethod = usePrefs((s) => s.setPaymentMethod);

  return (
    <SheetScreen title="¿Cómo pagás?" subtitle="Podés cambiarlo en cada viaje.">
      <View style={styles.list}>
        {METHODS.map((m) => {
          const info = paymentInfo[m];
          const Icon = info.icon;
          const selected = m === current;
          return (
            <PressableScale
              key={m}
              feedback="select"
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${info.label}. ${info.detail}`}
              onPress={() => {
                setPaymentMethod(m);
                setTimeout(() => router.back(), 180);
              }}
              style={[styles.item, { backgroundColor: t.bgSubtle, borderColor: selected ? t.text : 'transparent' }]}>
              <View style={[styles.icon, { backgroundColor: m === 'mercadopago' ? partner.mercadoPago : t.success }]}>
                <Icon size={20} color="#fff" strokeWidth={2.3} />
              </View>
              <View style={styles.flex}>
                <Text variant="headline">{info.label}</Text>
                <Text variant="footnote" color="textSecondary">
                  {info.detail}
                </Text>
              </View>
              {selected ? (
                <Animated.View entering={ZoomIn.springify().stiffness(220).damping(30)} style={[styles.check, { backgroundColor: t.primary }]}>
                  <Check size={14} color={t.onPrimary} strokeWidth={3} />
                </Animated.View>
              ) : null}
            </PressableScale>
          );
        })}
      </View>
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: radius.md + 2, borderWidth: 2 },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  check: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
