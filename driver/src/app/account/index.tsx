import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Car, CircleHelp, History, LogOut, Trash2, Wallet } from 'lucide-react-native';
import { Switch, View } from 'react-native';
import { errorMessage } from '@/components/Feedback';
import { Button } from '@/components/ui/Button';
import { Card, Divider, ListRow } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { prettyPhone } from '@/lib/format';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';

export default function Account() {
  const account = useSession((s) => s.account)!;
  const driver = useSession((s) => s.driver);
  const prefs = usePrefs();
  const logout = useMutation({ mutationFn: api.logout, onSuccess: () => useSession.getState().signOut() });
  return <Screen title="Tu cuenta" subtitle={driver ? `${driver.firstName} ${driver.lastName} · ${prettyPhone(account.phone)}` : prettyPhone(account.phone)} contentGap={24}>
    <Card style={{ paddingHorizontal: 16 }}>
      <ListRow icon={Car} title="Datos y vehículo" subtitle={driver?.vehicle.plate ?? 'Completá tu registro'} onPress={() => router.push('/signup')} />
      {account.status === 'approved' && driver ? <><Divider /><ListRow icon={Wallet} title="Importes del día" onPress={() => router.push('/earnings')} /><Divider /><ListRow icon={History} title="Historial de viajes" onPress={() => router.push('/history')} /></> : null}
    </Card>
    <View style={{ gap: 12 }}><Text variant="headline">Apariencia</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(['system', 'light', 'dark'] as const).map((mode) => <Button key={mode} size="md" title={`${prefs.appearance === mode ? '✓ ' : ''}${{ system: 'Sistema', light: 'Claro', dark: 'Oscuro' }[mode]}`} variant={prefs.appearance === mode ? 'accent' : 'secondary'} onPress={() => prefs.setAppearance(mode)} />)}</View></View>
    <View style={{ gap: 12 }}><Text variant="headline">Navegación</Text><View style={{ flexDirection: 'row', gap: 8 }}>{(['google', 'waze'] as const).map((app) => <Button key={app} size="md" title={`${prefs.navApp === app ? '✓ ' : ''}${app === 'google' ? 'Google Maps' : 'Waze'}`} variant={prefs.navApp === app ? 'accent' : 'secondary'} onPress={() => prefs.setNavApp(app)} />)}</View>
      <ListRow title="Sonido de pedidos" subtitle="Aviso cuando entra una oferta" trailing={<Switch accessibilityLabel="Sonido de pedidos" value={prefs.offerSound} onValueChange={prefs.setOfferSound} />} />
    </View>
    <Card style={{ paddingHorizontal: 16 }}><ListRow icon={CircleHelp} title="Ayuda y privacidad" onPress={() => router.push('/help')} /><Divider /><ListRow icon={Trash2} destructive title="Eliminar mi cuenta" onPress={() => router.push('/account/delete')} /></Card>
    {logout.error ? <Text color="danger" accessibilityRole="alert">{errorMessage(logout.error)}</Text> : null}
    <Button title="Cerrar sesión" icon={LogOut} variant="secondary" loading={logout.isPending} onPress={() => logout.mutate()} />
    <Text variant="footnote" color="textSecondary">Cerrar sesión te desconecta de los pedidos y detiene la ubicación en segundo plano. Si hay un viaje activo, primero tenés que terminarlo o cancelarlo.</Text>
  </Screen>;
}
