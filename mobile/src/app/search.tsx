import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Briefcase, Clock, House, MapPin, MapPinned, Search as SearchIcon, X } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { FlatList, Keyboard, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/ui/IconButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { toast } from '@/components/ui/Toast';
import { useCurrentLocation } from '@/features/ride/hooks';
import { api, ApiError } from '@/lib/api';
import { distance } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import type { Place, Stop } from '@/lib/types';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';
import { useTrip } from '@/store/trip';
import { gutter, radius, type as typeScale, useTheme } from '@/theme';

type Target = 'destination' | 'origin' | 'home' | 'work';

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

type Row =
  | { kind: 'map' }
  | { kind: 'saved'; id: string; label: string; stop: Stop; icon: 'home' | 'work' }
  | { kind: 'recent'; stop: Stop }
  | { kind: 'place'; place: Place }
  | { kind: 'skeleton'; id: number }
  | { kind: 'empty' };

export default function SearchScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ target?: Target }>();
  const [target, setTarget] = useState<Target>(params.target ?? 'destination');
  const saving = target === 'home' || target === 'work';
  const token = useSession((s) => s.token);
  const trip = useTrip();
  const recents = usePrefs((s) => s.recents);
  const addRecent = usePrefs((s) => s.addRecent);
  const loc = useCurrentLocation();
  const near = trip.origin ?? loc.coords;

  const [text, setText] = useState('');
  const [originText, setOriginText] = useState(trip.origin?.title ?? '');
  const query = useDebounced(target === 'origin' ? originText : text, 260);
  const destInput = useRef<ComponentRef<typeof TextInput>>(null);
  const originInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [resolving, setResolving] = useState(false);

  const results = useQuery({
    queryKey: ['autocomplete', query, near && Math.round(near.lat * 100), near && Math.round(near.lng * 100)],
    queryFn: () => api.autocomplete(query, near!),
    enabled: query.trim().length >= 2 && Boolean(near),
    staleTime: 5 * 60_000,
  });
  const saved = useQuery({ queryKey: ['saved-places'], queryFn: api.savedPlaces, enabled: Boolean(token) });

  const choose = async (stop: Stop) => {
    haptic.select();
    Keyboard.dismiss();
    if (target === 'origin') {
      trip.setOrigin(stop);
      // Abierto solo para elegir el origen (por ejemplo, sin GPS): volvemos al pedido.
      if (params.target === 'origin' && trip.destination) {
        router.back();
        return;
      }
      setOriginText(stop.title);
      setTarget('destination');
      destInput.current?.focus();
      return;
    }
    if (saving) {
      try {
        await api.saveHomeWork(target, { address: stop.address ? `${stop.title}, ${stop.address}` : stop.title, lat: stop.lat, lng: stop.lng });
        await queryClient.invalidateQueries({ queryKey: ['saved-places'] });
        toast.success(target === 'home' ? 'Casa guardada' : 'Trabajo guardado');
        router.back();
      } catch (e) {
        toast.error('No pudimos guardar', e instanceof ApiError ? e.message : undefined);
      }
      return;
    }
    addRecent(stop);
    trip.setDestination(stop);
    router.back();
  };

  const choosePlace = async (place: Place) => {
    if (place.lat !== undefined && place.lng !== undefined) {
      return choose({ lat: place.lat, lng: place.lng, title: place.title, address: place.subtitle });
    }
    setResolving(true);
    try {
      const { place: full } = await api.placeDetails(place.id);
      await choose({ lat: full.lat!, lng: full.lng!, title: place.title || full.title, address: place.subtitle || full.subtitle });
    } catch {
      toast.error('No encontramos esa dirección', 'Probá con otra o elegila en el mapa.');
    } finally {
      setResolving(false);
    }
  };

  const typing = (target === 'origin' ? originText : text).trim().length >= 2;
  const rows: Row[] = [];
  if (!typing) {
    rows.push({ kind: 'map' });
    if (!saving) {
      for (const p of saved.data?.places ?? []) {
        if (p.kind === 'other') continue;
        rows.push({ kind: 'saved', id: p.id, label: p.label, icon: p.kind, stop: { lat: p.lat, lng: p.lng, title: p.label, address: p.address } });
      }
      for (const r of recents) rows.push({ kind: 'recent', stop: r });
    }
  } else if (results.isLoading || (results.isFetching && !results.data)) {
    for (let i = 0; i < 5; i++) rows.push({ kind: 'skeleton', id: i });
  } else if ((results.data?.results.length ?? 0) === 0) {
    rows.push({ kind: 'empty' }, { kind: 'map' });
  } else {
    for (const place of results.data!.results) rows.push({ kind: 'place', place });
    rows.push({ kind: 'map' });
  }

  const title = target === 'home' ? 'Guardá tu casa' : target === 'work' ? 'Guardá tu trabajo' : '¿A dónde vas?';

  const renderRow = ({ item, index }: { item: Row; index: number }) => {
    if (item.kind === 'skeleton') {
      return (
        <View style={styles.row}>
          <Skeleton width={40} height={40} rounded={20} />
          <View style={styles.flex}>
            <Skeleton width="55%" height={14} />
            <Skeleton width="80%" height={11} style={{ marginTop: 7 }} />
          </View>
        </View>
      );
    }
    if (item.kind === 'empty') {
      return (
        <Animated.View entering={FadeIn} style={styles.empty}>
          <Text variant="headline">Sin resultados</Text>
          <Text variant="subhead" color="textSecondary" align="center">
            Probá escribiendo la calle y la altura, o elegí el punto en el mapa.
          </Text>
        </Animated.View>
      );
    }
    const content =
      item.kind === 'map'
        ? { icon: MapPinned, title: 'Elegir en el mapa', subtitle: 'Mové el mapa hasta el punto exacto', onPress: () => {
              trip.setPicking(target === 'origin' ? 'origin' : 'destination');
              router.back();
            } }
        : item.kind === 'saved'
          ? { icon: item.icon === 'home' ? House : Briefcase, title: item.label, subtitle: item.stop.address ?? '', onPress: () => choose(item.stop) }
          : item.kind === 'recent'
            ? { icon: Clock, title: item.stop.title, subtitle: item.stop.address ?? '', onPress: () => choose(item.stop) }
            : {
                icon: MapPin,
                title: item.place.title,
                subtitle: item.place.subtitle,
                onPress: () => choosePlace(item.place),
                meta: item.place.distanceM ? distance(item.place.distanceM) : undefined,
              };
    const Icon = content.icon;
    return (
      <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 25).duration(220)}>
        <PressableScale onPress={content.onPress} scaleTo={0.985} accessibilityLabel={`${content.title}. ${content.subtitle}`} disabled={resolving}>
          <View style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: item.kind === 'map' ? t.accentSoft : t.bgSubtle }]}>
              <Icon size={18} color={t.text} strokeWidth={2.3} />
            </View>
            <View style={[styles.flex, styles.rowTexts, { borderBottomColor: t.border }]}>
              <Text variant="headline" numberOfLines={1}>
                {content.title}
              </Text>
              {content.subtitle ? (
                <Text variant="footnote" color="textSecondary" numberOfLines={1}>
                  {content.subtitle}
                </Text>
              ) : null}
            </View>
            {'meta' in content && content.meta ? (
              <Text variant="caption" color="textTertiary">
                {content.meta}
              </Text>
            ) : null}
          </View>
        </PressableScale>
      </Animated.View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: t.bg, paddingTop: insets.top + 6 }]}>
      <View style={styles.header}>
        <IconButton icon={X} label="Cerrar" onPress={() => router.back()} size={42} />
        <Text variant="headline" style={styles.headerTitle}>
          {title}
        </Text>
        <View style={{ width: 42 }} />
      </View>

      <View style={[styles.fields, { backgroundColor: t.bgSubtle }]}>
        {!saving ? (
          <>
            <View style={styles.rail} accessibilityElementsHidden>
              <View style={[styles.dot, { borderColor: t.text }]} />
              <View style={[styles.line, { backgroundColor: t.borderStrong }]} />
              <View style={[styles.square, { backgroundColor: t.text }]} />
            </View>
            <View style={styles.flex}>
              <TextInput
                ref={originInput}
                value={originText}
                onChangeText={setOriginText}
                onFocus={() => setTarget('origin')}
                placeholder="Tu ubicación"
                placeholderTextColor={t.text}
                selectionColor={t.text}
                accessibilityLabel="Punto de partida"
                style={[typeScale.callout, styles.input, { color: t.text, borderBottomColor: t.border, borderBottomWidth: StyleSheet.hairlineWidth }]}
              />
              <TextInput
                ref={destInput}
                value={text}
                onChangeText={setText}
                onFocus={() => setTarget('destination')}
                autoFocus
                placeholder="¿A dónde vas?"
                placeholderTextColor={t.textTertiary}
                selectionColor={t.text}
                returnKeyType="search"
                accessibilityLabel="Destino"
                style={[typeScale.headline, styles.input, { color: t.text }]}
                testID="search-input"
              />
            </View>
          </>
        ) : (
          <View style={styles.saveField}>
            <SearchIcon size={19} color={t.textSecondary} />
            <TextInput
              value={text}
              onChangeText={setText}
              autoFocus
              placeholder="Calle y altura"
              placeholderTextColor={t.textTertiary}
              selectionColor={t.text}
              accessibilityLabel="Dirección"
              style={[typeScale.headline, styles.input, styles.flex, { color: t.text }]}
            />
          </View>
        )}
      </View>

      <FlatList
        data={rows}
        keyExtractor={(r, i) => `${r.kind}-${i}`}
        renderItem={renderRow}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + 24, paddingTop: 8 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter - 6, height: 48 },
  headerTitle: { flex: 1, textAlign: 'center' },
  fields: { flexDirection: 'row', marginHorizontal: gutter, marginTop: 8, borderRadius: radius.lg, paddingLeft: 16, paddingRight: 8 },
  rail: { alignItems: 'center', paddingVertical: 22, width: 14, marginRight: 12 },
  dot: { width: 11, height: 11, borderRadius: 6, borderWidth: 3 },
  line: { width: 2, flex: 1, marginVertical: 4 },
  square: { width: 10, height: 10, borderRadius: 2 },
  input: { height: 52, paddingVertical: 0 },
  saveField: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64 },
  rowIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  rowTexts: { justifyContent: 'center', alignSelf: 'stretch', borderBottomWidth: StyleSheet.hairlineWidth, gap: 2 },
  empty: { alignItems: 'center', gap: 6, paddingVertical: 28, paddingHorizontal: 24 },
});
