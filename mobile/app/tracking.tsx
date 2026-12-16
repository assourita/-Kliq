import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { getMyMissions } from '../src/api/missions';
import {
  getAvailability,
  getEmployees,
  getLiveGpsLocations,
  type EmployeeAvailability,
  type LiveGpsLocation,
} from '../src/api/enterprise';
import type { MapUser } from '../src/api/map';
import { useScreenLoad } from '../src/utils/useScreenLoad';
import { AppLayout } from '../src/components/layout/AppLayout';
import { BlockTaskMap } from '../src/components/BlockTaskMap';
import { Loader } from '../src/components/ui';
import {
  Avatar,
  EmptyState as PremiumEmpty,
  InfoBanner,
  ListRow,
  MissionThumb,
  Panel,
  ScreenIntro,
  SectionHeader,
  StatStrip,
  StatusPill,
} from '../src/components/premium';
import { colors, radius, shadowSoft, spacing, STATUS_META } from '../src/constants/theme';
import type { Mission } from '../src/types';

const TRACKABLE = ['accepted', 'in_progress', 'submitted'];
const BAMAKO = { lat: 12.6392, lng: -8.0029 };

/** Positions estimées autour de Bamako quand GPS absent */
const FALLBACK_OFFSETS = [
  { lat: 0.02, lng: 0.01 },
  { lat: -0.015, lng: 0.025 },
  { lat: 0.03, lng: -0.02 },
  { lat: -0.025, lng: -0.015 },
  { lat: 0.01, lng: -0.03 },
];

