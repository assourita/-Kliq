import { useCallback, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ListRenderItem,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { PrimaryButton } from './buttons';
import { MissionThumb } from './premium';
import { BrandMark } from './BrandMark';
import { useDirectPayment } from '../api/paymentMode';
import { colors, gradients, radius, shadowSoft as shadow, spacing } from '../constants/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BG = colors.background;

type SlideId = 'discover' | 'trust' | 'escrow' | 'deliver';

interface OnboardingSlide {
  id: SlideId;
  title: string;
  description: string;
}

const DIRECT_ESCROW_SLIDE: OnboardingSlide = {
  id: 'escrow',
  title: 'Payez directement',
  description:
    'Rien à payer à l’avance : le client paie le prestataire à la fin, en espèces ou par Mobile Money. Sans commission.',
};

const SLIDES: OnboardingSlide[] = [
  {
    id: 'discover',
    title: 'Des missions. Des opportunités.',
    description: 'Trouvez ou publiez facilement des missions rémunérées près de chez vous.',
  },
  {
    id: 'trust',
    title: 'La confiance avant tout',
    description:
      "Consultez les profils, les compétences, les évaluations et la vérification d'identité avant de choisir.",
  },
  {
    id: 'escrow',
    title: 'Paiements sécurisés',
    description:
      'Votre argent est bloqué jusqu’à la validation de la mission, pour protéger le client comme le prestataire.',
  },
  {
    id: 'deliver',
    title: 'Travaillez en toute confiance',
    description:
      'Suivez vos missions, partagez vos preuves, recevez votre paiement et développez votre réputation.',
  },
];

function MissionBubble({ label, amount, top, left }: { label: string; amount: string; top: number; left: number }) {
  return (
    <View style={[styles.bubble, shadow, { top, left }]}>
      <Text style={styles.bubbleLabel} numberOfLines={1}>{label}</Text>
      <Text style={styles.bubbleAmount}>{amount}</Text>
    </View>
  );
}

function IllustrateDiscover() {
  return (
    <View style={styles.illuWrap}>
      <View style={styles.phone}>
        <View style={styles.phoneNotch} />
        <Text style={styles.phoneTitle}>Missions près de vous</Text>
        {[
          { t: 'Livraison de colis', c: '#FFF7ED' },
          { t: 'Réparation', c: '#EFF6FF' },
          { t: 'Ménage', c: '#ECFEFF' },
          { t: 'Jardinage', c: '#F0FDF4' },
          { t: 'Déménagement', c: '#F5F3FF' },
        ].map((row) => (
          <View key={row.t} style={[styles.phoneRow, { backgroundColor: row.c }]}>
            <MissionThumb category={row.t} size={22} />
            <Text style={styles.phoneRowText} numberOfLines={1}>{row.t}</Text>
          </View>
        ))}
      </View>
      <MissionBubble label="Livraison de documents" amount="5 000 FCFA" top={8} left={-8} />
      <MissionBubble label="Réparation" amount="15 000 FCFA" top={108} left={SCREEN_WIDTH > 380 ? 210 : 175} />
      <MissionBubble label="Courses" amount="7 500 FCFA" top={210} left={-4} />
    </View>
  );
}

function IllustrateTrust() {
  return (
    <View style={styles.illuWrap}>
      <View style={styles.trustFlow}>
        <View style={styles.trustNode}>
          <View style={styles.trustNodeIcon}>
            <Ionicons name="person" size={18} color={colors.primary} />
          </View>
          <Text style={styles.trustNodeLabel}>Client</Text>
        </View>
        <Ionicons name="arrow-down" size={16} color={colors.primary} />
        <View style={[styles.trustMission, shadow]}>
          <Ionicons name="cube" size={16} color={colors.primary} />
          <Text style={styles.trustMissionText}>Mission</Text>
        </View>
        <Ionicons name="arrow-down" size={16} color={colors.primary} />
        <View style={[styles.providerCard, shadow]}>
          <View style={styles.providerTop}>
            <View style={styles.providerAvatar}>
              <Text style={styles.providerAvatarText}>AT</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.providerName}>Aïssata T.</Text>
              <View style={styles.inlineRow}>
                <Ionicons name="star" size={11} color="#F59E0B" />
                <Text style={styles.providerMeta}>4.8 · 125 missions</Text>
              </View>
            </View>
          </View>
          <View style={styles.verifiedPill}>
            <Ionicons name="shield-checkmark" size={11} color="#15803D" />
            <Text style={styles.verifiedText}>Identité vérifiée</Text>
          </View>
        </View>
      </View>
      <View style={styles.providerStrip}>
        {['MK', 'ST', 'IB'].map((ini, i) => (
          <View key={ini} style={[styles.miniCard, shadow, i === 1 && styles.miniCardActive]}>
            <View style={styles.miniAvatar}>
              <Text style={styles.miniAvatarText}>{ini}</Text>
            </View>
            <View style={styles.inlineRow}>
              <Ionicons name="star" size={10} color="#F59E0B" />
              <Text style={styles.miniStars}>{(4.6 + i * 0.1).toFixed(1)}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function IllustrateEscrow() {
  const direct = useDirectPayment();
  return (
    <View style={styles.illuWrap}>
      <View style={[styles.escrowCard, shadow]}>
        <Text style={styles.escrowRole}>CLIENT</Text>
        <Text style={styles.escrowMoney}>5 000 FCFA</Text>
        <View style={styles.escrowLine} />
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.lockCircle}>
          <Ionicons name={direct ? 'hand-left' : 'lock-closed'} size={24} color="#fff" />
        </LinearGradient>
        <Text style={styles.escrowLabel}>{direct ? 'PAIEMENT DIRECT' : 'ESCROW BLOCKTASK'}</Text>
        <Text style={styles.escrowHint}>{direct ? 'Espèces ou Mobile Money, à la fin' : 'Fonds bloqués jusqu’à validation'}</Text>
        <View style={styles.escrowLine} />
        <View style={styles.escrowDone}>
          <Ionicons name="checkmark-circle" size={13} color="#15803D" />
          <Text style={styles.escrowDoneText}>Mission terminée</Text>
        </View>
        <Text style={styles.escrowRole}>PRESTATAIRE</Text>
        <View style={styles.payReleased}>
          <Ionicons name="wallet" size={15} color={colors.primaryDark} />
          <Text style={styles.payReleasedText}>{direct ? 'Payé par le client' : 'Paiement libéré'}</Text>
        </View>
      </View>
    </View>
  );
}

function IllustrateDeliver() {
  const steps: { icon: keyof typeof Ionicons.glyphMap; t: string }[] = [
    { icon: 'location', t: 'GPS actif' },
    { icon: 'camera', t: 'Preuve photo' },
    { icon: 'checkmark-done', t: 'Validation' },
    { icon: 'star', t: 'Notation' },
  ];
  return (
    <View style={styles.illuWrap}>
      <View style={styles.stepsGrid}>
        {steps.map((s) => (
          <View key={s.t} style={[styles.stepTile, shadow]}>
            <View style={styles.stepIcon}>
              <Ionicons name={s.icon} size={20} color={colors.primary} />
            </View>
            <Text style={styles.stepLabel}>{s.t}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.pipeline, shadow]}>
        {['Mission', 'Validation', 'Paiement', 'Réputation'].map((label, i) => (
          <View key={label} style={styles.pipelineItem}>
            <View style={[styles.pipelineDot, i === 3 && styles.pipelineDotLast]}>
              {i === 3 ? (
                <Ionicons name="star" size={11} color="#fff" />
              ) : (
                <Text style={styles.pipelineDotText}>{i + 1}</Text>
              )}
            </View>
            <Text style={styles.pipelineLabel}>{label}</Text>
            {i < 3 ? <Ionicons name="chevron-forward" size={11} color={colors.primary} style={{ marginHorizontal: 2 }} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

function SlideVisual({ id }: { id: SlideId }) {
  switch (id) {
    case 'discover':
      return <IllustrateDiscover />;
    case 'trust':
      return <IllustrateTrust />;
    case 'escrow':
      return <IllustrateEscrow />;
    case 'deliver':
      return <IllustrateDeliver />;
  }
}

export function OnboardingCarousel() {
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<OnboardingSlide>>(null);
  const [index, setIndex] = useState(0);
  const direct = useDirectPayment();
  const slides = direct ? SLIDES.map((sl) => (sl.id === 'escrow' ? DIRECT_ESCROW_SLIDE : sl)) : SLIDES;
  const isLast = index === SLIDES.length - 1;

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    if (i >= 0 && i < SLIDES.length) setIndex(i);
  }, []);

  const goNext = () => {
    if (isLast) {
      router.push('/register');
      return;
    }
    listRef.current?.scrollToIndex({ index: index + 1, animated: true });
  };

  const renderItem: ListRenderItem<OnboardingSlide> = ({ item }) => (
    <View style={[styles.slide, { width: SCREEN_WIDTH }]}>
      <View style={styles.glow} />
      <SlideVisual id={item.id} />
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.description}>{item.description}</Text>
    </View>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) }]}>
      <View style={styles.topBar}>
        <View style={styles.brandMark}>
          <BrandMark size={30} />
          <Text style={styles.brandText}>BlockTask</Text>
        </View>
        {!isLast ? (
          <Pressable
            onPress={() => listRef.current?.scrollToIndex({ index: SLIDES.length - 1, animated: true })}
            hitSlop={12}
          >
            <Text style={styles.skip}>Passer</Text>
          </Pressable>
        ) : (
          <View style={{ width: 56 }} />
        )}
      </View>

      <FlatList
        ref={listRef}
        style={styles.list}
        data={slides}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        getItemLayout={(_, i) => ({ length: SCREEN_WIDTH, offset: SCREEN_WIDTH * i, index: i })}
      />

      <View style={styles.footer}>
        <View style={styles.dots}>
          {slides.map((slide, i) => (
            <View key={slide.id} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>

        {isLast ? (
          <View style={styles.ctaLast}>
            <PrimaryButton label="Commencer" onPress={() => router.push('/register')} />
            <Pressable onPress={() => router.push('/login')} style={styles.loginLink}>
              <Text style={styles.loginLinkText}>
                Déjà un compte ? <Text style={styles.loginLinkAccent}>Se connecter</Text>
              </Text>
            </Pressable>
          </View>
        ) : (
          <PrimaryButton label="Continuer" onPress={goNext} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  brandMark: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandSquare: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    alignSelf: 'center',
    top: '8%',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: '#EEEBFF',
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  trustNodeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  stepIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  brandText: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  skip: { color: colors.textMuted, fontWeight: '600', fontSize: 14 },
  list: { flex: 1 },
  slide: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  illuWrap: {
    height: 300,
    marginBottom: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: spacing.sm,
    lineHeight: 32,
  },
  description: {
    fontSize: 15,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: spacing.sm,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D8DCE6',
  },
  dotActive: {
    width: 22,
    backgroundColor: colors.primary,
  },
  ctaLast: { gap: spacing.sm },
  loginLink: { alignItems: 'center', paddingVertical: 6 },
  loginLinkText: { color: colors.textMuted, fontSize: 14 },
  loginLinkAccent: { color: colors.primary, fontWeight: '700' },

  /* Discover */
  phone: {
    width: 186,
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 12,
    ...shadow,
  },
  phoneNotch: {
    alignSelf: 'center',
    width: 48,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginBottom: 10,
  },
  phoneTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 8,
    marginBottom: 6,
  },
  phoneEmoji: { fontSize: 13 },
  phoneRowText: { fontSize: 12, fontWeight: '700', color: colors.text },
  bubble: {
    position: 'absolute',
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    maxWidth: 150,
  },
  bubbleLabel: { fontSize: 10, color: colors.textMuted, fontWeight: '600' },
  bubbleAmount: { fontSize: 12, fontWeight: '800', color: colors.primary, marginTop: 2 },

  /* Trust */
  trustFlow: { alignItems: 'center', gap: 4 },
  trustNode: { alignItems: 'center' },
  trustEmoji: { fontSize: 22 },
  trustNodeLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, marginTop: 2 },
  trustArrow: { color: colors.primary, fontWeight: '800', fontSize: 14 },
  trustMission: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.primaryLight,
  },
  trustMissionText: { fontWeight: '800', color: colors.primary, fontSize: 13 },
  providerCard: {
    width: 240,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 12,
    marginTop: 4,
  },
  providerTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  providerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  providerAvatarText: { color: colors.primary, fontWeight: '800', fontSize: 13 },
  providerName: { fontWeight: '800', color: colors.text, fontSize: 14 },
  providerMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: colors.successLight,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  verifiedText: { color: '#047857', fontWeight: '700', fontSize: 11 },
  providerStrip: { flexDirection: 'row', gap: 8, marginTop: 14 },
  miniCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 8,
    alignItems: 'center',
    minWidth: 64,
  },
  miniCardActive: { borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.primarySoft },
  miniAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  miniAvatarText: { fontSize: 10, fontWeight: '800', color: colors.primary },
  miniStars: { fontSize: 10, fontWeight: '700', color: colors.textMuted },

  /* Escrow */
  escrowCard: {
    width: '92%',
    maxWidth: 300,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: 'center',
  },
  escrowRole: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 1,
  },
  escrowMoney: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
    marginTop: 4,
    marginBottom: 8,
  },
  escrowLine: {
    width: 2,
    height: 14,
    backgroundColor: colors.primaryLight,
    marginVertical: 4,
  },
  lockCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  lockEmoji: { fontSize: 24 },
  escrowLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.6,
    marginTop: 6,
  },
  escrowHint: { fontSize: 11, color: colors.textMuted, marginTop: 2, marginBottom: 4 },
  escrowDone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.successLight,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginVertical: 6,
  },
  escrowDoneText: { color: '#047857', fontWeight: '700', fontSize: 12 },
  payReleased: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    backgroundColor: colors.primaryLight,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  payReleasedText: { color: colors.primaryDark, fontWeight: '800', fontSize: 13 },

  /* Deliver */
  stepsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
    width: '100%',
    maxWidth: 300,
  },
  stepTile: {
    width: '45%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
  },
  stepEmoji: { fontSize: 22, marginBottom: 6 },
  stepLabel: { fontSize: 12, fontWeight: '700', color: colors.text },
  pipeline: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  pipelineItem: { flexDirection: 'row', alignItems: 'center' },
  pipelineDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pipelineDotLast: { backgroundColor: colors.success },
  pipelineDotText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  pipelineLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textMuted,
    marginLeft: 4,
    maxWidth: 52,
  },
  pipelineArrow: { color: colors.primary, marginHorizontal: 3, fontWeight: '800', fontSize: 11 },
});
