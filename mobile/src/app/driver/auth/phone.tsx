import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FormScreen } from '@/driver/components/FormScreen';
import { errorMessage } from '@/driver/components/Feedback';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/driver/lib/api';
import { argentinaPhone } from '@/driver/lib/forms';
import { leaveDriverMode } from '@/driver/lib/mode';
import { useOtp } from '@/driver/store/otp';
import { useSocialLink } from '@/store/social-link';

export default function Phone() {
  const [number, setNumber] = useState('');
  const link = useSocialLink((s) => s.link);
  const phone = argentinaPhone(number);
  const start = useMutation({ mutationFn: () => api.startOtp(phone!), onSuccess: (data) => {
    useOtp.getState().set(data.phone, data.resendAfterS, data.devCode);
    router.push('/driver/auth/code');
  } });
  return <FormScreen title={link ? 'Falta verificar tu celular' : 'Tu celular, tu cuenta'} subtitle={link ? `Entraste con ${link.provider === 'apple' ? 'Apple' : 'Google'}. Verificá tu celular una sola vez para terminar.` : 'Ingresá o empezá tu registro en MOVI Conductor.'} back="back" onBack={() => void leaveDriverMode()} contentGap={20}
    footer={<Button title="Recibir código" disabled={!phone} loading={start.isPending} onPress={() => start.mutate()} />}>
    <TextField label="Celular de Argentina" prefix="+54 9" placeholder="3764 123456" keyboardType="phone-pad" autoComplete="tel-national" maxLength={24} editable={!start.isPending} value={number} onChangeText={(s) => { setNumber(s); start.reset(); }} hint="Código de área y número, sin 0 ni 15." />
    {start.error ? <Text color="danger" accessibilityRole="alert">{errorMessage(start.error)}</Text> : null}
    <Text variant="subhead" color="textSecondary">Te vamos a enviar un código de 6 números. Nunca te vamos a pedir que lo compartas por teléfono.</Text>
    <Button title="Ayuda y privacidad" variant="ghost" onPress={() => router.push('/driver/help')} />
  </FormScreen>;
}
