import { Image, Text } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { ICONS } from '../../../assets3d'
import { FormScreen } from '../../../shared/ui/FormScreen'
import { TextField } from '../../../shared/ui/TextField'
import { ActionButton, useText } from '../ui'
import { useCloseScreen } from '../useCloseScreen'
import { CanhotoScanner } from './CanhotoScanner'
import { SignatureOptions } from './SignatureOptions'
import { useFormStyles } from './styles'
import { useCanhotoForm } from './useCanhotoForm'

export function CanhotoForm() {
  const text = useText()
  const formStyles = useFormStyles()
  const { id } = useLocalSearchParams<{ id?: string }>()
  const form = useCanhotoForm(id, useCloseScreen())
  const { invoice, busy, expired } = form
  return (
    <FormScreen>
      <Text style={text.meta}>Leia o código de barras ou o QR da nota, ou escolha o canhoto pelo código do cliente. Depois fotografe o canhoto assinado.</Text>
      <CanhotoScanner hasPhoto={!!form.photoUri} onTakePhoto={() => void form.capturePhoto()} onScanned={form.scan} />
      {!!invoice && <Text style={text.title}>Nota {invoice.nota} · CNPJ {invoice.cnpj}</Text>}
      <TextField label="Código do cliente" value={form.code} onChangeText={form.changeCode} placeholder="Ex.: CL000500" autoCapitalize="characters" />
      <SignatureOptions signatures={form.signatures} code={form.code} selectedId={form.signatureId} onSelect={form.select} />
      {!!form.photoUri && <Image source={{ uri: form.photoUri }} resizeMode="cover" style={formStyles.preview} />}
      {!!form.message && <Text accessibilityRole="alert" style={formStyles.error}>{form.message}</Text>}
      <ActionButton label="Registrar canhoto" icon="document-text-outline" artwork={ICONS.canhoto} busy={busy}
        disabled={busy || !form.photoUri || (!form.signatureId && !invoice) || expired} onPress={() => void form.save()} />
    </FormScreen>
  )
}
