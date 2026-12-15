import type { SQLiteDatabase } from 'expo-sqlite'
import * as Crypto from 'expo-crypto'

export type PackageRow = {
  id: string
  pacote_assinado: string
  expires_at: string
  device_id: string
  status: string
}

export type PendingFileRow = {
  id: string
  evento_id: string
  tipo: string
  content_type: string
  caminho_local: string
  hash_sha256: string
  status: string
  arquivo_remoto_id: string | null
  url_remota: string | null
}

export type PendingEventRow = {
  id: string
  pacote_id: string
  tipo: string
  sequencia: number
  ocorrido_em: string
  payload: string
  status: string
  motivo: string | null
  pacote_assinado: string
  device_id: string
}

export async function getActivePackage(db: SQLiteDatabase) {
  return db.getFirstAsync<PackageRow>(
    `SELECT id, pacote_assinado, expires_at, device_id, status FROM pacote_dados
     WHERE status = 'ativo' ORDER BY generated_at DESC LIMIT 1`,
  )
}

export async function enqueueEvent(
  db: SQLiteDatabase,
  event: { id: string; type: string; occurredAt: string; payload: Record<string, unknown> },
  file?: QueuedFile | QueuedFile[],
) {
  const files = file ? (Array.isArray(file) ? file : [file]) : []
  const active = await getActivePackage(db)
  if (!active || new Date(active.expires_at) <= new Date()) throw new Error('Baixe um pacote de turno válido antes de registrar eventos.')
  await db.withTransactionAsync(async () => {
    const last = await db.getFirstAsync<{ sequence: number }>(
      'SELECT COALESCE(MAX(sequencia), 0) AS sequence FROM evento_pendente WHERE pacote_id = ?', active.id,
    )
    const sequence = (last?.sequence ?? 0) + 1
    await db.runAsync(
      `INSERT INTO evento_pendente (id, pacote_id, tipo, sequencia, ocorrido_em, payload, status, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, 'pendente', ?)`,
      event.id, active.id, event.type, sequence, event.occurredAt, JSON.stringify(event.payload), new Date().toISOString(),
    )
    for (const file of files) {
      await db.runAsync(
        `INSERT INTO arquivo_pendente (id, evento_id, tipo, content_type, caminho_local, hash_sha256, status, criado_em)
         VALUES (?, ?, ?, ?, ?, ?, 'pendente', ?)`,
        file.id, event.id, file.type, file.contentType, file.localUri, file.sha256, new Date().toISOString(),
      )
    }
  })
  return active
}

export type QueuedFile = { id: string; type: 'foto' | 'audio' | 'assinatura'; contentType: string; localUri: string; sha256: string }

// Foto e áudio da entrega vão no mesmo evento.
export async function getPendingFilesForEvent(db: SQLiteDatabase, eventId: string) {
  return db.getAllAsync<PendingFileRow>(
    `SELECT id, evento_id, tipo, content_type, caminho_local, hash_sha256, status, arquivo_remoto_id, url_remota
     FROM arquivo_pendente WHERE evento_id = ? ORDER BY criado_em`, eventId,
  )
}

export async function markPendingFileUploaded(db: SQLiteDatabase, fileId: string, remoteId: string, url: string) {
  await db.runAsync(
    "UPDATE arquivo_pendente SET status = 'enviado', arquivo_remoto_id = ?, url_remota = ? WHERE id = ?",
    remoteId, url, fileId,
  )
}

export async function removePendingFilesForEvent(db: SQLiteDatabase, eventId: string) {
  const rows = await getPendingFilesForEvent(db, eventId)
  if (rows.length) await db.runAsync('DELETE FROM arquivo_pendente WHERE evento_id = ?', eventId)
  return rows.map((row) => row.caminho_local)
}

export async function pendingEvents(db: SQLiteDatabase, driverId: string) {
  return db.getAllAsync<PendingEventRow>(
    `SELECT e.id, e.pacote_id, e.tipo, e.sequencia, e.ocorrido_em, e.payload, e.status, e.motivo,
            p.pacote_assinado, p.device_id
     FROM evento_pendente e JOIN pacote_dados p ON p.id = e.pacote_id
     WHERE e.status IN ('pendente', 'enviado') AND p.driver_id = ? ORDER BY p.generated_at, e.sequencia LIMIT 50`,
    driverId,
  )
}

export async function setEventState(db: SQLiteDatabase, id: string, status: string, reason: string | null = null) {
  await db.runAsync('UPDATE evento_pendente SET status = ?, motivo = ? WHERE id = ?', status, reason, id)
}

export async function getEventState(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<{ status: string; motivo: string | null }>('SELECT status, motivo FROM evento_pendente WHERE id = ?', id)
}

