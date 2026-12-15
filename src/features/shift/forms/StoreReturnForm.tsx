import { useState } from 'react'
import { Text } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { ICONS } from '../../../assets3d'
import { FormScreen } from '../../../shared/ui/FormScreen'
import { QuantityRow } from '../../../shared/ui/QuantityRow'
import { optionalPosition } from '../location'
import { parseBoxes, STORE_RETURN_BOX_TYPES } from '../sections'
import { useShiftActions, useShiftData } from '../ShiftProvider'
import { ActionButton, useText } from '../ui'
import { useCloseScreen } from '../useCloseScreen'
import { useFormStyles } from './styles'

function initialCounts(caixas: string | null) {
  const boxes = parseBoxes(caixas)
  return Object.fromEntries(STORE_RETURN_BOX_TYPES.map(({ id }) => [id, String(Math.abs(Number(boxes[id]) || 0))]))
}

// "Confirme o Retorno" da página: o motorista confere o que a loja lançou.
export function StoreReturnForm() {
  const text = useText()
  const formStyles = useFormStyles()
  const { cliente } = useLocalSearchParams<{ cliente: string }>()
  const close = useCloseScreen()
  const { storeReturns, busy, notice, packageExpiry } = useShiftData()
  const { submit, setBusy } = useShiftActions()
  // Depois de salvar, o retorno sai da lista; os dados da abertura continuam na tela.
  const [opened] = useState(() => storeReturns.find((item) => item.cliente_id === cliente))
  const [counts, setCounts] = useState(() => initialCounts(opened?.caixas ?? null))
  const [failed, setFailed] = useState(false)
  const expired = !packageExpiry || new Date(packageExpiry) <= new Date()

  const save = async () => {
    setFailed(false)
    setBusy(true)
    const conferido = Object.fromEntries(STORE_RETURN_BOX_TYPES.map(({ id }) => [id, Number.parseInt(counts[id], 10) || 0]))
    const saved = await submit({
      type: 'retorno_loja_confirmado',
      label: 'Retorno da loja',
      payload: { cliente_id: cliente, conferido, ...await optionalPosition() },
    })
    if (saved) close()
    else setFailed(true)
  }

  return (
    <FormScreen>
      <Text style={text.title}>{opened?.cliente ?? 'Cliente'}</Text>
      <Text style={text.meta}>Os números vêm do que a loja lançou. Corrija se contar diferente: a diferença vira divergência.</Text>
      {STORE_RETURN_BOX_TYPES.map(({ id, label }) => (
        <QuantityRow key={id} label={label} value={counts[id]} onChange={(value) => setCounts((current) => ({ ...current, [id]: value }))} />
      ))}
      {failed && <Text accessibilityRole="alert" style={formStyles.error}>{notice}</Text>}
      <ActionButton label="Concluir" icon="checkmark-circle-outline" artwork={ICONS.boxes} busy={busy} disabled={busy || !opened || expired} onPress={() => void save()} />
    </FormScreen>
  )
}
