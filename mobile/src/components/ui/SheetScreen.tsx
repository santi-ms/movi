import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gutter, useTheme } from '@/theme';

import { Text } from './Text';

/** Contenido de una hoja nativa de iOS (formSheet) con título y subtítulo. */
export function SheetScreen({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { backgroundColor: t.bgElevated, paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
      <View style={styles.titles}>
        <Text variant="title2" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="subhead" color="textSecondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: gutter, paddingTop: 28, gap: 18 },
  titles: { gap: 4 },
});
