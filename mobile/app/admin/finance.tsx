import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { Loader } from '../../src/components/ui';
import { Input } from '../../src/components/buttons';
import { EmptyState, FilterChips, ListRow, Panel, ScreenIntro, SectionHeader, SoftButton, StatusPill, type Tone } from '../../src/components/premium';
import { ActionRow, confirmAction, errorMessage, notify, shortDate } from '../../src/components/admin';
import { listGuarantees, listLedger, resolveGuaranteeContest, type Guarantee, type LedgerEntry } from '../../src/api/admin';
import { formatXOF } from '../../src/constants/africa';
import { colors, spacing } from '../../src/constants/theme';

type Contest = '' | 'open' | 'upheld' | 'rejected';
type Status = '' | 'held' | 'disputed' | 'forfeited' | 'released' | 'pending_deposit';

const STATUS_LABEL: Record<string, string> = {
  held: 'Bloquée',
  disputed: 'Contestée',
  forfeited: 'Saisie',
  released: 'Libérée',
  pending_deposit: 'Dépôt attendu',
};
const STATUS_TONE: Record<string, Tone> = { held: 'info', disputed: 'warning', forfeited: 'danger', released: 'success', pending_deposit: 'neutral' };
const CONTEST_LABEL: Record<string, string> = { open: 'Contestation ouverte', upheld: 'Contestation acceptée', rejected: 'Contestation rejetée' };

/** Cautions conditionnelles et registre comptable (page « Cautions & ledger » du web). */
export default function AdminFinanceScreen() {
  const [contest, setContest] = useState<Contest>('');
  const [status, setStatus] = useState<Status>('');
  const [items, setItems] = useState<Guarantee[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [resolution, setResolution] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const [g, l] = await Promise.allSettled([listGuarantees({ contest_status: contest, status }), listLedger()]);
    setItems(g.status === 'fulfilled' ? g.value : []);
    setLedger(l.status === 'fulfilled' ? l.value : []);
    setLoading(false);
  }, [contest, status]);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (g: Guarantee, uphold: boolean) => {
    const text = (resolution[g.id] || '').trim();
    if (!text) {
      notify('Motif obligatoire', 'Expliquez la décision avant de trancher.');
      return;
    }
    if (!(await confirmAction(uphold ? 'Accepter la contestation ?' : 'Rejeter la contestation ?', `Caution de ${formatXOF(g.amount)}.`))) return;
    try {
      await resolveGuaranteeContest(g.id, uphold, text);
      notify('Contestation traitée');
      load();
    } catch (e) {
      notify('Erreur', errorMessage(e));
    }
  };

  return (
    <AppLayout>
      <ScreenIntro eyebrow="Finance" title="Cautions & registre" subtitle="Cautions conditionnelles des accords, contestations et écritures comptables." />
      <FilterChips<Contest>
        value={contest}
        onChange={setContest}
        options={[
          { id: '', label: 'Toutes contestations' },
          { id: 'open', label: 'Ouvertes' },
          { id: 'upheld', label: 'Acceptées' },
          { id: 'rejected', label: 'Rejetées' },
        ]}
      />
      <FilterChips<Status>
        value={status}
        onChange={setStatus}
        options={[{ id: '', label: 'Tous statuts' }, ...(Object.keys(STATUS_LABEL) as Status[]).map((s) => ({ id: s, label: STATUS_LABEL[s] }))]}
      />

      {loading ? <Loader /> : (
        <>
          <SectionHeader title={`Cautions · ${items.length}`} />
          {items.length === 0 ? (
            <Panel><EmptyState icon="shield-checkmark" title="Aucune caution" text="Aucune caution ne correspond à ces filtres." /></Panel>
          ) : items.map((g) => (
            <Panel key={g.id} style={{ marginBottom: spacing.sm }}>
              <ListRow
                title={formatXOF(g.amount)}
                subtitle={g.reason || `Mission ${String(g.mission).slice(0, 8)}`}
                meta={g.contest_status ? CONTEST_LABEL[g.contest_status] || g.contest_status : null}
                pill={<StatusPill label={STATUS_LABEL[g.status] || g.status} tone={STATUS_TONE[g.status] || 'neutral'} />}
                last
              />
              {g.contest_reason ? <Text style={{ color: colors.textMuted, marginTop: 4 }}>Motif : {g.contest_reason}</Text> : null}
              {g.contest_status === 'open' ? (
                <View style={{ marginTop: spacing.sm }}>
                  <Input placeholder="Motif de la décision" value={resolution[g.id] || ''} onChangeText={(v) => setResolution((r) => ({ ...r, [g.id]: v }))} />
                  <ActionRow>
                    <SoftButton label="Accepter" icon="checkmark" onPress={() => decide(g, true)} />
                    <SoftButton label="Rejeter" icon="close" danger onPress={() => decide(g, false)} />
                  </ActionRow>
                </View>
              ) : null}
            </Panel>
          ))}

          <SectionHeader title="Registre (30 dernières écritures)" />
          <Panel style={{ paddingVertical: 2 }}>
            {ledger.length === 0 ? (
              <EmptyState icon="receipt" title="Registre vide" text="Aucune écriture comptable pour le moment." />
            ) : ledger.map((e, i) => (
              <ListRow
                key={e.id}
                title={e.label || e.entry_type}
                subtitle={`${e.entry_type} · ${shortDate(e.created_at)}`}
                value={`${e.direction === 'debit' ? '−' : '+'}${formatXOF(e.amount)}`}
                last={i === ledger.length - 1}
              />
            ))}
          </Panel>
        </>
      )}
    </AppLayout>
  );
}
