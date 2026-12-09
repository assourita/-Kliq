import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { GOOGLE_MAPS_API_KEY } from '../constants/config';
import { colors, radius, spacing } from '../constants/theme';
import type { AddressSelection } from './AddressAutocomplete';

const BAMAKO = { lat: 12.6392, lng: -8.0029 };

type Props = {
  latitude?: number | null;
  longitude?: number | null;
  label?: string;
  onPicked: (place: AddressSelection) => void;
  onCleared?: () => void;
};

function buildPickerHtml(
  center: { lat: number; lng: number },
  initial: { lat: number; lng: number } | null,
  apiKey: string,
): string {
  const payload = JSON.stringify({ center, initial });
  if (apiKey) {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <style>
    html,body,#map{margin:0;height:100%;width:100%;background:#EEF3FF}
    .hint{position:absolute;left:12px;right:12px;top:12px;z-index:5;background:rgba(255,255,255,.94);
      border-radius:10px;padding:10px 12px;font:600 13px system-ui,sans-serif;color:#334155;
      box-shadow:0 4px 16px rgba(11,27,63,.12)}
  </style>
  <script src="https://maps.googleapis.com/maps/api/js?key=${apiKey}&v=weekly"></script>
</head>
<body>
  <div class="hint">Touchez la carte pour placer le point · glissez le marqueur pour affiner</div>
  <div id="map"></div>
  <script>
    const data = ${payload};
    const map = new google.maps.Map(document.getElementById('map'), {
      center: data.initial || data.center,
      zoom: data.initial ? 15 : 12,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      gestureHandling: 'greedy',
      styles: [{ featureType: 'poi', stylers: [{ visibility: 'off' }] }],
    });
    const geocoder = new google.maps.Geocoder();
    let marker = null;

    function emit(lat, lng, address) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'pick', latitude: lat, longitude: lng, address: address
        }));
      }
    }

    function reverse(lat, lng) {
      geocoder.geocode({ location: { lat: lat, lng: lng } }, function (results, status) {
        var address = (status === 'OK' && results && results[0] && results[0].formatted_address)
          ? results[0].formatted_address
          : (lat.toFixed(5) + ', ' + lng.toFixed(5));
        emit(lat, lng, address);
      });
    }

    function place(lat, lng, doReverse) {
      if (marker) {
        marker.setPosition({ lat: lat, lng: lng });
      } else {
        marker = new google.maps.Marker({
          map: map,
          position: { lat: lat, lng: lng },
          draggable: true,
        });
        marker.addListener('dragend', function () {
          var p = marker.getPosition();
          reverse(p.lat(), p.lng());
        });
      }
      if (doReverse !== false) reverse(lat, lng);
    }

    map.addListener('click', function (e) {
      place(e.latLng.lat(), e.latLng.lng(), true);
    });

    if (data.initial) {
      place(data.initial.lat, data.initial.lng, true);
    }
  </script>
</body>
</html>`;
  }

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html,body,#map{margin:0;height:100%;width:100%;background:#EEF3FF}
    .hint{position:absolute;left:12px;right:12px;top:12px;z-index:1000;background:rgba(255,255,255,.94);
      border-radius:10px;padding:10px 12px;font:600 13px system-ui,sans-serif;color:#334155;
      box-shadow:0 4px 16px rgba(11,27,63,.12)}
  </style>
</head>
<body>
  <div class="hint">Touchez la carte pour placer le point (carte OSM secours)</div>
  <div id="map"></div>
  <script>
    const data = ${payload};
    const map = L.map('map', { zoomControl: true }).setView(
      data.initial ? [data.initial.lat, data.initial.lng] : [data.center.lat, data.center.lng],
      data.initial ? 15 : 12
    );
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19, attribution: '© OSM © CARTO'
    }).addTo(map);
    let marker = null;

    function emit(lat, lng, address) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'pick', latitude: lat, longitude: lng, address: address
        }));
      }
    }

    function reverse(lat, lng) {
      fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + lat + '&lon=' + lng + '&accept-language=fr')
        .then(function (r) { return r.json(); })
        .then(function (d) {
          emit(lat, lng, (d && d.display_name) || (lat.toFixed(5) + ', ' + lng.toFixed(5)));
        })
        .catch(function () {
          emit(lat, lng, lat.toFixed(5) + ', ' + lng.toFixed(5));
        });
    }

    function place(lat, lng) {
      if (marker) marker.setLatLng([lat, lng]);
      else {
        marker = L.marker([lat, lng], { draggable: true }).addTo(map);
        marker.on('dragend', function () {
          var ll = marker.getLatLng();
          reverse(ll.lat, ll.lng);
        });
      }
      reverse(lat, lng);
    }

    map.on('click', function (e) { place(e.latlng.lat, e.latlng.lng); });
    if (data.initial) place(data.initial.lat, data.initial.lng);
  </script>
</body>
</html>`;
}

