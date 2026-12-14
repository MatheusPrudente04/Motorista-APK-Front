import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { COLORS } from '../../theme'

export function LoadingScreen({ label }: { label: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={COLORS.brandDark} />
      <Text style={styles.label}>{label}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: COLORS.mint },
  label: { color: COLORS.muted, fontSize: 14 },
})
