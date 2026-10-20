import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Ban, BadgeCheck, Flag, KeyRound, Share2, Siren } from 'lucide-react-native';
import { Linking, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Divider, ListRow } from '@/components/ui/ListRow';
import { SheetScreen } from '@/components/ui/SheetScreen';
import { config } from '@/config';
import { shareRide } from '@/features/ride/parts';
import { api } from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme';

export default function SafetySheet() {
  const t = useTheme();
  const { rideId } = useLocalSearchParams<{ rideId?: string }>();
  const { data } = useQuery({ queryKey: ['ride', rideId], queryFn: () => api.ride(rideId!), enabled: Boolean(rideId) });
  const ride = data?.ride;

  const callEmergency = () => {
    haptic.warning();
    confirmAction({
      title: 'Llamar al 911',
      message: 'Vamos a llamar a emergencias. Tené a mano la patente del vehículo.',
      confirmLabel: 'Llamar',
      onConfirm: () => Linking.openURL(`tel:${config.emergencyNumber}`),
    });
  };

  return (
    <SheetScreen title="Centro de seguridad" subtitle="Viajá tranquilo: estas herramientas están siempre a mano.">
      <View>
        {ride ? (
          <>
            <ListRow icon={Share2} title="Compartir mi viaje" subtitle="Mandá conductor, patente y destino a quien quieras" onPress={() => shareRide(ride)} />
            <Divider inset={54} />
          </>
        ) : null}
        <ListRow icon={KeyRound} title="PIN de seguridad" subtitle={ride?.pin ? `Tu PIN es ${ride.pin}. Decíselo al subir.` : 'Te damos un PIN para confirmar que es tu auto'} chevron={false} />
        <Divider inset={54} />
        {ride ? (
          <>
            <ListRow icon={Flag} title="Reportar un problema" subtitle="Contanos qué pasó con este viaje" onPress={() => router.push({ pathname: '/report', params: { rideId: ride.id } })} />
            <Divider inset={54} />
            {ride.driver ? (
              <>
                <ListRow icon={Ban} title="Bloquear al conductor" subtitle="No va a volver a coincidir con vos" onPress={() => router.push({ pathname: '/block', params: { rideId: ride.id } })} />
                <Divider inset={54} />
              </>
            ) : null}
          </>
        ) : null}
        <ListRow icon={BadgeCheck} iconTint={t.success} title="Verificá antes de subir" subtitle="Chequeá que la patente y el auto coincidan con la app" chevron={false} />
      </View>
      <Button title="Llamar al 911" variant="danger" icon={Siren} onPress={callEmergency} />
    </SheetScreen>
  );
}

