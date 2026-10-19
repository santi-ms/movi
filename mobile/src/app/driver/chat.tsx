import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { Feedback, errorMessage } from '@/driver/components/Feedback';
import { FormScreen } from '@/driver/components/FormScreen';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { isActive } from '@/driver/features/shift/hooks';
import { api } from '@/driver/lib/api';
import { isChatClosed } from '@/lib/api';
import { clock } from '@/lib/format';
import { useChatSeen } from '@/driver/store/chat';
import { useTheme } from '@/theme';

export default function Chat() {
  const t = useTheme();
  const { rideId } = useLocalSearchParams<{ rideId: string }>();
  const [body, setBody] = useState('');
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const ride = useQuery({ queryKey: ['driver', 'ride', rideId], queryFn: () => api.ride(rideId), enabled: Boolean(rideId), refetchInterval: 5000 });
  // Al terminar el viaje la API cierra el chat (409): se conserva lo ya cargado y se deja de consultar.
  const messages = useQuery({
    queryKey: ['driver', 'messages', rideId],
    queryFn: () => api.messages(rideId),
    enabled: Boolean(rideId),
    refetchInterval: (q) => (isChatClosed(q.state.error) ? false : 4000),
    retry: (count, e) => !isChatClosed(e) && count < 2,
  });
  const send = useMutation({ mutationFn: () => api.sendMessage(rideId, body.trim()), onSuccess: () => { setBody(''); void messages.refetch(); } });
  const list = messages.data?.messages;
  useEffect(() => { if (list && rideId) useChatSeen.getState().markSeen(rideId, list.filter((m) => m.sender === 'rider').length); }, [list, rideId]);
  const active = isActive(ride.data?.ride);
  return <FormScreen title={ride.data?.ride.rider.firstName ?? 'Mensajes'} subtitle={active ? 'Escribí solo cuando estés detenido en un lugar seguro.' : 'Los mensajes quedan disponibles para consultar. El envío se cierra al terminar el viaje.'} back="close" scrollProps={{ ...{ ref: scroll }, onContentSizeChange: () => scroll.current?.scrollToEnd({ animated: true }) }} contentGap={12}
    footer={active ? <View style={{ gap: 10 }}><TextField label="Mensaje" placeholder="Por ejemplo: estoy en la esquina" value={body} onChangeText={setBody} maxLength={500} multiline editable={!send.isPending} /><Button title="Enviar mensaje" disabled={!body.trim()} loading={send.isPending} onPress={() => send.mutate()} />{send.error ? <Text color="danger" accessibilityRole="alert">{errorMessage(send.error)} Tu mensaje se conservó.</Text> : null}</View> : undefined}>
    <Feedback loading={messages.isPending && Boolean(rideId)} error={isChatClosed(messages.error) ? ride.error : messages.error ?? ride.error} empty={!rideId ? 'No encontramos el viaje.' : !messages.isPending && !list?.length ? 'Todavía no hay mensajes.' : undefined} retry={() => { void messages.refetch(); void ride.refetch(); }} />
    {list?.map((message) => <View key={message.id} style={{ alignSelf: message.sender === 'driver' ? 'flex-end' : 'flex-start', maxWidth: '90%', borderRadius: 20, padding: 14, gap: 4, backgroundColor: message.sender === 'driver' ? t.primary : t.bgSubtle }}>
      <Text color={message.sender === 'driver' ? t.onPrimary : t.text}>{message.body}</Text><Text variant="caption" color={message.sender === 'driver' ? t.onPrimary : t.textSecondary}>{message.sender === 'driver' ? 'Vos' : message.sender === 'system' ? 'MOVI' : 'Pasajero'} · {clock(message.createdAt)}</Text>
    </View>)}
  </FormScreen>;
}
