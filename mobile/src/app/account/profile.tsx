import { router } from 'expo-router';
import { Mail, Phone, User } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { toast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api';
import { prettyPhone } from '@/lib/format';
import { useSession } from '@/store/session';

export default function Profile() {
  const user = useSession((s) => s.user);
  const setUser = useSession((s) => s.setUser);
  const [first, setFirst] = useState(user?.firstName ?? '');
  const [last, setLast] = useState(user?.lastName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dirty = first !== (user?.firstName ?? '') || last !== (user?.lastName ?? '') || email !== (user?.email ?? '');

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await api.updateMe({ firstName: first.trim(), lastName: last.trim(), email: email.trim() });
      setUser(res.user);
      toast.success('Datos guardados');
      router.back();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No pudimos guardar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="Datos personales"
      subtitle="Tu conductor solo ve tu nombre."
      footer={<Button title="Guardar cambios" onPress={save} disabled={!dirty || !first.trim()} loading={saving} />}>
      <View style={styles.fields}>
        <TextField label="Nombre" icon={User} value={first} onChangeText={setFirst} autoCapitalize="words" textContentType="givenName" />
        <TextField label="Apellido" icon={User} value={last} onChangeText={setLast} autoCapitalize="words" textContentType="familyName" />
        <TextField
          label="Email (para recibos)"
          icon={Mail}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          textContentType="emailAddress"
          autoComplete="email"
          error={error}
        />
        <TextField label="Celular" icon={Phone} value={user?.phone ? prettyPhone(user.phone) : ''} placeholder="Sin celular" editable={false} hint={user?.phone ? 'Para cambiar tu número, escribinos a soporte.' : 'Ingresaste con Google o Apple y todavía no cargaste un celular.'} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ fields: { gap: 18 } });
