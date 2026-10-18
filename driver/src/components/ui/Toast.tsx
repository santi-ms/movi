import { CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOutUp, SlideInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { haptic } from '@/lib/haptics';
import { elevation, gutter, motion, radius, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

type Tone = 'info' | 'success' | 'error';
type ToastItem = { id: number; title: string; message?: string; tone: Tone };

const useToasts = create<{ current: ToastItem | null; show: (t: Omit<ToastItem, 'id'>) => void; hide: () => void }>((set) => ({
  current: null,
  show: (t) => set({ current: { ...t, id: Date.now() } }),
  hide: () => set({ current: null }),
}));

export const toast = {
  info: (title: string, message?: string) => useToasts.getState().show({ title, message, tone: 'info' }),
  success: (title: string, message?: string) => {
    haptic.success();
    useToasts.getState().show({ title, message, tone: 'success' });
  },
  error: (title: string, message?: string) => {
    haptic.error();
    useToasts.getState().show({ title, message, tone: 'error' });
  },
};

const ICONS: Record<Tone, LucideIcon> = { info: Info, success: CircleCheck, error: TriangleAlert };

/** Aviso flotante que baja desde arriba; se cierra solo o tocándolo. */
export function ToastHost() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const current = useToasts((s) => s.current);
  const hide = useToasts((s) => s.hide);

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(hide, current.message ? 4200 : 2800);
    return () => clearTimeout(timer);
  }, [current, hide]);

  if (!current) return null;
  const Icon = ICONS[current.tone];
  const tint = current.tone === 'success' ? t.success : current.tone === 'error' ? t.danger : t.text;

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 8 }]}>
      <Animated.View
        key={current.id}
        entering={SlideInUp.springify().damping(motion.snappy.damping).stiffness(motion.snappy.stiffness)}
        exiting={FadeOutUp.duration(180)}
        style={styles.wrap}>
        <PressableScale onPress={hide} feedback="none" accessibilityRole="alert" accessibilityLabel={`${current.title}. ${current.message ?? ''}`}>
          <View style={[styles.toast, { backgroundColor: t.bgElevated, borderColor: t.border }, elevation(3, t)]}>
            <Icon size={22} color={tint} strokeWidth={2.3} />
            <View style={styles.texts}>
              <Text variant="headline">{current.title}</Text>
              {current.message ? (
                <Text variant="subhead" color="textSecondary">
                  {current.message}
                </Text>
              ) : null}
            </View>
          </View>
        </PressableScale>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: gutter },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  texts: { flex: 1, gap: 2 },
});
