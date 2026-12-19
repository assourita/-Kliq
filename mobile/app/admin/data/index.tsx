import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { AppLayout } from '../../../src/components/layout/AppLayout';
import { Loader } from '../../../src/components/ui';
import { Avatar, EmptyState, ListRow, Panel, ScreenIntro, SearchField, SectionHeader, StatStrip } from '../../../src/components/premium';
import { listDataModels, type AdminAppGroup } from '../../../src/api/admin';
import { spacing } from '../../../src/constants/theme';

/** Base de données : toutes les tables gérables, groupées par application (miroir de l'admin Django). */
export default function AdminDataHomeScreen() {
  const [groups, setGroups] = useState<AdminAppGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');

  useEffect(() => {
    listDataModels()
      .then(setGroups)
      .catch(() => setGroups([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return groups;
    return groups
      .map((g) => ({ ...g, models: g.models.filter((m) => `${m.name} ${m.verbose_name} ${g.name}`.toLowerCase().includes(term)) }))
      .filter((g) => g.models.length);
  }, [groups, q]);

  const total = groups.reduce((s, g) => s + g.models.length, 0);

  return (
    <AppLayout>
      <ScreenIntro eyebrow="Plateforme" title="Base de données" subtitle="Consultez et modifiez chaque table, comme dans l'administration Django." />
      <StatStrip
        items={[
          { icon: 'apps', value: groups.length, label: 'Applications' },
          { icon: 'server', value: total, label: 'Tables' },
        ]}
      />
      <SearchField value={q} onChangeText={setQ} placeholder="Chercher une table…" />
      <View style={{ height: spacing.sm }} />
      {loading ? <Loader /> : filtered.length === 0 ? (
        <Panel><EmptyState icon="server" title="Aucune table" text="Aucune table ne correspond." /></Panel>
      ) : filtered.map((g) => (
        <View key={g.app_label}>
          <SectionHeader title={`${g.name} · ${g.models.length}`} />
          <Panel style={{ paddingVertical: 2 }}>
            {g.models.map((m, i) => (
              <ListRow
                key={m.key}
                leading={<Avatar icon="grid" size={36} />}
                title={m.name}
                subtitle={`${m.app_label}.${m.model_name}`}
                meta={[m.perms.add ? 'ajout' : null, m.perms.change ? 'modification' : 'lecture seule', m.perms.delete ? 'suppression' : null].filter(Boolean).join(' · ')}
                last={i === g.models.length - 1}
                onPress={() => router.push(`/admin/data/${m.app_label}/${m.model_name}`)}
              />
            ))}
          </Panel>
        </View>
      ))}
    </AppLayout>
  );
}
