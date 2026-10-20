import { Linking, Share } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { config } from '@/config';

export default function Help() {
  const { rideId } = useLocalSearchParams<{ rideId?: string }>();
  const [error, setError] = useState('');
  const open = async (url: string) => { try { await Linking.openURL(url); } catch { setError('No pudimos abrir el enlace. Intentá de nuevo.'); } };
  return <Screen title="Ayuda y privacidad" contentGap={20}>
    <Text variant="headline">Si hay una emergencia</Text><Text color="textSecondary">Detenete en un lugar seguro y contactá al servicio de emergencias de tu zona.</Text><Button title={`Llamar al ${config.emergencyNumber}`} variant="danger" onPress={() => void open(`tel:${config.emergencyNumber}`)} />
    <Text variant="headline">Ayuda con MOVI</Text><Text color="textSecondary">{config.supportEmail || config.supportWhatsapp ? 'Contactá al equipo e incluí la referencia del viaje si corresponde.' : 'El canal de soporte todavía no está habilitado. Debe configurarse antes del lanzamiento.'}</Text>
    {config.supportEmail ? <Button title="Escribir por correo" variant="secondary" onPress={() => void open(`mailto:${config.supportEmail}?subject=${encodeURIComponent(`Ayuda MOVI Conductor${rideId ? ` · ${rideId}` : ''}`)}`)} /> : null}
    {config.supportWhatsapp ? <Button title="Abrir WhatsApp" variant="secondary" onPress={() => void open(`https://wa.me/${config.supportWhatsapp.replace(/\D/g, '')}`)} /> : null}
    {rideId ? <Button title="Reportar un problema con este viaje" variant="secondary" onPress={() => router.push({ pathname: '/driver/report', params: { rideId } })} /> : null}
    {rideId ? <><Text selectable variant="footnote">Referencia: {rideId}</Text><Button title="Compartir referencia del viaje" variant="secondary" onPress={() => void Share.share({ message: `Referencia de viaje MOVI: ${rideId}` }).catch(() => setError('No pudimos compartir la referencia.'))} /></> : null}
    <Text variant="headline">Tus datos</Text><Text color="textSecondary">La app guarda tu sesión y preferencias en este dispositivo. Comparte tu ubicación mientras estás en línea o durante un viaje. Podés desconectarte y eliminar tu cuenta desde Tu cuenta.</Text>
    <Text variant="subhead" color="textSecondary">La política legal y los plazos de retención todavía requieren definición antes del lanzamiento. Los viajes y mensajes anteriores pueden conservarse después de eliminar la ficha; la revisión de privacidad está pendiente.</Text>
    {config.privacyUrl.startsWith('https://') ? <Button title="Política de privacidad" variant="secondary" onPress={() => void open(config.privacyUrl)} /> : null}
    {config.termsUrl.startsWith('https://') ? <Button title="Términos de Conductor" variant="secondary" onPress={() => void open(config.termsUrl)} /> : null}
    {error ? <Text color="danger" accessibilityRole="alert">{error}</Text> : null}
  </Screen>;
}
