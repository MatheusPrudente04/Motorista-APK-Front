import { StyleSheet } from 'react-native'
import { router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaView } from 'react-native-safe-area-context'
import { AppHeader } from './AppHeader'
import { SpeedWarning } from './speed/SpeedWarning'
import { TurnList } from './TurnList'
import { useGpsTracking } from './useGpsTracking'
import { makeStyles, useTheme } from '../../theme'

export function TurnScreen({ token, driverName, onLogout }: { token: string; driverName: string; onLogout: () => void }) {
  const styles = useStyles()
  const gpsMode = useGpsTracking(token)
  const { dark } = useTheme()
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <AppHeader driverName={driverName} onOpenSettings={() => router.navigate('/configuracoes')} onLogout={onLogout} />
      <TurnList gpsMode={gpsMode} />
      <SpeedWarning />
    </SafeAreaView>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.mint },
}))
