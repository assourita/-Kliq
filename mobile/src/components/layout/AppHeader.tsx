import { useEffect, useRef, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useSidebar } from '../../context/SidebarContext';
import { Ionicons } from '@expo/vector-icons';
import { getUnreadCount } from '../../api/notifications';
import { colors, shadow, shadowSoft, spacing } from '../../constants/theme';
import { mediaUrl } from '../../constants/config';
import type { UserRole } from '../../types';

const ROLE_LABELS: Record<string, string> = {
  client: 'Client',
  provider: 'Prestataire',
  enterprise: 'Entreprise',
  admin: 'Administrateur',
};

export function AppHeader({ title }: { title?: string }) {
  const insets = useSafeAreaInsets();
  const { open } = useSidebar();
  const { user, activeRole, switchRole, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [switching, setSwitching] = useState(false);
  const pathname = usePathname();
  const lastFetch = useRef(0);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const fetchUnread = () => {
      if (Date.now() - lastFetch.current < 25_000) return;
      lastFetch.current = Date.now();
      getUnreadCount()
        .then((c) => active && setUnread(c))
        .catch(() => {});
    };
    fetchUnread();
    const timer = setInterval(fetchUnread, 90_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!pathname.includes('notifications')) return;
    return () => {
      lastFetch.current = 0;
    };
  }, [pathname]);

  const primaryRole: UserRole = (user?.user_type as UserRole) ?? 'client';
  const secondaryRole: UserRole | null = user?.secondary_role ?? null;
  const targetRole: UserRole | null = secondaryRole
    ? activeRole === secondaryRole
      ? primaryRole
      : secondaryRole
    : null;

  const handleSwitch = async (role: UserRole) => {
    setMenuOpen(false);
    if (role === activeRole) return;
    setSwitching(true);
    try {
      await switchRole(role);
      router.replace('/(tabs)');
    } catch {
      /* noop */
    } finally {
      setSwitching(false);
    }
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    router.replace('/login');
  };

  const initials = (user?.first_name?.[0] || '') + (user?.last_name?.[0] || '');

  return (
    <View style={[styles.header, { paddingTop: insets.top, height: 56 + insets.top }]}>
      <View style={styles.left}>
        <Pressable onPress={open} hitSlop={12} style={[styles.iconBtn, shadowSoft]} accessibilityLabel="Menu">
          <Ionicons name="menu" size={20} color={colors.text} />
        </Pressable>
        <View style={styles.spacePill}>
          <Text style={styles.spacePillText} numberOfLines={1}>
            {ROLE_LABELS[activeRole] || activeRole}
          </Text>
        </View>
        {title ? (
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>
        ) : null}
      </View>

      <View style={styles.right}>
        <Pressable
          onPress={() => router.push('/(tabs)/notifications')}
          hitSlop={8}
          style={({ pressed }) => [styles.notifBtn, pressed && styles.notifPressed]}
          accessibilityLabel="Notifications"
        >
          <View style={[styles.notifIcon, shadowSoft]}>
            <Ionicons
              name={unread > 0 ? 'notifications' : 'notifications-outline'}
              size={19}
              color={unread > 0 ? colors.primary : colors.text}
            />
          </View>
          {unread > 0 ? (
            <View style={styles.notifBadge}>
              <Text style={styles.notifBadgeText}>{unread > 9 ? '9+' : unread}</Text>
            </View>
          ) : null}
        </Pressable>

        <Pressable onPress={() => setMenuOpen(true)} hitSlop={8} accessibilityLabel="Compte">
          <View style={styles.avatar}>
            {user?.profile_picture ? (
              <Image source={{ uri: mediaUrl(user.profile_picture) ?? undefined }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{initials || 'U'}</Text>
            )}
          </View>
        </Pressable>
      </View>

      <Modal visible={menuOpen} transparent animationType="slide" onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={styles.menuBackdrop} onPress={() => setMenuOpen(false)}>
          <Pressable
            style={[styles.menuSheet, { paddingBottom: Math.max(insets.bottom, 16) }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.menuHeader}>
              <View style={[styles.avatar, styles.avatarLarge]}>
                {user?.profile_picture ? (
                  <Image source={{ uri: mediaUrl(user.profile_picture) ?? undefined }} style={styles.avatarImage} />
                ) : (
                  <Text style={styles.avatarText}>{initials || 'U'}</Text>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuName} numberOfLines={1}>
                  {user?.first_name} {user?.last_name}
                </Text>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>
                    Espace {ROLE_LABELS[activeRole] || activeRole}
                  </Text>
                </View>
                <Text style={styles.menuEmail} numberOfLines={1}>
                  {user?.email}
                </Text>
              </View>
            </View>

            <Text style={styles.menuSection}>Raccourcis</Text>
            <MenuRow
              icon="person-outline"
              label="Mon profil"
              onPress={() => { setMenuOpen(false); router.push('/(tabs)/profile'); }}
            />
            <MenuRow
              icon="grid-outline"
              label="Tableau de bord"
              onPress={() => { setMenuOpen(false); router.push('/(tabs)'); }}
            />
            <MenuRow
              icon="help-circle-outline"
              label="Aide & Support"
              onPress={() => { setMenuOpen(false); router.push('/help'); }}
            />
            <MenuRow
              icon="shield-checkmark-outline"
              label="Sécurité & confidentialité"
              onPress={() => { setMenuOpen(false); router.push('/security'); }}
            />

            {targetRole ? (
              <>
                <Text style={styles.menuSection}>Changer d’espace</Text>
                <Pressable
                  style={styles.menuRow}
                  onPress={() => handleSwitch(targetRole)}
                  disabled={switching}
                  accessibilityRole="button"
                >
                  <View style={styles.menuIconWrap}>
                    <Ionicons name="swap-horizontal-outline" size={18} color={colors.primary} />
                  </View>
                  <Text style={styles.switchLabel}>
                    Espace {ROLE_LABELS[targetRole] || targetRole}
                  </Text>
                  <View style={styles.switchBadge}>
                    <Text style={styles.switchBadgeText}>
                      {targetRole === primaryRole ? 'Principal' : 'Secondaire'}
                    </Text>
                  </View>
                </Pressable>
              </>
            ) : null}

            <View style={styles.menuDivider} />
            <MenuRow icon="log-out-outline" label="Se déconnecter" danger onPress={handleLogout} />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function MenuRow({
  label,
  onPress,
  danger,
  icon,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <Pressable style={styles.menuRow} onPress={onPress} accessibilityRole="button">
      {icon ? (
        <View style={[styles.menuIconWrap, danger && styles.menuIconWrapDanger]}>
          <Ionicons name={icon} size={18} color={danger ? colors.danger : colors.primary} />
        </View>
      ) : null}
      <Text style={[styles.menuLabel, danger && { color: colors.danger }]}>{label}</Text>
      {!danger ? <Ionicons name="chevron-forward" size={16} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    maxWidth: 140,
    letterSpacing: -0.2,
  },
  spacePill: {
    backgroundColor: colors.primaryLight,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    maxWidth: 130,
  },
  spacePillText: { color: colors.primary, fontWeight: '800', fontSize: 12.5 },
  notifBtn: { position: 'relative' },
  notifPressed: { opacity: 0.85 },
  notifIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  notifBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  notifBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: { color: colors.primary, fontWeight: '800', fontSize: 13 },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.35)',
    justifyContent: 'flex-end',
  },
  menuSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 8,
    paddingHorizontal: spacing.sm,
    ...shadow,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: 8,
  },
  menuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  avatarLarge: { width: 52, height: 52, borderRadius: 26 },
  menuName: { fontWeight: '700', color: colors.text, fontSize: 16 },
  roleBadge: {
    alignSelf: 'flex-start',
    marginTop: 4,
    backgroundColor: colors.primaryLight,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleBadgeText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  menuEmail: { color: colors.textMuted, fontSize: 12.5, marginTop: 4 },
  switchLabel: { fontSize: 15, color: colors.text, fontWeight: '600', flex: 1 },
  switchBadge: {
    backgroundColor: colors.primaryLight,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  switchBadgeText: { color: colors.primary, fontSize: 10, fontWeight: '800' },
  menuSection: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: 4,
  },
  menuRow: {
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
  },
  menuIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EEF3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIconWrapDanger: { backgroundColor: '#FEF3F2' },
  menuLabel: { flex: 1, fontSize: 15, color: colors.text, fontWeight: '600' },
  menuDivider: { height: 1, backgroundColor: colors.border, marginVertical: 4, marginHorizontal: spacing.md },
});
