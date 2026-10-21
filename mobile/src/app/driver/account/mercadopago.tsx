import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { toast } from '@/components/ui/Toast';
import { errorMessage } from '@/driver/components/Feedback';
import { api } from '@/driver/lib/api';
import { confirmAction } from '@/lib/confirm';
import { longDate } from '@/lib/format';
import { useTheme } from '@/theme';

const POINTS = [
  'El pasajero paga desde la app y el dinero va a tu cuenta de Mercado Pago, menos la comisión de MOVI.',
  'Mercado Pago descuenta su propio costo de procesamiento de tu cobro.',
  'La propina es toda tuya.',
  'Si no conectás tu cuenta, solo recibís viajes que se pagan en efectivo.',
];

/** Conectar o desconectar la cuenta de Mercado Pago del conductor (OAuth). Sin tokens en la app: solo el estado. */
export default function DriverMercadoPago() {
  const t = useTheme();
  const queryClient = useQueryClient();
  const status = useQuery({ queryKey: ['driver', 'mp'], queryFn: api.mpStatus });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['driver', 'mp'] });

  const connect = useMutation({
    mutationFn: async () => {
      const { url } = await api.mpOAuthUrl();
      // En el teléfono se abre la autorización de Mercado Pago en una hoja que se cierra sola al volver a MOVI; en la web de pruebas, en otra pestaña.
      if (Platform.OS === 'web') await Linking.openURL(url);
      else await WebBrowser.openAuthSessionAsync(url, 'movi://mp');
    },
    onSettled: () => void refresh(),
  });
  const disconnect = useMutation({
    mutationFn: () => api.mpDisconnect(),
    onSuccess: () => {
      toast.info('Mercado Pago desconectado');
      void refresh();
    },
    onError: (e) => toast.error('No pudimos desconectarlo', errorMessage(e)),
  });

  const s = status.data;
  return (
    <Screen title="Cobros con Mercado Pago" subtitle="Recibí los viajes que se pagan desde la app." contentGap={18}>
      {status.isPending ? (
        <Skeleton height={88} rounded={20} />
      ) : status.error ? (
        <View style={{ gap: 12 }}>
          <Text color="danger" accessibilityRole="alert">
            {errorMessage(status.error)}
          </Text>
          <Button title="Reintentar" variant="secondary" onPress={() => void status.refetch()} />
        </View>
      ) : (
        <Card style={{ padding: 16, gap: 6 }}>
          <Text variant="headline">{!s?.configured ? 'Todavía no está disponible' : s.connected ? 'Cuenta conectada' : 'Cuenta sin conectar'}</Text>
          <Text variant="subhead" color="textSecondary">
            {!s?.configured
              ? 'Mercado Pago se activa pronto. Mientras tanto recibís viajes en efectivo.'
              : s.connected
                ? `Tu cuenta ${s.account} está lista para cobrar${s.connectedAt ? ` desde el ${longDate(s.connectedAt)}` : ''}.`
                : 'Conectá tu cuenta para que te lleguen los viajes con Mercado Pago.'}
          </Text>
        </Card>
      )}

      <View style={{ gap: 10, padding: 16, borderRadius: 16, backgroundColor: t.bgSubtle }}>
        {POINTS.map((p) => (
          <View key={p} style={{ flexDirection: 'row', gap: 8 }}>
            <Text variant="subhead" color="textSecondary" style={{ width: 10 }}>
              •
            </Text>
            <Text variant="subhead" style={{ flex: 1 }}>
              {p}
            </Text>
          </View>
        ))}
      </View>

      {connect.error ? (
        <Text color="danger" accessibilityRole="alert">
          {errorMessage(connect.error)}
        </Text>
      ) : null}

      {s?.configured && !s.connected ? <Button title="Conectar Mercado Pago" loading={connect.isPending} onPress={() => connect.mutate()} /> : null}
      {s?.configured && s.connected ? (
        <Button
          title="Desconectar"
          variant="secondary"
          loading={disconnect.isPending}
          onPress={() =>
            confirmAction({
              title: '¿Desconectar Mercado Pago?',
              message: 'Dejás de recibir viajes que se pagan con Mercado Pago hasta que lo vuelvas a conectar. Los viajes en curso o sin cobrar tienen que terminar antes.',
              confirmLabel: 'Desconectar',
              onConfirm: () => disconnect.mutateAsync().then(() => undefined, () => undefined),
            })
          }
        />
      ) : null}
    </Screen>
  );
}
