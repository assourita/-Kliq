import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader } from '../src/components/widgets';
import { Loader } from '../src/components/ui';
import { EmptyState as PremiumEmpty, GradientButton, Panel, SoftButton, StatusPill } from '../src/components/premium';
import { Input } from '../src/components/buttons';
import {
  offersForMission,
  selectOffer,
  startOfferNegotiation,
  type OfferItem,
  type NegotiationItem,
} from '../src/api/offers';
import { formatXOF } from '../src/constants/africa';
import { colors, spacing } from '../src/constants/theme';
import { ApiError } from '../src/api/client';
import { useAuth } from '../src/context/AuthContext';

export default function MissionOffersScreen() {
  const { missionId } = useLocalSearchParams<{ missionId: string }>();
  const { user } = useAuth();
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acting, setActing] = useState<string | null>(null);
  const [negoOfferId, setNegoOfferId] = useState<string | null>(null);
  const [negoAmount, setNegoAmount] = useState('');
  const [negoMessage, setNegoMessage] = useState('');
  const [activeNego, setActiveNego] = useState<NegotiationItem | null>(null);

  const load = useCallback(async () => {
    if (!missionId) return;
    try {
      setOffers(await offersForMission(missionId));
    } catch {
      setOffers([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [missionId]);

  useEffect(() => {
    void load();
  }, [load]);

  const choose = (o: OfferItem) => {
    Alert.alert('Choisir cette offre', `Assigner le prestataire à ${formatXOF(Number(o.price))} ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Choisir',
        onPress: async () => {
          setActing(o.id);
          try {
            await selectOffer(o.id);
            Alert.alert('Succès', 'Prestataire sélectionné');
            router.replace(`/mission/${missionId}`);
          } catch (e) {
            Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Sélection impossible');
          } finally {
            setActing(null);
          }
        },
      },
    ]);
  };

  const startNego = async (o: OfferItem) => {
    const amount = Number(negoAmount);
    if (!amount) {
      Alert.alert('Montant requis', 'Indiquez votre proposition.');
      return;
    }
    setActing(o.id);
    try {
      const n = await startOfferNegotiation(o.id, amount, negoMessage.trim());
      setActiveNego(n);
      setNegoOfferId(null);
      Alert.alert('Envoyé', 'Proposition de négociation envoyée');
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Négociation impossible');
    } finally {
      setActing(null);
    }
  };

  if (loading) {
    return (
      <AppLayout showBack title="Offres">
        <Loader />
      </AppLayout>
    );
  }

  return (
    <AppLayout showBack title="Offres reçues" scroll={false} contentStyle={{ flex: 1, paddingBottom: 0 }}>
      <PageHeader
        title="Offres reçues"
        subtitle="Comparez, négociez, puis choisissez votre prestataire."
      />
      {activeNego ? (
        <Panel style={styles.negoBanner}>
          <Text style={styles.negoBannerTitle}>Négociation en cours</Text>
          <Text style={styles.negoBannerText}>
            Suivez les échanges dans Négociations
            {activeNego.final_price != null ? ` · accord ${formatXOF(Number(activeNego.final_price))}` : ''}.
          </Text>
          <SoftButton label="Ouvrir les négociations" onPress={() => router.push('/negotiations')} />
        </Panel>
      ) : null}
      <FlatList
        data={offers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />
        }
        ListEmptyComponent={
          <PremiumEmpty
            icon="pricetag-outline"
            title="Aucune offre"
            text="Les propositions des prestataires apparaîtront ici."
          />
        }
        renderItem={({ item }) => {
          const name =
            item.provider?.display_name ||
            `${item.provider?.first_name || ''} ${item.provider?.last_name || ''}`.trim() ||
            'Prestataire';
          const open = item.is_open !== false && !['accepted', 'withdrawn', 'rejected'].includes(item.status);
          return (
            <Panel style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.price}>{formatXOF(Number(item.price))}</Text>
              </View>
              <Text style={styles.muted}>Budget mission : {formatXOF(Number(item.mission_budget) || 0)}</Text>
              <Text style={styles.desc}>{item.solution_description || 'Sans description'}</Text>
              <StatusPill label={item.status} tone="neutral" />
              {open ? (
                <View style={styles.actions}>
                  <GradientButton
                    label={acting === item.id ? '…' : 'Choisir'}
                    onPress={() => { if (acting !== item.id) choose(item); }}
                  />
                  <SoftButton
                    label="Négocier"
                    onPress={() => {
                      const amount = Math.round(Number(item.price) || 0);
                      setNegoOfferId(item.id);
                      setNegoAmount(String(amount));
                      setNegoMessage('');
                    }}
                  />
                </View>
              ) : null}
              {negoOfferId === item.id ? (
                <View style={styles.negoBox}>
                  <Text style={styles.negoLabel}>Votre proposition (FCFA)</Text>
                  <Input keyboardType="numeric" value={negoAmount} onChangeText={setNegoAmount} />
                  <Input placeholder="Message (optionnel)" value={negoMessage} onChangeText={setNegoMessage} />
                  <GradientButton
                    label="Envoyer"
                    onPress={() => { if (acting !== item.id) void startNego(item); }}
                  />
                </View>
              ) : null}
              {user?.id && item.provider?.id === user.id ? (
                <Text style={styles.selfNote}>Votre offre</Text>
              ) : null}
            </Panel>
          );
        }}
      />
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.md, paddingBottom: 40, gap: spacing.sm },
  card: { marginBottom: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
  name: { flex: 1, fontWeight: '800', fontSize: 16, color: colors.text },
  price: { fontWeight: '800', fontSize: 16, color: colors.primary },
  muted: { fontSize: 12, color: colors.textMuted, marginBottom: 6 },
  desc: { fontSize: 14, color: colors.text, lineHeight: 20, marginBottom: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  negoBox: { marginTop: 10, gap: 8 },
  negoLabel: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  negoBanner: { marginHorizontal: spacing.md, marginBottom: spacing.sm },
  negoBannerTitle: { fontWeight: '800', color: colors.text, marginBottom: 4 },
  negoBannerText: { fontSize: 13, color: colors.textMuted, marginBottom: 8 },
  selfNote: { marginTop: 8, fontSize: 12, color: colors.primary, fontWeight: '600' },
});
