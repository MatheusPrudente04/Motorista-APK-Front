import type { ExpoConfig } from 'expo/config'

const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? ''
// O Android bloqueia HTTP sem TLS por padrão: libera só quando o build aponta para uma API em http:// (beta na rede local).
const usesCleartextTraffic = apiUrl.startsWith('http://')

const config: ExpoConfig = {
  name: 'Comprover Motorista',
  slug: 'comprover-motorista',
  scheme: 'comprover-motorista',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  android: {
    package: 'br.com.comprover.motorista',
    permissions: [
      'ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'ACCESS_BACKGROUND_LOCATION',
      'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_LOCATION', 'RECORD_AUDIO',
    ],
  },
  ios: { bundleIdentifier: 'br.com.comprover.motorista', supportsTablet: false },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-camera',
    'expo-image-picker',
    ['expo-sqlite', { useSQLCipher: true }],
    ['expo-location', {
      locationWhenInUsePermission: 'A localização é usada para registrar os pontos da rota.',
      locationAlwaysAndWhenInUsePermission: 'Permita "o tempo todo" para a rota ser registrada a cada 5 minutos com o app fechado.',
      isAndroidBackgroundLocationEnabled: true,
      isAndroidForegroundServiceEnabled: true,
    }],
    ['expo-audio', { microphonePermission: 'O microfone grava o áudio da entrega.' }],
    'expo-task-manager',
    // android/ é gerada pelo prebuild: o que vale para o APK precisa estar aqui. x86 é só de emulador e fica fora.
    ['expo-build-properties', { android: {
      usesCleartextTraffic,
      buildArchs: ['armeabi-v7a', 'arm64-v8a'],
      enableMinifyInReleaseBuilds: true,
      enableShrinkResourcesInReleaseBuilds: true,
    } }],
  ],
  owner: 'hugo8478',
  extra: { apiUrl, eas: { projectId: '98513070-3919-4884-af1b-0584bafd3282' } },
}

export default config
