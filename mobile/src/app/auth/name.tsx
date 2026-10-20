import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { api, ApiError } from '@/lib/api';
import { finishAuth } from '@/lib/auth';
import { useSession } from '@/store/session';
import { gutter, useTheme } from '@/theme';

export default function NameScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const user = useSession((s) => s.user);
  const setUser = useSession((s) => s.setUser);
  const [first, setFirst] = useState(user?.firstName ?? '');
  const [last, setLast] = useState(user?.lastName ?? '');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const save = async () => {
    if (!first.trim()) return setError('¿Cómo te llamás?');
    setLoading(true);
    try {
      const res = await api.updateMe({ firstName: first.trim(), lastName: last.trim() });
      setUser(res.user);
      finishAuth(from);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No pudimos guardar tu nombre.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.root, { backgroundColor: t.bg, paddingTop: insets.top + 54 }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.body}>
        <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={styles.titles}>
          <Text style={styles.wave}>👋</Text>
          <Text variant="title1" accessibilityRole="header">
            ¿Cómo te llamás?
          </Text>
          <Text variant="callout" color="textSecondary">
            Así te saluda tu conductor cuando llega.
          </Text>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(80).springify().stiffness(220).damping(30)} style={styles.fields}>
          <TextField
            label="Nombre"
            value={first}
            onChangeText={(v) => {
              setError(null);
              setFirst(v);
            }}
            autoFocus
            autoCapitalize="words"
            textContentType="givenName"
            autoComplete="name-given"
            returnKeyType="next"
            error={error}
            testID="name-first"
          />
          <TextField
            label="Apellido (opcional)"
            value={last}
            onChangeText={setLast}
            autoCapitalize="words"
            textContentType="familyName"
            autoComplete="name-family"
            returnKeyType="done"
            onSubmitEditing={save}
          />
        </Animated.View>
      </View>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button title="Listo" onPress={save} loading={loading} disabled={!first.trim()} testID="name-submit" />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1, paddingHorizontal: gutter, gap: 28 },
  titles: { gap: 8 },
  wave: { fontSize: 40, lineHeight: 50 },
  fields: { gap: 16 },
  footer: { paddingHorizontal: gutter },
});
