import { useCallback, useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppLayout } from '../../../src/components/layout/AppLayout';
import { Loader } from '../../../src/components/ui';
import { PrimaryButton, SecondaryButton } from '../../../src/components/buttons';
import {
  Avatar,
  InfoBanner,
  ListRow,
  Panel,
  SectionHeader,
  SoftButton,
  StatStrip,
  StatusPill,
} from '../../../src/components/premium';
import { confirmAction, errorMessage, KeyValue, notify, shortDate } from '../../../src/components/admin';
import { getEnterprise, MISSION_STATUS_LABELS, verifyEnterprise, type AdminEnterpriseDetail } from '../../../src/api/admin';
import { formatXOF } from '../../../src/constants/africa';
import { colors, spacing } from '../../../src/constants/theme';

export default function AdminEnterpriseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<AdminEnterpriseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await getEnterprise(String(id)));
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <AppLayout showBack title="Entreprise"><Loader /></AppLayout>;
  if (!data) return <AppLayout showBack title="Entreprise"><InfoBanner icon="alert-circle" text="Entreprise introuvable." /></AppLayout>;

  const p = data.profile;

  const toggleVerify = async () => {
    const next = !p.is_verified;
    if (!(await confirmAction(next ? 'Vérifier cette entreprise ?' : 'Retirer la vérification ?', p.company_name, next ? 'Vérifier' : 'Retirer', !next))) return;
    setBusy(true);
    try {
      await verifyEnterprise(p.id, next);
      await load();
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppLayout showBack title="Entreprise">
      <Panel style={{ alignItems: 'center', paddingVertical: spacing.lg }}>
        <Avatar name={p.company_name} size={68} />
        <Text style={{ fontSize: 19, fontWeight: '800', color: colors.text, marginTop: 10 }}>{p.company_name}</Text>
        <Text style={{ color: colors.textMuted, marginTop: 2 }}>{p.company_email}</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
          <StatusPill label={p.is_verified ? 'Vérifiée' : 'À vérifier'} tone={p.is_verified ? 'success' : 'warning'} />
          <StatusPill label={p.is_active ? 'Active' : 'Inactive'} tone={p.is_active ? 'info' : 'danger'} />
        </View>
      </Panel>

      <StatStrip
        items={[
          { icon: 'people', value: data.stats.employees_active ?? p.total_employees, label: 'Actifs' },
          { icon: 'git-network', value: data.stats.teams ?? 0, label: 'Équipes' },
          { icon: 'briefcase', value: data.stats.missions_posted ?? p.total_missions_posted, label: 'Missions' },
          { icon: 'checkmark-done', value: data.stats.missions_completed ?? 0, label: 'Terminées' },
        ]}
      />

      <Panel>
        {p.is_verified ? (
          <SecondaryButton label="Retirer la vérification" onPress={toggleVerify} danger />
        ) : (
          <PrimaryButton label="Vérifier l'entreprise" onPress={toggleVerify} loading={busy} />
        )}
      </Panel>

      <SectionHeader title="Informations légales" />
      <Panel>
        <KeyValue label="RCCM" value={p.rccm} />
        <KeyValue label="IFU" value={p.ifu} />
        <KeyValue label="Téléphone" value={p.company_phone} />
        <KeyValue label="Adresse" value={[p.address, p.city].filter(Boolean).join(', ')} />
        <KeyValue label="Site web" value={p.website} />
        <KeyValue label="Inscrite le" value={shortDate(p.created_at)} />
        <KeyValue label="Vérifiée le" value={shortDate(p.verified_at)} last />
        {p.trade_register_url ? (
          <View style={{ marginTop: spacing.sm }}>
            <SoftButton label="Voir le registre de commerce" icon="document-text" onPress={() => Linking.openURL(String(p.trade_register_url))} />
          </View>
        ) : null}
      </Panel>

      <SectionHeader title="Finances" />
      <Panel>
        <KeyValue label="Caution disponible" value={formatXOF(p.deposit_balance)} />
        <KeyValue label="Caution bloquée" value={formatXOF(p.deposit_locked)} />
        <KeyValue label="Total dépensé" value={formatXOF(p.total_spent)} />
        <KeyValue label="Réputation" value={`${Math.round(p.reputation_score)}/100`} last />
      </Panel>

      {p.owner ? (
        <>
          <SectionHeader title="Responsable du compte" />
          <Panel style={{ paddingVertical: 2 }}>
            <ListRow
              leading={<Avatar name={`${p.owner.first_name} ${p.owner.last_name}`} size={40} />}
              title={`${p.owner.first_name} ${p.owner.last_name}`}
              subtitle={p.owner.email}
              meta={p.owner.phone_number}
              last
              onPress={() => router.push(`/admin/users/${p.owner?.id}`)}
            />
          </Panel>
        </>
      ) : null}

      <SectionHeader title={`Collaborateurs · ${data.employees.length}`} />
      <Panel style={{ paddingVertical: 2 }}>
        {data.employees.length === 0 ? (
          <Text style={{ color: colors.textMuted, paddingVertical: spacing.md, textAlign: 'center' }}>Aucun collaborateur.</Text>
        ) : (
          data.employees.slice(0, 30).map((e, i, arr) => (
            <ListRow
              key={e.id}
              leading={<Avatar name={`${e.first_name} ${e.last_name}`} size={36} />}
              title={`${e.first_name} ${e.last_name}`}
              subtitle={`${e.position || e.role}${e.phone ? ` · ${e.phone}` : ''}`}
              pill={<StatusPill label={e.is_active ? 'Actif' : 'Inactif'} tone={e.is_active ? 'success' : 'neutral'} />}
              last={i === arr.length - 1}
            />
          ))
        )}
      </Panel>

      <SectionHeader title={`Missions publiées · ${data.missions_posted.length}`} />
      <Panel style={{ paddingVertical: 2 }}>
        {data.missions_posted.length === 0 ? (
          <Text style={{ color: colors.textMuted, paddingVertical: spacing.md, textAlign: 'center' }}>Aucune mission publiée.</Text>
        ) : (
          data.missions_posted.slice(0, 30).map((m, i, arr) => (
            <ListRow
              key={m.id}
              title={m.title}
              subtitle={`${m.category || ''}${m.provider ? ` · ${m.provider}` : ''}`}
              pill={<StatusPill label={MISSION_STATUS_LABELS[m.status] || m.status} tone="info" />}
              value={formatXOF(m.budget)}
              last={i === arr.length - 1}
              onPress={() => router.push(`/admin/missions/${m.id}`)}
            />
          ))
        )}
      </Panel>
    </AppLayout>
  );
}
