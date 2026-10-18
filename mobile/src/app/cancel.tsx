import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { SheetScreen } from '@/components/ui/SheetScreen';
import { toast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api';
import { useTrip } from '@/store/trip';

const REASONS = ['Tarda mucho', 'Cambié de planes', 'Pedí por error', 'El conductor me pidió cancelar', 'Otro motivo'];

export default function CancelSheet() {
  const { rideId, status } = useLocalSearchParams<{ rideId: string; status?: string }>();
  const queryClient = useQueryClient();
  const reset = useTrip((s) => s.reset);
  const setRideId = useTrip((s) => s.setRideId);
  const [reason, setReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const searching = status === 'searching';

  const cancel = async () => {
    setLoading(true);
    try {
      const res = await api.cancelRide(rideId, reason ?? undefined);
      queryClient.setQueryData(['ride', rideId], res);
      setRideId(null);
      if (!searching) reset();
      router.back();
      toast.info('Viaje cancelado', searching ? 'Tu destino quedó guardado por si querés pedir de nuevo.' : undefined);
    } catch (e) {
      toast.error('No pudimos cancelar', e instanceof ApiError ? e.message : undefined);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SheetScreen
      title={searching ? '¿Cancelar el pedido?' : '¿Cancelar el viaje?'}
      subtitle={searching ? 'Todavía no se asignó conductor: no tiene costo.' : 'Le avisamos a tu conductor, que ya va en camino. Contanos por qué, así mejoramos.'}>
      {!searching ? (
        <View style={styles.chips}>
          {REASONS.map((r) => (
            <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
          ))}
        </View>
      ) : null}
      <View style={styles.actions}>
        <Button title="Sí, cancelar" variant="danger" onPress={cancel} loading={loading} testID="cancel-confirm" />
        <Button title={searching ? 'Seguir buscando' : 'No, seguir con el viaje'} variant="ghost" onPress={() => router.back()} />
      </View>
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actions: { gap: 4 },
});
