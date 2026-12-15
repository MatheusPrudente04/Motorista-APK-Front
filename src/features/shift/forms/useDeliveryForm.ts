import { useMemo, useState } from 'react'
import * as Crypto from 'expo-crypto'
import { discardFiles, persistFile, persistPhoto } from '../attachments'
import { requireCurrentPosition } from '../location'
import { DELIVERY_BOX_TYPES, groupDeliveries, type DeliveryBoxType, type DeliveryGroup } from '../sections'
import { useShiftActions, useShiftData } from '../ShiftProvider'
import { takePhoto } from './takePhoto'
import { useAudioNote } from './useAudioNote'

const initialCounts = (group: DeliveryGroup | undefined) =>
  Object.fromEntries(DELIVERY_BOX_TYPES.map(({ id }) => [id, String(group?.expected[id] ?? 0)])) as Record<DeliveryBoxType, string>

// Estado e gravação da confirmação de entrega; a tela só desenha.
export function useDeliveryForm(clienteId: string, onSaved: () => void) {
  const { accounts, busy, notice, packageExpiry } = useShiftData()
  const { submit, setBusy } = useShiftActions()
  // O esperado acompanha um pull feito com a tela aberta.
  const group = useMemo(() => groupDeliveries(accounts).find((item) => item.clienteId === clienteId), [accounts, clienteId])
  // Depois de salvar, o cliente sai das pendências; o nome da abertura continua no cabeçalho.
  const [opened] = useState(group)
  const [counts, setCounts] = useState(() => initialCounts(opened))
  const [notes, setNotes] = useState('')
  const [storeCode, setStoreCode] = useState('')
  const [photoUri, setPhotoUri] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [failed, setFailed] = useState(false)
  const audio = useAudioNote(setError)

  const capturePhoto = async () => {
    const uri = await takePhoto('Autorize o uso da câmera para fotografar a entrega.', 0.72)
    if (uri) setPhotoUri(uri)
  }

  const save = async () => {
    setFailed(false)
    if (!group) return setError('Não encontrei as entregas pendentes deste cliente. Atualize o turno.')
    if (!photoUri) return setError('Tire uma foto para confirmar a entrega.')
    const differences = Object.fromEntries(DELIVERY_BOX_TYPES
      .map(({ id }) => [id, Number.parseInt(counts[id], 10) || 0] as const)
      .filter(([id, counted]) => counted !== group.expected[id]))
    if (Object.keys(differences).length && group.requiresStoreCode && !storeCode.trim())
      return setError('Para alterar a contagem deste cliente, informe o código da loja.')
    setError('')
    setBusy(true)
    try {
      const position = await requireCurrentPosition('A localização é necessária para confirmar a entrega.')
      const files = [await persistPhoto(photoUri)]
      if (audio.uri) files.push(await persistFile(audio.uri, Crypto.randomUUID(), 'audio', 'audio/mp4', 'm4a'))
      const saved = await submit({
        type: 'entrega_confirmada',
        label: 'Entrega',
        files,
        payload: {
          cliente_id: group.clienteId,
          conferido: differences,
          observacoes: notes.trim(),
          codigo_loja: storeCode.trim() || undefined,
          ...position,
        },
      })
      if (saved) return onSaved()
      discardFiles(files)
      setFailed(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível preparar a confirmação da entrega.')
    } finally { setBusy(false) }
  }

  return {
    group, customerName: opened?.cliente ?? 'Cliente', counts, notes, storeCode, photoUri, audio, busy,
    expired: !packageExpiry || new Date(packageExpiry) <= new Date(),
    message: failed ? notice : error,
    setCount: (id: DeliveryBoxType, value: string) => setCounts((current) => ({ ...current, [id]: value })),
    setNotes, setStoreCode, capturePhoto, save,
  }
}
