import { router } from 'expo-router';
import { Banknote, Wallet, type LucideIcon } from 'lucide-react-native';
import { Share, StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { clock, money } from '@/lib/format';
import type { PaymentMethod, Ride, Stop } from '@/lib/types';
import { gutter, partner, radius, useTheme } from '@/theme';

/** Origen → destino con la línea punteada clásica. */
export function StopsSummary({ origin, destination, compact }: { origin: Stop; destination: Stop; compact?: boolean }) {
  const t = useTheme();
  return (
    <View style={[styles.stops, compact && { gap: 10 }]} accessibilityLabel={`Desde ${origin.title} hasta ${destination.title}`}>
      <View style={styles.rail}>
        <View style={[styles.dot, { borderColor: t.text }]} />
        <View style={[styles.line, { backgroundColor: t.borderStrong }]} />
        <View style={[styles.square, { backgroundColor: t.text }]} />
      </View>
      <View style={[styles.stopTexts, compact && { gap: 12 }]}>
        <View>
          <Text variant="caption" color="textTertiary">
            Desde
          </Text>
          <Text variant="subhead" weight="semibold" numberOfLines={1}>
            {origin.title}
          </Text>
        </View>
        <View>
          <Text variant="caption" color="textTertiary">
            Hasta
          </Text>
          <Text variant="subhead" weight="semibold" numberOfLines={1}>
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
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  badge?: number;
  tone?: 'default' | 'danger';
}) {
  const t = useTheme();
  const color = tone === 'danger' ? t.danger : t.text;
  return (
    <PressableScale onPress={onPress} style={styles.action} accessibilityLabel={badge ? `${label}, ${badge} nuevos` : label} scaleTo={0.94}>
      <View style={[styles.actionIcon, { backgroundColor: tone === 'danger' ? t.dangerSoft : t.bgSubtle }]}>
        <Icon size={21} color={color} strokeWidth={2.2} />
        {badge ? (
          <View style={[styles.badge, { backgroundColor: t.danger, borderColor: t.bgElevated }]}>
            <Text variant="caption" weight="bold" color="#fff" style={styles.badgeText}>
              {badge}
            </Text>
          </View>
        ) : null}
      </View>
      <Text variant="caption" weight="semibold" color={tone === 'danger' ? 'danger' : 'textSecondary'}>
        {label}
      </Text>
    </PressableScale>
  );
}

export const paymentInfo: Record<PaymentMethod, { label: string; detail: string; icon: LucideIcon }> = {
  cash: { label: 'Efectivo', detail: 'Le pagás al conductor al llegar', icon: Banknote },
  mercadopago: { label: 'Mercado Pago', detail: 'Pagás desde la app al terminar', icon: Wallet },
};

export function PaymentPill({ method }: { method: PaymentMethod }) {
  const t = useTheme();
  const info = paymentInfo[method];
  const Icon = info.icon;
  return (
    <PressableScale onPress={() => router.push('/payment')} style={[styles.pill, { backgroundColor: t.bgSubtle }]} accessibilityLabel={`Forma de pago: ${info.label}. Cambiar`}>
      <Icon size={18} color={method === 'mercadopago' ? partner.mercadoPago : t.success} strokeWidth={2.2} />
      <Text variant="subhead" weight="semibold">
        {info.label}
      </Text>
    </PressableScale>
  );
}

export function shareRide(ride: Ride) {
  const d = ride.driver;
  const eta = ride.etaS !== null ? clock(new Date(Date.now() + ride.etaS * 1000)) : null;
  const lines = [
    'Estoy viajando con MOVI 🚕',
    d ? `Conductor: ${d.firstName} (★ ${d.rating.toFixed(1)})` : null,
    d ? `Vehículo: ${d.vehicle.make} ${d.vehicle.model} ${d.vehicle.color.toLowerCase()} · ${d.vehicle.plate}` : null,
    `Destino: ${ride.destination.title}`,
    ride.status === 'in_progress' && eta ? `Llegada estimada: ${eta}` : null,
    `Precio: ${money(ride.priceEstimate)}`,
  ].filter(Boolean);
  Share.share({ message: lines.join('\n') }).catch(() => {});
}

export const sheetStyles = StyleSheet.create({
  body: { paddingHorizontal: gutter, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
});

const styles = StyleSheet.create({
  stops: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center', paddingTop: 20, paddingBottom: 8, width: 14 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 3 },
  line: { width: 2, flex: 1, marginVertical: 4, borderRadius: 1, minHeight: 18 },
  square: { width: 11, height: 11, borderRadius: 2.5 },
  stopTexts: { flex: 1, gap: 14 },
  action: { alignItems: 'center', gap: 6, minWidth: 68 },
  actionIcon: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  badge: {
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
  badgeText: { fontSize: 11, lineHeight: 14 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 14, borderRadius: radius.pill },
});
