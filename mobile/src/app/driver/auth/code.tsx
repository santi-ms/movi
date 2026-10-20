import { useMutation } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { FormScreen } from '@/driver/components/FormScreen';
import { errorMessage } from '@/driver/components/Feedback';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/driver/lib/api';
import { prettyPhone } from '@/lib/format';
import { useOtp } from '@/driver/store/otp';
import { useSession } from '@/driver/store/session';
import { useSocialLink } from '@/store/social-link';

export default function Code() {
  const { phone, retryAt, devCode } = useOtp();
  const [code, setCode] = useState('');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const remaining = Math.max(0, Math.ceil((retryAt - now) / 1000));
  const verify = useMutation({ mutationFn: () => api.verifyOtp(phone, code, undefined, useSocialLink.getState().link?.linkToken), onSuccess: (data) => {
    useOtp.getState().clear();
    useSocialLink.getState().clearLink();
    useSession.getState().setSession(data.token, data.account, data.driver);
  } });
  const resend = useMutation({ mutationFn: () => api.startOtp(phone), onSuccess: (data) => {
    useOtp.getState().set(data.phone, data.resendAfterS, data.devCode); setCode(''); verify.reset();
  } });
  if (!phone) return <Redirect href="/driver/auth/phone" />;
  return <FormScreen title="Revisá tus mensajes" subtitle={`Ingresá el código que enviamos a ${prettyPhone(phone)}.`} contentGap={20}
    footer={<Button title="Continuar" disabled={code.length !== 6 || resend.isPending} loading={verify.isPending} onPress={() => verify.mutate()} />}>
    <TextField label="Código de verificación" placeholder="000000" value={code} editable={!verify.isPending && !resend.isPending} onChangeText={(s) => { setCode(s.replace(/\D/g, '').slice(0, 6)); verify.reset(); }} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} style={{ fontSize: 30, lineHeight: 38, letterSpacing: 10 }} />
    {verify.error || resend.error ? <Text color="danger" accessibilityRole="alert">{errorMessage(verify.error ?? resend.error)}</Text> : null}
    {__DEV__ && devCode ? <Text variant="footnote" color="textSecondary">Entorno de desarrollo · código: {devCode}</Text> : null}
    <Button title={remaining ? `Reenviar en ${remaining} s` : 'Reenviar código'} variant="secondary" disabled={remaining > 0 || verify.isPending} loading={resend.isPending} onPress={() => resend.mutate()} />
  </FormScreen>;
}
