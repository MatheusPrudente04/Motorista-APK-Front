import { useCallback, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { discardFiles, persistPhoto } from '../attachments'
import { optionalPosition } from '../location'
import { useShiftActions, useShiftData } from '../ShiftProvider'
import { readInvoiceKey } from './invoiceKey'
import { takeScannedKey } from './scanInbox'
import { takePhoto } from './takePhoto'

const KEY_LENGTH = 44

// Canhoto escolhido pelo código do cliente, ou nota e CNPJ lidos (ou digitados) da chave da NF-e; sempre com foto.
export function useCanhotoForm(openedId: string | undefined, onSaved: () => void) {
  const { signatures, busy, notice, packageExpiry } = useShiftData()
  const { submit, setBusy } = useShiftActions()
  // Aberto pelo cartão de um canhoto, o código e a escolha já vêm preenchidos.
  const [opened] = useState(() => signatures.find((item) => item.bubble_id === openedId))
  const [code, setCode] = useState(opened?.codigo_cliente ?? '')
  const [signatureId, setSignatureId] = useState<string | null>(opened?.bubble_id ?? null)
  const [invoiceKey, setInvoiceKey] = useState('')
  const [invoice, setInvoice] = useState<ReturnType<typeof readInvoiceKey>>(null)
  const [photoUri, setPhotoUri] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [failed, setFailed] = useState(false)

  const capturePhoto = async () => {
    const uri = await takePhoto('Autorize o uso da câmera para fotografar o canhoto.', 0.85)
    if (uri) setPhotoUri(uri)
  }

  const changeInvoiceKey = useCallback((value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, KEY_LENGTH)
    const found = digits.length === KEY_LENGTH ? readInvoiceKey(digits) : null
    setInvoiceKey(digits)
    setInvoice(found)
    if (found) setSignatureId(null)
    setError(digits.length === KEY_LENGTH && !found ? 'Chave da nota inválida. Confira os 44 números.' : '')
  }, [])

  // Volta da tela do leitor com a chave lida.
  useFocusEffect(useCallback(() => {
    const scanned = takeScannedKey()
    if (scanned) changeInvoiceKey(scanned)
  }, [changeInvoiceKey]))

  const save = async () => {
    setFailed(false)
    if (!photoUri) return setError('Fotografe o canhoto assinado.')
    if (!signatureId && !invoice) return setError('Escolha o canhoto na lista, leia o código ou digite a chave da nota.')
    setError('')
    setBusy(true)
    try {
      const attachment = await persistPhoto(photoUri)
      const saved = await submit({
        type: 'canhoto_fotografado',
        label: 'Canhoto',
        files: attachment,
        payload: {
          controle_assinatura_id: signatureId ?? '',
          nota: signatureId ? '' : invoice?.nota ?? '',
          cnpj_emissor: signatureId ? '' : invoice?.cnpj ?? '',
          ...await optionalPosition(),
        },
      })
      if (saved) return onSaved()
      discardFiles([attachment])
      setFailed(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível registrar o canhoto.')
    } finally { setBusy(false) }
  }

  return {
    signatures, code, signatureId, invoice, invoiceKey, photoUri, busy,
    expired: !packageExpiry || new Date(packageExpiry) <= new Date(),
    message: failed ? notice : error,
    changeCode: (value: string) => { setCode(value); setSignatureId(null) },
    select: (id: string) => { setSignatureId(id); setInvoice(null); setInvoiceKey('') },
    changeInvoiceKey, capturePhoto, save,
  }
}
