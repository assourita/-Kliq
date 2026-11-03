import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import { useAuth } from '../../src/context/AuthContext';
import { getMission, getTracking, type TrackingData } from '../../src/api/missions';
import { sendLocation } from '../../src/api/tracking';
import { PrimaryButton, SecondaryButton } from '../../src/components/buttons';
import { Loader } from '../../src/components/ui';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { BlockTaskMap } from '../../src/components/BlockTaskMap';
import { InfoBanner, Panel, SoftButton, StatStrip } from '../../src/components/premium';
import type { MapUser } from '../../src/api/map';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadowSoft, spacing } from '../../src/constants/theme';
import { mediaUrl } from '../../src/constants/config';
import { ApiError } from '../../src/api/client';
import type { Mission } from '../../src/types';

const BAMAKO = { lat: 12.6392, lng: -8.0029 };

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function statusLine(status?: string): string {
  switch (status) {
    case 'accepted':
      return 'Mission acceptée — en préparation';
    case 'in_progress':
      return 'En route vers la destination';
    case 'submitted':
      return 'Preuves soumises — en validation';
    default:
      return 'Suivi en cours';
  }
}

export default function TrackingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { activeRole } = useAuth();
  const isProvider = activeRole === 'provider';
  const [data, setData] = useState<TrackingData | null>(null);
  const [mission, setMission] = useState<Mission | null>(null);
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [autoShare, setAutoShare] = useState(false);
  const [myLocation, setMyLocation] = useState<{ lat: number; lng: number } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const watchRef = useRef<Location.LocationSubscription | null>(null);
  const lastSent = useRef(0);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [tracking, m] = await Promise.all([
        getTracking(id),
        getMission(id, true).catch(() => null),
      ]);
      setData(tracking);
      if (m) setMission(m);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    timer.current = setInterval(load, 15000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [load]);

  useEffect(() => {
    return () => {
      watchRef.current?.remove();
      watchRef.current = null;
    };
  }, []);

  const pushLocation = async (lat: number, lng: number, silent = false) => {
    if (!id) return;
    const now = Date.now();
    if (silent && now - lastSent.current < 8000) return;
    lastSent.current = now;
    setMyLocation({ lat, lng });
    await sendLocation(id, lat, lng);
    if (!silent) await load();
  };

  const shareGps = async () => {
    if (!id) return;
    setSharing(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('GPS', 'Permission de localisation refusée.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      await pushLocation(pos.coords.latitude, pos.coords.longitude);
      Alert.alert('OK', 'Position partagée avec le client.');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Partage GPS impossible');
    } finally {
      setSharing(false);
    }
  };

  const toggleAutoShare = async () => {
    if (autoShare) {
      watchRef.current?.remove();
      watchRef.current = null;
      setAutoShare(false);
      return;
    }
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('GPS', 'Permission de localisation refusée.');
        return;
      }
      watchRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 10000,
          distanceInterval: 25,
        },
        (pos) => {
          pushLocation(pos.coords.latitude, pos.coords.longitude, true).catch(() => undefined);
        },
      );
      setAutoShare(true);
      const pos = await Location.getCurrentPositionAsync({});
      await pushLocation(pos.coords.latitude, pos.coords.longitude);
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Suivi GPS impossible');
    }
  };

  const provider = data?.provider_location;
  const pickup = data?.pickup;
  const delivery = data?.delivery;

  const trackedPerson = useMemo(() => {
    if (isProvider) {
      const c = mission?.counterparty || mission?.client;
      return {
        name: c ? `${c.first_name || ''} ${c.last_name || ''}`.trim() : 'Client',
        phone: c?.phone_number,
        picture: (c as { profile_picture?: string } | undefined)?.profile_picture,
        role: 'Client',
      };
    }
    const p = mission?.counterparty || mission?.provider || mission?.executing_employee;
    const name = p
      ? `${p.first_name || ''} ${p.last_name || ''}`.trim()
      : 'Prestataire';
    return {
      name: name || 'Prestataire',
      phone: (p as { phone_number?: string } | undefined)?.phone_number,
      picture: (p as { profile_picture?: string } | undefined)?.profile_picture,
      role: 'Prestataire',
    };
  }, [isProvider, mission]);

  const mapUsers = useMemo((): MapUser[] => {
    const users: MapUser[] = [];
    if (provider) {
      users.push({
        id: 'provider',
        name: trackedPerson.name || 'Prestataire',
        first_name: trackedPerson.name || 'P',
        last_name: '',
        user_type: 'provider',
        latitude: provider.latitude,
        longitude: provider.longitude,
        city: '',
        source: 'gps',
        location_precision: 'exact',
        is_live: true,
      });
    }
    if (pickup?.latitude != null && pickup?.longitude != null) {
      users.push({
        id: 'pickup',
        name: pickup.address || 'Départ',
        first_name: 'A',
        last_name: '',
        user_type: 'client',
        latitude: pickup.latitude,
        longitude: pickup.longitude,
        city: '',
        source: 'city',
        location_precision: 'approximate',
        is_live: false,
      });
    }
    if (delivery?.latitude != null && delivery?.longitude != null) {
      users.push({
        id: 'delivery',
        name: delivery.address || 'Arrivée',
        first_name: 'B',
        last_name: '',
        user_type: 'enterprise',
        latitude: delivery.latitude,
        longitude: delivery.longitude,
        city: '',
        source: 'city',
        location_precision: 'approximate',
        is_live: false,
      });
    }
    return users;
  }, [provider, pickup, delivery, trackedPerson.name]);

  const route = useMemo(() => {
    const pts: Array<{ lat: number; lng: number }> = [];
    if (provider) pts.push({ lat: provider.latitude, lng: provider.longitude });
    else if (pickup?.latitude != null && pickup?.longitude != null) {
      pts.push({ lat: pickup.latitude, lng: pickup.longitude });
    }
    if (delivery?.latitude != null && delivery?.longitude != null) {
      pts.push({ lat: delivery.latitude, lng: delivery.longitude });
    } else if (pickup?.latitude != null && pickup?.longitude != null && provider) {
      pts.push({ lat: pickup.latitude, lng: pickup.longitude });
    }
    return pts.length >= 2 ? pts : null;
  }, [provider, pickup, delivery]);

  const mapCenter = useMemo(() => {
    if (provider) return { lat: provider.latitude, lng: provider.longitude };
    if (myLocation) return myLocation;
    if (delivery?.latitude != null && delivery?.longitude != null) {
      return { lat: delivery.latitude, lng: delivery.longitude };
    }
    if (pickup?.latitude != null && pickup?.longitude != null) {
      return { lat: pickup.latitude, lng: pickup.longitude };
    }
    return BAMAKO;
  }, [provider, myLocation, delivery, pickup]);

  let distanceKm: number | null = null;
  if (provider && delivery?.latitude != null && delivery?.longitude != null) {
    distanceKm = haversineKm(
      { lat: provider.latitude, lng: provider.longitude },
      { lat: delivery.latitude, lng: delivery.longitude },
    );
  } else if (provider && pickup?.latitude != null && pickup?.longitude != null) {
    distanceKm = haversineKm(
      { lat: provider.latitude, lng: provider.longitude },
      { lat: pickup.latitude, lng: pickup.longitude },
    );
  }

  const etaMin =
    distanceKm != null && distanceKm > 0
      ? Math.max(1, Math.round((distanceKm / 22) * 60))
      : null;

  const contact = () => {
    const phone = trackedPerson.phone;
    if (!phone) {
      Alert.alert('Contact', 'Aucun numéro disponible pour le moment.');
      return;
    }
    const cleaned = phone.replace(/\s/g, '');
    Linking.openURL(`tel:${cleaned}`).catch(() => {
      Alert.alert('Erreur', 'Impossible d’ouvrir l’appel.');
    });
  };

  const initials = trackedPerson.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  if (loading) {
    return (
      <AppLayout showBack title="Suivi en temps réel">
        <Loader />
      </AppLayout>
    );
  }

  const updatedAt = provider?.timestamp
    ? new Date(provider.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : '—';

  return (
    <AppLayout showBack title="Suivi en temps réel">
      <View style={[styles.personCard, shadowSoft]}>
        <View style={styles.personAvatar}>
          {trackedPerson.picture ? (
            <Image source={{ uri: mediaUrl(trackedPerson.picture) ?? undefined }} style={styles.personImage} />
          ) : (
            <Text style={styles.personInitials}>{initials || '?'}</Text>
          )}
          {provider ? <View style={styles.liveDot} /> : null}
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.personRole}>{trackedPerson.role}</Text>
          <Text style={styles.personName} numberOfLines={1}>{trackedPerson.name}</Text>
          <Text style={styles.personStatus} numberOfLines={1}>{statusLine(mission?.status || data?.status)}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.callBtn, pressed && { transform: [{ scale: 0.95 }] }]}
          onPress={contact}
          accessibilityLabel={`Appeler ${trackedPerson.name}`}
        >
          <Ionicons name="call" size={18} color="#fff" />
        </Pressable>
      </View>

      <View style={[styles.mapCard, shadowSoft]}>
        <BlockTaskMap center={mapCenter} users={mapUsers} myLocation={myLocation} route={route} />
        <View style={[styles.mapBadge, provider ? styles.mapBadgeLive : null]}>
          <View style={[styles.mapBadgeDot, { backgroundColor: provider ? colors.success : colors.textMuted }]} />
          <Text style={styles.mapBadgeText}>{provider ? 'Position en direct' : 'En attente de position'}</Text>
        </View>
      </View>

      <StatStrip
        items={[
          { icon: 'navigate', value: distanceKm != null ? `${distanceKm.toFixed(1).replace('.', ',')} km` : '—', label: 'Distance' },
          { icon: 'time', value: etaMin != null ? `${etaMin} min` : '—', label: 'Arrivée estimée' },
          { icon: 'refresh', value: updatedAt, label: 'Mise à jour' },
        ]}
      />

      {!provider && !isProvider ? (
        <InfoBanner
          icon="radio"
          title="Aucune position partagée pour le moment"
          text="La carte se met à jour automatiquement toutes les 15 secondes dès que le prestataire partage son GPS."
        />
      ) : null}

      {isProvider ? (
        <Panel>
          <Text style={styles.panelTitle}>Partage de position</Text>
          <Text style={styles.panelHint}>Le client voit votre position et l'heure d'arrivée estimée.</Text>
          <PrimaryButton label="Partager ma position maintenant" loading={sharing} onPress={shareGps} />
          <View style={styles.autoRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.autoTitle}>Suivi continu</Text>
              <Text style={styles.panelHint}>Envoi automatique pendant le trajet</Text>
            </View>
            <SoftButton
              label={autoShare ? 'Arrêter' : 'Activer'}
              icon={autoShare ? 'pause' : 'play'}
              danger={autoShare}
              onPress={toggleAutoShare}
            />
          </View>
        </Panel>
      ) : null}

      <SecondaryButton label={`Contacter ${trackedPerson.role === 'Client' ? 'le client' : 'le prestataire'}`} onPress={contact} />
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  personCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 14,
    marginBottom: spacing.md,
  },
  personAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personImage: { width: 52, height: 52, borderRadius: 26 },
  personInitials: { color: colors.primary, fontWeight: '800', fontSize: 16 },
  liveDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.success,
    borderWidth: 2,
    borderColor: '#fff',
  },
  personRole: { fontSize: 11, fontWeight: '800', color: colors.primary, textTransform: 'uppercase', letterSpacing: 0.5 },
  personName: { fontSize: 16, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  personStatus: { fontSize: 12.5, color: colors.textMuted },
  callBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapCard: {
    height: 300,
    borderRadius: radius.xl,
    overflow: 'hidden',
    marginBottom: spacing.md,
    backgroundColor: colors.surfaceAlt,
  },
  mapBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  mapBadgeLive: { backgroundColor: '#fff' },
  mapBadgeDot: { width: 8, height: 8, borderRadius: 4 },
  mapBadgeText: { fontSize: 11.5, fontWeight: '800', color: colors.text },
  panelTitle: { fontSize: 14.5, fontWeight: '800', color: colors.text },
  panelHint: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  autoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0EFF6',
  },
  autoTitle: { fontSize: 13.5, fontWeight: '800', color: colors.text },
});
