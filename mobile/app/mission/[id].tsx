import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import { useAuth } from '../../src/context/AuthContext';
import {
  applyToMission,
  cancelMission,
  expireMissionDecision,
  getMission,
  respondCancelRequest,
  startMission,
  submitProof,
  validateMission,
} from '../../src/api/missions';
import {
  DIRECT_PAYMENT_METHODS,
  confirmDirectPaymentReceived,
  declareDirectPayment,
  useDirectPayment,
} from '../../src/api/paymentMode';
import { submitOffer } from '../../src/api/offers';
import { createAssignment } from '../../src/api/enterprise';
import { AssignEmployeeModal } from '../../src/components/AssignEmployeeModal';
import { confirmAndWait, getPaymentGateway } from '../../src/api/payments';
import { sendLocation } from '../../src/api/tracking';
import { ProofSection } from '../../src/components/ProofSection';
import { MissionChat } from '../../src/components/MissionChat';
import { MissionMediaGallery } from '../../src/components/MissionMediaGallery';
import { PrimaryButton, SecondaryButton, Input } from '../../src/components/buttons';
import { DateField, TimeField } from '../../src/components/datetime';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '../../src/components/ui';
import { AppLayout } from '../../src/components/layout/AppLayout';
import { ProgressStepper } from '../../src/components/widgets';
import { MissionThumb } from '../../src/components/premium';
import { formatXOF } from '../../src/constants/africa';
import { colors, gradients, radius, shadowHero, spacing, STATUS_META } from '../../src/constants/theme';
import type { Mission } from '../../src/types';
import { applyBlockMessage, missionApplicationsOpen } from '../../src/utils/missionApply';
import { openMapsAt, openNavigationTo } from '../../src/utils/mapNavigation';
import { ApiError } from '../../src/api/client';
import { VerifiedBadge } from '../../src/components/VerifiedBadge';
import { MissionActionBar } from '../../src/components/MissionActionBar';

// Étapes côté prestataire (alignées sur le web) : pas d'étape "Paiement".
const PROVIDER_STEPS = ['Publiée', 'Acceptée', 'En cours', 'Preuves', 'Terminée'];
const CLIENT_STEPS = ['Paiement', 'Publiée', 'Acceptée', 'En cours', 'Validation', 'Terminée'];

function providerStep(status: string): number {
  switch (status) {
    case 'funded':
    case 'published':
      return 0;
    case 'accepted':
      return 1;
    case 'in_progress':
      return 2;
    case 'submitted':
      return 3;
    case 'completed':
      return 4;
    case 'disputed':
    case 'cancelled':
    case 'expired':
      return -1;
    default:
      return 0;
  }
}

function clientStep(status: string): number {
  switch (status) {
    case 'draft':
    case 'pending':
      return 0;
    case 'funded':
    case 'published':
      return 1;
    case 'accepted':
      return 2;
    case 'in_progress':
      return 3;
    case 'submitted':
      return 4;
    case 'completed':
      return 5;
    case 'disputed':
    case 'cancelled':
    case 'expired':
      return -1;
    default:
      return 1;
  }
}

/** Étape workflow : en litige on fige l'étape d'avant (pas de retour à « Publiée »). */
function workflowStep(
  status: string,
  statusBeforeDispute: string | null | undefined,
  isProviderSide: boolean,
): number {
  if (status === 'disputed' && statusBeforeDispute) {
    const frozen = isProviderSide
      ? providerStep(statusBeforeDispute)
      : clientStep(statusBeforeDispute);
    if (frozen >= 0) return frozen;
  }
  const step = isProviderSide ? providerStep(status) : clientStep(status);
  if (step < 0) {
    // Fallback: dernière étape métier connue
    return isProviderSide ? 2 : 3;
  }
  return step;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function defaultExtendDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function toIsoDeadline(date: string, time: string): string {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const tm = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!dm || !tm) return '';
  const dt = new Date(
    Number(dm[1]),
    Number(dm[2]) - 1,
    Number(dm[3]),
    Number(tm[1]),
    Number(tm[2]),
    0,
  );
  return dt.toISOString();
}

