import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Ban, Car, CreditCard, CircleHelp, FileText, History, LogOut, Navigation, Trash2, Wallet } from 'lucide-react-native';
import { Switch, View } from 'react-native';
import { errorMessage } from '@/driver/components/Feedback';
import { Button } from '@/components/ui/Button';
import { Card, Divider, ListRow } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { useDocuments } from '@/driver/features/documents/hooks';
import { api, ApiError } from '@/driver/lib/api';
import { leaveDriverMode } from '@/driver/lib/mode';
import { setBackgroundTracking } from '@/driver/lib/tracking';
import { prettyPhone } from '@/lib/format';
import { usePrefs } from '@/driver/store/prefs';
import { usePrefs as useAppPrefs } from '@/store/prefs';
import { useSession } from '@/driver/store/session';
import { useTheme } from '@/theme';

export default function Account() {
  const t = useTheme();
  const account = useSession((s) => s.account)!;
  const driver = useSession((s) => s.driver);
  const prefs = usePrefs();
  const docs = useDocuments();
  const app = useAppPrefs();
  // Pasar al modo pasajero: antes se desconecta de los pedidos. Con un viaje activo o un cobro
  // pendiente no se puede, para no dejar a un pasajero sin conductor ni un cobro sin cerrar.
  const leave = useMutation({
    mutationFn: async () => {
      const state = await api.state().then((r) => r.state, () => null);
      if (state?.ride || state?.toCollect) throw new ApiError(409, 'mode_switch_blocked', state.ride ? 'Tenés un viaje en curso. Terminalo o cancelalo antes de cambiar de modo.' : 'Falta confirmar el cobro de tu último viaje antes de cambiar de modo.');
      if (state?.online) await api.goOffline().catch(() => {});
      await setBackgroundTracking(false);
    },
    onSuccess: leaveDriverMode,
  });
  const logout = useMutation({ mutationFn: api.logout, onSuccess: () => useSession.getState().signOut() });
  return <Screen title="Tu cuenta" subtitle={[driver ? `${driver.firstName} ${driver.lastName}` : '', account.phone ? prettyPhone(account.phone) : driver?.contactPhone ? prettyPhone(driver.contactPhone) : ''].filter(Boolean).join(' · ')} contentGap={24}>
    <Card style={{ paddingHorizontal: 16 }}>
      <ListRow icon={Car} title="Datos y vehículo" subtitle={driver?.vehicle.plate ?? 'Completá tu registro'} onPress={() => router.push('/driver/signup')} />
      {driver ? <><Divider /><ListRow icon={FileText} title="Documentos" subtitle={docs.query.data ? (docs.complete ? 'Completos' : `${docs.done} de ${docs.total} cargados`) : 'DNI, licencia, cédula y seguro'} onPress={() => router.push('/driver/documents')} /></> : null}
      {account.status === 'approved' && driver ? <><Divider /><ListRow icon={Wallet} title="Importes del día" onPress={() => router.push('/driver/earnings')} /><Divider /><ListRow icon={History} title="Historial de viajes" onPress={() => router.push('/driver/history')} /><Divider /><ListRow icon={Ban} title="Pasajeros bloqueados" subtitle="Personas que no querés volver a llevar" onPress={() => router.push('/driver/account/blocked')} /><Divider /><ListRow icon={CreditCard} title="Cobros con Mercado Pago" subtitle="Conectá tu cuenta para recibir pagos desde la app" onPress={() => router.push('/driver/account/mercadopago')} /></> : null}
      <Divider /><ListRow icon={Navigation} title="Pedir viajes como pasajero" subtitle={leave.isPending ? 'Cambiando de modo…' : 'Pasar al modo pasajero'} onPress={() => leave.mutate()} />
    </Card>
    {leave.error ? <Text color="danger" accessibilityRole="alert">{errorMessage(leave.error)}</Text> : null}
    <View style={{ gap: 12 }}><Text variant="headline">Apariencia</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(['system', 'light', 'dark'] as const).map((mode) => <Button key={mode} size="md" title={`${app.appearance === mode ? '✓ ' : ''}${{ system: 'Sistema', light: 'Claro', dark: 'Oscuro' }[mode]}`} variant={app.appearance === mode ? 'accent' : 'secondary'} onPress={() => app.setAppearance(mode)} />)}</View></View>
    <View style={{ gap: 12 }}><Text variant="headline">Navegación</Text><View style={{ flexDirection: 'row', gap: 8 }}>{(['google', 'waze'] as const).map((app) => <Button key={app} size="md" title={`${prefs.navApp === app ? '✓ ' : ''}${app === 'google' ? 'Google Maps' : 'Waze'}`} variant={prefs.navApp === app ? 'accent' : 'secondary'} onPress={() => prefs.setNavApp(app)} />)}</View>
      <ListRow title="Sonido de pedidos" subtitle="Aviso cuando entra una oferta" trailing={<Switch accessibilityLabel="Sonido de pedidos" value={prefs.offerSound} onValueChange={prefs.setOfferSound} trackColor={{ false: t.control, true: t.success }} thumbColor="#fff" ios_backgroundColor={t.control} />} />
    </View>
    <Card style={{ paddingHorizontal: 16 }}><ListRow icon={CircleHelp} title="Ayuda y privacidad" onPress={() => router.push('/driver/help')} /><Divider /><ListRow icon={Trash2} destructive title="Eliminar mi cuenta" onPress={() => router.push('/driver/account/delete')} /></Card>
    {logout.error ? <Text color="danger" accessibilityRole="alert">{errorMessage(logout.error)}</Text> : null}
    <Button title="Cerrar sesión" icon={LogOut} variant="secondary" loading={logout.isPending} onPress={() => logout.mutate()} />
    <Text variant="footnote" color="textSecondary">Cerrar sesión te desconecta de los pedidos y detiene la ubicación en segundo plano. Si hay un viaje activo, primero tenés que terminarlo o cancelarlo.</Text>
  </Screen>;
}
