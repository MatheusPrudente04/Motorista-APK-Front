import { useRef, useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { DEMO_MODE } from '../../services/api'
import { FormScreen } from '../../shared/ui/FormScreen'
import { PrimaryButton } from '../../shared/ui/PrimaryButton'
import { TextField, type TextFieldInstance } from '../../shared/ui/TextField'
import { formatDocument, isValidDocumentLength, onlyDigits } from './formatDocument'
import { useSession } from './SessionProvider'
import { makeStyles } from '../../theme'

export function LoginForm() {
  const styles = useStyles()
  const { signIn } = useSession()
  const passwordInput = useRef<TextFieldInstance>(null)
  const [document, setDocument] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (busy) return
    const digits = onlyDigits(document)
    if (!isValidDocumentLength(digits)) return setError('Informe um CPF (11 dígitos) ou CNPJ (14 dígitos).')
    if (!password) return setError('Informe sua senha do Comprove.')
    setError('')
    setBusy(true)
    try {
      // Com o login aceito a rota troca sozinha; busy só volta quando falha.
      await signIn(digits, password)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível entrar.')
      setBusy(false)
    }
  }

  return (
    <FormScreen>
      <StatusBar style="dark" />
      <TextField
        label="CPF ou CNPJ"
        value={document}
        onChangeText={(text) => setDocument(formatDocument(text))}
        placeholder="000.000.000-00"
        keyboardType="number-pad"
        autoComplete="username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInput.current?.focus()}
      />
      <TextField
        ref={passwordInput}
        label="Senha"
        value={password}
        onChangeText={setPassword}
        placeholder="Sua senha do Comprove"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <PrimaryButton label="Sincronizar com Comprove" busyLabel="Sincronizando…" busy={busy} onPress={() => void submit()} />
      <Text style={styles.note}>
        {DEMO_MODE ? 'Ambiente de demonstração' : 'Somente cadastros de Motorista ou Ajudante têm acesso.'}
      </Text>
    </FormScreen>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  error: { color: c.error, fontSize: 13 },
  note: { color: c.muted, fontSize: 11, lineHeight: 16, textAlign: 'center' },
}))
