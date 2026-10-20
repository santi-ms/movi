import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronDown, Flag, Send } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/Avatar';
import { IconButton } from '@/components/ui/IconButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { toast } from '@/components/ui/Toast';
import { api, ApiError, isChatClosed } from '@/lib/api';
import { clock } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import type { ChatMessage } from '@/lib/types';
import { useChatSeen } from '@/store/chat';
import { gutter, radius, type as typeScale, useTheme } from '@/theme';

const QUICK = ['Ya bajo', 'Estoy en la esquina', '¿Cuánto falta?', 'Gracias'];

export default function ChatScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { rideId } = useLocalSearchParams<{ rideId: string }>();
  const queryClient = useQueryClient();
  const markSeen = useChatSeen((s) => s.markSeen);
  const [text, setText] = useState('');
  const list = useRef<FlatList<ChatMessage>>(null);

  const ride = useQuery({ queryKey: ['ride', rideId], queryFn: () => api.ride(rideId), enabled: Boolean(rideId) });
  // Al terminar el viaje la API cierra el chat (409): se conserva lo ya cargado y se deja de consultar.
  const messages = useQuery({
    queryKey: ['messages', rideId],
    queryFn: () => api.messages(rideId),
    refetchInterval: (q) => (isChatClosed(q.state.error) ? false : 2500),
    retry: (count, e) => !isChatClosed(e) && count < 2,
  });
  const items = messages.data?.messages ?? [];
  const driver = ride.data?.ride.driver;
  const driverCount = items.filter((m) => m.sender === 'driver').length;

  useEffect(() => {
    markSeen(rideId, driverCount);
  }, [rideId, driverCount, markSeen]);

  useEffect(() => {
    if (items.length) setTimeout(() => list.current?.scrollToEnd({ animated: true }), 60);
  }, [items.length]);

  const send = useMutation({
    mutationFn: (body: string) => api.sendMessage(rideId, body),
    onMutate: async (body) => {
      haptic.tap();
      setText('');
      const optimistic: ChatMessage = { id: `tmp-${Date.now()}`, sender: 'rider', body, createdAt: new Date().toISOString() };
      queryClient.setQueryData<{ messages: ChatMessage[] }>(['messages', rideId], (old) => ({ messages: [...(old?.messages ?? []), optimistic] }));
    },
    onError: (e) => toast.error('No se envió', e instanceof ApiError ? e.message : undefined),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['messages', rideId] }),
  });

  const submit = (body = text) => {
    const clean = body.trim();
    if (clean) send.mutate(clean);
  };

  return (
    <KeyboardAvoidingView style={[styles.root, { backgroundColor: t.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}>
      <View style={[styles.header, { borderBottomColor: t.border }]}>
        <IconButton icon={ChevronDown} label="Cerrar chat" onPress={() => router.back()} size={40} />
        {driver ? <Avatar firstName={driver.firstName} lastName={driver.lastName} size={40} /> : null}
        <View style={styles.flex}>
          <Text variant="headline">{driver ? driver.firstName : 'Tu conductor'}</Text>
          <Text variant="caption" weight="medium" color="textSecondary" numberOfLines={1}>
            {driver ? `${driver.vehicle.make} ${driver.vehicle.model} · ${driver.vehicle.plate}` : 'Chat del viaje'}
          </Text>
        </View>
        <IconButton icon={Flag} label="Reportar un problema" onPress={() => router.push({ pathname: '/report', params: { rideId } })} size={40} />
      </View>

      <FlatList
        ref={list}
        data={items}
        style={styles.flex}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <Text variant="caption" weight="medium" color="textTertiary" align="center" style={styles.notice}>
            Por tu seguridad, los mensajes quedan asociados a este viaje. No compartas datos personales.
          </Text>
        }
        renderItem={({ item }) => {
          const mine = item.sender === 'rider';
          return (
            <Animated.View entering={FadeInUp.springify().stiffness(220).damping(30)} style={[styles.bubbleRow, mine && styles.mineRow]}>
              <View
                style={[
                  styles.bubble,
                  mine
                    ? { backgroundColor: t.primary, borderBottomRightRadius: 6 }
                    : { backgroundColor: t.bgSubtle, borderBottomLeftRadius: 6 },
                ]}>
                <Text variant="callout" color={mine ? 'onPrimary' : 'text'}>
                  {item.body}
                </Text>
                <Text variant="caption" weight="medium" color={mine ? 'onPrimary' : 'textTertiary'} style={[styles.time, mine && { opacity: 0.7 }]}>
                  {clock(item.createdAt)}
                </Text>
              </View>
            </Animated.View>
          );
        }}
      />

      <ScrollView horizontal alwaysBounceHorizontal={false} showsHorizontalScrollIndicator={false} style={styles.quickRow} contentContainerStyle={styles.quick} keyboardShouldPersistTaps="handled">
        {QUICK.map((q) => (
          <PressableScale key={q} onPress={() => submit(q)} style={[styles.quickChip, { borderColor: t.borderStrong }]}>
            <Text variant="subhead" weight="semibold">
              {q}
            </Text>
          </PressableScale>
        ))}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: insets.bottom + 8, borderTopColor: t.border }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Escribí un mensaje"
          placeholderTextColor={t.textTertiary}
          selectionColor={t.text}
          onSubmitEditing={() => submit()}
          returnKeyType="send"
          maxLength={500}
          accessibilityLabel="Mensaje"
          style={[typeScale.callout, styles.input, { backgroundColor: t.bgSubtle, color: t.text }]}
        />
        <IconButton icon={Send} label="Enviar" variant="solid" onPress={() => submit()} size={46} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter - 6, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  list: { padding: gutter, gap: 8 },
  notice: { marginBottom: 12, paddingHorizontal: 24 },
  bubbleRow: { flexDirection: 'row' },
  mineRow: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '78%', paddingHorizontal: 14, paddingTop: 10, paddingBottom: 6, borderRadius: 20 },
  time: { alignSelf: 'flex-end', marginTop: 2, fontSize: 11 },
  quickRow: { flexGrow: 0, flexShrink: 0 },
  quick: { gap: 8, paddingHorizontal: gutter, paddingVertical: 10 },
  quickChip: { height: 36, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1.5, justifyContent: 'center' },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: gutter, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, height: 46, borderRadius: 23, paddingHorizontal: 18 },
});
