import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card, Divider } from '@/components/ui/ListRow';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';

export type BlockedItem = { id: string; firstName: string; title: string; subtitle?: string };

/** Lista de personas bloqueadas con el botón para desbloquear. La usan el pasajero y el conductor. */
export function BlockedList({
  items,
  loading,
  error,
  emptyText,
  busyId,
  onRetry,
  onUnblock,
}: {
  items: BlockedItem[] | undefined;
  loading: boolean;
  error: string | null;
  emptyText: string;
  busyId: string | null;
  onRetry: () => void;
  onUnblock: (item: BlockedItem) => void;
}) {
  if (loading) {
    return (
      <View style={styles.gap}>
        <Skeleton height={64} rounded={16} />
        <Skeleton height={64} rounded={16} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={styles.gap}>
        <Text variant="subhead" color="danger" accessibilityRole="alert">
          {error}
        </Text>
        <Button title="Reintentar" variant="secondary" size="md" onPress={onRetry} />
      </View>
    );
  }
  if (!items?.length) {
    return (
      <Text variant="callout" color="textSecondary">
        {emptyText}
      </Text>
    );
  }
  return (
    <Card style={styles.card}>
      {items.map((item, i) => (
        <View key={item.id}>
          {i > 0 ? <Divider /> : null}
          <View style={styles.row}>
            <Avatar firstName={item.firstName} size={44} />
            <View style={styles.texts}>
              <Text variant="headline" numberOfLines={1}>
                {item.title}
              </Text>
              {item.subtitle ? (
                <Text variant="footnote" color="textSecondary" numberOfLines={2}>
                  {item.subtitle}
                </Text>
              ) : null}
            </View>
            <Button
              title="Desbloquear"
              size="sm"
              variant="secondary"
              loading={busyId === item.id}
              disabled={busyId !== null}
              accessibilityHint={`Desbloquea a ${item.title}`}
              onPress={() => onUnblock(item)}
            />
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 12 },
  card: { paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 10 },
  texts: { flex: 1, gap: 2 },
});
