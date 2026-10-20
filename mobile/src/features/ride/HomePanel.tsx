import { Briefcase, Clock, House, LocateOff, MapPinned, Search, type LucideIcon } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { VehicleArt } from '@/components/art/Vehicles';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { greeting } from '@/lib/format';
import type { City, RideTypeId, SavedPlace, Stop } from '@/lib/types';
import { gutter, radius, useTheme } from '@/theme';

const TYPES: { id: RideTypeId; name: string }[] = [
  { id: 'moto', name: 'Moto' },
  { id: 'auto', name: 'Auto' },
  { id: 'remis', name: 'Remis' },
  { id: 'xl', name: 'XL' },
];

type Props = {
  firstName?: string | null;
  city: City | null;
  saved: SavedPlace[];
  recents: Stop[];
  onSearch: () => void;
  onPickOnMap: () => void;
  onGo: (stop: Stop) => void;
  onAddSaved: (kind: 'home' | 'work') => void;
  onChooseType: (type: RideTypeId) => void;
  onWaitlist: () => void;
  waitlisted: boolean;
  /** Sin GPS: el mapa muestra una ciudad de referencia, no tu posición. */
  locationOff?: boolean;
  onEnableLocation?: () => void;
};

function SavedCard({ icon: Icon, label, place, onPress }: { icon: LucideIcon; label: string; place?: SavedPlace; onPress: () => void }) {
  const t = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      style={[styles.saved, { backgroundColor: t.bgSubtle }]}
      accessibilityLabel={place ? `${label}: ${place.address}` : `Agregar ${label.toLowerCase()}`}>
      <View style={[styles.savedIcon, { backgroundColor: t.bgElevated }]}>
        <Icon size={17} color={t.text} strokeWidth={2.3} />
      </View>
      <View style={styles.flex}>
        <Text variant="subhead" weight="bold" numberOfLines={1}>
          {label}
        </Text>
        <Text variant="caption" weight="medium" color={place ? 'textSecondary' : 'textTertiary'} numberOfLines={1}>
          {place ? place.address : '+ Agregar'}
        </Text>
      </View>
    </PressableScale>
  );
}

export function HomePanel(p: Props) {
  const t = useTheme();
  const home = p.saved.find((s) => s.kind === 'home');
  const work = p.saved.find((s) => s.kind === 'work');
  const toStop = (s: SavedPlace): Stop => ({ lat: s.lat, lng: s.lng, title: s.label, address: s.address });

  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.body}>
      <View style={styles.titles}>
        <Text variant="subhead" color="textSecondary">
          {greeting()}
          {p.firstName ? `, ${p.firstName}` : ''} 👋
        </Text>
        <Text variant="title2" accessibilityRole="header">
          ¿A dónde vamos?
        </Text>
      </View>

      <View style={styles.searchRow}>
        <PressableScale onPress={p.onSearch} style={[styles.search, { backgroundColor: t.bgSubtle }]} accessibilityLabel="Buscar destino" testID="home-search">
          <Search size={20} color={t.text} strokeWidth={2.5} />
          <Text variant="headline" color="textSecondary">
            Buscar destino
          </Text>
        </PressableScale>
        <PressableScale onPress={p.onPickOnMap} style={[styles.mapBtn, { backgroundColor: t.bgSubtle }]} accessibilityLabel="Elegir destino en el mapa">
          <MapPinned size={21} color={t.text} strokeWidth={2.2} />
        </PressableScale>
      </View>

      {p.locationOff ? (
        <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={[styles.coverage, { backgroundColor: t.infoSoft }]} accessibilityLiveRegion="polite">
          <LocateOff size={20} color={t.info} strokeWidth={2.3} />
          <View style={styles.flex}>
            <Text variant="subhead" weight="bold">
              No sabemos dónde estás
            </Text>
            <Text variant="caption" weight="medium" color="textSecondary">
              Activá la ubicación o elegí el punto de partida al pedir.
            </Text>
          </View>
          <Button title="Activar" size="sm" variant="primary" onPress={p.onEnableLocation} />
        </Animated.View>
      ) : null}

      {p.city && !p.city.covered ? (
        <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={[styles.coverage, { backgroundColor: t.accentSoft }]}>
          <View style={styles.flex}>
            <Text variant="subhead" weight="bold">
              Todavía no llegamos a tu zona
            </Text>
            <Text variant="caption" weight="medium" color="textSecondary">
              Podés cotizar igual. Avisanos y te contamos cuando abramos.
            </Text>
          </View>
          <Button title={p.waitlisted ? 'Anotado' : 'Avisame'} size="sm" variant="primary" disabled={p.waitlisted} onPress={p.onWaitlist} />
        </Animated.View>
      ) : null}

      <View style={styles.savedRow}>
        <SavedCard icon={House} label="Casa" place={home} onPress={() => (home ? p.onGo(toStop(home)) : p.onAddSaved('home'))} />
        <SavedCard icon={Briefcase} label="Trabajo" place={work} onPress={() => (work ? p.onGo(toStop(work)) : p.onAddSaved('work'))} />
      </View>

      {p.recents.length > 0 ? (
        <View>
          {p.recents.slice(0, 2).map((r, i) => (
            <PressableScale key={`${r.lat},${r.lng}`} onPress={() => p.onGo(r)} scaleTo={0.985} accessibilityLabel={`Ir a ${r.title}`}>
              <View style={[styles.recent, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }]}>
                <View style={[styles.recentIcon, { backgroundColor: t.bgSubtle }]}>
                  <Clock size={17} color={t.textSecondary} strokeWidth={2.3} />
                </View>
                <View style={styles.flex}>
                  <Text variant="headline" numberOfLines={1}>
                    {r.title}
                  </Text>
                  {r.address ? (
                    <Text variant="footnote" color="textSecondary" numberOfLines={1}>
                      {r.address}
                    </Text>
                  ) : null}
                </View>
              </View>
            </PressableScale>
          ))}
        </View>
      ) : null}

      <View>
        <Text variant="overline" color="textTertiary" style={styles.sectionTitle}>
          Viajá como quieras
        </Text>
        <ScrollView horizontal alwaysBounceHorizontal={false} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.types}>
          {TYPES.map((type, i) => (
            <Animated.View key={type.id} entering={FadeInDown.delay(i * 50).springify().stiffness(220).damping(30)}>
              <PressableScale onPress={() => p.onChooseType(type.id)} style={[styles.type, { backgroundColor: t.bgSubtle }]} accessibilityLabel={`Pedir ${type.name}`}>
                <VehicleArt type={type.id} width={64} />
                <Text variant="footnote" weight="bold">
                  {type.name}
                </Text>
              </PressableScale>
            </Animated.View>
          ))}
        </ScrollView>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: gutter, gap: 16, paddingTop: 4 },
  titles: { gap: 2 },
  flex: { flex: 1 },
  searchRow: { flexDirection: 'row', gap: 10 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, height: 56, paddingHorizontal: 18, borderRadius: radius.pill },
  mapBtn: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  coverage: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md },
  savedRow: { flexDirection: 'row', gap: 10 },
  saved: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, paddingRight: 12, borderRadius: radius.md },
  savedIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11 },
  recentIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { marginBottom: 10 },
  types: { gap: 10, paddingRight: gutter },
  type: { width: 92, height: 92, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 2 },
});
