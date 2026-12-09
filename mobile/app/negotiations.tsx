import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader } from '../src/components/widgets';
import { Loader } from '../src/components/ui';
import { EmptyState as PremiumEmpty, GradientButton, Panel, SoftButton, StatusPill } from '../src/components/premium';
import { Input } from '../src/components/buttons';
import {
  acceptProposal,
  counterProposal,
  getNegotiation,
  listNegotiations,
  refuseProposal,
  type NegotiationItem,
} from '../src/api/offers';
import { formatXOF } from '../src/constants/africa';
import { colors, spacing } from '../src/constants/theme';
import { ApiError } from '../src/api/client';
import { useAuth } from '../src/context/AuthContext';

export default function NegotiationsScreen() {
  const { user } = useAuth();
  const [items, setItems] = useState<NegotiationItem[]>([]);
  const [selected, setSelected] = useState<NegotiationItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acting, setActing] = useState(false);
  const [counterAmount, setCounterAmount] = useState('');

  const load = useCallback(async () => {
    try {
      const list = await listNegotiations();
      setItems(list);
      if (selected) {
        const fresh = list.find((n) => n.id === selected.id);
        setSelected(fresh || null);
      }
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selected?.id]);

  useEffect(() => {
    void load();
  }, []);

  const open = async (n: NegotiationItem) => {
    try {
      setSelected(await getNegotiation(n.id));
    } catch {
      setSelected(n);
    }
  };

  const onAccept = async (proposalId: string) => {
    setActing(true);
    try {
      const agreement = await acceptProposal(proposalId);
      Alert.alert('Accord', `Prix final ${formatXOF(Number(agreement.final_price))}`);
      if (agreement.mission) router.push(`/mission/${agreement.mission}`);
      else await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Acceptation impossible');
    } finally {
      setActing(false);
    }
  };

  const onRefuse = async (proposalId: string) => {
    setActing(true);
    try {
      await refuseProposal(proposalId);
      if (selected) setSelected(await getNegotiation(selected.id));
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Refus impossible');
    } finally {
      setActing(false);
    }
  };

  const onCounter = async (proposalId: string) => {
    const amount = Number(counterAmount);
    if (!amount) {
      Alert.alert('Montant requis', 'Indiquez une contre-proposition.');
      return;
    }
    setActing(true);
    try {
      const n = await counterProposal(proposalId, amount);
      setSelected(n);
      setCounterAmount('');
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Contre-proposition impossible');
    } finally {
      setActing(false);
    }
  };

  if (loading) {
    return (
      <AppLayout showBack title="Négociations">
        <Loader />
      </AppLayout>
    );
  }

  return (
    <AppLayout showBack title="Négociations" scroll={false} contentStyle={{ flex: 1, paddingBottom: 0 }}>
      <PageHeader title="Négociations" subtitle="Propositions de prix et contre-offres" />
      <View style={styles.split}>
        <FlatList
          style={styles.list}
          data={items}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />
          }
          ListEmptyComponent={
            <PremiumEmpty
              icon="swap-horizontal-outline"
              title="Aucune négociation"
              text="Elles apparaîtront après une offre ou une contre-proposition."
            />
          }
          renderItem={({ item }) => (
            <Pressable onPress={() => void open(item)}>
              <Panel style={selected?.id === item.id ? { ...styles.card, ...styles.cardActive } : styles.card}>
                <Text style={styles.title}>
                  {item.mission_title || item.service_title || 'Négociation'}
                </Text>
                <Text style={styles.muted}>
                  {(item.client?.display_name || 'Client')} ↔ {(item.provider?.display_name || 'Prestataire')}
                </Text>
                <StatusPill label={item.status} tone={item.status === 'open' ? 'warning' : 'neutral'} />
              </Panel>
            </Pressable>
          )}
        />

        {selected ? (
          <Panel style={styles.detail}>
            <Text style={styles.detailTitle}>{selected.mission_title || selected.service_title || 'Détail'}</Text>
            {(selected.proposals || []).map((p) => {
              const mine = p.author?.id === user?.id;
              return (
                <View key={p.id} style={styles.prop}>
                  <Text style={styles.propHead}>
                    {p.author?.display_name || (mine ? 'Vous' : 'Partie')} — {formatXOF(Number(p.amount))}
                  </Text>
                  {p.message ? <Text style={styles.muted}>{p.message}</Text> : null}
                  <StatusPill label={p.status} tone="neutral" />
                  {p.is_actionable && !mine ? (
                    <View style={styles.actions}>
                      <GradientButton label="Accepter" onPress={() => { if (!acting) void onAccept(p.id); }} />
                      <SoftButton label="Refuser" disabled={acting} onPress={() => void onRefuse(p.id)} />
                      <Input
                        placeholder="Contre-proposition"
                        keyboardType="numeric"
                        value={counterAmount}
                        onChangeText={setCounterAmount}
                      />
                      <SoftButton label="Contre" disabled={acting} onPress={() => void onCounter(p.id)} />
                    </View>
                  ) : null}
                </View>
              );
            })}
            {selected.mission ? (
              <SoftButton label="Voir la mission" onPress={() => router.push(`/mission/${selected.mission}`)} />
            ) : null}
          </Panel>
        ) : null}
      </View>
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  split: { flex: 1, paddingHorizontal: spacing.md },
  list: { flexGrow: 0, maxHeight: 280 },
  card: { marginBottom: spacing.sm },
  cardActive: { borderWidth: 1.5, borderColor: colors.primary },
  title: { fontWeight: '800', fontSize: 15, color: colors.text, marginBottom: 4 },
  muted: { fontSize: 12, color: colors.textMuted, marginBottom: 6 },
  detail: { flex: 1, marginTop: spacing.sm, marginBottom: spacing.md },
  detailTitle: { fontWeight: '800', fontSize: 16, color: colors.text, marginBottom: 10 },
  prop: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  propHead: { fontWeight: '700', color: colors.text, marginBottom: 4 },
  actions: { gap: 8, marginTop: 8 },
});
