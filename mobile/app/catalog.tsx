import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader } from '../src/components/widgets';
import { Loader } from '../src/components/ui';
import { EmptyState as PremiumEmpty, GradientButton, Panel, SoftButton, StatusPill } from '../src/components/premium';
import { Input } from '../src/components/buttons';
import { createService, listMyServices, type CatalogServiceItem } from '../src/api/catalog';
import { formatXOF } from '../src/constants/africa';
import { colors, spacing } from '../src/constants/theme';
import { ApiError } from '../src/api/client';

export default function ProviderCatalogScreen() {
  const [services, setServices] = useState<CatalogServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [pricingType, setPricingType] = useState<'fixed' | 'negotiable'>('fixed');

  const load = useCallback(async () => {
    try {
      setServices(await listMyServices());
    } catch {
      setServices([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const amount = Number(price);
    if (!title.trim() || !description.trim() || !amount) {
      Alert.alert('Champs requis', 'Titre, description et prix sont obligatoires.');
      return;
    }
    setCreating(true);
    try {
      await createService({
        title: title.trim(),
        description: description.trim(),
        pricing_type: pricingType,
        price: amount,
        currency: 'XOF',
        status: 'active',
      });
      setShowForm(false);
      setTitle('');
      setDescription('');
      setPrice('');
      Alert.alert('Publié', 'Service ajouté au catalogue');
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Création impossible');
    } finally {
      setCreating(false);
    }
  };

  return (
    <AppLayout showBack title="Mon catalogue" scroll={false} contentStyle={{ flex: 1, paddingBottom: 0 }}>
      <PageHeader title="Mon catalogue" subtitle="Services à prix fixe ou négociables" />
      <View style={styles.top}>
        <GradientButton label={showForm ? 'Fermer' : 'Nouveau service'} onPress={() => setShowForm((v) => !v)} />
      </View>
      {showForm ? (
        <Panel style={styles.form}>
          <Input placeholder="Titre" value={title} onChangeText={setTitle} />
          <Input
            placeholder="Description"
            value={description}
            onChangeText={setDescription}
            multiline
            style={{ minHeight: 80, textAlignVertical: 'top' }}
          />
          <Input placeholder="Prix (FCFA)" keyboardType="numeric" value={price} onChangeText={setPrice} />
          <View style={styles.typeRow}>
            <SoftButton
              label="Prix fixe"
              onPress={() => setPricingType('fixed')}
            />
            <SoftButton
              label="Négociable"
              onPress={() => setPricingType('negotiable')}
            />
          </View>
          <Text style={styles.typeHint}>Type actuel : {pricingType === 'fixed' ? 'fixe' : 'négociable'}</Text>
          <GradientButton
            label={creating ? 'Publication…' : 'Publier'}
            onPress={() => { if (!creating) void submit(); }}
          />
        </Panel>
      ) : null}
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
              icon="cube-outline"
              title="Aucun service"
              text="Publiez votre première offre catalogue."
            />
          }
          renderItem={({ item }) => (
            <Panel style={styles.card}>
              <View style={styles.row}>
                <StatusPill
                  label={item.pricing_type === 'negotiable' ? 'Négociable' : 'Prix fixe'}
                  tone={item.pricing_type === 'negotiable' ? 'warning' : 'success'}
                />
                <Text style={styles.price}>{formatXOF(Number(item.price))}</Text>
              </View>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.muted}>{item.status} · {item.city || '—'}</Text>
              <Text style={styles.desc} numberOfLines={3}>{item.description}</Text>
            </Panel>
          )}
        />
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  form: { marginHorizontal: spacing.md, marginBottom: spacing.sm, gap: 8 },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeHint: { fontSize: 12, color: colors.textMuted },
  list: { padding: spacing.md, paddingBottom: 40 },
  card: { marginBottom: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  price: { fontWeight: '800', fontSize: 16, color: colors.primary },
  title: { fontWeight: '800', fontSize: 16, color: colors.text, marginBottom: 4 },
  muted: { fontSize: 12, color: colors.textMuted, marginBottom: 6 },
  desc: { fontSize: 14, color: colors.text, lineHeight: 20 },
});
