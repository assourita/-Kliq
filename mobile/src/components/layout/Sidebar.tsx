import { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useSidebar } from '../../context/SidebarContext';
import { mediaUrl } from '../../constants/config';
import { BrandMark } from '../BrandMark';
import { useDirectPayment } from '../../api/paymentMode';
import { colors, gradients, spacing } from '../../constants/theme';

import { sectionsFor, type IconName, type NavItem } from '../../navigation/navConfig';

const ROLE_LABELS: Record<string, string> = {
  client: 'Client',
  provider: 'Prestataire',
  enterprise: 'Entreprise',
  admin: 'Administrateur',
};

const SCREEN_WIDTH = Dimensions.get('window').width;
const PANEL_WIDTH = Math.min(320, Math.round(SCREEN_WIDTH * 0.82));

export function Sidebar() {
  const insets = useSafeAreaInsets();
  const { isOpen, close } = useSidebar();
  const { user, activeRole } = useAuth();
  const pathname = usePathname();
  const directPayment = useDirectPayment();
  const translateX = useRef(new Animated.Value(-PANEL_WIDTH)).current;
  const backdrop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: isOpen ? 0 : -PANEL_WIDTH,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdrop, {
        toValue: isOpen ? 1 : 0,
        duration: 260,
        useNativeDriver: true,
      }),
    ]).start();
  }, [isOpen, translateX, backdrop]);

  if (!user) return null;

  const sections = sectionsFor(activeRole, directPayment);

  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.match || (item.match === '/' && pathname === '/(tabs)');
    if (item.match === '/employees' && (pathname.includes('/employees') || pathname.includes('/employee/'))) {
      return true;
    }
    if (item.match === '/payroll' && pathname.includes('/payroll')) return true;
    if (item.match === '/my-enterprises' && pathname.includes('/my-enterprise')) return true;
    return pathname === item.match || pathname.startsWith(`${item.match}/`);
  };

  const go = (href: string) => {
    close();
    setTimeout(() => router.push(href as never), 60);
  };

  const avatarUri = mediaUrl(user.profile_picture);
  const initials = (user.first_name?.[0] || '') + (user.last_name?.[0] || '');

  return (
    <Modal visible={isOpen} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: backdrop }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        </Animated.View>

        <Animated.View style={[styles.panel, { width: PANEL_WIDTH, transform: [{ translateX }] }]}>
          <LinearGradient
            colors={gradients.hero}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.panelHeader, { paddingTop: insets.top + spacing.md }]}
          >
            <View style={styles.orb} />
            <View style={styles.headerTop}>
              <View style={styles.brand}>
                <BrandMark size={22} />
                <Text style={styles.brandText}>BlockTask</Text>
              </View>
              <Pressable onPress={close} hitSlop={12} style={styles.closeBtn} accessibilityLabel="Fermer le menu">
                <Ionicons name="close" size={18} color="#fff" />
              </Pressable>
            </View>
            <View style={styles.userInfo}>
              <View style={styles.avatar}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
                ) : (
                  <Text style={styles.avatarText}>{initials || 'U'}</Text>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.userName} numberOfLines={1}>
                  {user.first_name} {user.last_name}
                </Text>
                <View style={styles.rolePill}>
                  <Text style={styles.roleText}>Espace {ROLE_LABELS[activeRole] || activeRole}</Text>
                </View>
              </View>
            </View>
          </LinearGradient>

          <ScrollView
            style={styles.nav}
            contentContainerStyle={{ paddingVertical: spacing.sm, paddingBottom: insets.bottom + spacing.lg }}
          >
            {sections.map((section) => (
              <View key={section.title} style={styles.section}>
                <Text style={styles.sectionTitle}>{section.title}</Text>
                {section.items.map((item) => {
                  const active = isActive(item);
                  return (
                    <Pressable
                      key={`${section.title}-${item.href}`}
                      onPress={() => go(item.href)}
                      style={({ pressed }) => [
                        styles.navItem,
                        active && styles.navItemActive,
                        pressed && { opacity: 0.75 },
                      ]}
                    >
                      <View style={[styles.navIcon, active && styles.navIconActive]}>
                        <Ionicons
                          name={active ? (item.icon.replace('-outline', '') as IconName) : item.icon}
                          size={18}
                          color={active ? '#fff' : '#9CC0FF'}
                        />
                      </View>
                      <Text style={[styles.navLabel, active && styles.navLabelActive]} numberOfLines={1}>
                        {item.label}
                      </Text>
                      {active ? <View style={styles.activeDot} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}

            <Pressable
              onPress={() => go('/help')}
              style={({ pressed }) => [styles.helpCard, pressed && { opacity: 0.8 }]}
            >
              <Ionicons name="help-buoy" size={20} color="#9CC0FF" />
              <View style={{ flex: 1 }}>
                <Text style={styles.helpTitle}>Besoin d'aide ?</Text>
                <Text style={styles.helpText}>Centre d'aide BlockTask</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#8EA2CC" />
            </Pressable>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(11,27,63,0.48)' },
  panel: {
    backgroundColor: '#0A1733',
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  panelHeader: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
    overflow: 'hidden',
  },
  orb: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    top: -80,
    right: -70,
    backgroundColor: 'rgba(47,107,255,0.22)',
  },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandText: { color: '#fff', fontWeight: '800', fontSize: 16, letterSpacing: -0.3 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  userInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 17 },
  userName: { fontWeight: '800', color: '#fff', fontSize: 16, letterSpacing: -0.2 },
  rolePill: {
    alignSelf: 'flex-start',
    marginTop: 5,
    backgroundColor: 'rgba(47,107,255,0.35)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  roleText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  nav: { flex: 1, paddingHorizontal: spacing.sm },
  section: { marginBottom: spacing.sm },
  sectionTitle: {
    marginTop: spacing.sm,
    marginBottom: 4,
    marginHorizontal: 12,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.08,
    textTransform: 'uppercase',
    color: '#7086B2',
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 16,
    marginVertical: 1,
  },
  navItemActive: { backgroundColor: 'rgba(59,123,255,0.26)' },
  navIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconActive: { backgroundColor: colors.primary },
  navLabel: { color: '#C9D5EE', fontWeight: '600', fontSize: 14, flex: 1 },
  navLabelActive: { color: '#fff', fontWeight: '800' },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#22D3EE' },
  helpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: spacing.md,
    marginHorizontal: 4,
    padding: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(59,123,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  helpTitle: { fontSize: 13.5, fontWeight: '800', color: '#fff' },
  helpText: { fontSize: 11.5, color: '#8EA2CC', marginTop: 1 },
});
