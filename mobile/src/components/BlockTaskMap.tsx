import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { MapUser } from '../api/map';
import { GOOGLE_MAPS_API_KEY } from '../constants/config';

const TYPE_COLORS: Record<string, string> = {
  client: '#6C63FF',
  provider: '#6C63FF',
  enterprise: '#6C63FF',
};

export interface BlockTaskMapHandle {
  focusUser: (userId: string, lat: number, lng: number) => void;
}

interface BlockTaskMapProps {
  center: { lat: number; lng: number };
  users: MapUser[];
  myLocation?: { lat: number; lng: number } | null;
  focusUserId?: string | null;
  onUserPress?: (user: MapUser) => void;
  /** Trace violette entre points (ex. prestataire → destination). */
  route?: Array<{ lat: number; lng: number }> | null;
}

function buildLeafletHtml(
  payload: string,
): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { box-sizing: border-box; }
    html, body, #map { margin: 0; height: 100%; width: 100%; background: #f3f4f6; }
    .bt-pin {
      width: 36px; height: 36px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      color: #fff; font-weight: 800; font-size: 12px;
      border: 3px solid #fff;
      box-shadow: 0 4px 14px rgba(108,99,255,0.35);
      font-family: system-ui, sans-serif;
    }
    .bt-pin.live { box-shadow: 0 0 0 4px rgba(108,99,255,0.35), 0 4px 14px rgba(108,99,255,0.35); }
    .bt-pin.linked { border-color: #C4BFFF; box-shadow: 0 0 0 3px rgba(108,99,255,0.35), 0 4px 14px rgba(0,0,0,0.2); }
    .leaflet-control-attribution { font-size: 9px; opacity: 0.55; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const data = ${payload};
    const map = L.map('map', { zoomControl: true }).setView([data.center.lat, data.center.lng], 13);
    window.btMap = map;
    window.btMarkers = {};

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      attribution: '© OSM © CARTO'
    }).addTo(map);

    if (data.route && data.route.length >= 2) {
      const latlngs = data.route.map(function (p) { return [p.lat, p.lng]; });
      const line = L.polyline(latlngs, {
        color: '#6C63FF',
        weight: 5,
        opacity: 0.9,
        lineJoin: 'round',
        lineCap: 'round'
      }).addTo(map);
      map.fitBounds(line.getBounds(), { padding: [36, 36] });
    }

    if (data.myLocation) {
      L.circleMarker([data.myLocation.lat, data.myLocation.lng], {
        radius: 8, color: '#fff', weight: 3, fillColor: '#6C63FF', fillOpacity: 1
      }).addTo(map).bindPopup('Vous');
    }

    data.markers.forEach((m) => {
      const cls = 'bt-pin' + (m.is_live ? ' live' : '') + (m.linked ? ' linked' : '');
      const html = '<div class="' + cls + '" style="background:' + m.color + '">' + m.initials + '</div>';
      const icon = L.divIcon({ html: html, className: '', iconSize: [36, 36], iconAnchor: [18, 18] });
      const marker = L.marker([m.latitude, m.longitude], { icon: icon }).addTo(map);
      window.btMarkers[m.id] = marker;
      const typeLabel = m.user_type === 'enterprise' ? 'Entreprise' : m.user_type === 'provider' ? 'Prestataire' : 'Client';
      const prec = m.location_precision === 'exact' ? ' · position exacte' : ' · zone approximative';
      marker.bindPopup('<strong>' + m.name + '</strong><br/>' + typeLabel + (m.city ? ' · ' + m.city : '') + prec);
      marker.on('click', function () {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'user', id: m.id }));
        }
      });
    });

    window.focusMapUser = function (id, lat, lng) {
      if (window.btMap) {
        window.btMap.setView([lat, lng], 16, { animate: true });
      }
      if (window.btMarkers[id]) {
        window.btMarkers[id].openPopup();
      }
    };
  </script>
