import { useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as Location from 'expo-location';
import { FieldDefinition } from '../api/categorySchema';
import { Input } from './buttons';
import { ChipGroup } from './ui';
import { DateField, TimeField } from './datetime';
import { colors, radius, spacing } from '../constants/theme';
import { MapLocationPicker } from './MapLocationPicker';

interface DynamicFormFieldProps {
  field: FieldDefinition;
  value: any;
  onChange: (value: any) => void;
  error?: string;
}

function fieldAllowsDocuments(field: FieldDefinition): boolean {
  const mimes = field.validation?.mime_types || [];
  if (!mimes.length) return true;
  return mimes.some((m) => !m.startsWith('image/'));
}

function documentTypes(field: FieldDefinition): string[] {
  const mimes = field.validation?.mime_types || [];
  if (!mimes.length) return ['*/*'];
  return mimes.map((m) => (m.endsWith('/*') ? `${m.slice(0, -1)}*` : m));
}

function parseGpsValue(value: unknown): { lat: number | null; lng: number | null } {
  if (typeof value !== 'string' || !value.includes(',')) return { lat: null, lng: null };
  const [a, b] = value.split(',').map((x) => Number(x.trim()));
  if (!Number.isFinite(a) || !Number.isFinite(b)) return { lat: null, lng: null };
  return { lat: a, lng: b };
}

export function DynamicFormField({ field, value, onChange, error }: DynamicFormFieldProps) {
  switch (field.type) {
    case 'text':
      return (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>
            {field.label}
            {field.required && <Text style={styles.required}> *</Text>}
          </Text>
          <Input
            placeholder={field.placeholder || field.label}
            value={value || ''}
            onChangeText={onChange}
            style={error && styles.inputError}
          />
          {field.help_text && <Text style={styles.helpText}>{field.help_text}</Text>}
          {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
      );

    case 'textarea':
      return (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>
            {field.label}
            {field.required && <Text style={styles.required}> *</Text>}
          </Text>
          <TextInput
            placeholder={field.placeholder || field.label}
            value={value || ''}
            onChangeText={onChange}
            multiline
            style={[styles.textarea, error && styles.inputError]}
            textAlignVertical="top"
          />
          {field.help_text && <Text style={styles.helpText}>{field.help_text}</Text>}
          {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
      );

    case 'number':
      return (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>
            {field.label}
            {field.required && <Text style={styles.required}> *</Text>}
          </Text>
          <Input
            placeholder={field.placeholder || field.label}
            value={value || ''}
            onChangeText={(text) => onChange(text ? parseFloat(text) : '')}
            keyboardType="numeric"
            style={error && styles.inputError}
          />
          {field.help_text && <Text style={styles.helpText}>{field.help_text}</Text>}
          {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
      );

    case 'boolean':
      return (
        <Pressable
          style={[styles.booleanRow, error && styles.inputError]}
          onPress={() => onChange(!value)}
        >
          <View style={[styles.checkbox, value && styles.checkboxOn]}>
            {value && <Text style={styles.checkmark}>✓</Text>}
          </View>
          <Text style={styles.booleanLabel}>
            {field.label}
            {field.required && <Text style={styles.required}> *</Text>}
          </Text>
          {field.help_text && <Text style={styles.helpText}>{field.help_text}</Text>}
        </Pressable>
      );

    case 'select':
      const options = field.options?.map((opt) => ({ id: opt, label: opt })) || [];
      return (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>
            {field.label}
            {field.required && <Text style={styles.required}> *</Text>}
          </Text>
          <ChipGroup options={options} value={value || ''} onChange={onChange} />
          {field.help_text && <Text style={styles.helpText}>{field.help_text}</Text>}
          {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
      );

    case 'date':
      return (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>
            {field.label}
            {field.required && <Text style={styles.required}> *</Text>}
          </Text>
          <DateField
            value={value || ''}
            onChange={onChange}
            placeholder={field.placeholder || 'Choisir une date'}
            minimumDate={new Date()}
          />
          {field.help_text && <Text style={styles.helpText}>{field.help_text}</Text>}
          {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
      );

    case 'time':
      return (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>
            {field.label}
            {field.required && <Text style={styles.required}> *</Text>}
          </Text>
          <TimeField
            value={value || ''}
            onChange={onChange}
            placeholder={field.placeholder || 'Choisir l\'heure'}
          />
          {field.help_text && <Text style={styles.helpText}>{field.help_text}</Text>}
          {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
      );

    case 'file':
      return (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>
            {field.label}
            {field.required && <Text style={styles.required}> *</Text>}
          </Text>
          <Pressable
            style={[styles.fileButton, error && styles.inputError]}
            onPress={handleFilePick}
          >
            <Text style={styles.fileButtonText}>
              {Array.isArray(value) && value.length
                ? `${value.length} fichier(s) sélectionné(s)`
                : value
                  ? 'Fichier sélectionné'
                  : fieldAllowsDocuments(field)
                    ? 'Choisir un fichier (photo, PDF, document)'
                    : 'Choisir une ou plusieurs photos'}
            </Text>
          </Pressable>
          {Array.isArray(value) && value.length > 0 ? (
            <Text style={styles.fileSelected}>
              ✓ {value.length} fichier(s)
              {value[0]?.name ? ` · ${value[0].name}` : ''}
            </Text>
          ) : value ? (
            <Text style={styles.fileSelected}>✓ Fichier sélectionné</Text>
          ) : null}
          {field.help_text && <Text style={styles.helpText}>{field.help_text}</Text>}
          {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
      );

    case 'gps': {
      const gps = parseGpsValue(value);
      return (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>
            {field.label}
            {field.required && <Text style={styles.required}> *</Text>}
          </Text>
          <Pressable
            style={[styles.gpsButton, error && styles.inputError]}
            onPress={handleGPS}
          >
            <Text style={styles.gpsButtonText}>
              {value ? 'Coordonnées capturées' : 'Capturer ma position GPS'}
            </Text>
          </Pressable>
          <MapLocationPicker
            latitude={gps.lat}
            longitude={gps.lng}
            label="Choisir sur la carte"
            onPicked={(p) => {
              if (p.latitude == null || p.longitude == null) return;
              onChange(`${p.latitude.toFixed(6)},${p.longitude.toFixed(6)}`);
            }}
            onCleared={() => onChange('')}
          />
          {value && <Text style={styles.gpsValue}>{value}</Text>}
          {field.help_text && <Text style={styles.helpText}>{field.help_text}</Text>}
          {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
      );
    }

    default:
      return null;
  }

  async function handleFilePick() {
    try {
      const maxFiles = field.validation?.max_files || 8;
      if (fieldAllowsDocuments(field)) {
        const result = await DocumentPicker.getDocumentAsync({
          type: documentTypes(field),
          multiple: maxFiles > 1,
          copyToCacheDirectory: true,
        });
        if (result.canceled) return;
        const assets = (result.assets || []).map((asset, index) => ({
          uri: asset.uri,
          name: asset.name || `document_${Date.now()}_${index}`,
          type: asset.mimeType || 'application/octet-stream',
        }));
        const existing = Array.isArray(value) ? value : value ? [value] : [];
        onChange([...existing, ...assets].slice(0, maxFiles));
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: maxFiles > 1,
        selectionLimit: maxFiles,
        quality: 0.85,
      });

      if (result.canceled) return;
      const assets = result.assets.map((asset, index) => ({
        uri: asset.uri,
        name: asset.fileName || `photo_${Date.now()}_${index}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      }));
      const existing = Array.isArray(value) ? value : value ? [value] : [];
      onChange([...existing, ...assets].slice(0, maxFiles));
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de sélectionner le fichier');
    }
  }

  async function handleGPS() {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('GPS', 'Permission de localisation refusée.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords = `${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`;
      onChange(coords);
    } catch {
      Alert.alert('GPS', 'Impossible de récupérer la position.');
    }
  }
}

const styles = StyleSheet.create({
  fieldWrap: {
    marginBottom: spacing.sm,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 6,
  },
  required: {
    color: colors.danger,
  },
  helpText: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
    marginTop: 4,
  },
  inputError: {
    borderColor: colors.danger,
  },
  textarea: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    minHeight: 80,
    fontSize: 15,
    color: colors.text,
  },
  booleanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkmark: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
  },
  booleanLabel: {
    fontSize: 14.5,
    color: colors.text,
    flex: 1,
  },
  fileButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  fileButtonText: {
    fontSize: 15,
    color: colors.primary,
    fontWeight: '600',
  },
  fileSelected: {
    fontSize: 13,
    color: colors.success,
    marginTop: 4,
  },
  gpsButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  gpsButtonText: {
    fontSize: 15,
    color: colors.primary,
    fontWeight: '600',
  },
  gpsValue: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 4,
  },
});
