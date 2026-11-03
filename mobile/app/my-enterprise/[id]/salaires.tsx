import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  getMyEnterprisePayroll,
  updateMyEnterprisePayroll,
  type ProviderEnterprisePayroll,
} from '../../../src/api/enterprise';
import { ApiError } from '../../../src/api/client';
import { PrimaryButton, SecondaryButton, Input } from '../../../src/components/buttons';
import { AppLayout } from '../../../src/components/layout/AppLayout';
import { Loader } from '../../../src/components/ui';
import {
  Avatar,
  EmptyState as PremiumEmpty,
  FilterChips,
  HeroCard,
  ListRow,
  MissionThumb,
  Panel,
  SoftButton,
  StatusPill,
  type Tone,
} from '../../../src/components/premium';
import { formatXOF } from '../../../src/constants/africa';
import { colors, spacing, STATUS_META } from '../../../src/constants/theme';
import { useAuth } from '../../../src/context/AuthContext';
import { useScreenLoad } from '../../../src/utils/useScreenLoad';

type TabKey = 'earnings' | 'payments' | 'missions';

export default function ProviderEnterprisePayrollScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { activeRole } = useAuth();
  const [data, setData] = useState<ProviderEnterprisePayroll | null>(null);
  const [tab, setTab] = useState<TabKey>('earnings');
  const [editing, setEditing] = useState(false);
  const [payPhone, setPayPhone] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (activeRole !== 'provider' || !id) return;
    const d = await getMyEnterprisePayroll(String(id));
    setData(d);
    setPayPhone(d.employee?.pay_phone || '');
  }, [activeRole, id]);

  const { loading, refreshing, refresh } = useScreenLoad(load, [load]);

  if (activeRole !== 'provider') {
    return (
      <AppLayout title="Salaires" showBack>
        <Panel>
          <PremiumEmpty icon="cash" title="Réservé aux prestataires" />
        </Panel>
      </AppLayout>
    );
  }

  const e = data?.employee;

  const savePhone = async () => {
    if (!id) return;
    setBusy(true);
    try {
      const updated = await updateMyEnterprisePayroll(String(id), { pay_phone: payPhone.trim() });
      setData(updated);
      setEditing(false);
      Alert.alert('OK', 'Numéro de paie enregistré');
    } catch (err) {
      Alert.alert('Erreur', err instanceof ApiError ? err.message : 'Mise à jour impossible');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppLayout title="Mes salaires" showBack refreshing={refreshing} onRefresh={refresh}>
      {loading || !data || !e ? (
        <Loader />
      ) : (
        <>
          <HeroCard
            icon="cash"
            label={`À recevoir · ${data.enterprise?.company_name || 'Entreprise'}`}
            amount={formatXOF(Number(e.earnings_pending))}
            caption={`${e.position || e.role} · coefficient ${e.pay_weight}`}
            stats={[
              { icon: 'checkmark-done', value: formatXOF(Number(e.earnings_paid)), label: 'Reçu' },
              { icon: 'trending-up', value: formatXOF(Number(e.earnings_total)), label: 'Cumulé' },
              { icon: 'briefcase', value: (e.solo_missions || 0) + (e.team_missions || 0), label: 'Missions' },
            ]}
          />

          <Panel>
            <View style={styles.payHead}>
              <Avatar icon="phone-portrait" size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.section}>Réception Mobile Money</Text>
                <Text style={styles.meta}>{e.pay_phone || 'Aucun numéro renseigné'}</Text>
              </View>
              {!editing ? <SoftButton label="Modifier" icon="create" onPress={() => setEditing(true)} /> : null}
            </View>
            {editing ? (
              <View style={{ marginTop: spacing.sm }}>
                <Input
                  placeholder="Numéro Mobile Money"
                  value={payPhone}
                  onChangeText={setPayPhone}
                  keyboardType="phone-pad"
                />
                <PrimaryButton label="Enregistrer" loading={busy} onPress={savePhone} />
                <SecondaryButton label="Annuler" onPress={() => setEditing(false)} />
              </View>
            ) : (
              <Text style={[styles.meta, { marginTop: 10 }]}>
                Solo {e.solo_missions} · Équipe {e.team_missions} · Chef d'équipe {e.lead_missions}
              </Text>
            )}
          </Panel>

          <FilterChips
            value={tab}
            onChange={setTab}
            options={[
              { id: 'earnings', label: `Gains · ${data.earnings?.length || 0}` },
              { id: 'payments', label: `Paiements · ${data.payments?.length || 0}` },
              { id: 'missions', label: `Missions · ${data.assignments?.length || 0}` },
            ]}
          />

          <Panel style={{ paddingVertical: 2 }}>
            {tab === 'earnings' ? (
              (data.earnings || []).length === 0 ? (
                <PremiumEmpty icon="cash" title="Aucun gain pour le moment" />
              ) : (
                data.earnings.map((row, i) => (
                  <ListRow
                    key={row.id}
                    leading={<Avatar icon={row.is_team ? 'people' : 'person'} size={40} />}
                    title={row.mission_title}
                    subtitle={`${row.is_team ? `Équipe de ${row.team_size}` : 'Solo'}${row.is_lead ? ' · chef' : ''}`}
                    pill={<StatusPill label={EARNING_STATUS[row.status]?.label || row.status} tone={EARNING_STATUS[row.status]?.tone || 'neutral'} />}
                    value={formatXOF(Number(row.amount))}
                    last={i === data.earnings.length - 1}
                    chevron={false}
                  />
                ))
              )
            ) : null}

            {tab === 'payments' ? (
              (data.payments || []).length === 0 ? (
                <PremiumEmpty icon="receipt" title="Aucun paiement reçu" />
              ) : (
                data.payments.map((row, i) => (
                  <ListRow
                    key={row.id}
                    leading={<Avatar icon="calendar" size={40} />}
                    title={`${shortDate(row.period_start)} → ${shortDate(row.period_end)}`}
                    subtitle={`${row.missions_count} mission(s)`}
                    meta={row.paid_at ? `Payé le ${new Date(row.paid_at).toLocaleDateString('fr-FR')}` : 'Non payé'}
                    pill={<StatusPill label={EARNING_STATUS[row.status]?.label || row.status} tone={EARNING_STATUS[row.status]?.tone || 'neutral'} />}
                    value={formatXOF(Number(row.net_amount))}
                    last={i === data.payments.length - 1}
                    chevron={false}
                  />
                ))
              )
            ) : null}

            {tab === 'missions' ? (
              (data.assignments || []).length === 0 ? (
                <PremiumEmpty icon="briefcase" title="Aucune mission" />
              ) : (
                data.assignments.map((row, i) => {
                  const meta = STATUS_META[row.mission_status] || { label: row.mission_status, bg: colors.surfaceAlt, fg: colors.textMuted };
                  return (
                    <ListRow
                      key={row.id}
                      leading={<MissionThumb title={row.mission_title} size={40} />}
                      title={row.mission_title}
                      subtitle={row.is_lead ? "Chef d'équipe" : null}
                      pill={(
                        <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                          <Text style={[styles.badgeText, { color: meta.fg }]}>{meta.label}</Text>
                        </View>
                      )}
                      last={i === data.assignments.length - 1}
                      chevron={false}
                    />
                  );
                })
              )
            ) : null}
          </Panel>
        </>
      )}
    </AppLayout>
  );
}

function shortDate(d?: string) {
  if (!d) return '—';
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? d : date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

const EARNING_STATUS: Record<string, { label: string; tone: Tone }> = {
  accrued: { label: 'Acquis', tone: 'violet' },
  included: { label: 'En période', tone: 'info' },
  pending: { label: 'En attente', tone: 'warning' },
  approved: { label: 'Approuvé', tone: 'info' },
  paid: { label: 'Payé', tone: 'success' },
  cancelled: { label: 'Annulé', tone: 'neutral' },
};

const styles = StyleSheet.create({
  payHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  section: { fontWeight: '800', fontSize: 14, color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
});
