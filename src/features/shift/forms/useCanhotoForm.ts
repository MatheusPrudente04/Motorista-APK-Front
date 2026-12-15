import { useState } from 'react'
import { Alert } from 'react-native'
import { discardFiles, persistPhoto } from '../attachments'
import { optionalPosition } from '../location'
import { useShiftActions, useShiftData } from '../ShiftProvider'
import { readInvoiceKey } from './invoiceKey'
import { takePhoto } from './takePhoto'

// Leitor da página: canhoto escolhido pelo código do cliente, ou nota e CNPJ lidos da chave da NF-e; sempre com foto.
export function useCanhotoForm(openedId: string | undefined, onSaved: () => void) {
  const { signatures, busy, notice, packageExpiry } = useShiftData()
  const { submit, setBusy } = useShiftActions()
  // Aberto pelo cartão de um canhoto, o código e a escolha já vêm preenchidos.
  const [opened] = useState(() => signatures.find((item) => item.bubble_id === openedId))
  const [code, setCode] = useState(opened?.codigo_cliente ?? '')
  const [signatureId, setSignatureId] = useState<string | null>(opened?.bubble_id ?? null)
  const [invoice, setInvoice] = useState<ReturnType<typeof readInvoiceKey>>(null)
  const [photoUri, setPhotoUri] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [failed, setFailed] = useState(false)

  const capturePhoto = async () => {
    const uri = await takePhoto('Autorize o uso da câmera para fotografar o canhoto.', 0.85)
    if (uri) setPhotoUri(uri)
  }

  const scan = (data: string) => {
    const found = readInvoiceKey(data)
    if (!found) return Alert.alert('Código', 'Não encontrei a chave da nota neste código. Escolha o canhoto pelo código do cliente.')
    setInvoice(found)
    setSignatureId(null)
  }

  const save = async () => {
    setFailed(false)
    if (!photoUri) return setError('Fotografe o canhoto assinado.')
    if (!signatureId && !invoice) return setError('Escolha o canhoto na lista ou leia o código da nota.')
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
    signatures, code, signatureId, invoice, photoUri, busy,
    expired: !packageExpiry || new Date(packageExpiry) <= new Date(),
    message: failed ? notice : error,
    changeCode: (value: string) => { setCode(value); setSignatureId(null) },
    select: (id: string) => { setSignatureId(id); setInvoice(null) },
    scan, capturePhoto, save,
  }
}
