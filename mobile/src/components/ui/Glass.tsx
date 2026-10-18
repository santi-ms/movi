import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { elevation, useTheme } from '@/theme';

const liquid = Platform.OS === 'ios' && isLiquidGlassAvailable();

/**
 * Superficie flotante sobre el mapa. En iOS 26 usa Liquid Glass nativo; en
 * versiones anteriores, desenfoque del sistema; en Android y web, un sólido translúcido.
 */
export function Glass({
  children,
  style,
  interactive,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  interactive?: boolean;
}) {
  const t = useTheme();
  const flat = StyleSheet.flatten(style) ?? {};

  if (liquid) {
    return (
      <GlassView glassEffectStyle="regular" isInteractive={interactive} colorScheme={t.scheme} style={[styles.clip, style]}>
        {children}
      </GlassView>
    );
  }
  if (Platform.OS === 'ios') {
    return (
      <View style={[elevation(2, t), { borderRadius: flat.borderRadius }, flat.position ? { position: flat.position } : null]}>
        <BlurView intensity={60} tint={t.scheme === 'dark' ? 'systemThickMaterialDark' : 'systemThickMaterialLight'} style={[styles.clip, style]}>
          {children}
        </BlurView>
      </View>
    );
  }
  return <View style={[styles.clip, { backgroundColor: t.mapOverlay }, elevation(2, t), style]}>{children}</View>;
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