</body>
</html>`;
}

function buildGoogleHtml(payload: string, apiKey: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <style>html,body,#map{margin:0;height:100%;width:100%;background:#f3f4f6}</style>
  <script src="https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=geometry&v=weekly"></script>
</head>
<body>
  <div id="map"></div>
  <script>
    const data = ${payload};
    const map = new google.maps.Map(document.getElementById('map'), {
      center: { lat: data.center.lat, lng: data.center.lng },
      zoom: 13,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      styles: [{ featureType: 'poi', stylers: [{ visibility: 'off' }] }],
    });
    window.btMap = map;
    window.btMarkers = {};
    window.btInfoWindow = new google.maps.InfoWindow();

    function pinIcon(color, initials) {
      const text = (initials || '?').slice(0, 2);
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36">' +
        '<circle cx="18" cy="18" r="16" fill="' + color + '" stroke="#fff" stroke-width="3"/>' +
        '<text x="18" y="22" text-anchor="middle" fill="#fff" font-size="11" font-weight="700" font-family="system-ui,sans-serif">' +
        text + '</text></svg>';
      return {
        url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
        scaledSize: new google.maps.Size(36, 36),
        anchor: new google.maps.Point(18, 18),
      };
    }

    const bounds = new google.maps.LatLngBounds();

    if (data.route && data.route.length >= 2) {
      const origin = data.route[0];
      const destination = data.route[data.route.length - 1];
      const directions = new google.maps.DirectionsService();
      const renderer = new google.maps.DirectionsRenderer({
        map: map,
        suppressMarkers: true,
        polylineOptions: {
          strokeColor: '#6C63FF',
          strokeWeight: 5,
          strokeOpacity: 0.9,
        },
      });
      directions.route(
        {
          origin: { lat: origin.lat, lng: origin.lng },
          destination: { lat: destination.lat, lng: destination.lng },
          travelMode: google.maps.TravelMode.DRIVING,
        },
        function (result, status) {
          if (status === 'OK' && result) {
            renderer.setDirections(result);
          } else {
            new google.maps.Polyline({
              path: data.route.map(function (p) { return { lat: p.lat, lng: p.lng }; }),
              geodesic: true,
              strokeColor: '#6C63FF',
              strokeWeight: 5,
              strokeOpacity: 0.9,
              map: map,
            });
          }
        },
      );
      data.route.forEach(function (p) { bounds.extend(p); });
    }

    if (data.myLocation) {
      const me = new google.maps.Marker({
        position: { lat: data.myLocation.lat, lng: data.myLocation.lng },
        map: map,
        title: 'Vous',
        icon: pinIcon('#6C63FF', 'MOI'),
        zIndex: 999,
      });
      bounds.extend(me.getPosition());
    }

    data.markers.forEach(function (m) {
      const typeLabel =
        m.user_type === 'enterprise' ? 'Entreprise' :
        m.user_type === 'provider' ? 'Prestataire' : 'Client';
      const prec = m.location_precision === 'exact' ? ' · position exacte' : ' · zone approximative';
      const marker = new google.maps.Marker({
        position: { lat: m.latitude, lng: m.longitude },
        map: map,
        title: m.name,
        icon: pinIcon(m.color || '#6C63FF', m.initials),
        zIndex: m.is_live ? 500 : 100,
      });
      window.btMarkers[m.id] = marker;
      bounds.extend(marker.getPosition());
      marker.addListener('click', function () {
        window.btInfoWindow.setContent(
          '<strong>' + m.name + '</strong><br/>' + typeLabel +
          (m.city ? ' · ' + m.city : '') + prec,
        );
        window.btInfoWindow.open({ map: map, anchor: marker });
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'user', id: m.id }));
        }
      });
    });

    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, 48);
    }

    window.focusMapUser = function (id, lat, lng) {
      if (window.btMap) {
        window.btMap.setCenter({ lat: lat, lng: lng });
        window.btMap.setZoom(16);
      }
      if (window.btMarkers[id]) {
        google.maps.event.trigger(window.btMarkers[id], 'click');
      }
    };
  </script>
</body>
</html>`;
}

function buildMapHtml(
  center: { lat: number; lng: number },
  users: MapUser[],
  myLocation?: { lat: number; lng: number } | null,
  googleMapsApiKey?: string,
  route?: Array<{ lat: number; lng: number }> | null,
): string {
  const markers = users.map((u) => ({
    ...u,
    color: TYPE_COLORS[u.user_type] || '#6C63FF',
    initials: (u.name || u.first_name || '?').slice(0, 2).toUpperCase(),
    linked: !!u.mission_link,
  }));

  const payload = JSON.stringify({
    center,
    markers,
    myLocation: myLocation || null,
    route: route && route.length >= 2 ? route : null,
  });

  if (googleMapsApiKey) {
    return buildGoogleHtml(payload, googleMapsApiKey);
  }
  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.warn('[BlockTask] EXPO_PUBLIC_GOOGLE_MAPS_API_KEY absente — carte OSM (Leaflet) en secours.');
  }
  return buildLeafletHtml(payload);
}

export const BlockTaskMap = forwardRef<BlockTaskMapHandle, BlockTaskMapProps>(function BlockTaskMap(
  { center, users, myLocation, focusUserId, onUserPress, route },
  ref,
) {
  const webRef = useRef<{ injectJavaScript: (script: string) => void } | null>(null);
  const googleKey = GOOGLE_MAPS_API_KEY;
  const html = useMemo(
    () => buildMapHtml(center, users, myLocation, googleKey || undefined, route),
    [center, users, myLocation, googleKey, route],
  );

  useImperativeHandle(ref, () => ({
    focusUser: (userId: string, lat: number, lng: number) => {
      webRef.current?.injectJavaScript(
        `window.focusMapUser && window.focusMapUser('${userId}', ${lat}, ${lng}); true;`,
      );
    },
  }));

  useEffect(() => {
    if (!focusUserId) return;
    const u = users.find((x) => x.id === focusUserId);
    if (!u) return;
    webRef.current?.injectJavaScript(
      `window.focusMapUser && window.focusMapUser('${u.id}', ${u.latitude}, ${u.longitude}); true;`,
    );
  }, [focusUserId, users]);

  return (
    <View style={styles.wrap}>
      <WebView
        ref={(instance) => {
          webRef.current = instance;
        }}
        style={styles.webview}
        originWhitelist={['*']}
        source={{ html }}
        javaScriptEnabled
        domStorageEnabled
        onMessage={(event) => {
          try {
            const msg = JSON.parse(event.nativeEvent.data) as { type: string; id: string };
            if (msg.type === 'user' && onUserPress) {
              const user = users.find((u) => u.id === msg.id);
              if (user) onUserPress(user);
            }
          } catch {
            /* ignore */
          }
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { flex: 1, borderRadius: 18, overflow: 'hidden', backgroundColor: '#f3f4f6' },
  webview: { flex: 1, backgroundColor: 'transparent' },
});
