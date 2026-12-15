import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import { useSQLiteContext } from 'expo-sqlite'
import * as Location from 'expo-location'
import { addGpsPoint, getAccounts, getActivePackage, getCachedStatement, getDeliveriesWithoutBoxes, getPickups, getRouteEnd,
  getPendingActions, getSignatures, getStoreReturns, pendingEventCount, savePull, saveStatement } from '../../db/database'
import { api, DEMO_MODE, type Statement } from '../../services/api'
import { DEMO_PULL, DEMO_STATEMENT, DEMO_TOKEN } from '../../services/demo'
import { getDeviceId } from '../../services/device'
import { GPS_INTERVAL_MS } from '../../services/gpsTracker'
import { readPosition } from '../../services/position'
import { flushEventQueue, flushGpsQueue } from '../../services/sync'
import { notify } from '../../shared/notify'
import { submitEvent, type EventInput } from './events'
import type { PendingAction } from './sections'

// Pull em segundo plano para o aparelho ter o turno e o extrato atualizados quando ficar sem sinal.
const BACKGROUND_PULL_MS = 15 * 60 * 1000

type Turn = {
  accounts: Awaited<ReturnType<typeof getAccounts>>
  pickups: Awaited<ReturnType<typeof getPickups>>
  signatures: Awaited<ReturnType<typeof getSignatures>>
  deliveriesWithoutBoxes: Awaited<ReturnType<typeof getDeliveriesWithoutBoxes>>
  storeReturns: Awaited<ReturnType<typeof getStoreReturns>>
  routeEndId: string | null
  packageExpiry: string | null
  pending: number
  pendingActions: PendingAction[]
  updatedAt: string | null
}

const EMPTY_TURN: Turn = {
  accounts: [], pickups: [], signatures: [], deliveriesWithoutBoxes: [], storeReturns: [],
  routeEndId: null, packageExpiry: null, pending: 0, pendingActions: [], updatedAt: null,
}

const errorText = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message : fallback)