export default function TrackingScreen() {
  const { activeRole } = useAuth();
  const isEnterprise = activeRole === 'enterprise';
  const [missions, setMissions] = useState<Mission[]>([]);
  const [liveAgents, setLiveAgents] = useState<LiveGpsLocation[]>([]);
  const [availability, setAvailability] = useState<EmployeeAvailability[]>([]);
  const [mapUsers, setMapUsers] = useState<MapUser[]>([]);

  const loadData = useCallback(async () => {
    let all: Mission[];
    if (isEnterprise) {
      const [ordered, received] = await Promise.all([
        getMyMissions('enterprise'),
        getMyMissions('enterprise', 'received'),
      ]);
      all = [...new Map([...ordered, ...received].map((m) => [m.id, m])).values()];
    } else {
      all = await getMyMissions(activeRole);
    }
    const trackable = all.filter((m) => TRACKABLE.includes(m.status));
    setMissions(trackable);

    if (isEnterprise) {
      try {
        const [live, avail, employees] = await Promise.all([
          getLiveGpsLocations().catch(() => [] as LiveGpsLocation[]),
          getAvailability().catch(() => [] as EmployeeAvailability[]),
          getEmployees().catch(() => []),
        ]);
        setLiveAgents(live);
        setAvailability(avail);

        const liveByUser = new Map<string, LiveGpsLocation>();
        for (const loc of live) {
          const uid = loc.user?.id;
          if (uid) liveByUser.set(String(uid), loc);
        }
        const availByEmp = new Map(avail.map((a) => [String(a.employee), a]));
        const active = employees.filter((e) => e.is_active !== false);

        const users: MapUser[] = active.map((emp, index) => {
          const a = availByEmp.get(emp.id);
          const linkedUserId = emp.user || undefined;
          const live = linkedUserId ? liveByUser.get(String(linkedUserId)) : undefined;
          const offset = FALLBACK_OFFSETS[index % FALLBACK_OFFSETS.length];
          const lat = live?.latitude
            ?? a?.current_latitude
            ?? BAMAKO.lat + offset.lat;
          const lng = live?.longitude
            ?? a?.current_longitude
            ?? BAMAKO.lng + offset.lng;
          const hasReal = !!(live || (a?.current_latitude != null && a?.current_longitude != null));
          const name = [emp.first_name, emp.last_name].filter(Boolean).join(' ')
            || a?.employee_name
            || 'Agent';
          return {
            id: emp.id,
            name,
            first_name: emp.first_name || name,
            last_name: emp.last_name || '',
            user_type: 'provider' as const,
            latitude: Number(lat),
            longitude: Number(lng),
            city: '',
            source: hasReal ? 'gps' as const : 'city' as const,
            location_precision: hasReal ? 'exact' as const : 'approximate' as const,
            is_live: !!live,
            mission_link: live?.mission
              ? {
                  mission_id: live.mission,
                  mission_title: live.mission_title || a?.mission_title || '',
                  mission_status: 'in_progress',
                  mission_count: 1,
                  can_contact: true,
                  can_navigate: true,
                  can_see_exact_location: true,
                }
              : a?.current_mission
                ? {
                    mission_id: String(a.current_mission),
                    mission_title: a.mission_title || '',
                    mission_status: a.status || '',
                    mission_count: 1,
                    can_contact: true,
                    can_navigate: true,
                    can_see_exact_location: hasReal,
                  }
                : null,
          };
        });
        setMapUsers(users);
      } catch {
        setLiveAgents([]);
        setAvailability([]);
        setMapUsers([]);
      }
    } else {
      setLiveAgents([]);
      setAvailability([]);
      setMapUsers([]);
    }
  }, [activeRole, isEnterprise]);

  const { loading, refreshing, refresh } = useScreenLoad(loadData, [loadData]);

  const mapCenter = useMemo(() => {
    const live = mapUsers.find((u) => u.is_live);
    if (live) return { lat: live.latitude, lng: live.longitude };
    if (mapUsers[0]) return { lat: mapUsers[0].latitude, lng: mapUsers[0].longitude };
    return BAMAKO;
  }, [mapUsers]);

  const availableCount = availability.filter((a) => a.status === 'available').length;
  const liveCount = mapUsers.filter((u) => u.is_live).length;

  return (
    <AppLayout refreshing={refreshing} onRefresh={refresh}>
      <ScreenIntro
        eyebrow={isEnterprise ? 'Ops' : 'Suivi'}
        title="Suivi en temps réel"
        subtitle={isEnterprise
          ? 'Position de vos agents et missions en cours'
          : 'Suivez en direct le prestataire de chacune de vos missions en cours'}
      />

      {isEnterprise && (
        <>
          <StatStrip
            items={[
              { icon: 'people', value: mapUsers.length, label: 'Agents' },
              { icon: 'radio', value: liveCount, label: 'En direct' },
              { icon: 'checkmark-circle', value: availableCount, label: 'Disponibles' },
            ]}
          />
          <View style={[styles.mapBox, shadowSoft]}>
            {loading ? <Loader /> : <BlockTaskMap center={mapCenter} users={mapUsers} />}
          </View>
        </>
      )}

      {isEnterprise && liveAgents.length > 0 && (
        <>
          <SectionHeader title={`Agents en mission · ${liveAgents.length}`} />
          <Panel style={{ paddingVertical: 4 }}>
            {liveAgents.map((loc, i) => (
              <ListRow
                key={loc.id}
                leading={<Avatar name={loc.user_name || 'Agent'} />}
                title={loc.user_name || 'Agent'}
                meta={loc.mission_title || 'Mission active'}
                pill={<StatusPill label="En direct" tone="success" />}
                last={i === liveAgents.length - 1}
                onPress={() => router.push(`/tracking/${loc.mission}`)}
              />
            ))}
          </Panel>
        </>
      )}

      {!isEnterprise && !loading && missions.length > 0 ? (
        <InfoBanner
          icon="navigate"
          text="La position s'affiche dès que le prestataire démarre la mission et partage son GPS."
        />
      ) : null}

      {loading && !isEnterprise ? (
        <Loader />
      ) : missions.length === 0 ? (
        <Panel>
          <PremiumEmpty
            icon="navigate"
            title={isEnterprise && mapUsers.length > 0 ? 'Aucune mission active' : 'Rien à suivre pour le moment'}
            text={isEnterprise
              ? mapUsers.length === 0
                ? 'Aucun employé actif à afficher.'
                : 'La carte ci-dessus montre la dernière position de vos agents.'
              : 'Le suivi devient disponible dès qu’un prestataire accepte votre mission.'}
            actionLabel={isEnterprise ? undefined : 'Voir mes missions'}
            onAction={isEnterprise ? undefined : () => router.push('/(tabs)/missions')}
          />
        </Panel>
      ) : (
        <>
          <SectionHeader title={`Missions suivables · ${missions.length}`} />
          <Panel style={{ paddingVertical: 4 }}>
            {missions.map((m, i) => {
              const meta = STATUS_META[m.status] || { label: m.status, bg: colors.surfaceAlt, fg: colors.textMuted };
              const who = m.provider ? `${m.provider.first_name} ${m.provider.last_name}`.trim() : null;
              return (
                <ListRow
                  key={m.id}
                  leading={<MissionThumb category={m.category?.name || m.category_name} title={m.title} size={48} />}
                  title={m.title}
                  subtitle={who}
                  meta={m.delivery_address || m.pickup_address || null}
                  pill={(
                    <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                      <Text style={[styles.badgeText, { color: meta.fg }]} numberOfLines={1}>{meta.label}</Text>
                    </View>
                  )}
                  value="Suivre"
                  last={i === missions.length - 1}
                  onPress={() => router.push(`/tracking/${m.id}`)}
                />
              );
            })}
          </Panel>
        </>
      )}
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  mapBox: {
    height: 300,
    marginBottom: spacing.md,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
});
