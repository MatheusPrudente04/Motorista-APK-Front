import { StyleSheet, Text, TextInput, View } from 'react-native'
import { makeStyles, useTheme } from '../../theme'

const MAX_DIGITS = 6

// Linha "rótulo + quantidade" dos formulários de caixas; aceita só dígitos.
export function QuantityRow({ label, hint, value, onChange }: {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
}) {
  const styles = useStyles()
  const { colors } = useTheme()
  return (
    <View style={styles.row}>
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        {!!hint && <Text style={styles.hint}>{hint}</Text>}
      </View>
      <TextInput
        accessibilityLabel={`Quantidade de ${label}`}
        value={value}
        onChangeText={(text) => onChange(text.replace(/[^0-9]/g, '').slice(0, MAX_DIGITS))}
        keyboardType="number-pad"
        maxLength={MAX_DIGITS}
        placeholder="0"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
    </View>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  texts: { flex: 1 },
  label: { color: c.ink, fontSize: 15, fontWeight: '700' },
  hint: { color: c.muted, fontSize: 12, marginTop: 2 },
  input: { width: 84, height: 48, borderRadius: 12, borderWidth: 2, borderColor: c.line, backgroundColor: c.surface, textAlign: 'center', fontSize: 16, color: c.ink },
}))
