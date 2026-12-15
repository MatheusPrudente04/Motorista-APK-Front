import { useEffect, useState } from 'react'
import { Alert, StyleSheet, Text } from 'react-native'
import { useSQLiteContext } from 'expo-sqlite'
import { getActivePackage, getDueLicenseNotice, getReturnCustomers } from '../../db/database'
import { FormScreen } from '../../shared/ui/FormScreen'
import { PrimaryButton } from '../../shared/ui/PrimaryButton'
import { QuantityRow } from '../../shared/ui/QuantityRow'
import { TextField } from '../../shared/ui/TextField'
import { useSession } from '../auth/SessionProvider'
import { submitEvent } from '../shift/events'
import { requireCurrentPosition } from '../shift/location'
import { useShiftActions } from '../shift/ShiftProvider'
import { useCloseScreen } from '../shift/useCloseScreen'
import { CustomerOption, CustomerPicker, type ReturnCustomer } from './CustomerPicker'
import { BOX_TYPES, buildReturnPayload, emptyBoxCounts } from './returnPayload'
import { makeStyles } from '../../theme'

const errorText = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message : fallback)

export function ReturnForm() {
  const styles = useStyles()
  const db = useSQLiteContext()
  const close = useCloseScreen()
  const { reload } = useShiftActions()
  const { state } = useSession()
  const token = state.status === 'signedIn' ? state.session.token : ''
  const [customers, setCustomers] = useState<ReturnCustomer[]>([])
  const [loading, setLoading] = useState(true)
  const [expired, setExpired] = useState(false)
  const [customerId, setCustomerId] = useState('')
  const [counts, setCounts] = useState(emptyBoxCounts)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([getReturnCustomers(db), getActivePackage(db)])
      .then(([rows, active]) => {
        setCustomers(rows)
        setExpired(!active || new Date(active.expires_at) <= new Date())
      })
      .catch((cause: unknown) => setError(errorText(cause, 'Não foi possível abrir os clientes do retorno.')))
      .finally(() => setLoading(false))
  }, [db])

  // A página marca o aviso de vencimento da carteira ao abrir o registro de retorno.
  useEffect(() => {
    getDueLicenseNotice(db).then((notice) => {
      if (!notice) return
      const due = notice.data_de_validade ? new Date(notice.data_de_validade).toLocaleDateString('pt-BR') : 'em breve'
      const markRead = () => submitEvent(db, token, {
        type: 'aviso_carteira_lido', label: 'Aviso da carteira',
        payload: { validade_carteira_id: notice.bubble_id, aviso: notice.aviso },
      }).catch((cause: unknown) => console.warn('Aviso da carteira não registrado:', cause))
      Alert.alert('Carteira de motorista', `Sua CNH vence em ${due}. Providencie a renovação.`, [{ text: 'Entendi', onPress: () => void markRead() }])
    }).catch((cause: unknown) => console.warn('Aviso da carteira indisponível:', cause))
  }, [db, token])

  const save = async () => {
    const draft = buildReturnPayload(customerId, counts, reason)
    if ('error' in draft) return setError(draft.error)
    setError('')
    setBusy(true)
    try {
      const position = await requireCurrentPosition('A localização é necessária para registrar o retorno.')
      const outcome = await submitEvent(db, token, { type: 'retorno_registrado', label: 'Retorno', payload: { ...draft.payload, ...position } })
      if (!outcome.saved) return setError(outcome.notice)
      await reload()
      Alert.alert('Retorno', outcome.notice)
      close()
    } catch (cause) {
      setError(errorText(cause, 'Não foi possível registrar o retorno.'))
    } finally {
      setBusy(false)
    }
  }

  const selected = customers.find((customer) => customer.cliente_id === customerId)
  if (!selected) return <CustomerPicker customers={customers} loading={loading} error={error} onSelect={setCustomerId} />

  return (
    <FormScreen>
      <Text style={styles.intro}>O retorno é salvo no aparelho e enviado quando houver conexão. A localização é obrigatória.</Text>
      <CustomerOption customer={selected} selected onPress={() => setCustomerId('')} />
      <Text style={styles.section}>Quantidades</Text>
      {BOX_TYPES.map(({ id, label }) => (
        <QuantityRow key={id} label={label} value={counts[id]} onChange={(value) => setCounts((current) => ({ ...current, [id]: value }))} />
      ))}
      <TextField label="Motivo de não coleta (se aplicável)" value={reason} onChangeText={setReason}
        placeholder="Informe o motivo quando não houver caixas" multiline style={styles.reason} />
      {expired && <Text style={styles.intro}>Atualize o turno antes de registrar um retorno.</Text>}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <PrimaryButton label="Registrar retorno" busyLabel="Registrando…" busy={busy} disabled={expired} onPress={() => void save()} />
    </FormScreen>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  intro: { color: c.muted, fontSize: 13, lineHeight: 18 },
  section: { color: c.ink, fontSize: 16, fontWeight: '800', marginTop: 6 },
  reason: { height: 92, paddingTop: 12, textAlignVertical: 'top' },
  error: { color: c.error, fontSize: 13 },
}))
