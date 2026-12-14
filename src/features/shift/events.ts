import * as Crypto from 'expo-crypto'
import type { SQLiteDatabase } from 'expo-sqlite'
import { applyLocalEvent, enqueueEvent, getEventState, hasPendingAction, type QueuedFile } from '../../db/database'
import { DEMO_MODE } from '../../services/api'
import { reasonMessage } from '../../services/messages'
import { flushEventQueue } from '../../services/sync'

export type EventInput = {
  type: string
  payload: Record<string, unknown>
  label: string
  eventId?: string
  files?: QueuedFile | QueuedFile[]
}
export type EventOutcome = { saved: boolean; notice: string }

// Grava na fila do SQLite primeiro (offline) e tenta enviar; o reenvio usa o mesmo id e não duplica no servidor.
export async function submitEvent(db: SQLiteDatabase, token: string, input: EventInput): Promise<EventOutcome> {
  const targetId = Object.values(input.payload).find((value): value is string => typeof value === 'string')
  if (targetId && await hasPendingAction(db, input.type, targetId))
    return { saved: false, notice: 'Esta ação já está na fila de sincronização.' }

  const id = input.eventId ?? Crypto.randomUUID()
  await enqueueEvent(db, { id, type: input.type, occurredAt: new Date().toISOString(), payload: input.payload }, input.files)
  if (DEMO_MODE) {
    await applyLocalEvent(db, input.type, input.payload)
    return { saved: true, notice: `${input.label} salvo localmente · modo demonstração (não enviado).` }
  }
  await flushEventQueue(db, token)
  return { saved: true, notice: describeState(input.label, await getEventState(db, id)) }
}

function describeState(label: string, state: { status: string; motivo: string | null } | null) {
  if (state?.status === 'recusado') return reasonMessage(state.motivo)
  if (state?.status === 'aceito' && state.motivo) return `${label} · ${reasonMessage(state.motivo)}`
  if (state?.status === 'aceito' || state?.status === 'repetido') return `${label} · confirmado pelo servidor`
  return `${label} · salvo no aparelho, aguardando sincronização`
}
