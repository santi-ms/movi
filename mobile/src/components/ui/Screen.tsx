import { router } from 'expo-router';
import { ChevronLeft, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import Animated, { FadeIn, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gutter, useTheme } from '@/theme';

import { IconButton } from './IconButton';
import { Text } from './Text';

type Props = {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  back?: 'back' | 'close' | false;
  onBack?: () => void;
  right?: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  scrollProps?: ScrollViewProps;
  contentGap?: number;
};

/**
 * Pantalla estándar: título grande que se achica al scrollear (estilo iOS),
 * botón atrás y pie fijo opcional para la acción principal.
 */
export function Screen({ title, subtitle, children, back = 'back', onBack, right, footer, scroll = true, scrollProps, contentGap = 0 }: Props) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const compactTitle = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [30, 60], [0, 1], 'clamp') }));
  const headerLine = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [10, 40], [0, 1], 'clamp') }));

  const goBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/home')));

  const body = (
    <View style={{ gap: contentGap }}>
      {title ? (
        <Animated.View entering={FadeIn.duration(250)} style={styles.titleBlock}>
          <Text variant="title1" accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text variant="callout" color="textSecondary">
              {subtitle}
            </Text>
          ) : null}
        </Animated.View>
      ) : null}
      {children}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + 6, backgroundColor: t.bg }]}>
        <View style={styles.headerRow}>
          {back ? (
            <IconButton icon={back === 'close' ? X : ChevronLeft} label={back === 'close' ? 'Cerrar' : 'Volver'} onPress={goBack} size={44} />
          ) : (
            <View style={{ width: 44 }} />
          )}
          <Animated.View style={[styles.compactTitle, compactTitle]} pointerEvents="none">
            {title ? (
              <Text variant="headline" numberOfLines={1}>
                {title}
              </Text>
            ) : null}
          </Animated.View>
          <View style={styles.right}>{right}</View>
        </View>
        <Animated.View style={[styles.hairline, { backgroundColor: t.border }, headerLine]} />
      </View>

      {scroll ? (
        <Animated.ScrollView alwaysBounceVertical={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: footer ? 24 : insets.bottom + 32 }}
          {...(scrollProps as object)}>
          {body}
        </Animated.ScrollView>
      ) : (
        <View style={{ flex: 1, paddingHorizontal: gutter }}>{body}</View>
      )}

      {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + 12, borderTopColor: t.border, backgroundColor: t.bg }]}>{footer}</View> : null}
    </View>
  );
}

export const AnimatedScrollView = Animated.createAnimatedComponent(ScrollView);

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: gutter - 6, zIndex: 2 },
  headerRow: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  compactTitle: { flex: 1, alignItems: 'center', paddingHorizontal: 8 },
  right: { minWidth: 44, alignItems: 'flex-end' },
  hairline: { height: StyleSheet.hairlineWidth, marginHorizontal: -(gutter - 6) },
  titleBlock: { gap: 6, paddingTop: 8, paddingBottom: 20 },
  footer: { paddingHorizontal: gutter, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
