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
    permissions: ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION'],
  },
  ios: { bundleIdentifier: 'br.com.comprover.motorista', supportsTablet: false },
  plugins: [
    'expo-font',
    'expo-camera',
    'expo-image-picker',
    ['expo-sqlite', { useSQLCipher: true }],
    ['expo-location', { locationWhenInUsePermission: 'A localização é usada para registrar os pontos da rota.' }],
  ],
  extra: { apiUrl: process.env.EXPO_PUBLIC_API_URL ?? '' },
}

export default config
