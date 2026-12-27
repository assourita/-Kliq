import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { listConversations, type ChatConversation } from '../../src/api/chat';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { Avatar, EmptyState, SearchField } from '../../src/components/premium';
import { Loader } from '../../src/components/ui';
import { mediaUrl } from '../../src/constants/config';
import { colors, shadowSoft } from '../../src/constants/theme';

function when(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  const diff = (now.getTime() - d.getTime()) / 86400000;
  if (diff < 7) return d.toLocaleDateString('fr-FR', { weekday: 'short' });
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

/** Messages : toutes les conversations de mes missions, au même endroit. */
export default function MessagesScreen() {
  const { user } = useAuth();
  const [items, setItems] = useState<ChatConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    try {
      setItems(await listConversations());
    } catch {
      /* hors ligne : on garde la liste */
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const q = query.trim().toLowerCase();
  const shown = q
    ? items.filter((c) =>
        `${c.other_participant?.first_name} ${c.other_participant?.last_name} ${c.mission?.title}`
          .toLowerCase()
          .includes(q),
      )
    : items;
  const unreadTotal = items.reduce((s, c) => s + (c.unread_count || 0), 0);

  return (
    <AppLayout title="Messages" refreshing={refreshing} onRefresh={() => load(true)}>
      <Text style={styles.sub}>
        {unreadTotal > 0 ? `${unreadTotal} message${unreadTotal > 1 ? 's' : ''} non lu${unreadTotal > 1 ? 's' : ''}` : 'Vous êtes à jour'}
      </Text>
      <SearchField value={query} onChangeText={setQuery} placeholder="Rechercher une personne ou une mission" />

      {loading ? (
        <Loader />
      ) : shown.length === 0 ? (
        <EmptyState
          icon="chatbubbles-outline"
          title={q ? 'Aucun résultat' : 'Pas encore de conversation'}
          text={q ? undefined : 'La discussion s’ouvre quand un prestataire est choisi pour une mission.'}
        />
      ) : (
        <View style={styles.list}>
          {shown.map((c) => {
            const other = c.other_participant;
            const name = `${other?.first_name || ''} ${other?.last_name || ''}`.trim() || 'Contact';
            const last = c.last_message;
            const mine = last?.sender?.id && String(last.sender.id) === String(user?.id);
            const unread = c.unread_count > 0;
            return (
              <Pressable
                key={c.id}
                onPress={() => c.mission && router.push(`/mission/${c.mission.id}` as never)}
                style={({ pressed }) => [styles.row, shadowSoft, pressed && { transform: [{ scale: 0.98 }] }]}
                accessibilityRole="button"
                accessibilityLabel={`Conversation avec ${name}`}
              >
                <Avatar name={name} uri={mediaUrl(other?.profile_picture)} size={48} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.top}>
                    <Text style={[styles.name, unread && styles.bold]} numberOfLines={1}>{name}</Text>
                    <Text style={[styles.time, unread && { color: colors.primary }]}>{when(last?.created_at || c.updated_at)}</Text>
                  </View>
                  <Text style={styles.mission} numberOfLines={1}>{c.mission?.title}</Text>
                  <View style={styles.top}>
                    <Text style={[styles.preview, unread && styles.previewUnread]} numberOfLines={1}>
                      {last ? `${mine ? 'Vous : ' : ''}${last.content}` : 'Démarrez la conversation'}
                    </Text>
                    {unread ? (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>{c.unread_count > 9 ? '9+' : c.unread_count}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  sub: { fontSize: 13, color: '#5B6785', marginBottom: 10 },
  list: { gap: 10, marginTop: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 20,
    backgroundColor: colors.surface,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  bold: { fontWeight: '800' },
  time: { fontSize: 12, color: '#5B6785' },
  mission: { fontSize: 12, color: colors.primary, fontWeight: '600', marginTop: 1 },
  preview: { flex: 1, fontSize: 13, color: '#5B6785', marginTop: 2 },
  previewUnread: { color: colors.text, fontWeight: '600' },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
});
