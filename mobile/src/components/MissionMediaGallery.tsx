import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { deleteMissionMedia, uploadMissionMedia } from '../api/missions';
import { ApiError } from '../api/client';
import { colors, spacing } from '../constants/theme';
import type { Mission, MissionMediaItem } from '../types';

const EDITABLE_STATUSES = ['draft', 'pending', 'funded', 'accepted'];

function isImage(m: MissionMediaItem) {
  return m.mime_type?.startsWith('image/') || /\.(jpe?g|png|gif|webp|heic)$/i.test(m.url || '');
}

/**
 * Photos / documents fournis par le client (objet à réparer, pièce à nettoyer…).
 * Le client peut en ajouter ou en retirer tant que la mission n'a pas démarré.
 */
export function MissionMediaGallery({
  mission,
  editable = false,
  title = 'Photos / documents',
  onChanged,
}: {
  mission: Mission;
  editable?: boolean;
  title?: string;
  onChanged?: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const media = mission.media || [];
  const canEdit = editable && EDITABLE_STATUSES.includes(mission.status);
  const rawExpected = (mission.requirements as Record<string, unknown> | undefined)?.required_media_fields;
  const expected = Array.isArray(rawExpected) ? (rawExpected as Array<{ name: string; label: string }>) : [];

  if (!media.length && !expected.length && !canEdit) return null;

  const pick = async (source: 'camera' | 'library') => {
    const perm =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission requise', source === 'camera' ? "Autorisez l'accès à la caméra." : "Autorisez l'accès aux photos.");
      return;
    }
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 8, quality: 0.8 });
    if (result.canceled || !result.assets.length) return;

    const field = expected[0] || { name: 'context_photos', label: 'Photos' };
    setUploading(true);
    let sent = 0;
    try {
      for (const [i, asset] of result.assets.entries()) {
        await uploadMissionMedia(
          mission.id,
          { uri: asset.uri, name: asset.fileName || `photo_${Date.now()}_${i}.jpg`, type: asset.mimeType || 'image/jpeg' },
          field.name,
          field.label,
        );
        sent += 1;
      }
    } catch (e) {
      Alert.alert('Envoi incomplet', e instanceof ApiError ? e.message : "Certaines photos n'ont pas pu être envoyées.");
    } finally {
      setUploading(false);
      if (sent) onChanged?.();
    }
  };

  const add = () =>
    Alert.alert('Ajouter des photos', undefined, [
      { text: 'Prendre une photo', onPress: () => pick('camera') },
      { text: 'Choisir dans la galerie', onPress: () => pick('library') },
      { text: 'Annuler', style: 'cancel' },
    ]);

  const remove = (m: MissionMediaItem) =>
    Alert.alert('Retirer ce fichier ?', m.file_name, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteMissionMedia(mission.id, m.id);
            onChanged?.();
          } catch (e) {
            Alert.alert('Erreur', e instanceof ApiError ? e.message : 'Suppression impossible');
          }
        },
      },
    ]);

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.sub}>
            {media.length
              ? `${media.length} fichier${media.length > 1 ? 's' : ''} · touchez pour agrandir`
              : expected.length
                ? `Attendu : ${expected.map((f) => f.label).join(', ')}`
                : 'Aucune photo pour le moment'}
          </Text>
        </View>
        {canEdit ? (
          <Pressable style={styles.addBtn} onPress={add} disabled={uploading}>
            {uploading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="camera-outline" size={18} color={colors.primary} />
            )}
            <Text style={styles.addText}>{uploading ? 'Envoi…' : 'Ajouter'}</Text>
          </Pressable>
        ) : null}
      </View>

      {media.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {media.map((m, index) => (
            <View key={m.id} style={styles.item}>
              <Pressable onPress={() => setViewerIndex(index)}>
                {isImage(m) ? (
                  <Image source={{ uri: m.url }} style={styles.thumb} />
                ) : (
                  <View style={[styles.thumb, styles.doc]}>
                    <Ionicons name="document-text" size={26} color={colors.primary} />
                    <Text style={styles.docName} numberOfLines={2}>{m.file_name}</Text>
                  </View>
                )}
              </Pressable>
              <Text style={styles.caption} numberOfLines={1}>{m.label || m.field_name}</Text>
              {canEdit ? (
                <Pressable style={styles.remove} onPress={() => remove(m)} hitSlop={8}>
                  <Ionicons name="close" size={14} color="#fff" />
                </Pressable>
              ) : null}
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.empty}>
          <Ionicons name="images-outline" size={20} color={colors.textMuted} />
          <Text style={styles.emptyText}>
            {canEdit
              ? 'Ajoutez des photos pour aider le prestataire à évaluer la mission.'
              : "Le client n'a pas fourni de photos pour cette mission."}
          </Text>
        </View>
      )}

      <Modal visible={viewerIndex !== null} transparent animationType="fade" onRequestClose={() => setViewerIndex(null)}>
        <View style={styles.viewer}>
          <FlatList
            data={media}
            keyExtractor={(m) => m.id}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={viewerIndex ?? 0}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            onMomentumScrollEnd={(e) => setViewerIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => (
              <View style={[styles.slide, { width, height }]}>
                {isImage(item) ? (
                  <Image source={{ uri: item.url }} style={{ width, height: height * 0.75 }} resizeMode="contain" />
                ) : (
                  <Pressable style={styles.docOpen} onPress={() => Linking.openURL(item.url)}>
                    <Ionicons name="document-text" size={40} color={colors.primary} />
                    <Text style={styles.docOpenText}>Ouvrir {item.file_name}</Text>
                  </Pressable>
                )}
              </View>
            )}
          />
          <View style={styles.viewerBar} pointerEvents="none">
            <Text style={styles.viewerText}>
              {viewerIndex !== null && media[viewerIndex]
                ? `${media[viewerIndex].label || media[viewerIndex].field_name} · ${viewerIndex + 1}/${media.length}`
                : ''}
            </Text>
          </View>
          <Pressable style={styles.viewerClose} onPress={() => setViewerIndex(null)} hitSlop={10}>
            <Ionicons name="close" size={24} color="#fff" />
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginBottom: spacing.sm },
  title: { fontSize: 15, fontWeight: '800', color: colors.text },
  sub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.primaryLight,
  },
  addText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  row: { gap: 10, paddingVertical: 4 },
  item: { width: 130 },
  thumb: { width: 130, height: 110, borderRadius: 14, backgroundColor: colors.border },
  doc: { alignItems: 'center', justifyContent: 'center', gap: 4, padding: 8 },
  docName: { fontSize: 11, color: colors.textMuted, textAlign: 'center' },
  caption: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  remove: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(16,24,40,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: spacing.sm,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  emptyText: { flex: 1, fontSize: 12.5, color: colors.textMuted },
  viewer: { flex: 1, backgroundColor: 'rgba(5,8,18,0.95)' },
  slide: { alignItems: 'center', justifyContent: 'center' },
  docOpen: { alignItems: 'center', gap: 10, backgroundColor: '#fff', padding: 24, borderRadius: 18 },
  docOpenText: { fontWeight: '700', color: colors.text },
  viewerBar: { position: 'absolute', bottom: 48, left: 0, right: 0, alignItems: 'center' },
  viewerText: { color: '#E4E7EC', fontSize: 13 },
  viewerClose: {
    position: 'absolute',
    top: 52,
    right: 20,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
