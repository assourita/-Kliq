import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  createAssignment,
  getAssignments,
  getEmployees,
  getTeams,
  type EmployeeAssignment,
  type EnterpriseEmployee,
  type EnterpriseTeam,
} from '../src/api/enterprise';
import { getMyMissions } from '../src/api/missions';
import { PrimaryButton, SecondaryButton } from '../src/components/buttons';
import { Loader } from '../src/components/ui';
import { AppLayout } from '../src/components/layout/AppLayout';
import {
  EmptyState as PremiumEmpty,
  FilterChips,
  GradientButton,
  Panel,
  ScreenIntro,
} from '../src/components/premium';
import { colors, spacing } from '../src/constants/theme';
import { useEnterpriseGuard } from '../src/hooks/useEnterpriseGuard';
import { assignmentStatusLabel } from '../src/utils/enterprise';
import { ApiError } from '../src/api/client';
import type { Mission } from '../src/types';

export default function AssignmentsScreen() {
  const { redirect: guardRedirect } = useEnterpriseGuard();
  const [assignments, setAssignments] = useState<EmployeeAssignment[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [employees, setEmployees] = useState<EnterpriseEmployee[]>([]);
  const [teams, setTeams] = useState<EnterpriseTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [mode, setMode] = useState<'employee' | 'team'>('employee');
  const [missionId, setMissionId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [leadId, setLeadId] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [a, m, e, t] = await Promise.all([
        getAssignments(),
        getMyMissions('enterprise', 'received'),
        getEmployees(),
        getTeams(),
      ]);
      setAssignments(a);
      setMissions(m.filter((x) => x.deposit_paid && ['accepted', 'in_progress'].includes(x.status)));
      setEmployees(e.filter((x) => x.is_active));
      setTeams(t.filter((x) => x.is_active !== false));
    } catch {
      setAssignments([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const submit = async () => {
    if (!missionId) {
      Alert.alert('Sélection', 'Choisissez une mission.');
      return;
    }
    if (mode === 'employee' && !employeeId) {
      Alert.alert('Sélection', 'Choisissez un employé.');
      return;
    }
    if (mode === 'team' && !teamId) {
      Alert.alert('Sélection', 'Choisissez une équipe.');
      return;
    }
    setSaving(true);
    try {
      if (mode === 'team') {
        await createAssignment({
          mission: missionId,
          team: teamId,
          lead_employee: leadId || undefined,
        });
      } else {
        await createAssignment({ mission: missionId, employee: employeeId, is_lead: true });
      }
      Alert.alert('Succès', mode === 'team' ? 'Équipe affectée.' : 'Employé affecté.');
      setShowForm(false);
      setMissionId('');
      setEmployeeId('');
      setTeamId('');
      setLeadId('');
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Affectation impossible');
    } finally {
      setSaving(false);
    }
  };

  if (guardRedirect) return guardRedirect;

  return (
    <AppLayout
      title="Affectations"
      showBack
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); load(); }}
    >
      <ScreenIntro
        eyebrow="Organisation"
        title="Affectations"
        subtitle="Liez un employé ou une équipe à une mission reçue"
      />

      <View style={{ marginBottom: spacing.md }}>
        <GradientButton
          label={showForm ? 'Fermer' : 'Affecter'}
          icon={showForm ? 'close' : 'add'}
          onPress={() => setShowForm((v) => !v)}
        />
      </View>

      {showForm && (
        <Panel style={styles.form}>
          <FilterChips
            value={mode}
            onChange={setMode}
            options={[
              { id: 'employee', label: 'Employé' },
              { id: 'team', label: 'Équipe' },
            ]}
          />
          <Text style={styles.label}>Mission</Text>
          {missions.length === 0 ? (
            <Text style={styles.hint}>Aucune mission prête — déposez la caution d'abord.</Text>
          ) : (
            missions.map((m) => (
              <Pressable
                key={m.id}
                style={[styles.pick, missionId === m.id && styles.pickActive]}
                onPress={() => setMissionId(m.id)}
              >
                <Text style={styles.pickText}>{m.title}</Text>
              </Pressable>
            ))
          )}
          {mode === 'employee' ? (
            <>
              <Text style={styles.label}>Employé</Text>
              {employees.map((e) => (
                <Pressable
                  key={e.id}
                  style={[styles.pick, employeeId === e.id && styles.pickActive]}
                  onPress={() => setEmployeeId(e.id)}
                >
                  <Text style={styles.pickText}>{e.first_name} {e.last_name}</Text>
                </Pressable>
              ))}
            </>
          ) : (
            <>
              <Text style={styles.label}>Équipe</Text>
              {teams.map((t) => (
                <Pressable
                  key={t.id}
                  style={[styles.pick, teamId === t.id && styles.pickActive]}
                  onPress={() => {
                    setTeamId(t.id);
                    setLeadId(t.manager ? String(t.manager) : '');
                  }}
                >
                  <Text style={styles.pickText}>{t.name}</Text>
                </Pressable>
              ))}
              {teamId ? (
                <>
                  <Text style={styles.label}>Chef</Text>
                  {(teams.find((t) => t.id === teamId)?.members || []).map((m) => (
                    <Pressable
                      key={m.employee_id}
                      style={[styles.pick, leadId === m.employee_id && styles.pickActive]}
                      onPress={() => setLeadId(m.employee_id)}
                    >
                      <Text style={styles.pickText}>{m.first_name} {m.last_name}</Text>
                    </Pressable>
                  ))}
                </>
              ) : null}
            </>
          )}
          <PrimaryButton label="Confirmer l'affectation" loading={saving} onPress={submit} />
        </Panel>
      )}

      {loading ? (
        <Loader />
      ) : assignments.length === 0 ? (
        <Panel>
          <PremiumEmpty icon="clipboard" title="Aucune affectation" text="Les missions attribuées à l’équipe apparaîtront ici." />
        </Panel>
      ) : (
        assignments.map((a) => (
          <Panel key={a.id} style={styles.card}>
            <Text style={styles.title}>{a.mission_title || 'Mission'}</Text>
            <Text style={styles.meta}>{a.employee_name || 'Employé'}</Text>
            <Text style={styles.meta}>
              {assignmentStatusLabel(a.assignment_status)} · {new Date(a.assigned_at).toLocaleString('fr-FR')}
            </Text>
            <Pressable onPress={() => a.mission && router.push(`/mission/${a.mission}`)}>
              <Text style={styles.link}>Voir la mission</Text>
            </Pressable>
          </Panel>
        ))
      )}

      <SecondaryButton label="Gérer les équipes" onPress={() => router.push('/teams')} />
      <SecondaryButton label="Gérer les employés" onPress={() => router.push('/employees')} />
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  form: { marginBottom: spacing.md, gap: spacing.sm },
  label: { fontWeight: '700', color: colors.text, marginTop: spacing.sm },
  hint: { color: colors.textMuted, fontSize: 13 },
  pick: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.border, marginTop: 6 },
  pickActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  pickText: { color: colors.text, fontWeight: '600' },
  card: { marginBottom: spacing.sm },
  title: { fontWeight: '700', fontSize: 15, color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
  link: { color: colors.primary, fontWeight: '700', marginTop: 8 },
});
