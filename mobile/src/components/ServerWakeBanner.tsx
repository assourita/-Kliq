import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { onServerWakeChange, type ServerWakeState } from '../api/client';

/**
 * Bandeau global : quand le serveur met plus de 4 s à répondre (démarrage à froid
 * de l'hébergement), on l'explique au lieu de laisser l'écran figé.
 */
export function ServerWakeBanner() {
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<ServerWakeState>('idle');
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => onServerWakeChange(setState), []);

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: state === 'waking' ? 1 : 0,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [state, opacity]);

  if (state !== 'waking') return null;

  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, { top: insets.top + 8, opacity }]}>
      <View style={styles.card}>
        <ActivityIndicator size="small" color="#2F6BFF" />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Le serveur se réveille…</Text>
          <Text style={styles.text}>Cela peut prendre jusqu'à une minute après une période d'inactivité.</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 1000, elevation: 20 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#fff', borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14,
    borderWidth: 1, borderColor: '#DCE6FF',
    shadowColor: '#0B1B3F', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 6 },
  },
  title: { color: '#0B1B3F', fontWeight: '800', fontSize: 14 },
  text: { color: '#475467', fontSize: 12, marginTop: 2, lineHeight: 16 },
});
