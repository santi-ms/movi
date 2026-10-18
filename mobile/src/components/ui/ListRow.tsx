import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

type Props = {
  icon?: LucideIcon;
  iconTint?: string;
  iconBg?: string;
  leading?: ReactNode;
  title: string;
  subtitle?: string | null;
  trailing?: ReactNode;
  chevron?: boolean;
  destructive?: boolean;
  onPress?: () => void;
  compact?: boolean;
  accessibilityLabel?: string;
};

export function ListRow({
  icon: Icon,
  iconTint,
  iconBg,
  leading,
  title,
  subtitle,
  trailing,
  chevron = Boolean(trailing === undefined),
  destructive,
  onPress,
  compact,
  accessibilityLabel,
}: Props) {
  const t = useTheme();
  const content = (
    <View style={[styles.row, { paddingVertical: compact ? 10 : 14 }]}>
      {leading ??
        (Icon && (
          <View style={[styles.icon, { backgroundColor: iconBg ?? (destructive ? t.dangerSoft : t.bgSubtle) }]}>
            <Icon size={19} color={iconTint ?? (destructive ? t.danger : t.text)} strokeWidth={2.2} />
          </View>
        ))}
      <View style={styles.texts}>
        <Text variant="headline" color={destructive ? 'danger' : 'text'} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="subhead" color="textSecondary" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      {onPress && chevron && <ChevronRight size={18} color={t.textTertiary} strokeWidth={2.4} />}
    </View>
  );
  if (!onPress) return content;
  return (
    <PressableScale onPress={onPress} scaleTo={0.985} accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}>
      {content}
    </PressableScale>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.border, marginLeft: inset }} />;
}

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  const t = useTheme();
  return (
    <View style={[{ backgroundColor: t.bgElevated, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: t.border }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, gap: 1 },
});
