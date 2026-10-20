import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Ban, Car, CircleHelp, FileText, Lock, LogOut, MapPin, Shield, Star, Trash2, User, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Card, Divider, ListRow } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { toast } from '@/components/ui/Toast';
import { enterDriverMode } from '@/driver/lib/mode';
import { confirmAction } from '@/lib/confirm';
import { paymentInfo } from '@/features/ride/parts';
import { api, ApiError } from '@/lib/api';
import { fullName, prettyPhone } from '@/lib/format';
import { openLegal, openSupport, support } from '@/lib/support';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';
import { useTrip } from '@/store/trip';
import { brand, radius, useTheme } from '@/theme';

function Group({ title, children, delay = 0 }: { title?: string; children: React.ReactNode; delay?: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify().stiffness(220).damping(30)} style={styles.group}>
      {title ? (
        <Text variant="overline" color="textTertiary" style={styles.groupTitle}>
          {title}
        </Text>
      ) : null}
      <Card style={styles.groupCard}>{children}</Card>
    </Animated.View>
  );
}

export default function Account() {
  const t = useTheme();
  const queryClient = useQueryClient();
  const user = useSession((s) => s.user);
  const signOut = useSession((s) => s.signOut);
  const appearance = usePrefs((s) => s.appearance);
  const setAppearance = usePrefs((s) => s.setAppearance);
  const paymentMethod = usePrefs((s) => s.paymentMethod);
  const resetTrip = useTrip((s) => s.reset);
  const [busy, setBusy] = useState(false);
  const [entering, setEntering] = useState(false);

  const leave = () => {
    signOut();
    resetTrip();
    queryClient.clear();
    router.dismissAll();
    router.replace('/welcome');
  };

  const logout = () =>
    confirmAction({
      title: '¿Cerrar sesión?',
      message: 'Vas a tener que ingresar tu celular de nuevo.',
      confirmLabel: 'Cerrar sesión',
      onConfirm: async () => {
        await api.logout().catch(() => null);
        leave();
      },
    });

  const deleteAccount = () =>
    confirmAction({
      title: 'Eliminar tu cuenta',
      message: 'Se borran tu perfil, tus lugares guardados y tus sesiones. Los viajes ya hechos se conservan en los registros del servicio, sin vincularse a tu cuenta. Si también manejás con MOVI, esa cuenta de conductor se elimina aparte desde el modo conductor. No se puede deshacer.',
      confirmLabel: 'Eliminar',
      onConfirm: async () => {
        setBusy(true);
        try {
          await api.deleteMe();
          toast.info('Tu cuenta fue eliminada');
          leave();
        } catch (e) {
          // 409 `ride_in_progress`: no se puede eliminar con un viaje en curso; la API dice qué hacer.
          toast.error('No pudimos eliminar la cuenta', e instanceof ApiError ? e.message : 'Probá de nuevo en un rato.');
        } finally {
          setBusy(false);
        }
      },
    });

  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <Screen back="close" contentGap={8}>
      {user ? (
        <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={styles.profile}>
          <Avatar firstName={user.firstName} lastName={user.lastName} size={76} ring={brand.yellow} />
          <View style={styles.flex}>
            <Text variant="title2" numberOfLines={1} accessibilityRole="header">
              {fullName(user.firstName, user.lastName) || 'Tu cuenta'}
            </Text>
            <Text variant="subhead" color="textSecondary">
              {user.phone ? prettyPhone(user.phone) : user.email ?? `Ingresaste con tu cuenta de Google o Apple`}
            </Text>
            <View style={[styles.rating, { backgroundColor: t.bgSubtle }]}>
              <Star size={13} color={brand.yellowDeep} fill={brand.yellow} />
              <Text variant="caption" weight="bold">
                {user.rating.toFixed(2)} como pasajero
              </Text>
            </View>
          </View>
        </Animated.View>
      ) : (
        <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={[styles.guest, { backgroundColor: brand.yellow }]}>
          <Text variant="title3" color={brand.ink}>
            Entrá con tu celular
          </Text>
          <Text variant="subhead" color="#4A3E12">
            Pedí viajes, guardá tus lugares y mirá tu historial.
          </Text>
          <Button title="Continuar" variant="ink" size="md" onPress={() => router.push({ pathname: '/auth/methods', params: { mode: 'rider', from: 'home' } })} style={{ marginTop: 8 }} />
        </Animated.View>
      )}

      {user ? (
        <Group title="Tu cuenta" delay={60}>
          <ListRow icon={User} title="Datos personales" subtitle="Nombre y email" onPress={() => router.push('/account/profile')} />
          <Divider inset={54} />
          <ListRow icon={MapPin} title="Lugares guardados" subtitle="Casa y trabajo" onPress={() => router.push('/account/places')} />
          <Divider inset={54} />
          <ListRow icon={Wallet} title="Forma de pago" subtitle={paymentInfo[paymentMethod].label} onPress={() => router.push('/payment')} />
        </Group>
      ) : null}

      <Group title="Conductores" delay={90}>
        <ListRow
          icon={Car}
          title="Manejá con MOVI"
          subtitle={entering ? 'Abriendo tu cuenta…' : 'Aceptá viajes y generá ingresos'}
          onPress={() => {
            if (entering) return;
            setEntering(true);
            void enterDriverMode().finally(() => setEntering(false));
          }}
        />
      </Group>

      <Group title="Seguridad" delay={100}>
        <ListRow icon={Shield} title="Centro de seguridad" subtitle="PIN, compartir viaje y emergencias" onPress={() => router.push('/safety')} />
        {user ? (
          <>
            <Divider inset={54} />
            <ListRow icon={Ban} title="Personas bloqueadas" subtitle="Conductores que no querés volver a ver" onPress={() => router.push('/account/blocked')} />
          </>
        ) : null}
      </Group>

      <Group title="Apariencia" delay={140}>
        <View style={styles.appearance} accessibilityLabel="Apariencia">
          <View style={styles.chips}>
            {(
              [
                ['system', 'Automático'],
                ['light', 'Claro'],
                ['dark', 'Oscuro'],
              ] as const
            ).map(([value, label]) => (
              <Chip key={value} label={label} selected={appearance === value} onPress={() => setAppearance(value)} />
            ))}
          </View>
        </View>
      </Group>

      <Group title="Ayuda" delay={180}>
        {support.available ? (
          <ListRow icon={CircleHelp} title="Hablar con soporte" subtitle={support.channelLabel} onPress={() => openSupport('Hola, necesito ayuda con MOVI')} />
        ) : (
          <ListRow icon={CircleHelp} title="Soporte" subtitle="El canal de ayuda todavía no está habilitado." />
        )}
        {support.hasLegal ? (
          <>
            <Divider inset={54} />
            <ListRow icon={FileText} title="Términos y condiciones" onPress={() => openLegal('terms')} />
            <Divider inset={54} />
            <ListRow icon={Lock} title="Privacidad" onPress={() => openLegal('privacy')} />
          </>
        ) : null}
      </Group>

      {user ? (
        <Group delay={220}>
          <ListRow icon={LogOut} title="Cerrar sesión" onPress={logout} chevron={false} />
          <Divider inset={54} />
          <ListRow icon={Trash2} title={busy ? 'Eliminando…' : 'Eliminar cuenta'} destructive onPress={deleteAccount} chevron={false} />
        </Group>
      ) : null}

      <Text variant="caption" weight="medium" color="textTertiary" align="center" style={styles.footer}>
        MOVI {version} · Hecho en Argentina 🇦🇷
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12, marginBottom: 8 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, marginTop: 4 },
  guest: { padding: 20, borderRadius: radius.lg, gap: 4, marginTop: 8, marginBottom: 8 },
  group: { marginTop: 12 },
  groupTitle: { marginBottom: 8, marginLeft: 4 },
  groupCard: { paddingHorizontal: 14 },
  appearance: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 },
  footer: { marginTop: 24 },
});
