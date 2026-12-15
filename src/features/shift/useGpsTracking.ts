import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { useSQLiteContext } from 'expo-sqlite'
import { DEMO_MODE } from '../../services/api'
import { captureGpsNow, GPS_INTERVAL_MS, startGpsTracking, type GpsMode } from '../../services/gpsTracker'
import { flushGpsQueue } from '../../services/sync'

// GPS como na página: a cada 5 min. Com "Sempre" o Android coleta com o app fechado; senão, enquanto está aberto.
export function useGpsTracking(token: string) {
  const db = useSQLiteContext()
  const [mode, setMode] = useState<GpsMode | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined
    // O pedido de permissão pode terminar depois de a tela sair; aí não se cria timer.
    let active = true
    const tick = async () => {
      if (AppState.currentState !== 'active') return
      try {
        if (await captureGpsNow() && !DEMO_MODE) await flushGpsQueue(db, token)
      } catch { /* sem GPS ou sem sinal: tenta no próximo ciclo */ }
    }
    void startGpsTracking().then((result) => {
      if (!active) return
      setMode(result)
      if (result === 'negado') return
      // Um ponto já na abertura; a tarefa de segundo plano só entrega o primeiro depois do intervalo.
      void tick()
      if (result !== 'em_uso') return
      timer = setInterval(() => void tick(), GPS_INTERVAL_MS)
    }).catch(() => setMode('negado'))
    return () => { active = false; if (timer) clearInterval(timer) }
  }, [db, token])

  return mode
}
