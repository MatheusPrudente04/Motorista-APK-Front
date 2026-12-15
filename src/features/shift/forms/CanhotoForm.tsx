import { Image, Text } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { ICONS } from '../../../assets3d'
import { FormScreen } from '../../../shared/ui/FormScreen'
import { TextField } from '../../../shared/ui/TextField'
import { ActionButton, useText } from '../ui'
import { useCloseScreen } from '../useCloseScreen'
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
      <Text style={text.meta}>Leia o código de barras ou o QR da nota, digite a chave, ou escolha o canhoto pelo código do cliente. Depois fotografe o canhoto assinado.</Text>
      <ActionButton label="Ler código da nota" icon="scan-outline" onPress={() => router.push('/canhoto-leitor')} />
      <TextField label="Chave da nota (44 números)" value={form.invoiceKey} onChangeText={form.changeInvoiceKey}
        placeholder="Se o leitor não pegar, digite aqui" keyboardType="number-pad" maxLength={44} />
      {!!invoice && <Text style={text.title}>Nota {invoice.nota} · CNPJ {invoice.cnpj}</Text>}
      <TextField label="Código do cliente" value={form.code} onChangeText={form.changeCode} placeholder="Ex.: CL000500" autoCapitalize="characters" />
      <SignatureOptions signatures={form.signatures} code={form.code} selectedId={form.signatureId} onSelect={form.select} />
      <ActionButton label={form.photoUri ? 'Tirar outra foto do canhoto' : 'Fotografar canhoto'} icon="camera-outline" onPress={() => void form.capturePhoto()} />
      {!!form.photoUri && <Image source={{ uri: form.photoUri }} resizeMode="cover" style={formStyles.preview} />}
      {!!form.message && <Text accessibilityRole="alert" style={formStyles.error}>{form.message}</Text>}
      <ActionButton label="Registrar canhoto" icon="document-text-outline" artwork={ICONS.canhoto} busy={busy}
        disabled={busy || !form.photoUri || (!form.signatureId && !invoice) || expired} onPress={() => void form.save()} />
    </FormScreen>
  )
}
