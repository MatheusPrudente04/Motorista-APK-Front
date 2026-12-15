import { StyleSheet } from 'react-native'
import { router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaView } from 'react-native-safe-area-context'
import { COLORS } from '../../theme'
import { AppHeader } from './AppHeader'
import { SpeedWarning } from './forms/SpeedWarning'
import { TurnList } from './TurnList'
import { useGpsTracking } from './useGpsTracking'

export function TurnScreen({ token, driverName }: { token: string; driverName: string }) {
  const gpsMode = useGpsTracking(token)
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <AppHeader driverName={driverName} onOpenSettings={() => router.navigate('/configuracoes')} />
      <TurnList gpsMode={gpsMode} />
      <SpeedWarning />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.mint },
})
