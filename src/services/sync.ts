import type { SQLiteDatabase } from 'expo-sqlite'
import { api } from './api'
import { markEventAttempt, markGpsBatchSent, nextGpsBatch, pendingEvents, setEventState } from '../db/database'

export async function flushEventQueue(db: SQLiteDatabase, token: string) {
  let sent = 0
  let rejected = 0
  for (const row of await pendingEvents(db)) {
    await markEventAttempt(db, row.id)
    try {
      const response = await api.push(token, row.pacote_assinado, {
        id: row.id,
        tipo: row.tipo,
        ocorrido_em: row.ocorrido_em,
        aparelho_id: row.device_id,
        payload: JSON.parse(row.payload) as Record<string, unknown>,
      })
      const result = response.resultados.find((item) => item.id === row.id)
      if (!result) throw new Error('A API não retornou o resultado do evento.')
      if (result.status === 'aceito' || result.status === 'repetido') {
        await setEventState(db, row.id, result.status === 'aceito' ? 'aceito' : 'repetido')
        sent += 1
      } else if (result.status === 'recusado') {
        await setEventState(db, row.id, 'recusado', result.motivo ?? 'Evento recusado pelo servidor.')
        rejected += 1
      } else {
        await setEventState(db, row.id, 'pendente', result.motivo ?? 'Evento aguardando processamento.')
        return { sent, rejected, pending: true }
      }
    } catch (error) {
      await setEventState(db, row.id, 'pendente')
      return { sent, rejected, pending: true, error: error instanceof Error ? error.message : 'Falha ao sincronizar.' }
    }
  }
  return { sent, rejected, pending: false }
}

export async function flushGpsQueue(db: SQLiteDatabase, token: string) {
  let batches = 0
  while (true) {
    const batch = await nextGpsBatch(db)
    if (!batch) return { batches, pending: false }
    try {
      await api.gps(token, { lote_id: batch.id, pacote: batch.pacote, pontos: batch.pontos })
      await markGpsBatchSent(db, batch.ids)
      batches += 1
    } catch (error) {
      return { batches, pending: true, error: error instanceof Error ? error.message : 'Falha ao sincronizar GPS.' }
    }
  }
}