export default function MissionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, activeRole } = useAuth();
  const [mission, setMission] = useState<Mission | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  // PAYMENT_MODE=direct : ni escrow ni caution, le client paie le prestataire en direct.
  const directPayment = useDirectPayment();
  const [gpsSending, setGpsSending] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [otp, setOtp] = useState('1234');
  const [phoneValidation, setPhoneValidation] = useState(false);
  const [paymentWaiting, setPaymentWaiting] = useState(false);
  useEffect(() => {
    getPaymentGateway().then((g) => setPhoneValidation(g === 'jemenipay'));
  }, []);
  const [showExtendForm, setShowExtendForm] = useState(false);
  const [extendDate, setExtendDate] = useState(defaultExtendDate);
  const [extendTime, setExtendTime] = useState('18:00');
  const [showCancelReason, setShowCancelReason] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [refuseMessage, setRefuseMessage] = useState('');
  const [applyMessage, setApplyMessage] = useState('');
  const [proposedPrice, setProposedPrice] = useState('');

  const load = useCallback(async (fresh = false) => {
    if (!id) return;
    try {
      const m = await getMission(id, fresh);
      setMission(m);
      setApplyMessage(`Bonjour, je suis disponible pour cette mission « ${m.title} ».`);
      setProposedPrice((prev) => {
        if (prev.trim()) return prev;
        const budget = Number(m.final_price ?? m.budget);
        return Number.isFinite(budget) && budget > 0 ? String(Math.round(budget)) : '';
      });
    } catch {
      Alert.alert('Erreur', 'Mission introuvable');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      void load(true);
    }, [id, load]),
  );

  // Partage GPS automatique si consentement donné à la caution
  useEffect(() => {
    if (!mission || activeRole !== 'provider' || mission.status !== 'in_progress') return;
    if (!mission.provider_gps_consent_at) return;

    let cancelled = false;
    const tick = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted' || cancelled || !id) return;
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        await sendLocation(id, pos.coords.latitude, pos.coords.longitude);
      } catch {
        /* silencieux */
      }
    };

    tick();
    const interval = setInterval(tick, 45000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [mission?.id, mission?.status, mission?.provider_gps_consent_at, activeRole, id]);

  const runAction = async (label: string, fn: () => Promise<unknown>) => {
    setActing(true);
    try {
      await fn();
      Alert.alert('Succès', label);
      await load(true);
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Action impossible');
    } finally {
      setActing(false);
    }
  };

  const submitApplication = async () => {
    if (!mission) return;
    const price = Number(proposedPrice);
    if (!Number.isFinite(price) || price <= 0) {
      Alert.alert('Prix requis', 'Indiquez un prix proposé valide.');
      return;
    }
    const message = applyMessage.trim();
    setActing(true);
    try {
      if (activeRole === 'provider') {
        try {
          await submitOffer({
            mission_id: mission.id,
            price,
            solution_description: message,
          });
        } catch {
          await applyToMission(mission.id, message, price);
        }
      } else {
        await applyToMission(mission.id, message, price);
      }
      const budget = Number(mission.budget) || 0;
      Alert.alert(
        'Succès',
        budget && price !== budget
          ? `Candidature envoyée avec proposition à ${formatXOF(price)}`
          : 'Candidature envoyée',
      );
      await load(true);
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Candidature impossible');
    } finally {
      setActing(false);
    }
  };

  const openMissionMaps = () => {
    if (!mission) return;
    const pLat = mission.pickup_latitude;
    const pLng = mission.pickup_longitude;
    const dLat = mission.delivery_latitude;
    const dLng = mission.delivery_longitude;
    if (pLat && pLng && dLat && dLng && (pLat !== dLat || pLng !== dLng)) {
      openNavigationTo(dLat, dLng, mission.delivery_address || mission.title, {
        lat: pLat,
        lng: pLng,
      });
      return;
    }
    const lat = pLat || dLat;
    const lng = pLng || dLng;
    if (lat && lng) {
      openMapsAt(lat, lng, mission.delivery_address || mission.pickup_address || mission.title);
    }
  };

  const goToDeposit = () => {
    if (!mission) return;
    router.push(`/mission/deposit/${mission.id}`);
  };

  const continueAfterExpiry = async () => {
    if (!mission) return;
    const iso = toIsoDeadline(extendDate, extendTime);
    if (!iso) {
      Alert.alert('Date invalide', 'Choisissez une date et une heure valides.');
      return;
    }
    setActing(true);
    try {
      const updated = await expireMissionDecision(mission.id, 'continue', { new_deadline: iso });
      setMission(updated);
      setShowExtendForm(false);
      Alert.alert('Succès', 'Mission prolongée');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Prolongation impossible');
    } finally {
      setActing(false);
    }
  };

  const cancelAfterExpiry = (mode: 'no_provider' | 'not_started') => {
    if (!mission) return;
    Alert.alert(
      mode === 'no_provider' ? 'Annuler et être remboursé' : 'Annuler la mission',
      mode === 'no_provider'
        ? 'Vos fonds bloqués en escrow vous seront remboursés.'
        : 'Vos fonds vous seront remboursés. Le prestataire récupère sa caution moins une pénalité de 20 % pour non-démarrage.',
      [
        { text: 'Non', style: 'cancel' },
        {
          text: 'Annuler la mission',
          style: 'destructive',
          onPress: () =>
            runAction('Mission annulée — remboursement lancé', () =>
              expireMissionDecision(mission.id, 'cancel'),
            ),
        },
      ],
    );
  };

  const requestLateCancel = async () => {
    if (!mission) return;
    setActing(true);
    try {
      const updated = await expireMissionDecision(mission.id, 'cancel', {
        reason: cancelReason.trim() || undefined,
      });
      setMission(updated);
      setShowCancelReason(false);
      setCancelReason('');
      Alert.alert(
        'Demande envoyée',
        "Le prestataire a 24 h pour répondre. S'il refuse ou ne répond pas, un litige est ouvert.",
      );
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Demande impossible');
    } finally {
      setActing(false);
    }
  };

  const respondCancel = (accept: boolean) => {
    if (!mission) return;
    Alert.alert(
      accept ? "Accepter l'annulation" : "Refuser l'annulation",
      accept
        ? 'Le client est remboursé et 20 % de votre caution sont retenus.'
        : 'Un litige sera ouvert et le paiement restera gelé jusqu’à la décision du médiateur.',
      [
        { text: 'Retour', style: 'cancel' },
        {
          text: accept ? 'Accepter' : 'Refuser et ouvrir un litige',
          style: accept ? 'default' : 'destructive',
          onPress: () =>
            runAction(accept ? 'Annulation acceptée' : 'Annulation refusée — litige ouvert', () =>
              respondCancelRequest(mission.id, accept, accept ? '' : refuseMessage.trim()),
            ),
        },
      ],
    );
  };

  const confirmMissionPayment = async () => {
    if (!mission?.payment_id) return;
    if (!phoneValidation && !otp.trim()) {
      Alert.alert('Code requis', 'Saisissez le code de confirmation (test : 1234).');
      return;
    }
    setActing(true);
    try {
      await confirmAndWait(mission.payment_id, otp.trim(), () => setPaymentWaiting(true));
      Alert.alert('Mission financée', 'Les fonds sont bloqués en escrow. La mission est publiée et visible par les prestataires.');
      await load();
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Paiement impossible');
    } finally {
      setActing(false);
      setPaymentWaiting(false);
    }
  };

  const shareGps = async () => {
    if (!mission) return;
    setGpsSending(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('GPS', 'Permission de localisation refusée');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      await sendLocation(mission.id, pos.coords.latitude, pos.coords.longitude);
      Alert.alert('OK', 'Position envoyée au client');
    } catch (e) {
      Alert.alert('Erreur', e instanceof ApiError ? e.message : 'GPS impossible');
    } finally {
      setGpsSending(false);
    }
  };

  const openRating = () => {
    if (!mission) return;
    const isClient = activeRole === 'client';
    const ratedUser = isClient ? mission.provider : mission.client;
    router.push({
      pathname: '/rate',
      params: {
        missionId: mission.id,
        ratedUserId: ratedUser?.id,
        ratedUserName: ratedUser ? `${ratedUser.first_name} ${ratedUser.last_name}` : '',
        ratedUserType: isClient ? 'provider' : 'client',
        missionTitle: mission.title,
      },
    });
  };

  if (loading || !mission) {
    return (
      <AppLayout title="Mission" showBack>
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      </AppLayout>
    );
  }

  const isProvider = activeRole === 'provider';
  const isEnterprise = activeRole === 'enterprise';
  const isEnterpriseOrdered = isEnterprise && mission.client?.id === user?.id;
  const isEnterpriseReceived = isEnterprise && !!mission.assigned_enterprise_id && mission.client?.id !== user?.id;
  const isMissionOwner = !!user?.id && mission.client?.id === user.id;
  const isClient = (activeRole === 'client' && isMissionOwner) || isEnterpriseOrdered;
  const showProofs =
    ['in_progress', 'submitted', 'completed', 'provider_done'].includes(mission.status) ||
    (isClient && !!mission.provider);
  const showChat =
    !!mission.provider &&
    ['in_progress', 'submitted', 'disputed', 'completed'].includes(mission.status);
  const canTrack = ['accepted', 'in_progress', 'submitted'].includes(mission.status) && !!mission.provider;
  const reportable = ['accepted', 'in_progress', 'submitted', 'completed', 'disputed'].includes(mission.status);
  const isExecutor = (isProvider && mission.provider?.id === user?.id) || isEnterpriseReceived;
  const reportTarget: { id: string; name: string; side: 'client' | 'provider'; label: string } | null = !reportable
    ? null
    : isClient && mission.provider
      ? {
          id: String(mission.provider.id),
          name: `${mission.provider.first_name || ''} ${mission.provider.last_name || ''}`.trim(),
          side: 'client',
          label: 'Signaler le prestataire',
        }
      : isExecutor && mission.client
        ? {
            id: String(mission.client.id),
            name: `${mission.client.first_name || ''} ${mission.client.last_name || ''}`.trim(),
            side: 'provider',
            label: directPayment && mission.status === 'completed' && mission.direct_payment_status !== 'confirmed'
              ? 'Signaler un impayé ou le client'
              : 'Signaler le client',
          }
        : null;
  const canDispute = ['in_progress', 'submitted', 'completed'].includes(mission.status);
  const canRate = mission.status === 'completed';
  const deadlinePassed =
    !!mission.deadline &&
    new Date(mission.deadline).getTime() < Date.now() &&
    !['completed', 'cancelled', 'expired', 'disputed'].includes(mission.status);
  const hasAssignee = !!(mission.provider || mission.assigned_enterprise_id);
  const overdue = !!mission.expiry_decision_pending || deadlinePassed;
  const expiryMode: 'no_provider' | 'not_started' | 'late' | 'cancel_pending' | null = !isClient || !overdue
    ? null
    : mission.status === 'funded' && !hasAssignee
      ? 'no_provider'
      : mission.status === 'accepted' && hasAssignee
        ? 'not_started'
        : mission.status === 'in_progress'
          ? mission.cancel_request_status === 'pending'
            ? 'cancel_pending'
            : 'late'
          : null;
  const isMissionExecutor = !!user?.id && mission.provider?.id === user.id;
  const isAssigneeSide = isMissionExecutor || isEnterpriseReceived;
  const canAnswerForAssignee = mission.assigned_enterprise_id ? isEnterpriseReceived : isMissionExecutor;
  const cancelPending = mission.cancel_request_status === 'pending';
  const showCancelResponse = canAnswerForAssignee && cancelPending;
  const showLateNotice =
    isAssigneeSide && mission.status === 'in_progress' && deadlinePassed && !showCancelResponse;
  const isExpired = mission.status === 'expired';
  const formatDue = (iso?: string | null) =>
    iso
      ? new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
      : '';
  const expiryCopy = {
    no_provider: {
      title: 'Échéance dépassée sans prestataire',
      text: 'Personne n’a été assigné à temps. Prolongez pour laisser plus de temps aux prestataires, ou annulez : vos fonds sont remboursés. Sans décision sous 24 h, le remboursement est automatique.',
      cancelLabel: 'Annuler et être remboursé',
    },
    not_started: {
      title: 'Mission non démarrée',
      text: 'Le prestataire n’a pas démarré avant l’échéance. Prolongez, ou annulez : vous êtes remboursé et le prestataire récupère sa caution moins 20 %. Sans décision sous 48 h, l’annulation est automatique.',
      cancelLabel: 'Annuler et rembourser',
    },
    late: {
      title: 'Mission en retard',
      text: 'La mission est en cours mais l’échéance est dépassée. Prolongez, ou demandez l’annulation : le prestataire a 24 h pour accepter. S’il refuse ou ne répond pas, un litige est ouvert.',
      cancelLabel: 'Demander l’annulation',
    },
    cancel_pending: {
      title: 'Demande d’annulation envoyée',
      text: 'Le prestataire doit accepter ou refuser. Sans réponse, un litige est ouvert automatiquement. Vous pouvez encore prolonger la mission, ce qui retire la demande.',
      cancelLabel: '',
    },
  } as const;

  const isOpenForApplications = missionApplicationsOpen(mission);
  const isEnterpriseApplicant = isEnterprise && !isEnterpriseOrdered;
  const showProviderApply = isProvider && isOpenForApplications && !mission.is_applied;
  const showEnterpriseApply = isEnterpriseApplicant && isOpenForApplications && !mission.is_applied;
  const showApplicationPending =
    (isProvider || isEnterpriseApplicant) && isOpenForApplications && !!mission.is_applied;

  const category = mission.category?.name || mission.category_name;
  const statusMeta = STATUS_META[mission.status] || { label: mission.status, bg: '#f3f4f6', fg: '#6b7280' };
  const deposit = mission.required_deposit ?? mission.deposit_amount ?? mission.deposit_policy?.required_deposit;
  const req = (mission.requirements || {}) as Record<string, unknown>;
  const reqFlag = (key: string) => {
    if (req[key]) return true;
    const top = (mission as unknown as Record<string, unknown>)[key];
    return !!top;
  };
  const reqStr = (key: string) => String(req[key] ?? '').trim();
  const formatContact = (nameKey: string, phoneKey: string) => {
    const n = reqStr(nameKey);
    const p = reqStr(phoneKey);
    if (!n && !p) return '';
    return n && p ? `${n} — ${p}` : n || p;
  };
  const pickupContact = formatContact('pickup_contact_name', 'pickup_contact_phone');
  const deliveryContact = formatContact('delivery_contact_name', 'delivery_contact_phone');
  const startTime = reqStr('start_time');
  const endTime = reqStr('end_time');
  const scheduleLabel = startTime && endTime ? `${startTime} → ${endTime}` : startTime || endTime;
  const merchandiseRaw = mission.deposit_policy?.merchandise_value ?? req.merchandise_value;
  const merchandiseValue =
    merchandiseRaw != null && merchandiseRaw !== '' && Number.isFinite(Number(merchandiseRaw))
      ? Number(merchandiseRaw)
      : null;
  const durationRaw = req.estimated_duration ?? mission.expected_duration ?? mission.estimated_duration;
  const duration =
    durationRaw != null && Number.isFinite(Number(durationRaw)) && Number(durationRaw) > 0
      ? Number(durationRaw)
      : null;
  const specialInstructions =
    String(mission.special_instructions || req.special_instructions || '').trim();
  const hasCustomSpecial = !!mission.custom_details?.some((d) => d.name === 'special_instructions');
  const requirementChips = [
    mission.enterprise_only ? 'Entreprises uniquement' : '',
    mission.requires_verified_provider ? 'Identité vérifiée' : '',
    reqFlag('requires_id_verification') ? "Vérif. pièce d'identité" : '',
    reqFlag('requires_vehicle') ? 'Véhicule' : '',
    reqFlag('requires_photo') ? 'Photo' : '',
    reqFlag('requires_signature') ? 'Signature' : '',
    mission.requires_gps_tracking ? 'Suivi GPS' : '',
    mission.min_reputation_score ? `Réputation min. ${mission.min_reputation_score}` : '',
  ].filter(Boolean) as string[];
  const allRequirementChips = [
    ...requirementChips,
    ...(mission.requirement_labels || []).filter((l) => !requirementChips.includes(l)),
  ];
  const formatDetailValue = (d: { name?: string; type: string; value: unknown }) => {
    const v = d.value;
    if (typeof v === 'boolean') return v ? 'Oui' : 'Non';
    if (v == null || v === '') return '—';
    if (d.name === 'merchandise_value') {
      const n = Number(v);
      return Number.isFinite(n) ? formatXOF(n) : String(v);
    }
    if (d.name === 'estimated_duration') return `${v} min`;
    return String(v);
  };
  const escrowFunded = ['funded', 'accepted', 'in_progress', 'submitted', 'completed'].includes(mission.status);
  const escrowLabel =
    mission.status === 'completed'
      ? 'Libéré'
      : escrowFunded
        ? 'Fonds bloqués'
        : 'En attente de financement';

  const pendingApplications =
    mission.pending_applications_count ??
    mission.applications_count ??
    mission.application_count ??
    0;

  // Barre d'action du bas (paiement direct) : remplace la barre d'onglets sur cette page.
  const payContext =
    directPayment &&
    !!mission.provider &&
    ['submitted', 'completed'].includes(mission.status) &&
    (isClient || isProvider || isEnterpriseReceived);
  const barPrimary: 'declare' | 'confirm' | null = !payContext || mission.direct_payment_status === 'confirmed'
    ? null
    : isClient
      ? mission.direct_payment_status === 'declared' ? null : 'declare'
      : 'confirm';
  const barStatus = !payContext
    ? null
    : mission.direct_payment_status === 'confirmed'
      ? 'Paiement confirmé'
      : isClient && mission.direct_payment_status === 'declared'
        ? 'Paiement déclaré, en attente de confirmation'
        : null;
  const openReport = reportTarget
    ? () => router.push({
        pathname: '/report',
        params: {
          userId: reportTarget.id,
          name: reportTarget.name,
          missionId: mission.id,
          side: reportTarget.side,
        },
      })
    : null;

  return (
    <AppLayout
      title="Mission"
      showBack
      footer={
        directPayment ? (
          <MissionActionBar
            primary={barPrimary}
            status={barStatus}
            loading={acting}
            onDeclare={(method) =>
              runAction('Paiement déclaré. Le prestataire va le confirmer.', () => declareDirectPayment(mission.id, method))
            }
            onConfirm={() => runAction('Paiement confirmé. Merci !', () => confirmDirectPaymentReceived(mission.id))}
            onReport={openReport}
            onReceipt={
              payContext && mission.direct_payment_status && mission.direct_payment_status !== 'none'
                ? () => router.push(`/receipt/${mission.id}` as never)
                : null
            }
          />
        ) : undefined
      }
    >
        {/* En-tête mission */}
        <LinearGradient
          colors={gradients.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, shadowHero]}
        >
          <View style={styles.heroOrb} />
          <View style={styles.heroTop}>
            <View style={styles.heroThumb}>
              <MissionThumb category={category} title={mission.title} size={52} />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              {category ? (
                <View style={styles.categoryPill}>
                  <Text style={styles.categoryText} numberOfLines={1}>{category}</Text>
                </View>
              ) : null}
              <View style={[styles.statusBadge, { backgroundColor: statusMeta.bg }]}>
                <Text style={[styles.statusText, { color: statusMeta.fg }]}>{statusMeta.label}</Text>
              </View>
            </View>
          </View>
          <Text style={styles.title}>{mission.title}</Text>
          {mission.description ? <Text style={styles.desc}>{mission.description}</Text> : null}
          {mission.status === 'in_progress' && mission.progress != null ? (
            <View style={styles.heroProgress}>
              <View style={styles.heroProgressHead}>
                <Text style={styles.heroProgressLabel}>Progression</Text>
                <Text style={styles.heroProgressPct}>{Math.round(mission.progress)}%</Text>
              </View>
              <View style={styles.heroProgressTrack}>
                <View
                  style={[
                    styles.heroProgressFill,
                    { width: `${Math.max(0, Math.min(100, mission.progress))}%` },
                  ]}
                />
              </View>
            </View>
          ) : null}
        </LinearGradient>

        {allRequirementChips.length > 0 ? (
          <View style={styles.reqRow}>
            {allRequirementChips.map((label) => (
              <Text key={label} style={styles.reqChip}>{label}</Text>
            ))}
          </View>
        ) : null}

        {/* Métriques */}
        <View style={styles.metrics}>
          <View style={[styles.metricBox, styles.metricHighlight]}>
            <Text style={styles.metricLabel} numberOfLines={1} adjustsFontSizeToFit>Rémunération</Text>
            <Text style={styles.metricValue}>{formatXOF(mission.budget)}</Text>
          </View>
          {mission.deadline ? (
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Échéance</Text>
              <Text style={[styles.metricValue, { fontSize: 13 }]}>
                {new Date(mission.deadline).toLocaleString('fr-FR', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
              {deadlinePassed ? <Text style={styles.metricSub}>Échéance dépassée</Text> : null}
            </View>
          ) : null}
          {scheduleLabel ? (
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Créneau</Text>
              <Text style={[styles.metricValue, { fontSize: 14 }]}>{scheduleLabel}</Text>
            </View>
          ) : null}
          {duration ? (
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Durée estimée</Text>
              <Text style={[styles.metricValue, { fontSize: 14 }]}>{duration} min</Text>
            </View>
          ) : null}
          {merchandiseValue != null ? (
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Valeur marchandise</Text>
              <Text style={styles.metricValue}>{formatXOF(merchandiseValue)}</Text>
            </View>
          ) : null}
          {deposit ? (
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>
                {isEnterpriseReceived ? 'Caution entreprise' : 'Caution'}
              </Text>
              <Text style={styles.metricValue}>{formatXOF(deposit)}</Text>
            </View>
          ) : null}
        </View>

        {/* Statut + stepper */}
        <Card>
          <Text style={styles.section}>Avancement</Text>
          <View style={{ marginTop: 4 }}>
            <ProgressStepper
              steps={isProvider || isEnterpriseReceived ? PROVIDER_STEPS : CLIENT_STEPS}
              current={workflowStep(
                mission.status,
                mission.status_before_dispute,
                isProvider || isEnterpriseReceived,
              )}
            />
          </View>
        </Card>

        {/* Client — visible pour postuler (prestataire / entreprise) */}
        {mission.client && (isProvider || isEnterpriseApplicant) && !mission.can_view_counterparty ? (
          <Card style={styles.clientCard}>
            <Text style={styles.section}>Client donneur d'ordre</Text>
            <View style={styles.clientRow}>
              <View style={styles.clientAvatar}>
                <Text style={styles.clientInitials}>
                  {(mission.client.first_name?.[0] || '') + (mission.client.last_name?.[0] || '')}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.providerName}>
                  {mission.client.first_name} {mission.client.last_name}
                </Text>
                {mission.client.city ? (
                  <Text style={styles.clientPhone}>{mission.client.city}</Text>
                ) : null}
                <Text style={styles.clientLock}>
                  Coordonnées complètes visibles au démarrage de la mission.
                </Text>
              </View>
            </View>
            {mission.client.id ? (
              <SecondaryButton
                label="Voir le profil client"
                onPress={() => router.push(`/client/${mission.client!.id}`)}
              />
            ) : null}
          </Card>
        ) : null}

        {/* Candidature — visible en haut pour le prestataire / entreprise */}
        {showApplicationPending ? (
          <View style={styles.appliedBox}>
            <Text style={styles.appliedTitle}>Candidature envoyée</Text>
            <Text style={styles.appliedText}>
              Votre candidature est en attente de réponse du client.
            </Text>
          </View>
        ) : null}

        {(showProviderApply || showEnterpriseApply) ? (
          <Card style={styles.applyCard}>
            <Text style={styles.applyTitle}>Postuler à cette mission</Text>
            <Text style={styles.applyHint}>
              {showEnterpriseApply
                ? 'Proposez votre entreprise pour réaliser cette mission.'
                : 'Envoyez votre candidature. Le client pourra accepter, refuser ou négocier votre prix.'}
            </Text>
            {isOpenForApplications && pendingApplications > 0 && !mission.is_applied ? (
              <Text style={styles.applyMultiHint}>
                {pendingApplications} candidature{pendingApplications > 1 ? 's' : ''} déjà reçue
                {pendingApplications > 1 ? 's' : ''} — vous pouvez aussi postuler.
              </Text>
            ) : null}
            {mission.can_apply === false ? (
              <Text style={styles.applyBlocked}>
                {applyBlockMessage(mission.apply_block_reason)}
              </Text>
            ) : (
              <>
                <Text style={styles.applyMsgLabel}>Message de candidature</Text>
                <View style={styles.applyMsgBox}>
                  <Text style={styles.applyMsgText}>{applyMessage}</Text>
                </View>
                <Text style={styles.applyMsgLabel}>Proposition de prix</Text>
                <Text style={styles.applyBudgetHint}>
                  Budget client : {formatXOF(Number(mission.budget) || 0)}
                </Text>
                <Input
                  placeholder="Votre prix (FCFA)"
                  keyboardType="numeric"
                  value={proposedPrice}
                  onChangeText={setProposedPrice}
                />
                {(() => {
                  const budget = Number(mission.budget) || 0;
                  const price = Number(proposedPrice) || 0;
                  if (!budget || !price || price === budget) return null;
                  const delta = Math.abs(price - budget);
                  return (
                    <Text style={styles.priceDiff}>
                      {price > budget ? '+' : '−'}
                      {formatXOF(delta)} {price > budget ? 'au-dessus' : 'en dessous'} du budget
                    </Text>
                  );
                })()}
              </>
            )}
            <PrimaryButton
              label={showEnterpriseApply ? "Postuler pour l'entreprise" : 'Postuler'}
              loading={acting}
              disabled={mission.can_apply === false || !(Number(proposedPrice) > 0)}
              onPress={submitApplication}
            />
          </Card>
        ) : null}

        {/* Sécurisation (escrow + blockchain) */}
        {directPayment ? null : <Card>
          <Text style={styles.section}>Sécurisation</Text>
          <View style={styles.secRow}>
            <Text style={styles.secLabel}>Escrow</Text>
            <Text style={[styles.secValue, escrowFunded ? styles.secOk : null]}>{escrowLabel}</Text>
          </View>
          {mission.blockchain_status ? (
            <View style={styles.secRow}>
              <Text style={styles.secLabel}>Blockchain</Text>
              <Text style={styles.secValue}>{mission.blockchain_status}</Text>
            </View>
          ) : null}
          {mission.escrow_tx_hash ? (
            <View style={styles.secRow}>
              <Text style={styles.secLabel}>Transaction</Text>
              <Text style={styles.secHash} numberOfLines={1}>{mission.escrow_tx_hash}</Text>
            </View>
          ) : null}
        </Card>}

        {/* En attente / candidatures (client, mission financée non attribuée) */}
        {isClient && !mission.provider && mission.status === 'funded' ? (
          <View style={styles.waitBox}>
            <Text style={styles.waitTitle}>
              {pendingApplications > 0
                ? `${pendingApplications} prestataire${pendingApplications > 1 ? 's' : ''} en candidature`
                : 'En attente de prestataire'}
            </Text>
            <Text style={styles.waitText}>
              {pendingApplications > 0
                ? 'Consultez les profils et acceptez la candidature qui vous convient, ou sollicitez d\'autres prestataires.'
                : 'Consultez les candidatures ou sollicitez directement un prestataire / une entreprise.'}
            </Text>
            {pendingApplications > 0 ? (
              <PrimaryButton
                label={`Voir les ${pendingApplications} candidature${pendingApplications > 1 ? 's' : ''}`}
                onPress={() => router.push({ pathname: '/applications', params: { missionId: mission.id } })}
              />
            ) : null}
            <View style={styles.waitActions}>
              <SecondaryButton
                label="Voir les offres / négocier"
                onPress={() => router.push({ pathname: '/mission-offers', params: { missionId: mission.id } })}
              />
              <PrimaryButton
                label="Attribuer la mission"
                onPress={() => router.push({ pathname: '/providers', params: { missionId: mission.id } })}
              />
            </View>
            {directPayment ? (
              <View style={styles.waitActions}>
                {mission.boosted_until ? (
                  <Text style={styles.waitText}>
                    Mise en avant jusqu’au {new Date(mission.boosted_until).toLocaleDateString('fr-FR')}
                  </Text>
                ) : null}
                <SecondaryButton
                  label={mission.boosted_until ? 'Prolonger la mise en avant' : 'Mettre en avant'}
                  onPress={() => router.push({ pathname: '/subscription', params: { kind: 'mission_boost', missionId: mission.id } })}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Signalement (en paiement direct, il est dans la barre d'action du bas) */}
        {reportTarget && !directPayment ? (
          <SecondaryButton
            label={reportTarget.label}
            onPress={() => router.push({
              pathname: '/report',
              params: {
                userId: reportTarget.id,
                name: reportTarget.name,
                missionId: mission.id,
                side: reportTarget.side,
              },
            })}
          />
        ) : null}

        {/* Localisation */}
        {(mission.pickup_address || mission.delivery_address) ? (
          <Card>
            <Text style={styles.section}>Localisation</Text>
            <Text style={styles.locSubtitle}>
              {mission.pickup_address && mission.delivery_address
                ? 'Itinéraire retrait → livraison'
                : "Lieu d'intervention"}
            </Text>
            {(mission.pickup_latitude && mission.pickup_longitude) ||
            (mission.delivery_latitude && mission.delivery_longitude) ? (
              <Pressable style={styles.locMapBtn} onPress={openMissionMaps}>
                <View style={styles.locMapVisual}>
                  <Ionicons name="map" size={22} color={colors.primary} />
                  <Text style={styles.locMapLabel}>Voir sur la carte</Text>
                </View>
                <View style={styles.locMapCta}>
                  <Text style={styles.locMapCtaText}>Ouvrir Maps</Text>
                  <Ionicons name="open-outline" size={14} color="#fff" />
                </View>
              </Pressable>
            ) : null}
            {mission.pickup_address ? (
              <View style={styles.routeRow}>
                <View style={[styles.dot, { backgroundColor: colors.accent }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.routeTag}>Retrait</Text>
                  <Text style={styles.routeLabel}>Point de retrait</Text>
                  <Text style={styles.routeAddr}>{mission.pickup_address}</Text>
                  {pickupContact ? <Text style={styles.routeContact}>Contact : {pickupContact}</Text> : null}
                </View>
              </View>
            ) : null}
            {mission.delivery_address ? (
              <View style={[styles.routeRow, { marginTop: mission.pickup_address ? spacing.sm : 0 }]}>
                <View style={[styles.dot, { backgroundColor: colors.primary }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.routeTag}>
                    {mission.pickup_address ? 'Livraison' : 'Intervention'}
                  </Text>
                  <Text style={styles.routeLabel}>
                    {mission.pickup_address ? 'Point de livraison' : "Lieu d'intervention"}
                  </Text>
                  <Text style={styles.routeAddr}>{mission.delivery_address}</Text>
                  {deliveryContact ? <Text style={styles.routeContact}>Contact : {deliveryContact}</Text> : null}
                </View>
              </View>
            ) : null}
          </Card>
        ) : (
          <Card>
            <Text style={styles.section}>Localisation</Text>
            <Text style={styles.locSubtitle}>Mission à distance — aucun lieu physique renseigné.</Text>
          </Card>
        )}

        {/* Détails catégorie — visibles avant de postuler */}
        {mission.custom_details && mission.custom_details.length > 0 ? (
          <Card>
            <Text style={styles.section}>Détails renseignés par le client</Text>
            {mission.custom_details.map((d) => (
              <View key={d.name} style={styles.detailRow}>
                <Text style={styles.detailLabel}>{d.label}</Text>
                <Text style={styles.detailValue}>{formatDetailValue(d)}</Text>
              </View>
            ))}
          </Card>
        ) : null}

        {specialInstructions && !hasCustomSpecial ? (
          <Card>
            <Text style={styles.section}>Instructions spéciales</Text>
            <Text style={styles.routeAddr}>{specialInstructions}</Text>
          </Card>
        ) : null}

        <MissionMediaGallery
          mission={mission}
          editable={isClient}
          title={isClient ? 'Photos / documents' : 'Photos / documents du client'}
          onChanged={() => load(true)}
        />

        {mission.executing_employee && isEnterpriseReceived ? (
          <Card>
            <Text style={styles.section}>Agent assigné</Text>
            <Text style={styles.providerName}>
              {mission.executing_employee.first_name} {mission.executing_employee.last_name}
            </Text>
            {mission.executing_employee.email ? (
              <Text style={styles.clientPhone}>{mission.executing_employee.email}</Text>
            ) : null}
          </Card>
        ) : null}

        {mission.counterparty && mission.can_view_counterparty ? (
          <Card>
            <Text style={styles.section}>{isClient ? 'Prestataire' : 'Client'} — mission en cours</Text>
            <Text style={styles.providerName}>
              {mission.counterparty.first_name} {mission.counterparty.last_name}
            </Text>
            <VerifiedBadge show={isClient && mission.counterparty.verified_badge} />
            {!isClient && mission.counterparty.client_rating?.avg ? (
              <Text style={styles.clientPhone}>
                Note client {mission.counterparty.client_rating.avg.toFixed(1)}/5 ({mission.counterparty.client_rating.count} avis de prestataires)
              </Text>
            ) : null}
            {mission.counterparty.phone_number ? (
              <Text style={styles.clientPhone}>{mission.counterparty.phone_number}</Text>
            ) : null}
            {mission.counterparty.email ? (
              <Text style={styles.clientPhone}>{mission.counterparty.email}</Text>
            ) : null}
            {mission.counterparty.city ? (
              <Text style={styles.clientPhone}>{mission.counterparty.city}</Text>
            ) : null}
            {mission.counterparty.reputation_score != null ? (
              <Text style={styles.clientPhone}>
                Réputation {Math.round(mission.counterparty.reputation_score)}/100
              </Text>
            ) : null}
            {mission.counterparty.bio ? (
              <Text style={styles.desc}>{mission.counterparty.bio}</Text>
            ) : null}
          </Card>
        ) : null}

        {mission.provider && isClient && !mission.can_view_counterparty ? (
          <Card>
            <Text style={styles.section}>Prestataire assigné</Text>
            <Text style={styles.providerName}>
              {mission.provider.first_name} {mission.provider.last_name}
            </Text>
            {mission.provider.id ? (
              <SecondaryButton
                label="Voir le profil"
                onPress={() => router.push(`/provider/${mission.provider!.id}`)}
              />
            ) : null}
          </Card>
        ) : null}

        {mission.status === 'in_progress' && mission.revision_requested ? (
          <View style={styles.revisionBanner}>
            <Text style={styles.revisionTitle}>Correction demandée par le client</Text>
            {mission.revision_reason ? <Text style={styles.revisionText}>{mission.revision_reason}</Text> : null}
            <Text style={styles.revisionHint}>Corrigez puis soumettez à nouveau vos preuves.</Text>
          </View>
        ) : null}

        {showProofs && id ? (
          <ProofSection
            missionId={id}
            canUpload={isProvider && ['in_progress', 'provider_done', 'submitted'].includes(mission.status)}
          />
        ) : null}

        {showChat && id ? (
          <Card>
            <Text style={styles.section}>Messagerie mission</Text>
            <MissionChat missionId={id} currentUserId={user?.id} />
          </Card>
        ) : null}

        {isClient && mission.refund_pending ? (
          <Card style={styles.expiryAlert}>
            <Text style={styles.expiryAlertTitle}>Remboursement en cours</Text>
            <Text style={styles.expiryAlertText}>
              Le remboursement Mobile Money n'a pas encore abouti. Une nouvelle tentative est faite
              automatiquement.
            </Text>
          </Card>
        ) : null}

        {isClient && isExpired ? (
          <Card style={styles.expiredInfo}>
            <Text style={[styles.expiryAlertTitle, styles.expiredTitle]}>Mission expirée</Text>
            <Text style={[styles.expiryAlertText, styles.expiredTitle]}>
              {mission.refund_pending
                ? "L'échéance est passée sans prestataire. Votre remboursement est en cours."
                : "L'échéance est passée sans prestataire. Les fonds éventuellement versés vous ont été remboursés."}
            </Text>
          </Card>
        ) : null}

        {showCancelResponse ? (
          <Card style={styles.expiryAlert}>
            <Text style={styles.expiryAlertTitle}>Le client demande l'annulation</Text>
            <Text style={styles.expiryAlertText}>
              L'échéance est dépassée. Si vous acceptez, la mission est annulée, le client est remboursé
              et votre caution vous est restituée moins 20 %. Si vous refusez, un litige est ouvert.
            </Text>
            {mission.cancel_request_reason ? (
              <Text style={styles.expiryReason}>« {mission.cancel_request_reason} »</Text>
            ) : null}
            {mission.cancel_request_due_at ? (
              <Text style={styles.expiryDue}>
                Répondez avant le {formatDue(mission.cancel_request_due_at)} — sinon litige automatique
              </Text>
            ) : null}
            <Input
              value={refuseMessage}
              onChangeText={setRefuseMessage}
              placeholder="Votre position en cas de refus (optionnel)"
              multiline
            />
            <PrimaryButton label="Accepter l'annulation" loading={acting} onPress={() => respondCancel(true)} />
            <SecondaryButton label="Refuser et ouvrir un litige" onPress={() => respondCancel(false)} />
          </Card>
        ) : null}

        {showLateNotice ? (
          <Card style={styles.expiryAlert}>
            <Text style={styles.expiryAlertTitle}>
              {cancelPending ? 'Annulation demandée par le client' : 'Mission en retard'}
            </Text>
            <Text style={styles.expiryAlertText}>
              {cancelPending
                ? `L'échéance est dépassée et le client demande l'annulation. ${
                    mission.assigned_enterprise_name || "L'entreprise"
                  } doit accepter ou refuser (un refus ouvre un litige).`
                : "L'échéance est dépassée. Terminez la mission ou demandez au client de la prolonger : il peut aussi demander l'annulation."}
            </Text>
          </Card>
        ) : null}

        {expiryMode ? (
          <Card style={styles.expiryAlert}>
            <Text style={styles.expiryAlertTitle}>{expiryCopy[expiryMode].title}</Text>
            <Text style={styles.expiryAlertText}>{expiryCopy[expiryMode].text}</Text>
            {expiryMode === 'cancel_pending' && mission.cancel_request_due_at ? (
              <Text style={styles.expiryDue}>Réponse attendue avant le {formatDue(mission.cancel_request_due_at)}</Text>
            ) : mission.expiry_decision_due_at && expiryMode !== 'late' ? (
              <Text style={styles.expiryDue}>Décision avant le {formatDue(mission.expiry_decision_due_at)}</Text>
            ) : null}

            {showCancelReason ? (
              <>
                <Text style={styles.extendLabel}>Motif de l'annulation</Text>
                <Input
                  value={cancelReason}
                  onChangeText={setCancelReason}
                  placeholder="Ex. : prestation non livrée à temps"
                  multiline
                />
                <PrimaryButton label="Envoyer la demande" loading={acting} onPress={requestLateCancel} />
                <SecondaryButton label="Retour" onPress={() => setShowCancelReason(false)} />
              </>
            ) : showExtendForm ? (
              <>
                <Text style={styles.extendLabel}>Nouvelle échéance</Text>
                <DateField
                  value={extendDate}
                  onChange={setExtendDate}
                  minimumDate={new Date()}
                  placeholder="Choisir la date"
                />
                <TimeField value={extendTime} onChange={setExtendTime} placeholder="Choisir l'heure" />
                <PrimaryButton
                  label="Confirmer la prolongation"
                  loading={acting}
                  onPress={continueAfterExpiry}
                />
                <SecondaryButton label="Retour" onPress={() => setShowExtendForm(false)} />
              </>
            ) : (
              <>
                <PrimaryButton
                  label="Prolonger la mission"
                  onPress={() => {
                    setExtendDate(defaultExtendDate());
                    setShowExtendForm(true);
                  }}
                />
                {expiryMode === 'late' ? (
                  <SecondaryButton label={expiryCopy.late.cancelLabel} onPress={() => setShowCancelReason(true)} />
                ) : expiryMode === 'no_provider' || expiryMode === 'not_started' ? (
                  <SecondaryButton
                    label={expiryCopy[expiryMode].cancelLabel}
                    onPress={() => cancelAfterExpiry(expiryMode)}
                  />
                ) : null}
              </>
            )}
          </Card>
        ) : null}

        {/* Actions */}
        <View style={styles.actions}>
        {/* Financement requis : mission créée mais pas encore payée */}
        {isClient && mission.status === 'pending' && mission.payment_id && (
          <Card>
            <Text style={styles.section}>Paiement Mobile Money requis</Text>
            <Text style={styles.payHint}>
              Financez la mission pour la publier et la rendre visible aux prestataires.
            </Text>
            {phoneValidation ? (
              <Text style={styles.payHint}>
                {paymentWaiting
                  ? 'En attente du paiement sur la page Jɛmɛnipay…'
                  : 'La page de paiement sécurisée Jɛmɛnipay va s’ouvrir (Orange Money ou Moov Money).'}
              </Text>
            ) : (
              <Input
                placeholder="Code de confirmation (test : 1234)"
                keyboardType="number-pad"
                value={otp}
                onChangeText={setOtp}
              />
            )}
            <PrimaryButton
              label="Confirmer le paiement"
              loading={acting}
              onPress={confirmMissionPayment}
            />
          </Card>
        )}

        {isClient && !mission.provider && mission.status === 'funded' && (
          <>
            <PrimaryButton
              label={
                pendingApplications > 0
                  ? `Voir les ${pendingApplications} candidature${pendingApplications > 1 ? 's' : ''}`
                  : 'Voir les candidatures'
              }
              onPress={() => router.push({ pathname: '/applications', params: { missionId: mission.id } })}
            />
            <SecondaryButton
              label="Solliciter un prestataire"
              onPress={() => router.push({ pathname: '/providers', params: { missionId: mission.id } })}
            />
            <SecondaryButton
              label="Sollicitations envoyées"
              onPress={() => router.push('/solicitations')}
            />
          </>
        )}

        {isClient && mission.status === 'submitted' && (
          <PrimaryButton
            label={directPayment ? 'Valider le travail' : 'Valider et libérer le paiement'}
            loading={acting}
            onPress={() => runAction(
              directPayment ? 'Travail validé. Payez maintenant le prestataire.' : 'Mission validée — paiement libéré',
              () => validateMission(mission.id),
            )}
          />
        )}

        {directPayment && mission.provider && ['submitted', 'completed'].includes(mission.status) && (isClient || isProvider || isEnterpriseReceived) ? (
          <Card>
            <Text style={styles.section}>Paiement direct</Text>
            {mission.direct_payment_status === 'confirmed' ? (
              <Text style={styles.secValue}>Paiement confirmé par le prestataire.</Text>
            ) : isClient ? (
              mission.direct_payment_status === 'declared' ? (
                <Text style={styles.secValue}>Paiement déclaré. En attente de la confirmation du prestataire.</Text>
              ) : (
                <>
                  <Text style={styles.secLabel}>Payez le prestataire directement, puis indiquez comment :</Text>
                  {DIRECT_PAYMENT_METHODS.map((m) => (
                    <SecondaryButton
                      key={m.value}
                      label={`J'ai payé : ${m.label}`}
                      onPress={() => runAction('Paiement déclaré. Le prestataire va le confirmer.', () => declareDirectPayment(mission.id, m.value))}
                    />
                  ))}
                </>
              )
            ) : (
              <>
                {mission.direct_payment_status === 'declared' ? (
                  <Text style={styles.secLabel}>Le client indique vous avoir payé. Confirmez quand vous avez reçu l'argent.</Text>
                ) : null}
                <PrimaryButton
                  label="J'ai reçu le paiement"
                  loading={acting}
                  onPress={() => runAction('Paiement confirmé. Merci !', () => confirmDirectPaymentReceived(mission.id))}
                />
              </>
            )}
          </Card>
        ) : null}

        {directPayment && isProvider && mission.status === 'accepted' && !isEnterpriseReceived ? (
          <Card>
            <Text style={styles.secLabel}>
              Convenez des détails avec le client, puis démarrez. Le client vous paie directement à la fin.
            </Text>
            <PrimaryButton
              label="Démarrer la mission"
              loading={acting}
              onPress={() => runAction('Mission démarrée', () => startMission(mission.id))}
            />
          </Card>
        ) : null}

        {isClient && canRate && (
          <PrimaryButton label="Noter le prestataire" onPress={openRating} />
        )}

        {isProvider && mission.status === 'in_progress' && !isEnterpriseReceived ? (
          <SecondaryButton
            label="Abandonner la mission"
            onPress={() =>
              Alert.alert(
                'Abandonner ?',
                directPayment
                  ? 'La mission sera annulée et cela comptera dans votre réputation.'
                  : 'Les fonds seront remboursés au client et votre caution sera confisquée.',
                [
                  { text: 'Non', style: 'cancel' },
                  {
                    text: 'Abandonner',
                    style: 'destructive',
                    onPress: () =>
                      runAction('Mission annulée', () =>
                        cancelMission(mission.id, 'Abandon de la mission par le prestataire'),
                      ),
                  },
                ],
              )
            }
          />
        ) : null}

        {isClient &&
          !mission.expiry_decision_pending &&
          ['draft', 'pending', 'funded', 'accepted'].includes(mission.status) && (
          <SecondaryButton
            label="Annuler la mission"
            onPress={() =>
              Alert.alert('Confirmation', 'Annuler cette mission ?', [
                { text: 'Non', style: 'cancel' },
                {
                  text: 'Oui',
                  style: 'destructive',
                  onPress: () => runAction('Mission annulée', () => cancelMission(mission.id)),
                },
              ])
            }
          />
        )}

        {(showProviderApply || (showEnterpriseApply && !isEnterpriseReceived)) && (
          <PrimaryButton
            label={showEnterpriseApply ? "Postuler pour l'entreprise" : 'Postuler'}
            loading={acting}
            disabled={mission.can_apply === false || !(Number(proposedPrice) > 0)}
            onPress={submitApplication}
          />
        )}

        {showApplicationPending && (
          <Card style={styles.appliedBoxInline}>
            <Text style={styles.appliedTitle}>Candidature en attente</Text>
            <Text style={styles.appliedText}>Le client examinera votre profil.</Text>
          </Card>
        )}

        {isEnterpriseReceived && mission.status === 'accepted' && !mission.deposit_paid && (
          <Card style={styles.depositAlert}>
            <View style={styles.alertHead}>
              <Ionicons name="time" size={16} color="#9A3412" />
              <Text style={styles.depositAlertTitle}>Caution entreprise requise</Text>
            </View>
            <Text style={styles.depositAlertText}>
              Déposez la caution depuis le solde entreprise avant d'assigner un employé.
            </Text>
            <PrimaryButton
              label={`Déposer la caution${mission.required_deposit ? ` (${formatXOF(mission.required_deposit)})` : ''}`}
              loading={acting}
              onPress={goToDeposit}
            />
            <SecondaryButton label="Alimenter le solde" onPress={() => router.push('/deposit')} />
          </Card>
        )}

        {isEnterpriseReceived && mission.status === 'accepted' && mission.deposit_paid && !mission.executing_employee && (
          <PrimaryButton
            label="Assigner un employé"
            onPress={() => setShowAssignModal(true)}
          />
        )}

        {isProvider && mission.status === 'accepted' && !mission.deposit_paid && (
          <Card style={styles.depositAlert}>
            <View style={styles.alertHead}>
              <Ionicons name="time" size={16} color="#9A3412" />
              <Text style={styles.depositAlertTitle}>Caution requise</Text>
            </View>
            <Text style={styles.depositAlertText}>
              Votre candidature a été acceptée. Déposez{' '}
              {mission.required_deposit ? formatXOF(mission.required_deposit) : 'la caution'}
              {mission.deposit_policy?.deposit_reason ? `. ${mission.deposit_policy.deposit_reason}` : ''}
              {mission.deposit_deadline
                ? ` avant ${new Date(mission.deposit_deadline).toLocaleString('fr-FR', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : ''}{' '}
              — la mission démarrera automatiquement.
            </Text>
            <PrimaryButton
              label="Déposer la caution et démarrer"
              loading={acting}
              onPress={goToDeposit}
            />
          </Card>
        )}

        {isProvider && mission.status === 'in_progress' && (
          <>
            <PrimaryButton label="Partager ma position GPS" loading={gpsSending} onPress={shareGps} />
            <PrimaryButton
              label="Finaliser et soumettre les preuves"
              loading={acting}
              onPress={() => runAction('Preuves soumises au client', () => submitProof(mission.id))}
            />
          </>
        )}

        {isProvider && canRate && (
          <PrimaryButton label="Noter le client" onPress={openRating} />
        )}

        {/* Shared actions */}
        {canTrack && (
          <SecondaryButton
            label="Suivi GPS en direct"
            onPress={() => router.push(`/tracking/${mission.id}`)}
          />
        )}

        {canDispute && (
          <SecondaryButton
            label="Ouvrir un litige"
            onPress={() =>
              router.push({
                pathname: '/disputes/new',
                params: { missionId: mission.id, missionTitle: mission.title },
              })
            }
          />
        )}

        {isClient && mission.payment_id && mission.payment_status === 'pending' && (
          <SecondaryButton label="Voir les paiements" onPress={() => router.push('/payments')} />
        )}
        </View>

        <AssignEmployeeModal
          visible={showAssignModal}
          missionId={mission.id}
          missionTitle={mission.title}
          onClose={() => setShowAssignModal(false)}
          onAssigned={() => load()}
          onAssign={async (payload) => {
            if (payload.mode === 'team') {
              await createAssignment({
                mission: mission.id,
                team: payload.teamId,
                lead_employee: payload.leadEmployeeId,
              });
            } else {
              await createAssignment({
                mission: mission.id,
                employee: payload.employeeId,
                is_lead: true,
              });
            }
          }}
        />
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  revisionBanner: {
    backgroundColor: '#FFFAEB', borderColor: '#FEDF89', borderWidth: 1, borderRadius: 14,
    padding: 14, marginBottom: 12,
  },
  revisionTitle: { color: '#7A2E0E', fontWeight: '800', fontSize: 14 },
  revisionText: { color: '#7A2E0E', fontSize: 13, marginTop: 4, lineHeight: 18 },
  revisionHint: { color: '#93370D', fontSize: 12, marginTop: 6 },
  hero: {
    borderRadius: 26,
    padding: spacing.lg,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  heroOrb: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    top: -90,
    right: -70,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: 12,
  },
  heroThumb: {
    padding: 3,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  categoryPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  categoryText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  title: { fontSize: 22, fontWeight: '800', color: '#fff', letterSpacing: -0.3 },
  desc: { marginTop: spacing.sm, color: 'rgba(255,255,255,0.85)', lineHeight: 21, fontSize: 14 },
  heroProgress: { marginTop: spacing.md },
  heroProgressHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  heroProgressLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600' },
  heroProgressPct: { color: '#fff', fontSize: 12, fontWeight: '800' },
  heroProgressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.25)',
    overflow: 'hidden',
  },
  heroProgressFill: { height: '100%', borderRadius: 3, backgroundColor: '#fff' },
  reqRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.md },
  reqChip: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  metricBox: {
    flex: 1,
    minWidth: '30%',
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricHighlight: {
    borderColor: '#DDD6FE',
    backgroundColor: colors.primaryLight,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  metricValue: { fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 4 },
  metricSub: { fontSize: 10.5, color: colors.danger, fontWeight: '700', marginTop: 2 },
  statusBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusText: { fontSize: 11, fontWeight: '700' },
  section: { fontWeight: '800', marginBottom: spacing.sm, color: colors.text, fontSize: 15, letterSpacing: -0.2 },
  routeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  routeLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' },
  routeAddr: { fontSize: 14, color: colors.text, marginTop: 2 },
  routeContact: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  detailLabel: { flex: 1, fontSize: 13, color: colors.textMuted, fontWeight: '600' },
  detailValue: { flex: 1.2, fontSize: 14, color: colors.text, textAlign: 'right' },
  providerName: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  secRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  secLabel: { color: colors.textMuted, fontSize: 14 },
  secValue: { color: colors.text, fontWeight: '700', fontSize: 14 },
  secOk: { color: colors.success },
  secHash: { color: colors.textMuted, fontSize: 11, flex: 1, textAlign: 'right', marginLeft: spacing.md },
  waitBox: {
    backgroundColor: colors.warningLight,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#f59e0b',
  },
  waitTitle: { fontWeight: '800', color: '#92400e', fontSize: 15, marginBottom: 4 },
  clientCard: { marginBottom: spacing.md },
  clientLock: { fontSize: 12, color: colors.textMuted, marginTop: 4, lineHeight: 17 },
  applyCard: {
    marginBottom: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  applyTitle: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 6 },
  applyHint: { fontSize: 13, color: colors.textMuted, lineHeight: 19, marginBottom: spacing.md },
  applyMultiHint: { fontSize: 12, color: colors.primary, fontWeight: '600', marginBottom: spacing.sm },
  applyBlocked: { fontSize: 12, color: colors.danger, fontWeight: '600', marginBottom: spacing.sm },
  applyMsgLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginBottom: 6,
    marginTop: 4,
  },
  applyMsgBox: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: spacing.sm,
  },
  applyMsgText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  applyBudgetHint: { fontSize: 12, color: colors.textMuted, marginBottom: 6 },
  priceDiff: { fontSize: 12, fontWeight: '700', color: colors.primary, marginBottom: spacing.sm },
  locSubtitle: { fontSize: 13, color: colors.textMuted, marginBottom: spacing.sm },
  locMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    overflow: 'hidden',
    marginBottom: spacing.md,
    backgroundColor: colors.primarySoft,
  },
  locMapVisual: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  locMapLabel: { fontSize: 13, fontWeight: '700', color: colors.text },
  locMapCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    margin: 8,
    borderRadius: radius.md,
  },
  locMapCtaText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  routeTag: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginBottom: 2,
  },
  appliedBox: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  appliedBoxInline: {
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primary,
    marginBottom: spacing.sm,
  },
  appliedTitle: { fontWeight: '800', color: colors.primaryDark, fontSize: 15, marginBottom: 4 },
  appliedText: { fontSize: 13, color: colors.primaryDark, lineHeight: 18 },
  waitText: { color: '#92400e', fontSize: 13, lineHeight: 19, marginBottom: spacing.sm },
  waitActions: { gap: spacing.sm, marginTop: spacing.xs },
  payHint: { color: colors.textMuted, fontSize: 13, lineHeight: 19, marginBottom: spacing.sm },
  clientRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  clientAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientInitials: { color: colors.primary, fontWeight: '800', fontSize: 15 },
  clientPhone: { fontSize: 13, color: colors.textMuted },
  actions: { marginTop: spacing.sm, gap: 4 },
  depositAlert: { backgroundColor: '#FFF7ED', borderWidth: 1, borderColor: '#FED7AA' },
  alertHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  depositAlertTitle: { fontWeight: '800', color: '#9A3412', fontSize: 15 },
  depositAlertText: { color: '#C2410C', fontSize: 13, lineHeight: 19, marginBottom: spacing.sm },
  expiryAlert: {
    backgroundColor: colors.warningLight,
    borderWidth: 1,
    borderColor: '#f59e0b',
    marginBottom: spacing.md,
  },
  expiryAlertTitle: { fontWeight: '800', color: '#92400e', fontSize: 15, marginBottom: 4 },
  expiryAlertText: { color: '#92400e', fontSize: 13, lineHeight: 19, marginBottom: spacing.sm },
  expiryDue: { color: '#92400e', fontSize: 12, fontWeight: '700', marginBottom: spacing.sm },
  expiryReason: { color: '#92400e', fontSize: 13, fontStyle: 'italic', marginBottom: spacing.sm },
  expiredTitle: { color: '#065f46' },
  extendLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  expiredInfo: {
    backgroundColor: colors.successLight,
    borderWidth: 1,
    borderColor: colors.success,
    marginBottom: spacing.md,
  },
});
