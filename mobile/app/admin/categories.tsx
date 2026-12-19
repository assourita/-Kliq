import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { Loader } from '../../src/components/ui';
import { Input, PrimaryButton } from '../../src/components/buttons';
import { Avatar, EmptyState, ListRow, Panel, ScreenIntro, SectionHeader, SoftButton, StatStrip, StatusPill } from '../../src/components/premium';
import { ActionRow, errorMessage, FieldTitle, notify, ToggleRow } from '../../src/components/admin';
import { createCategory, listAllCategories, updateCategory, type AdminCategory, type CategoryPayload } from '../../src/api/admin';
import { colors, spacing } from '../../src/constants/theme';

const EMPTY: CategoryPayload = { name: '', icon: '', description: '', order: 0, is_active: true };

/** Catégories de missions : création, modification, activation. */
export default function AdminCategoriesScreen() {
  const [items, setItems] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<AdminCategory | 'new' | null>(null);
  const [form, setForm] = useState<CategoryPayload>(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await listAllCategories();
      setItems(list.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const open = (c: AdminCategory | 'new') => {
    setEditing(c);
    setForm(c === 'new' ? EMPTY : { name: c.name, icon: c.icon || '', description: c.description || '', order: c.order, is_active: c.is_active });
  };

  const save = async () => {
    if (!form.name.trim()) {
      notify('Nom obligatoire');
      return;
    }
    setSaving(true);
    try {
      if (editing === 'new') await createCategory({ ...form, name: form.name.trim() });
      else if (editing) await updateCategory(editing.slug, { ...form, name: form.name.trim() });
      setEditing(null);
      notify('Catégorie enregistrée');
      load();
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (c: AdminCategory) => {
    try {
      await updateCategory(c.slug, { is_active: !c.is_active });
      setItems((list) => list.map((x) => (x.id === c.id ? { ...x, is_active: !c.is_active } : x)));
    } catch (e) {
      notify('Erreur', errorMessage(e));
    }
  };

  const active = items.filter((c) => c.is_active).length;
  const missions = items.reduce((s, c) => s + (c.mission_count || 0), 0);

  return (
    <AppLayout>
      <ScreenIntro
        eyebrow="Plateforme"
        title="Catégories"
        subtitle="Les catégories servent aux missions et aux compétences des prestataires."
        action={<SoftButton label="Nouvelle" icon="add" onPress={() => open('new')} />}
      />
      <StatStrip
        items={[
          { icon: 'pricetags', value: items.length, label: 'Catégories' },
          { icon: 'eye', value: active, label: 'Actives' },
          { icon: 'briefcase', value: missions, label: 'Missions' },
        ]}
      />

      {editing ? (
        <Panel style={{ marginBottom: spacing.md }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
            {editing === 'new' ? 'Nouvelle catégorie' : `Modifier « ${editing.name} »`}
          </Text>
          <FieldTitle>Nom *</FieldTitle>
          <Input value={form.name} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} />
          <FieldTitle>Icône (emoji ou nom)</FieldTitle>
          <Input value={form.icon} onChangeText={(v) => setForm((f) => ({ ...f, icon: v }))} placeholder="🧹" />
          <FieldTitle>Description</FieldTitle>
          <Input value={form.description} onChangeText={(v) => setForm((f) => ({ ...f, description: v }))} multiline style={{ minHeight: 64, textAlignVertical: 'top' }} />
          <FieldTitle>Ordre d'affichage</FieldTitle>
          <Input value={String(form.order)} keyboardType="numeric" onChangeText={(v) => setForm((f) => ({ ...f, order: Number(v.replace(/[^0-9]/g, '')) || 0 }))} />
          <ToggleRow label="Visible pour les utilisateurs" value={form.is_active} onChange={(v) => setForm((f) => ({ ...f, is_active: v }))} last />
          <View style={{ height: spacing.sm }} />
          <PrimaryButton label="Enregistrer" onPress={save} loading={saving} />
          <ActionRow><SoftButton label="Annuler" icon="close" onPress={() => setEditing(null)} /></ActionRow>
        </Panel>
      ) : null}

      <SectionHeader title="Toutes les catégories" />
      {loading ? <Loader /> : items.length === 0 ? (
        <Panel><EmptyState icon="pricetags" title="Aucune catégorie" text="Créez la première catégorie." /></Panel>
      ) : (
        <Panel style={{ paddingVertical: 2 }}>
          {items.map((c, i) => (
            <View key={c.id}>
              <ListRow
                leading={c.icon && c.icon.length <= 3 ? (
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#EEF3FF', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 20 }}>{c.icon}</Text>
                  </View>
                ) : <Avatar icon="pricetag" size={40} />}
                title={c.name}
                subtitle={c.description || c.slug}
                meta={`${c.mission_count} mission(s) · ordre ${c.order}`}
                pill={<StatusPill label={c.is_active ? 'Active' : 'Masquée'} tone={c.is_active ? 'success' : 'neutral'} />}
                onPress={() => open(c)}
                last={i === items.length - 1}
              />
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: -6, marginBottom: 8 }}>
                <SoftButton label={c.is_active ? 'Masquer' : 'Activer'} icon={c.is_active ? 'eye-off' : 'eye'} onPress={() => toggle(c)} />
              </View>
            </View>
          ))}
        </Panel>
      )}
    </AppLayout>
  );
}