export async function hasPendingAction(db: SQLiteDatabase, type: string, targetId: string) {
  const events = await db.getAllAsync<{ payload: string }>(
    `SELECT e.payload FROM evento_pendente e JOIN pacote_dados p ON p.id = e.pacote_id
     WHERE p.status = 'ativo' AND e.tipo = ? AND e.status IN ('pendente', 'enviado')`, type,
  )
  return events.some(({ payload }) => {
    try { return Object.values(JSON.parse(payload) as Record<string, unknown>).includes(targetId) } catch { return false }
  })
}

export async function markEventAttempt(db: SQLiteDatabase, id: string) {
  await db.runAsync("UPDATE evento_pendente SET status = 'enviado', tentativas = tentativas + 1 WHERE id = ?", id)
}

export async function pendingEventCount(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM evento_pendente e JOIN pacote_dados p ON p.id = e.pacote_id
     WHERE p.status = 'ativo' AND e.status IN ('pendente', 'enviado')`,
  )
  return row?.count ?? 0
}

// Ações do turno ativo que ainda não foram confirmadas pelo servidor.
export async function getPendingActions(db: SQLiteDatabase) {
  return db.getAllAsync<{ tipo: string; payload: string }>(
    `SELECT e.tipo, e.payload FROM evento_pendente e JOIN pacote_dados p ON p.id = e.pacote_id
     WHERE p.status = 'ativo' AND e.status IN ('pendente', 'enviado')`,
  )
}

export async function addGpsPoint(db: SQLiteDatabase, packageId: string, point: { latitude: number; longitude: number; speed: number | null; recordedAt: string }) {
  await db.runAsync(
    `INSERT INTO ponto_gps (pacote_id, latitude, longitude, velocidade, ocorrido_em, status)
     VALUES (?, ?, ?, ?, ?, 'pendente')`, packageId, point.latitude, point.longitude, point.speed, point.recordedAt,
  )
}

export async function nextGpsBatch(db: SQLiteDatabase, driverId: string) {
  const next = await db.getFirstAsync<{ lote_id: string | null; pacote_id: string }>(
    `SELECT g.lote_id, g.pacote_id FROM ponto_gps g JOIN pacote_dados p ON p.id = g.pacote_id
     WHERE g.status = 'pendente' AND p.driver_id = ? ORDER BY g.lote_id IS NULL, g.id LIMIT 1`, driverId,
  )
  if (!next) return null
  const lot = { lote_id: next.lote_id ?? Crypto.randomUUID() }
  if (!next.lote_id) {
    // Um lote leva pontos de um pacote só: o envio usa a assinatura desse pacote.
    await db.runAsync(
      `UPDATE ponto_gps SET lote_id = ? WHERE id IN
       (SELECT id FROM ponto_gps WHERE lote_id IS NULL AND status = 'pendente' AND pacote_id = ? ORDER BY id LIMIT 500)`,
      lot.lote_id, next.pacote_id,
    )
  }
  const points = await db.getAllAsync<{
    id: number; pacote_id: string; latitude: number; longitude: number; velocidade: number | null; ocorrido_em: string
  }>("SELECT id, pacote_id, latitude, longitude, velocidade, ocorrido_em FROM ponto_gps WHERE lote_id = ? AND status = 'pendente' ORDER BY id", lot.lote_id)
  const packageRow = points[0] ? await db.getFirstAsync<{ pacote_assinado: string }>('SELECT pacote_assinado FROM pacote_dados WHERE id = ?', points[0].pacote_id) : null
  return points.length && packageRow ? { id: lot.lote_id, ids: points.map((point) => point.id), pacote: packageRow.pacote_assinado, pontos: points.map((point) => ({
    latitude: point.latitude, longitude: point.longitude, velocidade: point.velocidade, registrado_em: point.ocorrido_em,
  })) } : null
}

export async function markGpsBatchSent(db: SQLiteDatabase, ids: number[]) {
  await db.withTransactionAsync(async () => {
    for (const id of ids) await db.runAsync("UPDATE ponto_gps SET status = 'enviado' WHERE id = ?", id)
  })
}

// Só sai o que o servidor confirmou. "enviado" em evento é tentativa em andamento e fica.
// Os aceitos do pacote atual ficam para a sequência não se repetir; os recusados guardam o motivo.
export async function pruneOutbox(db: SQLiteDatabase, currentPackageId: string) {
  await db.runAsync(
    `DELETE FROM arquivo_pendente WHERE evento_id IN
     (SELECT id FROM evento_pendente WHERE status IN ('aceito', 'repetido') AND pacote_id <> ?)`, currentPackageId,
  )
  await db.runAsync("DELETE FROM evento_pendente WHERE status IN ('aceito', 'repetido') AND pacote_id <> ?", currentPackageId)
  await db.runAsync("DELETE FROM ponto_gps WHERE status = 'enviado'")
  await db.runAsync(
    `DELETE FROM pacote_dados WHERE id <> ?
     AND id NOT IN (SELECT pacote_id FROM evento_pendente) AND id NOT IN (SELECT pacote_id FROM ponto_gps)`, currentPackageId,
  )
}
