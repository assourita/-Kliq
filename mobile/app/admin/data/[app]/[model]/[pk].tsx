import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppLayout } from '../../../../../src/components/layout/AppLayout';
import { ChipGroup, Loader } from '../../../../../src/components/ui';
import { Input, PrimaryButton, SecondaryButton } from '../../../../../src/components/buttons';
import { InfoBanner, Panel, ScreenIntro, SectionHeader } from '../../../../../src/components/premium';
import { confirmAction, errorMessage, FieldTitle, KeyValue, notify, ToggleRow } from '../../../../../src/components/admin';
import {
  deleteDataObject,
  getDataHistory,
  getDataObject,
  saveDataObject,
  type AdminField,
  type AdminObjectForm,
} from '../../../../../src/api/admin';
import { colors, spacing } from '../../../../../src/constants/theme';

/** Types modifiables au téléphone ; les autres (fichiers, relations) restent en lecture. */
const EDITABLE = new Set(['string', 'text', 'email', 'url', 'integer', 'number', 'boolean', 'nullboolean', 'choice', 'date', 'time', 'datetime', 'json']);

function display(f: AdminField): string {
  if (f.value_label && typeof f.value_label === 'string') return f.value_label;
  if (f.value_label && typeof f.value_label === 'object') return Object.values(f.value_label).join(', ');
  const v = f.value;
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Oui' : 'Non';
  if (Array.isArray(v)) return v.length ? `${v.length} élément(s)` : '—';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** Fiche d'un enregistrement : lecture, modification, suppression et historique. */
export default function AdminDataObjectScreen() {
  const { app, model, pk } = useLocalSearchParams<{ app: string; model: string; pk: string }>();
  const isAdd = pk === 'add';
  const [form, setForm] = useState<AdminObjectForm | null>(null);
  const [values, setValues] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<{ time: string; user: string; action: string; message: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const f = await getDataObject(String(app), String(model), String(pk));
      setForm(f);
      const v: Record<string, any> = {};
      f.fieldsets.forEach((fs) => fs.fields.forEach((x) => {
        v[x.name] = x.type === 'json' && x.value !== null && typeof x.value === 'object' ? JSON.stringify(x.value, null, 2) : x.value;
      }));
      setValues(v);
      if (!isAdd) getDataHistory(String(app), String(model), String(pk)).then(setHistory).catch(() => setHistory([]));
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [app, model, pk, isAdd]);

  useEffect(() => {
    load();
  }, [load]);

  const canEdit = !!form && (isAdd ? form.perms.add : form.perms.change);

  const save = async () => {
    if (!form) return;
    const out: Record<string, any> = {};
    for (const fs of form.fieldsets) {
      for (const f of fs.fields) {
        if (f.readonly || f.type === 'readonly' || f.type === 'file' || f.type === 'image') continue;
        let v = values[f.name];
        if ((f.type === 'integer' || f.type === 'number') && (v === '' || v === undefined)) v = null;
        if (f.type === 'json' && typeof v === 'string') {
          try {
            v = v.trim() ? JSON.parse(v) : null;
          } catch {
            setErrors({ [f.name]: 'JSON invalide' });
            return;
          }
        }
        out[f.name] = v;
      }
    }
    setSaving(true);
    setErrors({});
    try {
      const r = await saveDataObject(String(app), String(model), isAdd ? null : String(pk), out);
      notify('Enregistré', r?.repr ? `« ${r.repr} »` : undefined);
      if (isAdd && r?.pk !== undefined) router.replace(`/admin/data/${app}/${model}/${encodeURIComponent(String(r.pk))}`);
      else load();
    } catch (e: any) {
      const fieldErrors = e?.data?.errors || e?.body?.errors;
      if (fieldErrors && typeof fieldErrors === 'object') {
        const flat: Record<string, string> = {};
        Object.entries(fieldErrors).forEach(([k, list]: [string, any]) => {
          flat[k] = Array.isArray(list) ? list.map((x: any) => x?.message || String(x)).join(' ') : String(list);
        });
        setErrors(flat);
      }
      notify('Enregistrement impossible', errorMessage(e, 'Corrigez les champs en erreur.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!form) return;
    if (!(await confirmAction('Supprimer définitivement ?', `« ${form.repr} » et les objets liés protégés par cascade seront supprimés. Action irréversible.`, 'Supprimer', true))) return;
    try {
      await deleteDataObject(String(app), String(model), String(pk));
      notify('Supprimé');
      router.back();
    } catch (e) {
      notify('Suppression impossible', errorMessage(e));
    }
  };

  const set = (name: string, v: any) => setValues((x) => ({ ...x, [name]: v }));

  const renderField = (f: AdminField) => {
    const editable = canEdit && !f.readonly && EDITABLE.has(f.type);
    if (!editable) return <KeyValue key={f.name} label={f.label} value={display({ ...f, value: values[f.name] ?? f.value })} />;
    const err = errors[f.name];
    const label = `${f.label}${f.required ? ' *' : ''}`;
    let input;
    if (f.type === 'boolean' || f.type === 'nullboolean') {
      return <ToggleRow key={f.name} label={label} hint={err || f.help_text || undefined} value={!!values[f.name]} onChange={(v) => set(f.name, v)} />;
    }
    if (f.type === 'choice' && f.choices?.length) {
      input = (
        <ChipGroup
          options={f.choices.map((c) => ({ id: String(c.value ?? ''), label: c.label }))}
          value={String(values[f.name] ?? '')}
          onChange={(v) => set(f.name, f.choices?.find((c) => String(c.value ?? '') === v)?.value ?? v)}
        />
      );
    } else {
      const numeric = f.type === 'integer' || f.type === 'number';
      input = (
        <Input
          value={values[f.name] === null || values[f.name] === undefined ? '' : String(values[f.name])}
          onChangeText={(v) => set(f.name, v)}
          keyboardType={numeric ? 'numeric' : f.type === 'email' ? 'email-address' : 'default'}
          autoCapitalize={['email', 'url', 'json'].includes(f.type) ? 'none' : 'sentences'}
          multiline={f.type === 'text' || f.type === 'json'}
          placeholder={f.type === 'datetime' ? 'AAAA-MM-JJ HH:MM' : f.type === 'date' ? 'AAAA-MM-JJ' : undefined}
          style={f.type === 'text' || f.type === 'json' ? { minHeight: 80, textAlignVertical: 'top' } : undefined}
        />
      );
    }
    return (
      <View key={f.name}>
        <FieldTitle>{label}</FieldTitle>
        {input}
        {err ? <Text style={{ color: colors.danger, fontSize: 12, marginTop: 4 }}>{err}</Text> : f.help_text ? <Text style={{ color: colors.textMuted, fontSize: 11.5, marginTop: 4 }}>{f.help_text}</Text> : null}
      </View>
    );
  };

  if (loading) return <AppLayout showBack title="Enregistrement"><Loader /></AppLayout>;
  if (!form) return <AppLayout showBack title="Enregistrement"><InfoBanner icon="alert-circle" text="Enregistrement introuvable." /></AppLayout>;

  return (
    <AppLayout showBack title={form.model.name}>
      <ScreenIntro eyebrow={form.model.name} title={isAdd ? `Ajouter : ${form.model.verbose_name}` : form.repr || String(pk)} subtitle={canEdit ? undefined : 'Lecture seule'} />

      {form.fieldsets.map((fs, i) => (
        <View key={`${fs.title}-${i}`}>
          <SectionHeader title={fs.title || 'Informations'} />
          <Panel>{fs.fields.map(renderField)}</Panel>
        </View>
      ))}

      {canEdit ? (
        <>
          <View style={{ height: spacing.md }} />
          <PrimaryButton label="Enregistrer" onPress={save} loading={saving} />
        </>
      ) : null}
      {!isAdd && form.perms.delete ? (
        <>
          <View style={{ height: spacing.sm }} />
          <SecondaryButton label="Supprimer" onPress={remove} danger />
        </>
      ) : null}

      {!isAdd ? (
        <>
          <SectionHeader title="Historique" />
          <Panel>
            {history.length === 0 ? (
              <Text style={{ color: colors.textMuted, textAlign: 'center' }}>Aucune modification enregistrée.</Text>
            ) : history.slice(0, 20).map((h, i) => (
              <KeyValue key={i} label={`${h.action} · ${h.user}`} value={new Date(h.time).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} last={i === Math.min(history.length, 20) - 1} />
            ))}
          </Panel>
        </>
      ) : null}
    </AppLayout>
  );
}
