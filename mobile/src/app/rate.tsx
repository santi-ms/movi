import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Celebrate } from '@/components/art/Celebrate';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Card, Divider } from '@/components/ui/ListRow';
import { Skeleton } from '@/components/ui/Skeleton';
import { ratingLabel, StarRating } from '@/components/ui/Stars';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { toast } from '@/components/ui/Toast';
import { paymentInfo } from '@/features/ride/parts';
import { api, ApiError } from '@/lib/api';
import { clock, distance, duration, money } from '@/lib/format';
import { gutter, partner, useTheme } from '@/theme';

const GOOD = ['Amable', 'Manejo seguro', 'Auto limpio', 'Puntual', 'Buena música', 'Conoce la ciudad'];
const BAD = ['Llegó tarde', 'Manejo brusco', 'Auto sucio', 'Ruta más larga', 'Poco amable'];
const TIPS = [0, 300, 500, 1000];

export default function RateScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { rideId } = useLocalSearchParams<{ rideId: string }>();
  const { data } = useQuery({ queryKey: ['ride', rideId], queryFn: () => api.ride(rideId) });
  const ride = data?.ride;
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [tip, setTip] = useState(0);
  const [comment, setComment] = useState('');
  const [paying, setPaying] = useState(false);

  const close = () => (router.canDismiss() ? router.dismissTo('/home') : router.replace('/home'));

  const submit = useMutation({
    mutationFn: () => api.rateRide(rideId, { rating: stars, tags, tip, comment: comment.trim() || undefined }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rides'] });
      // La propina no se cobra sola: en efectivo se la da el pasajero; con Mercado Pago va en el pago.
      const tipNote = !tip ? undefined : ride?.paymentMethod === 'cash' ? `Recordá sumar ${money(tip)} de propina al pagarle a ${ride.driver?.firstName ?? 'tu conductor'}.` : `La propina de ${money(tip)} se suma al pago con Mercado Pago.`;
      toast.success('¡Gracias por calificar!', tipNote);
      close();
    },
    onError: (e) => toast.error('No pudimos enviar', e instanceof ApiError ? e.message : undefined),
  });

  const pay = async () => {
    if (paying) return;
    setPaying(true);
    try {
      // El importe del pago se congela al crear el link: si ya eligió estrellas y propina, se registran antes.
      // Enviar dos veces la misma calificación es idempotente en la API.
      if (stars > 0) await api.rateRide(rideId, { rating: stars, tags, tip, comment: comment.trim() || undefined });
      const { url } = await api.payWithMercadoPago(rideId);
      await WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });
      // Al cerrar el pago se vuelve a consultar el viaje: Mercado Pago avisa al servidor y el estado puede tardar unos segundos.
      void queryClient.invalidateQueries({ queryKey: ['ride', rideId] });
      setTimeout(() => void queryClient.invalidateQueries({ queryKey: ['ride', rideId] }), 4000);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : '';
      if (code === 'mp_not_configured') toast.info('Pagale al conductor', 'Mercado Pago se activa pronto: pagá con QR o transferencia.');
      else if (code === 'driver_mp_missing' || code === 'driver_mp_expired') toast.info('El conductor no puede cobrar por Mercado Pago', 'Pagale en efectivo o con QR o transferencia, y avisanos si hace falta.');
      else if (code === 'payment_in_progress') toast.info('Ya hay un pago en curso', 'Esperá a que termine en Mercado Pago antes de intentar de nuevo.');
      else if (code === 'payment_uncertain') toast.error('No pudimos confirmar el pago', 'Revisá en tu cuenta de Mercado Pago si se acreditó antes de intentar otra vez.');
      else if (code === 'rating_conflict') toast.error('Ya calificaste este viaje', 'No se puede cambiar la calificación ni la propina.');
      else toast.error('No pudimos abrir el pago', 'Probá de nuevo en un momento.');
    } finally {
      setPaying(false);
    }
  };

  const total = ride ? (ride.finalPrice ?? ride.priceEstimate) + tip : 0;
  const tagSet = stars >= 4 ? GOOD : BAD;
  const d = ride?.driver;

  return (
    <KeyboardAvoidingView style={[styles.root, { backgroundColor: t.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView alwaysBounceVertical={false} contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8, paddingBottom: 24 }]} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Celebrate />
          <Animated.View entering={FadeInDown.delay(500).springify().stiffness(220).damping(30)} style={styles.heroText}>
            <Text variant="title1" align="center" accessibilityRole="header">
              ¡Llegaste!
            </Text>
            <Text variant="callout" color="textSecondary" align="center">
              {ride ? `${ride.destination.title} · ${ride.completedAt ? clock(ride.completedAt) : ''}` : 'Gracias por viajar con MOVI'}
            </Text>
          </Animated.View>
        </View>

        <Animated.View entering={FadeInDown.delay(620).springify().stiffness(220).damping(30)}>
          <Card style={styles.card}>
            {ride ? (
              <>
                <View style={styles.totalRow}>
                  <View style={styles.flex}>
                    <Text variant="footnote" color="textSecondary">
                      Total a pagar
                    </Text>
                    <Text variant="title1" tabular>
                      {money(total)}
                    </Text>
                  </View>
                  <View style={[styles.payBadge, { backgroundColor: ride.paymentMethod === 'cash' ? t.successSoft : t.infoSoft }]}>
                    <Text variant="caption" weight="bold" color={ride.paymentMethod === 'cash' ? 'success' : 'info'}>
                      {paymentInfo[ride.paymentMethod].label}
                    </Text>
                  </View>
                </View>
                <Divider />
                <View style={styles.metaRow}>
                  <Meta label="Distancia" value={distance(ride.distanceM)} />
                  <Meta label="Duración" value={duration(ride.durationS)} />
                  <Meta label="Viaje" value={ride.rideTypeName} />
                </View>
                {ride.paymentMethod === 'cash' ? (
                  <Text variant="footnote" color="textSecondary">
                    Pagale {money(total)} en efectivo a {d?.firstName}.{tip ? ' Incluye la propina.' : ''}
                  </Text>
                ) : (
                  <Button title={`Pagar ${money(total)} con Mercado Pago`} onPress={pay} loading={paying} style={{ backgroundColor: partner.mercadoPago }} />
                )}
              </>
            ) : (
              <View style={{ gap: 10 }}>
                <Skeleton width="40%" height={14} />
                <Skeleton width="60%" height={30} />
              </View>
            )}
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(720).springify().stiffness(220).damping(30)} layout={LinearTransition.springify().stiffness(220).damping(30)} style={styles.rateBlock}>
          {d ? <Avatar firstName={d.firstName} lastName={d.lastName} size={64} /> : null}
          <Text variant="title3" align="center">
            ¿Cómo estuvo tu viaje{d ? ` con ${d.firstName}` : ''}?
          </Text>
          <StarRating value={stars} onChange={setStars} />
          <Text variant="subhead" weight="semibold" color="textSecondary" style={{ minHeight: 20 }}>
            {stars ? ratingLabel(stars) : 'Tocá una estrella'}
          </Text>

          {stars > 0 ? (
            <Animated.View entering={FadeIn.duration(250)} style={styles.section}>
              <Text variant="overline" color="textTertiary">
                {stars >= 4 ? '¿Qué te gustó?' : '¿Qué podemos mejorar?'}
              </Text>
              <View style={styles.chips}>
                {tagSet.map((tag) => (
                  <Chip key={tag} label={tag} selected={tags.includes(tag)} onPress={() => setTags((cur) => (cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag]))} />
                ))}
              </View>
            </Animated.View>
          ) : null}

          {stars >= 4 ? (
            <Animated.View entering={FadeIn.duration(250).delay(80)} style={styles.section}>
              <Text variant="overline" color="textTertiary">
                Dejale propina
              </Text>
              <View style={styles.chips}>
                {TIPS.map((v) => (
                  <Chip key={v} label={v ? money(v) : 'Sin propina'} selected={tip === v} onPress={() => setTip(v)} />
                ))}
              </View>
            </Animated.View>
          ) : null}

          {stars > 0 ? (
            <Animated.View entering={FadeIn.duration(250).delay(120)} style={[styles.section, styles.stretch]}>
              <TextField value={comment} onChangeText={setComment} placeholder="Contanos algo más (opcional)" maxLength={500} />
            </Animated.View>
          ) : null}
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12, borderTopColor: t.border, backgroundColor: t.bg }]}>
        <Button title={stars ? 'Enviar calificación' : 'Calificar después'} variant={stars ? 'primary' : 'secondary'} onPress={() => (stars ? submit.mutate() : close())} loading={submit.isPending} testID="rate-submit" />
      </View>
    </KeyboardAvoidingView>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.meta}>
      <Text variant="caption" color="textTertiary">
        {label}
      </Text>
      <Text variant="subhead" weight="bold">
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: gutter, gap: 20 },
  hero: { alignItems: 'center', marginBottom: -8 },
  heroText: { gap: 4, marginTop: -28 },
  card: { padding: 18, gap: 14 },
  totalRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  payBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  metaRow: { flexDirection: 'row' },
  meta: { flex: 1, gap: 2 },
  rateBlock: { alignItems: 'center', gap: 12, paddingTop: 8 },
  section: { gap: 10, alignItems: 'center', marginTop: 6 },
  stretch: { alignSelf: 'stretch', alignItems: 'stretch' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  footer: { paddingHorizontal: gutter, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