export function MapLocationPicker({
  latitude,
  longitude,
  label = 'Choisir sur la carte',
  onPicked,
  onCleared,
}: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<AddressSelection | null>(null);
  const webRef = useRef(null);

  const hasPin = latitude != null && longitude != null && Number.isFinite(latitude) && Number.isFinite(longitude);

  const html = useMemo(() => {
    const initial =
      hasPin ? { lat: Number(latitude), lng: Number(longitude) } : null;
    return buildPickerHtml(BAMAKO, initial, GOOGLE_MAPS_API_KEY);
  }, [hasPin, latitude, longitude, open]);

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg?.type === 'pick' && typeof msg.latitude === 'number' && typeof msg.longitude === 'number') {
        setDraft({
          address: String(msg.address || `${msg.latitude.toFixed(5)}, ${msg.longitude.toFixed(5)}`),
          latitude: msg.latitude,
          longitude: msg.longitude,
        });
      }
    } catch {
      /* ignore */
    }
  }, []);

  const confirm = () => {
    if (!draft) return;
    onPicked(draft);
    setOpen(false);
    setDraft(null);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Pressable style={styles.mapBtn} onPress={() => { setDraft(null); setOpen(true); }}>
          <Ionicons name="map-outline" size={18} color={colors.primary} />
          <Text style={styles.mapBtnText}>{label}</Text>
        </Pressable>
        {hasPin && onCleared ? (
          <Pressable style={styles.clearBtn} onPress={onCleared}>
            <Ionicons name="close" size={16} color={colors.textMuted} />
            <Text style={styles.clearText}>Effacer</Text>
          </Pressable>
        ) : null}
      </View>
      {hasPin ? (
        <Text style={styles.coords}>
          Position · {Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}
        </Text>
      ) : null}

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.modal}>
          <View style={styles.modalHead}>
            <Pressable onPress={() => setOpen(false)} hitSlop={12}>
              <Ionicons name="close" size={24} color={colors.text} />
            </Pressable>
            <Text style={styles.modalTitle}>Point d’intervention</Text>
            <Pressable
              onPress={confirm}
              disabled={!draft}
              style={[styles.confirm, !draft && styles.confirmDisabled]}
            >
              <Text style={[styles.confirmText, !draft && styles.confirmTextDisabled]}>OK</Text>
            </Pressable>
          </View>
          <WebView
            ref={webRef}
            originWhitelist={['*']}
            source={{ html }}
            onMessage={onMessage}
            style={styles.web}
            javaScriptEnabled
            domStorageEnabled
            setSupportMultipleWindows={false}
          />
          {draft ? (
            <View style={styles.draftBar}>
              <Ionicons name="location" size={16} color="#067647" />
              <Text style={styles.draftText} numberOfLines={2}>{draft.address}</Text>
            </View>
          ) : (
            <View style={styles.draftBarMuted}>
              <Text style={styles.draftMuted}>Touchez la carte, puis validez</Text>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  mapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(47,107,255,0.35)',
    backgroundColor: '#EEF3FF',
  },
  mapBtnText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  clearText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  coords: {
    marginTop: 6,
    fontSize: 12,
    color: '#067647',
    fontWeight: '600',
  },
  modal: { flex: 1, backgroundColor: '#fff', paddingTop: 48 },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  confirm: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.primary,
  },
  confirmDisabled: { backgroundColor: '#E2E8F0' },
  confirmText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  confirmTextDisabled: { color: '#94A3B8' },
  web: { flex: 1 },
  draftBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: spacing.md,
    backgroundColor: '#ECFDF3',
  },
  draftText: { flex: 1, fontSize: 13, color: '#067647', lineHeight: 18 },
  draftBarMuted: { padding: spacing.md, backgroundColor: '#F8FAFC' },
  draftMuted: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
});
