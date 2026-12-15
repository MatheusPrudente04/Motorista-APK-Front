import { useState, type ComponentRef, type Ref } from 'react'
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native'
import { makeStyles, useTheme } from '../../theme'

// React 19: ref é prop comum, sem forwardRef.
export type TextFieldInstance = ComponentRef<typeof TextInput>
type Props = TextInputProps & { label: string; ref?: Ref<TextFieldInstance> }

// O foco é estado do próprio campo: destacar a borda não re-renderiza a tela.
export function TextField({ label, style, onFocus, onBlur, ref, ...input }: Props) {
  const styles = useStyles()
  const { colors } = useTheme()
  const [focused, setFocused] = useState(false)
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        {...input}
        onFocus={(event) => { setFocused(true); onFocus?.(event) }}
        onBlur={(event) => { setFocused(false); onBlur?.(event) }}
        style={[styles.input, focused && styles.focused, style]}
      />
    </View>
  )
}

// Borda sempre com 2 px: mudar a largura no foco refaria o layout com o teclado abrindo.
const useStyles = makeStyles((c) => StyleSheet.create({
  field: { gap: 6 },
  label: { color: c.muted, fontSize: 12, fontWeight: '600' },
  input: { height: 52, borderRadius: 14, borderWidth: 2, borderColor: c.line, backgroundColor: c.surface, paddingHorizontal: 14, fontSize: 16, color: c.ink },
  focused: { borderColor: c.brandDark },
}))
