import type { ExpoConfig } from 'expo/config'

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
  ],
  extra: { apiUrl: process.env.EXPO_PUBLIC_API_URL ?? '' },
}

export default config
