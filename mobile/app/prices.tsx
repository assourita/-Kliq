import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getPriceGuide, type PriceGuideEntry } from '../src/api/kliq';
import { AppLayout } from '../src/components/layout/AppLayout';
import { EmptyState, InfoBanner, SearchField } from '../src/components/premium';
import { Loader } from '../src/components/ui';
import { formatXOF } from '../src/constants/africa';
import { useScreenLoad } from '../src/utils/useScreenLoad';
import { colors, shadowSoft } from '../src/constants/theme';

/**
 * Tarifs indicatifs : prix bas / habituel / haut observés sur Kliq par catégorie.
 * En paiement direct, ils aident client et prestataire à s'accorder avant la mission.
 */
export default function PricesScreen() {
  const [rows, setRows] = useState<PriceGuideEntry[]>([]);
  const [query, setQuery] = useState('');
  const { loading, refreshing, refresh } = useScreenLoad(async () => {
    const data = await getPriceGuide();
    setRows(data.categories);
  }, []);

  const q = query.trim().toLowerCase();
  const { known, unknown } = useMemo(() => {
    const list = q ? rows.filter((r) => r.name.toLowerCase().includes(q)) : rows;
    return {
      known: list.filter((r) => r.median != null).sort((a, b) => b.sample_size - a.sample_size),
      unknown: list.filter((r) => r.median == null),
    };
  }, [rows, q]);

  return (
    <AppLayout title="Tarifs indicatifs" showBack refreshing={refreshing} onRefresh={refresh}>
      <InfoBanner
        icon="pricetags-outline"
        title="Un prix juste, pour tout le monde"
        text="Ces prix viennent des missions réalisées sur Kliq. Ce sont des repères : le prix final se fixe entre vous avant de commencer."
      />
      <View style={{ height: 12 }} />
      <SearchField value={query} onChangeText={setQuery} placeholder="Plomberie, ménage, coiffure…" />

      {loading ? (
        <Loader />
      ) : known.length === 0 && unknown.length === 0 ? (
        <EmptyState icon="search" title="Aucune catégorie trouvée" />
      ) : (
        <View style={styles.list}>
          {known.map((r) => {
            const span = Math.max(1, (r.high ?? 0) - (r.low ?? 0));
            const pos = Math.min(1, Math.max(0, ((r.median ?? 0) - (r.low ?? 0)) / span));
            return (
              <View key={r.category_id} style={[styles.card, shadowSoft]}>
                <View style={styles.head}>
                  <Text style={styles.name}>{r.name}</Text>
                  <Text style={styles.count}>
                    {r.sample_size} mission{r.sample_size > 1 ? 's' : ''}
                  </Text>
                </View>
                <Text style={styles.median}>{formatXOF(r.median ?? 0)}</Text>
                <Text style={styles.medianLabel}>prix habituel</Text>
                <View style={styles.track}>
                  <View style={[styles.dot, { left: `${pos * 100}%` }]} />
                </View>
                <View style={styles.head}>
                  <Text style={styles.edge}>{formatXOF(r.low ?? 0)}</Text>
                  <Text style={styles.edge}>{formatXOF(r.high ?? 0)}</Text>
                </View>
              </View>
            );
          })}

          {unknown.length > 0 ? (
            <View style={[styles.card, shadowSoft]}>
              <View style={styles.unknownHead}>
                <Ionicons name="time-outline" size={18} color="#5B6785" />
                <Text style={styles.unknownTitle}>Pas encore assez de missions</Text>
              </View>
              <Text style={styles.unknownText}>{unknown.map((r) => r.name).join(' · ')}</Text>
            </View>
          ) : null}
        </View>
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12, marginTop: 14 },
  card: { backgroundColor: colors.surface, borderRadius: 20, padding: 16 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 15, fontWeight: '800', color: colors.text, flex: 1 },
  count: { fontSize: 12, color: '#5B6785' },
  median: { fontSize: 24, fontWeight: '800', color: colors.text, marginTop: 8, letterSpacing: -0.5 },
  medianLabel: { fontSize: 12, color: '#5B6785', marginBottom: 12 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.primaryLight, marginBottom: 6 },
  dot: {
    position: 'absolute',
    top: -4,
    width: 16,
    height: 16,
    marginLeft: -8,
    borderRadius: 8,
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: '#fff',
  },
  edge: { fontSize: 12, color: '#5B6785', fontWeight: '600' },
  unknownHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  unknownTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  unknownText: { fontSize: 13, color: '#5B6785', lineHeight: 19 },
});
