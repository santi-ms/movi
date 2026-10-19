import { router } from 'expo-router';
import { ArrowUpRight, ShieldCheck, Wallet } from 'lucide-react-native';
import { View } from 'react-native';
import { LogoMark } from '@/components/art/Logo';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { leaveDriverMode } from '@/driver/lib/mode';
import { usePrefs } from '@/driver/store/prefs';
import { brand } from '@/theme';

export default function Welcome() {
  return <Screen back={false} contentGap={26} footer={<View style={{ gap: 8 }}><Button title="Empezar" icon={ArrowUpRight} variant="accent" onPress={() => { usePrefs.getState().markWelcomeSeen(); router.replace('/driver/auth/phone'); }} /><Button title="Ahora no" variant="ghost" onPress={leaveDriverMode} /></View>}>
    <View style={{ backgroundColor: brand.yellow, borderRadius: 32, padding: 28, minHeight: 270, justifyContent: 'space-between', gap: 28 }}>
      <LogoMark size={88} /><Text variant="title1" color={brand.ink} accessibilityRole="header">Tu camino.{ '\n' }Más posibilidades.</Text>
      <Text variant="headline" color={brand.ink}>MOVI Conductor</Text>
    </View>
    <Text variant="title2">Todo tu trabajo,{ '\n' }en un solo lugar.</Text>
    <View style={{ flexDirection: 'row', gap: 14 }}><ShieldCheck size={24} color={brand.yellow} /><View style={{ flex: 1, gap: 4 }}><Text variant="headline">Cada viaje, bien acompañado</Text><Text color="textSecondary">Punto de encuentro, navegación y contacto con tu pasajero.</Text></View></View>
    <View style={{ flexDirection: 'row', gap: 14 }}><Wallet size={24} color={brand.yellow} /><View style={{ flex: 1, gap: 4 }}><Text variant="headline">Tus números, claros</Text><Text color="textSecondary">Consultá tus viajes, importes y estados de pago.</Text></View></View>
  </Screen>;
}
