import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { FormScreen } from '@/driver/components/FormScreen';
import { errorMessage, Feedback } from '@/driver/components/Feedback';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/driver/lib/api';
import { profileError } from '@/driver/lib/forms';
import type { ProfileInput } from '@/driver/lib/types';
import { emptyProfile, useProfileDraft } from '@/driver/store/profile-draft';
import { homeFor, useSession } from '@/driver/store/session';
import { useSocialLink } from '@/store/social-link';

const categories = { moto: 'Moto', auto: 'Auto', remis: 'Remis', xl: 'XL' } as const;

/** Nombre que trajo Google o Apple al registrarse (se usa una sola vez; la persona lo puede corregir). */
function nameFromProvider() {
  const profile = useSocialLink.getState().takeProfile();
  return profile ? { firstName: profile.firstName ?? '', lastName: profile.lastName ?? '' } : {};
}

export default function Signup() {
  const account = useSession((s) => s.account)!;
  const driver = useSession((s) => s.driver);
  const draft = useProfileDraft();
  const client = useQueryClient();
  const [validation, setValidation] = useState<string | null>(null);
  useEffect(() => {
    if (draft.hydrated && draft.accountId !== account.id) draft.set(account.id, driver ? {
      firstName: driver.firstName, lastName: driver.lastName, rideType: driver.rideType, vehicle: { ...driver.vehicle },
    } : { ...emptyProfile(), ...nameFromProvider() });
  }, [draft, account.id, driver]);
  const form = draft.form;
  const update = (patch: Partial<ProfileInput>) => { draft.set(account.id, { ...form, ...patch }); setValidation(null); };
  const save = useMutation({ mutationFn: () => api.saveProfile(form), onSuccess: (data) => {
    if (useSession.getState().account?.id !== account.id) return;
    client.setQueryData(['driver', 'session', useSession.getState().token], data);
    useSession.getState().setProfile(data.account, data.driver); draft.clear(); router.replace(homeFor(useSession.getState()));
  } });
  if (!draft.hydrated || draft.accountId !== account.id) return <FormScreen title="Tus datos"><Feedback loading /></FormScreen>;
  return <FormScreen title={driver ? 'Tus datos y vehículo' : 'Vamos a conocerte'} subtitle="Tu progreso se guarda en este dispositivo hasta que envíes el formulario." back={driver ? 'back' : false} contentGap={16}
    footer={<Button title={driver ? 'Guardar cambios' : 'Enviar registro'} loading={save.isPending} onPress={() => { const error = profileError(form); setValidation(error); if (!error) save.mutate(); }} />}>
    <Text variant="overline" color="textSecondary">SOBRE VOS</Text>
    <TextField label="Nombre" autoComplete="given-name" value={form.firstName} maxLength={40} onChangeText={(firstName) => update({ firstName })} />
    <TextField label="Apellido" autoComplete="family-name" value={form.lastName} maxLength={40} onChangeText={(lastName) => update({ lastName })} />
    <Text variant="overline" color="textSecondary">TU VEHÍCULO</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(Object.keys(categories) as (keyof typeof categories)[]).map((rideType) => <Button key={rideType} title={`${form.rideType === rideType ? '✓ ' : ''}${categories[rideType]}`} variant={form.rideType === rideType ? 'accent' : 'secondary'} size="md" onPress={() => update({ rideType })} />)}</View>
    {(['make', 'model', 'color', 'plate'] as const).map((key) => <TextField key={key} label={{ make: 'Marca', model: 'Modelo', color: 'Color', plate: 'Patente' }[key]} value={form.vehicle[key]} maxLength={key === 'plate' ? 12 : key === 'color' ? 20 : 30} autoCapitalize={key === 'plate' ? 'characters' : 'words'} onChangeText={(value) => update({ vehicle: { ...form.vehicle, [key]: value } })} />)}
    {validation || save.error ? <Text color="danger" accessibilityRole="alert">{validation ?? errorMessage(save.error)}</Text> : null}
    <Text variant="subhead" color="textSecondary">Enviar tus datos no habilita viajes automáticamente. Tu cuenta debe estar aprobada. Desconectate antes de editar el vehículo.</Text>
    <Button title="Cuenta y ayuda" variant="ghost" onPress={() => router.push('/driver/account')} />
  </FormScreen>;
}
