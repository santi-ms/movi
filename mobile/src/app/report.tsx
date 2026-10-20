import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';

import { ReportForm } from '@/components/report/ReportForm';
import { SheetScreen } from '@/components/ui/SheetScreen';
import { toast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api';

/** Reportar un problema con un viaje (también de viajes ya terminados). Llega al equipo de operación como un incidente. */
export default function ReportSheet() {
  const { rideId } = useLocalSearchParams<{ rideId?: string }>();
  const send = useMutation({
    mutationFn: (input: { type: 'safety' | 'payment' | 'service' | 'technical' | 'other'; note?: string }) => api.reportRide(rideId!, input),
    onSuccess: () => {
      toast.success('Reporte enviado', 'Lo revisa el equipo de MOVI.');
      router.back();
    },
  });
  const error = send.error ? (send.error instanceof ApiError ? send.error.message : 'No pudimos enviarlo. Probá de nuevo.') : null;

  return (
    <SheetScreen title="Reportar un problema" subtitle="Contanos qué pasó con este viaje.">
      <ReportForm audience="rider" busy={send.isPending} error={error} onSubmit={(input) => send.mutate(input)} />
    </SheetScreen>
  );
}
