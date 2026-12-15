import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSQLiteContext } from 'expo-sqlite'
import { jwtDecode } from 'jwt-decode'
import { driverIdOf, switchDriver } from '../../db/database'
import { api, DEMO_MODE, setUnauthorizedHandler } from '../../services/api'
import { DEMO_TOKEN } from '../../services/demo'
import { clearSession, getDeviceId, getSavedDriverName, getSavedToken, saveSession } from '../../services/device'
import { stopGpsTracking } from '../../services/gpsTracker'

export type Session = { token: string; driverName: string }
export type SessionState = { status: 'loading' } | { status: 'signedOut' } | { status: 'signedIn'; session: Session }
type SessionApi = {
  state: SessionState
  signIn: (document: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const SessionContext = createContext<SessionApi | null>(null)
const FALLBACK_NAME = 'Motorista'

function isUnexpired(token: string) {
  try {
    const expiry = jwtDecode<{ exp?: number }>(token).exp
    return !!expiry && expiry * 1000 > Date.now()
  } catch {
    // Token ilegível vale como expirado: a sessão é descartada e o motorista entra de novo.
    return false
  }
}

async function restoreSession(): Promise<SessionState> {
  const token = await getSavedToken()
  if (!token) return { status: 'signedOut' }
  if (!isUnexpired(token)) {
    await clearSession()
    return { status: 'signedOut' }
  }
  return { status: 'signedIn', session: { token, driverName: (await getSavedDriverName()) ?? FALLBACK_NAME } }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext()
  const [state, setState] = useState<SessionState>({ status: 'loading' })

  useEffect(() => {
    restoreSession().then(setState).catch((cause: unknown) => {
      console.warn('Sessão salva indisponível:', cause)
      setState({ status: 'signedOut' })
    })
  }, [])

  const signIn = useCallback(async (document: string, password: string) => {
    if (DEMO_MODE) return setState({ status: 'signedIn', session: { token: DEMO_TOKEN, driverName: FALLBACK_NAME } })
    const result = await api.login(document, password, await getDeviceId())
    const session = { token: result.token, driverName: result.nome?.trim() || FALLBACK_NAME }
    await switchDriver(db, driverIdOf(session.token))
    await saveSession(session.token, session.driverName)
    setState({ status: 'signedIn', session })
  }, [db])

  const signOut = useCallback(async () => {
    // Falha ao parar o GPS não pode prender o motorista na sessão; sem token a tarefa não grava.
    await stopGpsTracking().catch((cause: unknown) => console.warn('GPS não foi parado:', cause))
    await clearSession()
    setState({ status: 'signedOut' })
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => void signOut())
    return () => setUnauthorizedHandler(undefined)
  }, [signOut])

  const value = useMemo(() => ({ state, signIn, signOut }), [state, signIn, signOut])
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const context = useContext(SessionContext)
  if (!context) throw new Error('useSession fora do SessionProvider')
  return context
}
