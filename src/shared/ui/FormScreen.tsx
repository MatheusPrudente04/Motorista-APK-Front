import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { SafeAreaView } from 'react-native-safe-area-context'
import { makeStyles } from '../../theme'

const KEYBOARD_GAP = 24

// Base de toda tela com campo: o campo focado sobe acima do teclado, sem Modal e sem KeyboardAvoidingView.
export function FormScreen({ children }: { children: ReactNode }) {
  const styles = useStyles()
  return (
    <SafeAreaView edges={['bottom']} style={styles.safe}>
      <KeyboardAwareScrollView
        bottomOffset={KEYBOARD_GAP}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {children}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.mint },
  content: { flexGrow: 1, padding: 20, gap: 14 },
}))
