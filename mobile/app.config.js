/**
 * Cleartext HTTP (LAN) autorisé uniquement sur le profil EAS « development ».
 * Preview / production = HTTPS only (Play Store).
 */
const appJson = require('./app.json');

const profile = process.env.EAS_BUILD_PROFILE || process.env.APP_ENV || '';
const allowCleartext =
  profile === 'development' ||
  profile === 'dev' ||
  process.env.EXPO_PUBLIC_ALLOW_CLEARTEXT === '1';

const expo = { ...appJson.expo };
const plugins = (expo.plugins || []).filter((p) => {
  if (Array.isArray(p) && p[0] === 'expo-build-properties') return false;
  return true;
});

plugins.push([
  'expo-build-properties',
  {
    android: {
      usesCleartextTraffic: allowCleartext,
    },
  },
]);

expo.plugins = plugins;

module.exports = { expo };
