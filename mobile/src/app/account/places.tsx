import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Briefcase, House, Trash2 } from 'lucide-react-native';
import { Alert, StyleSheet, View } from 'react-native';

import { Card, Divider, ListRow } from '@/components/ui/ListRow';
import { PressableScale } from '@/components/ui/PressableScale';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { toast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import type { SavedPlace } from '@/lib/types';
import { useTheme } from '@/theme';

export default function Places() {
  const t = useTheme();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['saved-places'], queryFn: api.savedPlaces });
  const remove = useMutation({
    mutationFn: (id: string) => api.deleteSavedPlace(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-places'] });
      toast.info('Lugar eliminado');
    },
  });

  const find = (kind: 'home' | 'work') => data?.places.find((p) => p.kind === kind);
  const confirmRemove = (p: SavedPlace) =>
    Alert.alert(`¿Borrar ${p.label}?`, p.address, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => remove.mutate(p.id) },
    ]);

  const row = (kind: 'home' | 'work') => {
    const p = find(kind);
    const Icon = kind === 'home' ? House : Briefcase;
    const label = kind === 'home' ? 'Casa' : 'Trabajo';
    return (
      <ListRow
        icon={Icon}
        title={label}
        subtitle={p ? p.address : 'Tocá para agregar'}
        onPress={() => router.push({ pathname: '/search', params: { target: kind } })}
        trailing={
          p ? (
            <PressableScale onPress={() => confirmRemove(p)} hitSlop={10} accessibilityLabel={`Borrar ${label}`}>
              <Trash2 size={18} color={t.textTertiary} />
            </PressableScale>
          ) : undefined
        }
        chevron={!p}
      />
    );
  };

  return (
    <Screen title="Lugares guardados" subtitle="Pedí a casa o al trabajo en un toque.">
      {isLoading ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={64} rounded={16} />
          <Skeleton height={64} rounded={16} />
        </View>
      ) : (
        <Card style={styles.card}>
          {row('home')}
          <Divider inset={54} />
          {row('work')}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { paddingHorizontal: 14 } });
