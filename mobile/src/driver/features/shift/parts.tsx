import { Banknote, Navigation, Star, Wallet, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { navAppLabel, navigateTo } from '@/driver/lib/navigation';
import type { LatLng, PaymentMethod, Stop } from '@/driver/lib/types';
import { usePrefs, type NavApp } from '@/driver/store/prefs';
import { brand, gutter, radius, useTheme } from '@/theme';

export const paymentInfo: Record<PaymentMethod, { label: string; icon: LucideIcon; tint: string }> = {
  cash: { label: 'Efectivo', icon: Banknote, tint: '#15924A' },
  mercadopago: { label: 'Mercado Pago', icon: Wallet, tint: '#009EE3' },
};

export function PaymentBadge({ method }: { method: PaymentMethod }) {
  const t = useTheme();
  const info = paymentInfo[method];
  const Icon = info.icon;
  return (
    <View style={[styles.badge, { backgroundColor: t.bgSubtle }]} accessibilityLabel={`Paga con ${info.label}`}>
      <Icon size={15} color={method === 'cash' ? t.success : info.tint} strokeWidth={2.4} />
      <Text variant="footnote" weight="bold">
        {info.label}
      </Text>
    </View>
  );
}

export function RatingBadge({ value }: { value: number }) {
  const t = useTheme();
  return (
    <View style={[styles.badge, { backgroundColor: t.bgSubtle }]} accessibilityLabel={`Calificación ${value.toFixed(1)}`}>
      <Star size={13} color={brand.yellowDeep} fill={brand.yellow} />
      <Text variant="footnote" weight="bold">
        {value.toFixed(1)}
      </Text>
    </View>
  );
}

/** Origen → destino con la línea punteada clásica, con un detalle opcional en cada parada. */
export function Stops({ origin, destination, originDetail, destinationDetail }: { origin: Stop; destination: Stop; originDetail?: string; destinationDetail?: string }) {
  const t = useTheme();
  return (
    <View style={styles.stops} accessibilityLabel={`Retiro en ${origin.title}. Destino ${destination.title}`}>
      <View style={styles.rail}>
        <View style={[styles.dot, { borderColor: t.text }]} />
        <View style={[styles.line, { backgroundColor: t.borderStrong }]} />
        <View style={[styles.square, { backgroundColor: t.text }]} />
      </View>
      <View style={styles.stopTexts}>
        <View>
          <Text variant="caption" color="textTertiary">
            {originDetail ?? 'Retiro'}
          </Text>
          <Text variant="headline" numberOfLines={1}>
            {origin.title}
          </Text>
        </View>
        <View>
          <Text variant="caption" color="textTertiary">
            {destinationDetail ?? 'Destino'}
          </Text>
          <Text variant="headline" numberOfLines={1}>
            {destination.title}
          </Text>
        </View>
      </View>
    </View>
  );
}

export function ActionButton({
  icon: Icon,
  label,
  onPress,
  badge,
  tone = 'default',
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  badge?: number;
  tone?: 'default' | 'danger';
  disabled?: boolean;
}) {
  const t = useTheme();
  const color = tone === 'danger' ? t.danger : t.text;
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      style={styles.action}
      accessibilityLabel={badge ? `${label}, ${badge} nuevos` : label}
      scaleTo={0.94}>
      <View style={[styles.actionIcon, { backgroundColor: tone === 'danger' ? t.dangerSoft : t.bgSubtle }]}>
        <Icon size={21} color={color} strokeWidth={2.2} />
        {badge ? (
          <View style={[styles.count, { backgroundColor: t.danger, borderColor: t.bgElevated }]}>
            <Text variant="caption" weight="bold" color="#fff" style={styles.countText}>
              {badge}
            </Text>
          </View>
        ) : null}
      </View>
      <Text variant="caption" weight="semibold" color={tone === 'danger' ? 'danger' : 'textSecondary'} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

export function Actions({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>;
}

/** Abre Google Maps o Waze hacia el punto. La última que usó queda primera. */
export function NavButtons({ to, label }: { to: LatLng; label: string }) {
  const t = useTheme();
  const navApp = usePrefs((s) => s.navApp);
  const setNavApp = usePrefs((s) => s.setNavApp);
  const order: NavApp[] = navApp === 'waze' ? ['waze', 'google'] : ['google', 'waze'];
  return (
    <View style={styles.navRow}>
      {order.map((app, i) => (
        <PressableScale
          key={app}
          onPress={() => {
            setNavApp(app);
            navigateTo(app, to);
          }}
          accessibilityLabel={`${label} con ${navAppLabel[app]}`}
          style={[styles.navBtn, i === 0 ? { backgroundColor: t.primary } : { backgroundColor: t.bgSubtle }]}>
          <Navigation size={18} color={i === 0 ? t.onPrimary : t.text} fill={i === 0 ? t.onPrimary : 'transparent'} strokeWidth={2.2} />
          <Text variant="callout" weight="bold" color={i === 0 ? 'onPrimary' : 'text'} numberOfLines={1}>
            {navAppLabel[app]}
          </Text>
        </PressableScale>
      ))}
    </View>
  );
}

/** Nota del pasajero ("Estoy en la esquina") en un globito. */
export function NoteBubble({ note }: { note: string }) {
  const t = useTheme();
  return (
    <View style={[styles.note, { backgroundColor: t.accentSoft }]}>
      <Text variant="subhead" weight="semibold" numberOfLines={3}>
        “{note}”
      </Text>
    </View>
  );
}

export const panelStyles = StyleSheet.create({
  body: { paddingHorizontal: gutter, gap: 16, paddingTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  head: { gap: 2 },
});

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 10, borderRadius: radius.pill },
  stops: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center', paddingTop: 22, paddingBottom: 10, width: 14 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 3 },
  line: { width: 2, flex: 1, marginVertical: 4, borderRadius: 1, minHeight: 18 },
  square: { width: 11, height: 11, borderRadius: 2.5 },
  stopTexts: { flex: 1, gap: 12 },
  action: { alignItems: 'center', gap: 6, minWidth: 68, flex: 1 },
  actionIcon: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  count: {
    position: 'absolute',
    top: -1,
    right: -1,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  countText: { fontSize: 11, lineHeight: 14 },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  navRow: { flexDirection: 'row', gap: 10 },
  navBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, borderRadius: radius.md },
  note: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md },
});
