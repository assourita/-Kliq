import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  getNotifications,
  getUnreadCount,
  markAllRead,
  markRead,
  type AppNotification,
} from '../../src/api/notifications';
import { Ionicons } from '@expo/vector-icons';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { PageHeader } from '../../src/components/widgets';
import { EmptyState } from '../../src/components/premium';
import { colors, shadowSoft, spacing } from '../../src/constants/theme';

type IconName = keyof typeof Ionicons.glyphMap;

function notifVisual(n: AppNotification): { icon: IconName; tint: string; bg: string } {
  const text = `${n.title} ${n.message}`.toLowerCase();
  if (/paiement|payé|fonds|séquestre|escrow|caution|retrait/.test(text)) return { icon: 'wallet', tint: '#15803D', bg: '#DCFCE7' };
  if (/candidat|postul|sollicit|invitation/.test(text)) return { icon: 'people', tint: '#6D28D9', bg: '#EDE9FE' };
  if (/litige|refus|annul|rejet|expir/.test(text)) return { icon: 'alert-circle', tint: '#B91C1C', bg: '#FEE2E2' };
  if (/message|chat/.test(text)) return { icon: 'chatbubble-ellipses', tint: '#2563EB', bg: '#DBEAFE' };
  if (/terminé|valid|preuve|accept/.test(text)) return { icon: 'checkmark-circle', tint: '#15803D', bg: '#DCFCE7' };
  return { icon: 'notifications', tint: colors.primary, bg: colors.primaryLight };
}

function relativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return '';
  const min = Math.floor(diff / 60000);
  if (min < 1) return "À l'instant";
  if (min < 60) return `Il y a ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Il y a ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `Il y a ${d} j`;
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

export default function NotificationsScreen() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, count] = await Promise.all([getNotifications(), getUnreadCount()]);
      setItems(list);
      setUnread(count);
    } catch {
      setItems([]);
      setUnread(0);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onMarkAll = async () => {
    await markAllRead();
    await load();
  };

  const onOpen = async (n: AppNotification) => {
    if (!n.is_read) {
      await markRead(n.id);
      await load();
    }
    if (n.mission_id) {
      router.push(`/mission/${n.mission_id}`);
    }
  };

  return (
    <AppLayout scroll={false}>
      <PageHeader
        title="Notifications"
        subtitle={unread > 0 ? `${unread} non lue${unread > 1 ? 's' : ''}` : 'Tout est à jour'}
        action={
          unread > 0 ? (
            <Pressable style={styles.markAll} onPress={onMarkAll} hitSlop={6}>
              <Ionicons name="checkmark-done" size={15} color={colors.primary} />
              <Text style={styles.markAllText}>Tout lire</Text>
            </Pressable>
          ) : undefined
        }
      />

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          style={{ flex: 1, marginTop: spacing.sm }}
          data={items}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          contentContainerStyle={{ paddingBottom: 120 }}
          renderItem={({ item }) => {
            const v = notifVisual(item);
            return (
              <Pressable
                style={({ pressed }) => [styles.item, shadowSoft, !item.is_read && styles.unread, pressed && { opacity: 0.85 }]}
                onPress={() => onOpen(item)}
              >
                <View style={[styles.icon, { backgroundColor: v.bg }]}>
                  <Ionicons name={v.icon} size={19} color={v.tint} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.itemHead}>
                    <Text style={styles.itemTitle} numberOfLines={1}>{item.title}</Text>
                    {!item.is_read ? <View style={styles.dot} /> : null}
                  </View>
                  <Text style={styles.itemMsg} numberOfLines={3}>{item.message}</Text>
                  <Text style={styles.itemTime}>{relativeTime(item.created_at)}</Text>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon="notifications-off-outline"
              title="Aucune notification"
              text="Vous serez averti ici des candidatures, paiements et messages."
            />
          }
        />
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  markAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  markAllText: { color: colors.primary, fontWeight: '800', fontSize: 12.5 },
  item: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 14,
    marginBottom: 10,
  },
  unread: { backgroundColor: '#FBFAFF', borderWidth: 1, borderColor: '#E4E0FA' },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  itemTitle: { flex: 1, fontWeight: '800', color: colors.text, fontSize: 14 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  itemMsg: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  itemTime: { color: '#A3A3B8', fontSize: 11, marginTop: 6, fontWeight: '600' },
});
