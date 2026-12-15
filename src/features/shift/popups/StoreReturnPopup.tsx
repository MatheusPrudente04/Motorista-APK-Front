import { useState } from 'react'
import { Text } from 'react-native'
import { ICONS } from '../../../assets3d'
import { QuantityRow } from '../../../shared/ui/QuantityRow'
import { optionalPosition } from '../location'
import { parseBoxes, STORE_RETURN_BOX_TYPES } from '../sections'
import { useShiftActions, useShiftData } from '../ShiftProvider'
import { ActionButton, text } from '../ui'
import { ModalFrame, popup } from './ModalFrame'

export type StoreReturn = { clienteId: string; cliente: string | null; caixas: string | null }

function initialCounts(caixas: string | null) {
  const boxes = parseBoxes(caixas)
  return Object.fromEntries(STORE_RETURN_BOX_TYPES.map(({ id }) => [id, String(Math.abs(Number(boxes[id]) || 0))]))
}

// "Confirme o Retorno" da página: o motorista confere o que a loja lançou.
export function StoreReturnPopup({ opened, onClose }: { opened: StoreReturn; onClose: () => void }) {
  const { busy, notice, packageExpiry } = useShiftData()
  const { submit, setBusy } = useShiftActions()
  const [counts, setCounts] = useState(() => initialCounts(opened.caixas))
  const [failed, setFailed] = useState(false)
  const expired = !packageExpiry || new Date(packageExpiry) <= new Date()

  const save = async () => {
    setFailed(false)
    setBusy(true)
    const conferido = Object.fromEntries(STORE_RETURN_BOX_TYPES.map(({ id }) => [id, Number.parseInt(counts[id], 10) || 0]))
    const saved = await submit({
      type: 'retorno_loja_confirmado',
      label: 'Retorno da loja',
      payload: { cliente_id: opened.clienteId, conferido, ...await optionalPosition() },
    })
    if (saved) onClose()
    else setFailed(true)
  }

  return (
    <ModalFrame title="Confirme o retorno" onClose={onClose}>
      <Text style={text.title}>{opened.cliente ?? 'Cliente'}</Text>
      <Text style={text.meta}>Os números vêm do que a loja lançou. Corrija se contar diferente: a diferença vira divergência.</Text>
      {STORE_RETURN_BOX_TYPES.map(({ id, label }) => (
        <QuantityRow key={id} label={label} value={counts[id]} onChange={(value) => setCounts((current) => ({ ...current, [id]: value }))} />
      ))}
      {failed && <Text accessibilityRole="alert" style={popup.error}>{notice}</Text>}
      <ActionButton label="Concluir" icon="checkmark-circle-outline" artwork={ICONS.boxes} busy={busy} disabled={busy || expired} onPress={() => void save()} />
    </ModalFrame>
  )
}
