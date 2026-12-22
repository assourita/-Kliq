import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AppLayout } from '../src/components/layout/AppLayout';
import { Loader } from '../src/components/ui';
import { EmptyState as PremiumEmpty, GradientButton, Panel, ScreenIntro, SoftButton, StatusPill } from '../src/components/premium';
import { Input } from '../src/components/buttons';
import { listPublicServices, orderService, type CatalogServiceItem } from '../src/api/catalog';
import { useDirectPayment } from '../src/api/paymentMode';
import { startCatalogNegotiation } from '../src/api/offers';
import { formatXOF } from '../src/constants/africa';
import { colors, spacing } from '../src/constants/theme';
import { ApiError } from '../src/api/client';

export default function ExploreScreen() {
  const [services, setServices] = useState<CatalogServiceItem[]>([]);
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acting, setActing] = useState<string | null>(null);
  const [negoAmount, setNegoAmount] = useState('');
  const [negoId, setNegoId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setServices(await listPublicServices({ q: q.trim() || undefined, city: city.trim() || undefined }));
    } catch {
      setServices([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [q, city]);

  useEffect(() => {
    void load();
  }, []);

  const direct = useDirectPayment();

  const order = async (s: CatalogServiceItem) => {
    setActing(s.id);
    try {
      const res = await orderService(s.id, { city: city.trim() || s.city });
      const missionId = res.mission_id || res.id;
      Alert.alert(
        'Commande créée',
        direct
          ? 'Rien n\'est débité maintenant : vous paierez le prestataire directement à la fin du travail.'
          : 'Mission générée depuis le catalogue.',
      );
      if (missionId) router.push(`/mission/${missionId}`);
      else router.push('/(tabs)/missions');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Commande impossible');
    } finally {
      setActing(null);
    }
  };

  const negotiate = async (s: CatalogServiceItem) => {
    const amount = Number(negoAmount) || Number(s.price);
    if (!amount) {
      Alert.alert('Montant requis', 'Indiquez un prix.');
      return;
    }
    setActing(s.id);
    try {
      await startCatalogNegotiation(s.id, amount);
      Alert.alert('Envoyé', 'Négociation démarrée');
      router.push('/negotiations');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Négociation impossible');
    } finally {
      setActing(null);
      setNegoId(null);
    }
  };

  return (
    <AppLayout showBack title="Catalogue" scroll={false} contentStyle={{ flex: 1, paddingBottom: 0 }}>
      <ScreenIntro eyebrow="Marketplace" title="Catalogue de services" subtitle="Commandez à prix fixe ou négociez" />
      <View style={styles.filters}>
        <Input placeholder="Recherche" value={q} onChangeText={setQ} />
        <Input placeholder="Ville" value={city} onChangeText={setCity} />
        <SoftButton label="Filtrer" onPress={() => { setLoading(true); void load(); }} />
      </View>
      {loading ? (
        <Loader />
      ) : (
        <FlatList
          data={services}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />
          }
          ListEmptyComponent={
            <PremiumEmpty
              icon="storefront-outline"
              title="Aucun service"
              text="Affinez votre recherche ou créez une mission."
            />
          }
          renderItem={({ item }) => {
            const provider =
              item.provider?.display_name ||
              `${item.provider?.first_name || ''} ${item.provider?.last_name || ''}`.trim();
            return (
              <Panel style={styles.card}>
                <View style={styles.row}>
                  <StatusPill
                    label={item.pricing_type === 'negotiable' ? 'Négociable' : 'Prix fixe'}
                    tone={item.pricing_type === 'negotiable' ? 'warning' : 'success'}
                  />
                  <Text style={styles.price}>{formatXOF(Number(item.price))}</Text>
                </View>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.muted}>
                  {provider || 'Prestataire'} · {item.city || '—'} · {item.category_name || 'Service'}
                </Text>
                <Text style={styles.desc} numberOfLines={3}>{item.description}</Text>
                <View style={styles.actions}>
                  {item.pricing_type === 'fixed' ? (
                    <GradientButton
                      label={acting === item.id ? '…' : 'Commander'}
                      onPress={() => { if (acting !== item.id) void order(item); }}
                    />
                  ) : (
                    <SoftButton
                      label="Négocier le prix"
                      onPress={() => {
                        setNegoId(item.id);
                        setNegoAmount(String(Math.round(Number(item.price) || 0)));
                      }}
                    />
                  )}
                </View>
                {negoId === item.id ? (
                  <View style={styles.nego}>
                    <Input keyboardType="numeric" value={negoAmount} onChangeText={setNegoAmount} />
                    <GradientButton
                      label="Envoyer"
                      onPress={() => { if (acting !== item.id) void negotiate(item); }}
                    />
                  </View>
                ) : null}
              </Panel>
            );
          }}
        />
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  filters: { paddingHorizontal: spacing.md, gap: 8, marginBottom: spacing.sm },
  list: { padding: spacing.md, paddingBottom: 40 },
  card: { marginBottom: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  price: { fontWeight: '800', fontSize: 16, color: colors.primary },
  title: { fontWeight: '800', fontSize: 16, color: colors.text, marginBottom: 4 },
  muted: { fontSize: 12, color: colors.textMuted, marginBottom: 6 },
  desc: { fontSize: 14, color: colors.text, lineHeight: 20, marginBottom: 10 },
  actions: { flexDirection: 'row', gap: 8 },
  nego: { marginTop: 10, gap: 8 },
});
