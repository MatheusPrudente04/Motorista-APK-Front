import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native'
import { makeStyles, useTheme } from '../../theme'

export function PrimaryButton({ label, busyLabel, onPress, busy = false, disabled = false }: {
  label: string
  onPress: () => void
  busyLabel?: string
  busy?: boolean
  disabled?: boolean
}) {
  const styles = useStyles()
  const { colors } = useTheme()
  const inactive = busy || disabled
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.button, inactive && styles.inactive, pressed && styles.pressed]}
    >
      {busy && <ActivityIndicator color={colors.onPrimary} />}
      <Text style={styles.text}>{busy ? busyLabel ?? label : label}</Text>
    </Pressable>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  button: { height: 54, borderRadius: 27, backgroundColor: c.primary, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center' },
  inactive: { opacity: 0.55 },
  pressed: { opacity: 0.85 },
  text: { color: c.onPrimary, fontSize: 15, fontWeight: '800' },
}))
