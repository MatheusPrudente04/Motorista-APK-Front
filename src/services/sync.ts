import type { SQLiteDatabase } from 'expo-sqlite'
import { File } from 'expo-file-system'
import { api, ApiError } from './api'
import { blocksQueue } from './queuePolicy'
import { driverIdOf, getPendingFilesForEvent, markEventAttempt, markPendingFileUploaded, markGpsBatchSent, nextGpsBatch,
  applyLocalEvent, pendingEvents, removePendingFilesForEvent, setEventState } from '../db/database'

// Campo do evento que recebe a URL de cada tipo de arquivo enviado antes dele.
const FILE_FIELD: Record<string, string> = { foto: 'foto_url', audio: 'audio_url', assinatura: 'assinatura_url' }
const EXTENSION: Record<string, string> = {
  'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg', 'audio/mp4': 'm4a', 'audio/m4a': 'm4a', 'audio/aac': 'aac',
}

async function discardEventFile(db: SQLiteDatabase, eventId: string) {
  for (const localUri of await removePendingFilesForEvent(db, eventId)) {
    try {
      const file = new File(localUri)
      if (file.exists) file.delete()
    } catch { /* the event is settled; a missing cache file does not block its queue */ }
  }
}

// Várias origens disparam o envio; em série, o mesmo registro não sai duas vezes ao mesmo tempo.
let eventRun: Promise<unknown> = Promise.resolve()

export function flushEventQueue(db: SQLiteDatabase, token: string) {
  const run = eventRun.then(() => sendPendingEvents(db, token))
  eventRun = run.catch(() => undefined)
  return run
}

async function sendPendingEvents(db: SQLiteDatabase, token: string) {
  let sent = 0
  let rejected = 0
  let stuck: string | undefined
  for (const row of await pendingEvents(db, driverIdOf(token))) {
    await markEventAttempt(db, row.id)
    try {
      const payload = JSON.parse(row.payload) as Record<string, unknown>
      for (const file of await getPendingFilesForEvent(db, row.id)) {
        let remoteUrl = file.url_remota
        if (!remoteUrl) {
        if (!new File(file.caminho_local).exists) throw new ApiError('O anexo de um registro não está mais no aparelho.', 410)
          const extension = EXTENSION[file.content_type] ?? 'jpg'
          const upload = await api.uploadFile(token, file.id, file.caminho_local, `${file.tipo}-${file.id}.${extension}`, file.content_type)
          await markPendingFileUploaded(db, file.id, upload.arquivo_id, upload.url)
          remoteUrl = upload.url
        }
        payload[FILE_FIELD[file.tipo] ?? 'foto_url'] = remoteUrl
      }
      const response = await api.push(token, row.pacote_assinado, {
        id: row.id,
        tipo: row.tipo,
        ocorrido_em: row.ocorrido_em,
        aparelho_id: row.device_id,
        payload,
      })
      const result = response.resultados.find((item) => item.id === row.id)
      if (!result) throw new Error('A API não retornou o resultado do evento.')
      if (result.status === 'aceito' || result.status === 'repetido') {
        await setEventState(db, row.id, result.status === 'aceito' ? 'aceito' : 'repetido')
        await applyLocalEvent(db, row.tipo, JSON.parse(row.payload) as Record<string, unknown>)
        await discardEventFile(db, row.id)
        sent += 1
      } else if (result.status === 'recusado') {
        await setEventState(db, row.id, 'recusado', result.motivo ?? 'Evento recusado pelo servidor.')
        await discardEventFile(db, row.id)
        rejected += 1
      } else {
        await setEventState(db, row.id, 'pendente', result.motivo ?? 'Evento aguardando processamento.')
        return { sent, rejected, pending: true }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha ao sincronizar.'
      await setEventState(db, row.id, 'pendente', message)
      if (!(error instanceof ApiError) || blocksQueue(error.status)) return { sent, rejected, pending: true, error: message }
      stuck = message
    }
  }
  return { sent, rejected, pending: !!stuck, error: stuck }
}

// Também em série: dois envios juntos do mesmo lote passam pela conferência do servidor e gravam em dobro.
let gpsRun: Promise<unknown> = Promise.resolve()

export function flushGpsQueue(db: SQLiteDatabase, token: string) {
  const run = gpsRun.then(() => sendPendingPoints(db, token))
  gpsRun = run.catch(() => undefined)
  return run
}

async function sendPendingPoints(db: SQLiteDatabase, token: string) {
  let batches = 0
  while (true) {
    const batch = await nextGpsBatch(db, driverIdOf(token))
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
