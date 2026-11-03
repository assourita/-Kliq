import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { fetchPlaceDetails, fetchPlacePredictions } from '../api/places';
import { colors, radius, spacing } from '../constants/theme';

export type AddressSelection = {
  address: string;
  latitude?: number;
  longitude?: number;
};

type Props = Omit<TextInputProps, 'value' | 'onChangeText'> & {
  value: string;
  onChangeText: (text: string) => void;
  onPlaceSelected?: (place: AddressSelection) => void;
  label?: string;
};

function newSessionToken(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export function AddressAutocomplete({
  value,
  onChangeText,
  onPlaceSelected,
  label,
  placeholder,
  ...rest
}: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [predictions, setPredictions] = useState<Array<{ place_id: string; description: string }>>([]);
  const sessionRef = useRef(newSessionToken());
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetSession = useCallback(() => {
    sessionRef.current = newSessionToken();
  }, []);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const runSearch = useCallback(
    (text: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      const trimmed = text.trim();
      if (trimmed.length < 2) {
        setPredictions([]);
        setOpen(false);
        return;
      }
      debounceRef.current = setTimeout(async () => {
        setLoading(true);
        try {
          const list = await fetchPlacePredictions(trimmed, sessionRef.current);
          setPredictions(list);
          setOpen(list.length > 0);
        } catch {
          setPredictions([]);
          setOpen(false);
        } finally {
          setLoading(false);
        }
      }, 320);
    },
    [],
  );

  const onSelect = useCallback(
    async (placeId: string, description: string) => {
      setOpen(false);
      setPredictions([]);
      onChangeText(description);
      const details = await fetchPlaceDetails(placeId, sessionRef.current);
      resetSession();
      if (details) {
        onPlaceSelected?.({
          address: details.address || description,
          latitude: details.latitude,
          longitude: details.longitude,
        });
      } else {
        onPlaceSelected?.({ address: description });
      }
    },
    [onChangeText, onPlaceSelected, resetSession],
  );

  const showList = open && predictions.length > 0;

  const list = useMemo(
    () =>
      predictions.map((p) => (
        <Pressable
          key={p.place_id}
          style={styles.suggestion}
          onPress={() => onSelect(p.place_id, p.description)}
        >
          <Text style={styles.suggestionText} numberOfLines={2}>
            {p.description}
          </Text>
        </Pressable>
      )),
    [predictions, onSelect],
  );

  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.inputRow}>
        <TextInput
          {...rest}
          style={[styles.input, rest.style]}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          value={value}
          onChangeText={(t) => {
            onChangeText(t);
            runSearch(t);
          }}
          onFocus={() => {
            if (predictions.length) setOpen(true);
          }}
          onBlur={() => {
            setTimeout(() => setOpen(false), 200);
          }}
        />
        {loading ? <ActivityIndicator size="small" color={colors.primary} style={styles.spinner} /> : null}
      </View>
      {showList ? <View style={styles.dropdown}>{list}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.sm, zIndex: 10 },
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 },
  inputRow: { position: 'relative' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
    backgroundColor: '#fff',
  },
  spinner: { position: 'absolute', right: 12, top: 14 },
  dropdown: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: '#fff',
    overflow: 'hidden',
    maxHeight: 220,
  },
  suggestion: {
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  suggestionText: { fontSize: 14, color: colors.text },
});
