import { Image, Text } from 'react-native'
import { ICONS } from '../../../assets3d'
import { QuantityRow } from '../../../shared/ui/QuantityRow'
import { TextField } from '../../../shared/ui/TextField'
import { DELIVERY_BOX_TYPES, type DeliveryGroup } from '../sections'
import { ActionButton, text } from '../ui'
import { ModalFrame, popup } from './ModalFrame'
import { useDeliveryForm } from './useDeliveryForm'

export function DeliveryPopup({ opened, onClose }: { opened: DeliveryGroup; onClose: () => void }) {
  const form = useDeliveryForm(opened, onClose)
  const { audio, busy, expired, group } = form
  return (
    <ModalFrame title="Confirmar entrega" onClose={onClose}>
      <Text style={text.title}>{opened.cliente}</Text>
      <Text style={text.meta}>Confira as quantidades recebidas e fotografe a entrega. A divergência será calculada em relação às saídas pendentes.</Text>
      <Text style={popup.label}>Contagem recebida</Text>
      {DELIVERY_BOX_TYPES.map(({ id, label }) => (
        <QuantityRow key={id} label={label} hint={`Esperado: ${group?.expected[id] ?? 0}`} value={form.counts[id]} onChange={(value) => form.setCount(id, value)} />
      ))}
      <TextField label="Observações" value={form.notes} onChangeText={form.setNotes} placeholder="Opcional" multiline style={popup.notes} />
      {group?.requiresStoreCode && (
        <TextField label="Código da loja · obrigatório para alterar a contagem" value={form.storeCode} onChangeText={form.setStoreCode}
          placeholder="Peça ao responsável da loja" autoCapitalize="none" />
      )}
      <Text style={popup.label}>Áudio · opcional</Text>
      <ActionButton label={audio.recording ? 'Parar gravação' : audio.uri ? 'Gravar de novo' : 'Gravar áudio da entrega'}
        icon={audio.recording ? 'stop-circle-outline' : 'mic-outline'} disabled={busy} onPress={() => void audio.toggle()} />
      {!!audio.uri && !audio.recording && <Text style={text.meta}>Áudio gravado · vai junto com a entrega.</Text>}
      <Text style={popup.label}>Foto da entrega · obrigatória</Text>
      {form.photoUri
        ? <Image source={{ uri: form.photoUri }} resizeMode="cover" style={popup.preview} />
        : <Text style={text.meta}>A foto será mantida no aparelho até sincronizar.</Text>}
      <ActionButton label={form.photoUri ? 'Tirar outra foto' : 'Fotografar entrega'} icon="camera-outline" disabled={busy} onPress={() => void form.capturePhoto()} />
      {!!form.message && <Text accessibilityRole="alert" style={popup.error}>{form.message}</Text>}
      {expired && <Text style={text.meta}>Atualize o turno antes de confirmar a entrega.</Text>}
      <ActionButton label="Registrar entrega" icon="checkmark-circle-outline" artwork={ICONS.boxes} busy={busy}
        disabled={busy || !form.photoUri || expired} onPress={() => void form.save()} />
    </ModalFrame>
  )
}
