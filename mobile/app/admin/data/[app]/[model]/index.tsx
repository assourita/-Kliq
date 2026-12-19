import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppLayout } from '../../../../../src/components/layout/AppLayout';
import { ChipGroup, Loader } from '../../../../../src/components/ui';
import { EmptyState, ListRow, Panel, ScreenIntro, SearchField, SectionHeader, SoftButton } from '../../../../../src/components/premium';
import { ActionRow, confirmAction, errorMessage, FieldTitle, notify } from '../../../../../src/components/admin';
import { listDataRows, runDataAction, type AdminChangeList } from '../../../../../src/api/admin';
import { colors, spacing } from '../../../../../src/constants/theme';

const cell = (v: unknown) => (v === true ? 'Oui' : v === false ? 'Non' : v === null || v === undefined || v === '' ? '—' : String(v));

/** Liste d'une table : recherche, filtres, pages, actions groupées. */
export default function AdminDataListScreen() {
  const { app, model } = useLocalSearchParams<{ app: string; model: string }>();
  const [data, setData] = useState<AdminChangeList | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [filterParams, setFilterParams] = useState<Record<string, string>>({});
  const [filterKey, setFilterKey] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<(string | number)[]>([]);
  const [action, setAction] = useState('');
  const [selectMode, setSelectMode] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await listDataRows(String(app), String(model), { q: query, p: String(page), ...filterParams }));
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [app, model, query, page, filterParams]);

  useEffect(() => {
    load();
  }, [load]);

  // Recherche différée pour ne pas recharger à chaque lettre.
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); setQuery(q.trim()); }, 400);
    return () => clearTimeout(t);
  }, [q]);

  const applyFilter = (title: string, label: string) => {
    const f = data?.filters.find((x) => x.title === title);
    const choice = f?.choices.find((c) => c.label === label);
    if (!f || !choice) return;
    const next = { ...filterParams };
    // Retire les paramètres des autres choix de ce filtre puis applique celui-ci.
    f.choices.forEach((c) => Object.keys(c.params).forEach((k) => delete next[k]));
    Object.assign(next, choice.params);
    setFilterKey((k) => ({ ...k, [title]: label }));
    setFilterParams(next);
    setPage(1);
  };

  const runAction = async () => {
    const a = data?.actions?.find((x) => x.name === action);
    if (!a || selected.length === 0) return;
    if (!(await confirmAction(a.description, `${selected.length} élément(s) sélectionné(s).`, 'Exécuter', a.name.includes('delete')))) return;
    try {
      const r = await runDataAction(String(app), String(model), a.name, selected);
      notify(r.detail || 'Action effectuée');
      setSelected([]);
      load();
    } catch (e) {
      notify('Erreur', errorMessage(e));
    }
  };

  const toggle = (pk: string | number) => setSelected((s) => (s.includes(pk) ? s.filter((x) => x !== pk) : [...s, pk]));

  return (
    <AppLayout showBack title={data?.model.name || 'Table'}>
      <ScreenIntro
        eyebrow={data?.model.app_name || String(app)}
        title={data?.model.name || String(model)}
        subtitle={data ? `${data.count} enregistrement(s)${data.count !== data.full_count ? ` sur ${data.full_count}` : ''}` : undefined}
        action={data?.perms.add ? <SoftButton label="Ajouter" icon="add" onPress={() => router.push(`/admin/data/${app}/${model}/add`)} /> : undefined}
      />

      {data?.search_enabled ? <SearchField value={q} onChangeText={setQ} placeholder="Rechercher…" /> : null}

      {(data?.filters || []).map((f) => (
        <View key={f.title}>
          <FieldTitle>{f.title}</FieldTitle>
          <ChipGroup
            options={f.choices.slice(0, 8).map((c) => ({ id: c.label, label: c.label }))}
            value={filterKey[f.title] || f.choices.find((c) => c.selected)?.label || ''}
            onChange={(v) => applyFilter(f.title, v)}
          />
        </View>
      ))}

      {data?.actions?.length ? (
        <Panel style={{ marginTop: spacing.sm }}>
          <Text style={{ fontWeight: '700', color: colors.text }}>Actions groupées · {selected.length} sélectionné(s)</Text>
          <ChipGroup options={data.actions.map((a) => ({ id: a.name, label: a.description }))} value={action} onChange={setAction} />
          <ActionRow>
            <SoftButton label="Exécuter" icon="flash" onPress={runAction} disabled={!action || selected.length === 0} />
            <SoftButton
              label={selectMode ? 'Terminer la sélection' : 'Sélectionner des lignes'}
              icon={selectMode ? 'checkmark-done' : 'checkbox-outline'}
              onPress={() => { if (selectMode) setSelected([]); setSelectMode((m) => !m); }}
            />
          </ActionRow>
        </Panel>
      ) : null}

      <SectionHeader title="Enregistrements" />
      {loading ? <Loader /> : !data || data.rows.length === 0 ? (
        <Panel><EmptyState icon="server" title="Aucun enregistrement" text="Cette table est vide ou rien ne correspond." /></Panel>
      ) : (
        <Panel style={{ paddingVertical: 2 }}>
          {data.rows.map((r, i) => {
            const isSel = selected.includes(r.pk);
            const details = data.columns
              .map((c, idx) => ({ c, v: r.cells[idx] }))
              .slice(1)
              .filter(({ v }) => v !== undefined)
              .slice(0, 3)
              .map(({ c, v }) => `${c.label} : ${cell(v)}`)
              .join(' · ');
            return (
              <View key={String(r.pk)} style={isSel ? { backgroundColor: '#EEF3FF', borderRadius: 12 } : undefined}>
                <ListRow
                  title={`${isSel ? '✓ ' : ''}${r.repr || cell(r.cells[0])}`}
                  subtitle={details || null}
                  last={i === data.rows.length - 1}
                  onPress={() => (selectMode ? toggle(r.pk) : router.push(`/admin/data/${app}/${model}/${encodeURIComponent(String(r.pk))}`))}
                />
              </View>
            );
          })}
        </Panel>
      )}

      {data && data.num_pages > 1 ? (
        <ActionRow>
          <SoftButton label="Précédente" icon="chevron-back" disabled={page <= 1} onPress={() => setPage((p) => p - 1)} />
          <Text style={{ alignSelf: 'center', color: colors.textMuted, fontWeight: '700' }}>Page {data.page} / {data.num_pages}</Text>
          <SoftButton label="Suivante" icon="chevron-forward" disabled={page >= data.num_pages} onPress={() => setPage((p) => p + 1)} />
        </ActionRow>
      ) : null}
    </AppLayout>
  );
}
