import { Image, Text } from 'react-native'
import { ICONS } from '../../../assets3d'
import type { SignatureRow } from '../../../db/database'
import { TextField } from '../../../shared/ui/TextField'
import { ActionButton, text } from '../ui'
import { CanhotoScanner } from './CanhotoScanner'
import { ModalFrame, popup } from './ModalFrame'
import { SignatureOptions } from './SignatureOptions'
import { useCanhotoForm } from './useCanhotoForm'

export function CanhotoPopup({ opened, onClose }: { opened?: SignatureRow; onClose: () => void }) {
  const form = useCanhotoForm(opened, onClose)
  const { invoice, busy, expired } = form
  return (
    <ModalFrame title="Canhoto" onClose={onClose}>
      <Text style={text.meta}>Leia o código de barras ou o QR da nota, ou escolha o canhoto pelo código do cliente. Depois fotografe o canhoto assinado.</Text>
      <CanhotoScanner hasPhoto={!!form.photoUri} onTakePhoto={() => void form.capturePhoto()} onScanned={form.scan} />
      {!!invoice && <Text style={text.title}>Nota {invoice.nota} · CNPJ {invoice.cnpj}</Text>}
      <TextField label="Código do cliente" value={form.code} onChangeText={form.changeCode} placeholder="Ex.: CL000500" autoCapitalize="characters" />
      <SignatureOptions signatures={form.signatures} code={form.code} selectedId={form.signatureId} onSelect={form.select} />
      {!!form.photoUri && <Image source={{ uri: form.photoUri }} resizeMode="cover" style={popup.preview} />}
      {!!form.message && <Text accessibilityRole="alert" style={popup.error}>{form.message}</Text>}
      <ActionButton label="Registrar canhoto" icon="document-text-outline" artwork={ICONS.canhoto} busy={busy}
        disabled={busy || !form.photoUri || (!form.signatureId && !invoice) || expired} onPress={() => void form.save()} />
    </ModalFrame>
  )
}
