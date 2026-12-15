import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { makeStyles, useTheme } from '../../theme'

export function LoadingScreen({ label }: { label: string }) {
  const styles = useStyles()
  const { colors } = useTheme()
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.brandDark} />
      <Text style={styles.label}>{label}</Text>
    </View>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: c.mint },
  label: { color: c.muted, fontSize: 14 },
}))
