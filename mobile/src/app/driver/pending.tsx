import { useQuery } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Feedback } from '@/driver/components/Feedback';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/driver/lib/api';
import { useSession } from '@/driver/store/session';
import { useTheme } from '@/theme';

export default function Pending() {
  const t = useTheme();
  const account = useSession((s) => s.account);
  const driver = useSession((s) => s.driver);
  const token = useSession((s) => s.token);
  const profile = useQuery({ queryKey: ['driver', 'session', token], queryFn: api.me, refetchInterval: 30_000 });
  useEffect(() => { if (profile.data) useSession.getState().setProfile(profile.data.account, profile.data.driver); }, [profile.data]);
  if (!driver) return <Redirect href="/driver/signup" />;
  if (account?.status === 'approved') return <Redirect href="/driver/home" />;
  const suspended = account?.status === 'suspended';
  return <Screen back={false} title={suspended ? 'Tu cuenta está suspendida' : 'Registro recibido'} subtitle={suspended ? 'Por ahora no podés recibir pedidos. Consultá con el equipo de operación para revisar tu situación.' : 'Tu cuenta está pendiente de revisión. Te mostraremos el estado actualizado cuando esté disponible.'} contentGap={20}>
    <View style={{ backgroundColor: t.bgSubtle, padding: 24, borderRadius: 24, gap: 8 }}><Text variant="title3">{driver.firstName} {driver.lastName}</Text><Text color="textSecondary">{driver.vehicle.make} {driver.vehicle.model} · {driver.vehicle.plate}</Text><Text variant="footnote">{suspended ? 'Suspendida' : 'Pendiente de aprobación'}</Text></View>
    <Feedback error={profile.error} retry={() => void profile.refetch()} />
    <Button title="Actualizar estado" variant="secondary" loading={profile.isFetching} onPress={() => void profile.refetch()} />
    <Button title="Ver mi cuenta" onPress={() => router.push('/driver/account')} />
    <Button title="Ayuda" variant="ghost" onPress={() => router.push('/driver/help')} />
  </Screen>;
}
