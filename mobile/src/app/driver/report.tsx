import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';

import { ReportForm } from '@/components/report/ReportForm';
import { toast } from '@/components/ui/Toast';
import { errorMessage } from '@/driver/components/Feedback';
import { FormScreen } from '@/driver/components/FormScreen';
import { api } from '@/driver/lib/api';

/** Reportar un problema con un viaje (también de viajes ya terminados). Llega al equipo de operación como un incidente. */
export default function DriverReport() {
  const { rideId } = useLocalSearchParams<{ rideId?: string }>();
  const send = useMutation({
    mutationFn: (input: { type: 'safety' | 'payment' | 'service' | 'technical' | 'other'; note?: string }) => api.reportRide(rideId!, input),
    onSuccess: () => {
      toast.success('Reporte enviado', 'Lo revisa el equipo de MOVI.');
      router.back();
    },
  });

  return (
    <FormScreen title="Reportar un problema" subtitle="Contanos qué pasó con este viaje." back="close" contentGap={16}>
      <ReportForm audience="driver" busy={send.isPending} error={send.error ? errorMessage(send.error) : null} onSubmit={(input) => send.mutate(input)} />
    </FormScreen>
  );
}