function useShiftState(token: string) {
  const db = useSQLiteContext()
  const [turn, setTurn] = useState<Turn>(EMPTY_TURN)
  const [statement, setStatement] = useState<Statement | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [ready, setReady] = useState(false)
  const lastPullAt = useRef(0)
  const inFlight = useRef<Promise<void> | null>(null)

  const reload = useCallback(async () => {
    const [packageRow, accounts, pickups, signatures, routeEnd, cached, pending, pendingActions, stamp,
      deliveriesWithoutBoxes, storeReturns] = await Promise.all([
      getActivePackage(db), getAccounts(db), getPickups(db), getSignatures(db), getRouteEnd(db), getCachedStatement(db),
      pendingEventCount(db), getPendingActions(db),
      db.getFirstAsync<{ atualizado_em: string }>('SELECT atualizado_em FROM sync_estado WHERE id = 1'),
      getDeliveriesWithoutBoxes(db), getStoreReturns(db),
    ])
    setTurn({
      accounts, pickups, signatures, deliveriesWithoutBoxes, storeReturns, pending, pendingActions,
      routeEndId: routeEnd?.bubble_id ?? null,
      packageExpiry: packageRow?.expires_at ?? null,
      updatedAt: stamp?.atualizado_em ?? null,
    })
    setStatement(cached)
  }, [db])

  const flushQueues = useCallback(async () => {
    if (DEMO_MODE) return
    try {
      await flushEventQueue(db, token)
      await flushGpsQueue(db, token)
      await reload()
    } catch { /* tenta de novo no próximo ciclo */ }
  }, [db, reload, token])

  // Atualização de fundo: não ocupa a tela; sem sinal, segue com o que já está no aparelho.
  const pullSilently = useCallback(async () => {
    if (DEMO_MODE) return
    try {
      await flushQueues()
      const pull = await api.pull(token)
      await savePull(db, pull, token, await getDeviceId())
      await api.statement(token).then((result) => saveStatement(db, result)).catch(() => undefined)
      await reload()
    } catch { /* sem conexão */ }
  }, [db, flushQueues, reload, token])

  const pullWithFeedback = useCallback(async () => {
    setBusy(true)
    setNotice('Baixando o turno…')
    try {
      if (DEMO_MODE) {
        const active = await getActivePackage(db)
        if (!active || new Date(active.expires_at) <= new Date()) await savePull(db, DEMO_PULL, DEMO_TOKEN, await getDeviceId())
        await reload()
        setNotice('Modo sem API · dados locais prontos para teste.')
        return
      }
      await flushQueues()
      const pull = await api.pull(token)
      await savePull(db, pull, token, await getDeviceId())
      await reload()
      setNotice(`Turno atualizado · ${pull.tabelas.reduce((sum, table) => sum + table.linhas.length, 0)} registros`)
    } catch (cause) {
      setNotice(errorText(cause, 'Não foi possível atualizar o turno.'))
      await reload()
    } finally { setBusy(false) }
  }, [db, flushQueues, reload, token])

  // Um pull por vez: quem chega com outro em andamento espera o mesmo.
  const pullNow = useCallback((silent = false) => {
    if (inFlight.current) {
      if (silent) return inFlight.current
      setBusy(true)
      return inFlight.current.finally(() => setBusy(false))
    }
    lastPullAt.current = Date.now()
    inFlight.current = (silent ? pullSilently() : pullWithFeedback()).finally(() => { inFlight.current = null })
    return inFlight.current
  }, [pullSilently, pullWithFeedback])

  const syncNow = useCallback(async () => {
    setBusy(true)
    try {
      if (DEMO_MODE) {
        await reload()
        setNotice('Modo demonstração: a sincronização com o servidor está desativada.')
        return
      }
      setNotice('Sincronizando eventos e GPS…')
      const events = await flushEventQueue(db, token)
      const gps = await flushGpsQueue(db, token)
      await reload()
      setNotice(events.pending || gps.pending
        ? events.error ?? gps.error ?? 'Há registros aguardando conexão.'
        : `Sincronização concluída · ${events.sent} eventos · ${gps.batches} lotes de GPS${events.rejected ? ` · ${events.rejected} recusados` : ''}`)
    } catch (cause) {
      setNotice(errorText(cause, 'Falha ao sincronizar.'))
      await reload()
    } finally { setBusy(false) }
  }, [db, reload, token])

  // Caminho único das ações do turno: grava na fila, tenta enviar e relê a tela.
  const submit = useCallback(async (input: EventInput) => {
    setBusy(true)
    setNotice('Salvando no aparelho…')
    try {
      const outcome = await submitEvent(db, token, input)
      setNotice(outcome.notice)
      await reload()
      return outcome.saved
    } catch (cause) {
      setNotice(errorText(cause, 'Não foi possível registrar a ação.'))
      await reload()
      return false
    } finally { setBusy(false) }
  }, [db, reload, token])

  const refreshStatement = useCallback(async () => {
    setBusy(true)
    try {
      const result = DEMO_MODE ? DEMO_STATEMENT : await api.statement(token)
      await saveStatement(db, result)
      setStatement(result)
      setNotice(DEMO_MODE ? 'Extrato de demonstração carregado sem API.' : 'Extrato atualizado.')
    } catch (cause) {
      setStatement(await getCachedStatement(db))
      setNotice(cause instanceof Error ? `${cause.message} Exibindo a última cópia salva.` : 'Exibindo o último extrato salvo.')
    } finally { setBusy(false) }
  }, [db, token])

  const registerPoint = useCallback(async () => {
    setBusy(true)
    try {
      const active = await getActivePackage(db)
      if (!active || new Date(active.expires_at) <= new Date()) throw new Error('Pacote expirado. Atualize o turno antes de registrar GPS.')
      const permission = await Location.requestForegroundPermissionsAsync()
      if (permission.status !== 'granted') throw new Error('Permissão de localização não concedida.')
      const { coords, timestamp } = await readPosition()
      await addGpsPoint(db, active.id, {
        latitude: coords.latitude, longitude: coords.longitude, speed: coords.speed, recordedAt: new Date(timestamp).toISOString(),
      })
      notify('Localização registrada')
      if (DEMO_MODE) return setNotice('Localização salva no aparelho · modo demonstração (não enviada).')
      setNotice('Localização salva no aparelho. Tentando enviar…')
      const result = await flushGpsQueue(db, token)
      setNotice(result.pending ? result.error ?? 'GPS salvo e aguardando conexão.' : 'Localização confirmada pelo servidor.')
    } catch (cause) {
      setNotice(errorText(cause, 'Não foi possível registrar a localização.'))
    } finally { setBusy(false); await reload() }
  }, [db, reload, token])

  useEffect(() => {
    if (!token) {
      // Saiu: o turno em memória não pode aparecer para o próximo motorista.
      setTurn(EMPTY_TURN)
      setStatement(null)
      setNotice('')
      setBusy(false)
      setReady(false)
      lastPullAt.current = 0
      inFlight.current = null
      return
    }
    void reload().then(async () => {
      setReady(true)
      const active = await getActivePackage(db)
      if (!active || new Date(active.expires_at) <= new Date()) await pullNow()
    }).catch((cause: unknown) => setNotice(errorText(cause, 'Não foi possível abrir os dados do turno.')))
  }, [db, pullNow, reload, token])

  // Registros feitos sem sinal saem ao abrir o turno, ao voltar para o app e a cada 5 minutos.
  useEffect(() => {
    if (!token) return
    void flushQueues()
    const flushTimer = setInterval(() => void flushQueues(), GPS_INTERVAL_MS)
    const pullTimer = setInterval(() => void pullNow(true), BACKGROUND_PULL_MS)
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return
      if (Date.now() - lastPullAt.current > BACKGROUND_PULL_MS) void pullNow(true)
      else void flushQueues()
    })
    return () => { clearInterval(flushTimer); clearInterval(pullTimer); subscription.remove() }
  }, [flushQueues, pullNow, token])

  const data = useMemo(() => ({ ...turn, statement, busy, notice, ready }), [turn, statement, busy, notice, ready])
  const actions = useMemo(() => ({ reload, pullNow, syncNow, submit, refreshStatement, registerPoint, setBusy, setNotice }),
    [reload, pullNow, syncNow, submit, refreshStatement, registerPoint])
  return { data, actions }
}

type Shift = ReturnType<typeof useShiftState>
const DataContext = createContext<Shift['data'] | null>(null)
const ActionsContext = createContext<Shift['actions'] | null>(null)

// Dados e ações em contextos separados: quem só dispara ações não redesenha quando o turno muda.
export function ShiftProvider({ token, children }: { token: string; children: ReactNode }) {
  const { data, actions } = useShiftState(token)
  return (
    <ActionsContext.Provider value={actions}>
      <DataContext.Provider value={data}>{children}</DataContext.Provider>
    </ActionsContext.Provider>
  )
}

export function useShiftData() {
  const data = useContext(DataContext)
  if (!data) throw new Error('useShiftData fora do ShiftProvider')
  return data
}

export function useShiftActions() {
  const actions = useContext(ActionsContext)
  if (!actions) throw new Error('useShiftActions fora do ShiftProvider')
  return actions
}
