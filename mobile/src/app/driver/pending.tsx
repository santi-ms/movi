import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Feedback, errorMessage } from '@/driver/components/Feedback';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { toast } from '@/components/ui/Toast';
import { useDocuments } from '@/driver/features/documents/hooks';
import { api } from '@/driver/lib/api';
import { useSession } from '@/driver/store/session';
import { useTheme } from '@/theme';

/** Lo que operación decidió, dicho en criollo. Los códigos son los cerrados de la API. */
const REASONS: Record<string, string> = {
  documents_incomplete: 'Faltan documentos o alguno no se lee bien.',
  identity_unverified: 'No pudimos verificar tu identidad.',
  vehicle_ineligible: 'El vehículo no cumple con los requisitos.',
  conduct: 'No pudimos aprobar tu cuenta por antecedentes o conducta.',
  other: 'Tu registro necesita algunos cambios.',
};

export default function Pending() {
  const t = useTheme();
  const client = useQueryClient();
  const account = useSession((s) => s.account);
  const driver = useSession((s) => s.driver);
  const token = useSession((s) => s.token);
  const docs = useDocuments();
  const profile = useQuery({ queryKey: ['driver', 'session', token], queryFn: api.me, refetchInterval: 30_000 });
  useEffect(() => { if (profile.data) useSession.getState().setProfile(profile.data.account, profile.data.driver); }, [profile.data]);
  const reapply = useMutation({
    mutationFn: api.reapply,
    onSuccess: async () => { toast.success('Listo, volvimos a revisar tu cuenta', 'Te avisamos cuando esté aprobada.'); await profile.refetch(); },
    onError: (e) => toast.error('No pudimos enviar tu solicitud', errorMessage(e)),
    onSettled: () => void client.invalidateQueries({ queryKey: ['driver', 'session'] }),
  });
  if (!driver) return <Redirect href="/driver/signup" />;
  if (account?.status === 'approved') return <Redirect href="/driver/home" />;

  const suspended = account?.status === 'suspended';
  const rejected = account?.status === 'rejected';
  const decision = account?.reviewDecision;
  const reason = rejected ? [REASONS[decision?.code ?? 'other'] ?? REASONS.other, decision?.text].filter(Boolean).join(' ') : '';
  const missingDocs = docs.query.data !== undefined && !docs.complete;

  const title = suspended ? 'Tu cuenta está suspendida' : rejected ? 'Tu registro necesita cambios' : 'Registro recibido';
  const subtitle = suspended
    ? 'Por ahora no podés recibir pedidos. Consultá con el equipo de operación para revisar tu situación.'
    : rejected
      ? `${reason} Corregilo y volvé a postularte: lo revisamos de nuevo.`
      : missingDocs
        ? 'Para revisar tu cuenta necesitamos tus documentos. Subilos cuando puedas.'
        : 'Tu cuenta está en revisión. Te mostramos el estado actualizado apenas esté disponible.';
  const state = suspended ? 'Suspendida' : rejected ? 'Rechazada: falta corregir' : missingDocs ? 'Falta cargar documentos' : 'Pendiente de aprobación';

  return <Screen back={false} title={title} subtitle={subtitle} contentGap={20}>
    <View style={{ backgroundColor: t.bgSubtle, padding: 24, borderRadius: 24, gap: 8 }}><Text variant="title3">{driver.firstName} {driver.lastName}</Text><Text color="textSecondary">{driver.vehicle.make} {driver.vehicle.model} · {driver.vehicle.plate}</Text><Text variant="footnote">{state}</Text></View>
    {!suspended && docs.query.data ? <View style={{ backgroundColor: missingDocs ? t.accentSoft : t.successSoft, padding: 18, borderRadius: 20, gap: 4 }}>
      <Text variant="headline">{docs.complete ? 'Documentos completos' : `Documentos: ${docs.done} de ${docs.total}`}</Text>
      <Text variant="footnote">{docs.complete ? 'Ya tenemos todo para revisar tu cuenta.' : 'DNI, licencia, cédula del vehículo y seguro.'}</Text>
    </View> : null}
    <Feedback error={profile.error} retry={() => void profile.refetch()} />
    {rejected ? <Button title="Volver a postularme" loading={reapply.isPending} onPress={() => reapply.mutate()} testID="driver-reapply" /> : null}
    {!suspended ? <Button title={docs.complete ? 'Ver mis documentos' : 'Subir documentos'} variant={missingDocs && !rejected ? 'accent' : 'secondary'} onPress={() => router.push('/driver/documents')} testID="driver-documents" /> : null}
    {rejected ? <Button title="Corregir mis datos" variant="secondary" onPress={() => router.push('/driver/signup')} /> : null}
    <Button title="Actualizar estado" variant="secondary" loading={profile.isFetching} onPress={() => void profile.refetch()} />
    <Button title="Ver mi cuenta" onPress={() => router.push('/driver/account')} />
    <Button title="Ayuda" variant="ghost" onPress={() => router.push('/driver/help')} />
  </Screen>;
}
