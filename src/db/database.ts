import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite'
import * as SecureStore from 'expo-secure-store'
import * as Crypto from 'expo-crypto'
import { SCHEMA_SQL } from './schema'
import type { PullResponse, Statement } from '../services/api'

const SQL_KEY_NAME = 'motorista.sqlite.key.v1'
const MIRROR_TABLES = new Set([
  'endereco', 'parceiro', 'cliente_retorno', 'produto', 'rota', 'veiculo', 'rota_do_dia', 'rota_do_dia_cliente',
  'fim_de_rota', 'escala', 'check_out', 'check_out_item', 'validade_carteira', 'pedido_cliente',
  'conta_corrente', 'conta_corrente_caixa', 'divergencia_chegada', 'divergencia_caixa', 'recolhimento',
  'controle_assinatura', 'posicao_geografica', 'check_list_bus', 'lista_check_list_bus', 'lista_check_list_bus_foto',
])

export type PackageRow = {
  id: string
  pacote_assinado: string
  expires_at: string
  device_id: string
  status: string
}

export type AccountRow = {
  bubble_id: string
  cliente_id: string | null
  cliente: string | null
  rota: string | null
  codigo_de_operacao: string | null
  confirmacao_do_motorista: number | null
  confirmacao_de_retorno: number | null
  confirmacao_responsavel_da_loja: number | null
  exige_codigo_loja: number | null
  bubble_criado_em: string | null
  caixas: string | null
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

export const DATABASE_NAME = 'motorista.db'

async function databaseKey() {
  let key = await SecureStore.getItemAsync(SQL_KEY_NAME)
  if (!key) {
    key = Array.from(await Crypto.getRandomBytesAsync(32), (v) => v.toString(16).padStart(2, '0')).join('')
    await SecureStore.setItemAsync(SQL_KEY_NAME, key, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY })
  }
  return key
}

// Conexão própria para quem roda fora da tela (GPS em segundo plano): mesma chave do SQLCipher.
export async function openKeyedDatabase() {
  const db = await openDatabaseAsync(DATABASE_NAME)
  await db.execAsync(`PRAGMA key = '${await databaseKey()}'; PRAGMA foreign_keys = ON;`)
  return db
}

export async function initializeDatabase(db: SQLiteDatabase) {
  const key = await databaseKey()
  await db.execAsync(`PRAGMA key = '${key}'; PRAGMA foreign_keys = ON;`)
  await db.execAsync(SCHEMA_SQL)
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS cache_consulta (
      chave TEXT PRIMARY KEY,
      valor_json TEXT NOT NULL,
      atualizado_em TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ix_evento_pendente_ordem
      ON evento_pendente(status, sequencia, criado_em);
    CREATE INDEX IF NOT EXISTS ix_arquivo_pendente_evento ON arquivo_pendente(evento_id);
  `)
  const fileColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info("arquivo_pendente")')
  if (!fileColumns.some((column) => column.name === 'url_remota'))
    await db.execAsync('ALTER TABLE arquivo_pendente ADD COLUMN url_remota TEXT')
  if (!fileColumns.some((column) => column.name === 'content_type'))
    await db.execAsync("ALTER TABLE arquivo_pendente ADD COLUMN content_type TEXT NOT NULL DEFAULT 'image/jpeg'")
  const accountColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info("conta_corrente")')
  if (!accountColumns.some((column) => column.name === 'exige_codigo_loja'))
    await db.execAsync('ALTER TABLE conta_corrente ADD COLUMN exige_codigo_loja INTEGER')
  // Uma resposta pode ter se perdido depois da gravação no Bubble. O mesmo UUID é reenviado.
  await db.runAsync("UPDATE evento_pendente SET status = 'pendente' WHERE status = 'enviado'")
}

export async function savePull(db: SQLiteDatabase, pull: PullResponse, token: string, deviceId: string) {
  const claims = readJwtClaims(token)
  if (!claims.sub || !claims.org || !claims.active_operation || !claims.active_branch)
    throw new Error('O token não contém o contexto necessário para salvar o pacote offline.')

  const routeId = pull.tabelas.find((table) => table.nome === 'escala')?.linhas[0]?.rota_id
  const validTables: { name: string; columns: Set<string> }[] = []
  for (const table of pull.tabelas) {
    if (!MIRROR_TABLES.has(table.nome)) continue
    const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info("${table.nome}")`)
    if (columns.length) validTables.push({ name: table.nome, columns: new Set(columns.map((column) => column.name)) })
  }

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT OR REPLACE INTO pacote_dados
        (id, organization_id, operation_id, branch_id, driver_id, device_id, route_id, package_version, pacote_assinado, generated_at, expires_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 'ativo')`,
      pull.pacote_id, claims.org, claims.active_operation, claims.active_branch, claims.sub, deviceId,
      typeof routeId === 'string' ? routeId : null, pull.pacote, pull.emitido_em, pull.expira_em,
    )

    for (const table of validTables.slice().reverse()) await db.runAsync(`DELETE FROM "${table.name}"`)
    for (const table of pull.tabelas) {
      const target = validTables.find((item) => item.name === table.nome)
      if (!target) continue
      for (const row of table.linhas) {
        const entries = Object.entries(row).filter(([column]) => target.columns.has(column))
        if (!entries.length) continue
        const fields = entries.map(([column]) => `"${column}"`).join(', ')
        const placeholders = entries.map(() => '?').join(', ')
        const values = entries.map(([, value]) => sqliteValue(value))
        await db.runAsync(`INSERT OR REPLACE INTO "${table.nome}" (${fields}) VALUES (${placeholders})`, values)
      }
    }
    await db.runAsync(
      `INSERT INTO sync_estado (id, pacote_id, cursor_sync, atualizado_em) VALUES (1, ?, NULL, ?)
       ON CONFLICT(id) DO UPDATE SET pacote_id = excluded.pacote_id, atualizado_em = excluded.atualizado_em`,
      pull.pacote_id, new Date().toISOString(),
    )
  })
}

export const driverIdOf = (token: string) => readJwtClaims(token).sub ?? ''

// Outro motorista no mesmo aparelho: o turno anterior some da tela, mas a fila dele fica guardada até ele voltar.
export async function switchDriver(db: SQLiteDatabase, driverId: string) {
  const other = await db.getFirstAsync(
    "SELECT 1 FROM pacote_dados WHERE status = 'ativo' AND driver_id <> ? LIMIT 1", driverId,
  )
  if (!other) return
  await db.withTransactionAsync(async () => {
    // Apaga na ordem inversa da declaração no schema (filhos antes dos pais).
    for (const table of [...MIRROR_TABLES].reverse()) await db.runAsync(`DELETE FROM "${table}"`)
    await db.runAsync('DELETE FROM cache_consulta')
    await db.runAsync("UPDATE pacote_dados SET status = 'revogado' WHERE driver_id <> ?", driverId)
  })
}

export async function getActivePackage(db: SQLiteDatabase) {
  return db.getFirstAsync<PackageRow>(
    `SELECT id, pacote_assinado, expires_at, device_id, status FROM pacote_dados
     WHERE status = 'ativo' ORDER BY generated_at DESC LIMIT 1`,
  )
}

export async function getAccounts(db: SQLiteDatabase) {
  return db.getAllAsync<AccountRow>(
    `SELECT a.bubble_id, a.cliente_id, p.nome AS cliente, a.rota_id AS rota, a.codigo_de_operacao,
            a.confirmacao_do_motorista, a.confirmacao_de_retorno, a.confirmacao_responsavel_da_loja, a.exige_codigo_loja, a.bubble_criado_em,
            (SELECT json_group_object(tipo_caixa_codigo, quantidade)
             FROM conta_corrente_caixa c WHERE c.conta_corrente_id = a.bubble_id) AS caixas
     FROM conta_corrente a LEFT JOIN parceiro p ON p.bubble_id = a.cliente_id
     ORDER BY a.bubble_criado_em`)
}

export async function getReturnCustomers(db: SQLiteDatabase) {
  return db.getAllAsync<{ cliente_id: string; codigo: string | null; nome: string | null; latitude: number | null; longitude: number | null }>(
    `SELECT cliente_id, codigo, nome, latitude, longitude
     FROM cliente_retorno ORDER BY nome COLLATE NOCASE, codigo COLLATE NOCASE`,
  )
}

export async function getPickups(db: SQLiteDatabase) {
  return db.getAllAsync<{ bubble_id: string; fornecedor: string | null; objeto: string | null; endereco_texto: string | null; motivo_da_nao_colheta: string | null }>(
    `SELECT bubble_id, fornecedor, objeto, endereco_texto, motivo_da_nao_colheta
     FROM recolhimento WHERE COALESCE(recolhido, 0) = 0 ORDER BY data`,
  )
}

export type SignatureRow = {
  bubble_id: string
  numero_do_documento: string | null
  nota: string | null
  cliente: string | null
  cliente_id: string | null
  codigo_cliente: string | null
  data_de_entrega: string | null
}

// Canhotos ainda não assinados: o leitor procura por eles pelo código do cliente, como a página.
export async function getSignatures(db: SQLiteDatabase) {
  return db.getAllAsync<SignatureRow>(
    `SELECT c.bubble_id, c.numero_do_documento, c.nota, p.nome AS cliente, c.cliente_id,
            COALESCE(p.codigo, c.codigo_do_cliente) AS codigo_cliente, c.data_de_entrega
     FROM controle_assinatura c LEFT JOIN parceiro p ON p.bubble_id = c.cliente_id
     WHERE COALESCE(c.assinado, 0) = 0 AND COALESCE(c.cancelado, 0) = 0
     ORDER BY c.data_de_entrega LIMIT 300`,
  )
}

export async function getRouteEnd(db: SQLiteDatabase) {
  return db.getFirstAsync<{ bubble_id: string }>(
    `SELECT f.bubble_id FROM fim_de_rota f
     JOIN escala e ON e.fim_de_rota_id = f.bubble_id
     WHERE COALESCE(f.encerrado, 0) = 0 LIMIT 1`,
  )
}

export async function saveStatement(db: SQLiteDatabase, statement: Statement) {
  await db.runAsync(
    `INSERT OR REPLACE INTO cache_consulta (chave, valor_json, atualizado_em) VALUES ('extrato', ?, ?)`,
    JSON.stringify(statement), new Date().toISOString(),
  )
}

export async function getCachedStatement(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ valor_json: string }>(`SELECT valor_json FROM cache_consulta WHERE chave = 'extrato'`)
  return row ? JSON.parse(row.valor_json) as Statement : null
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

export async function applyLocalEvent(db: SQLiteDatabase, type: string, payload: Record<string, unknown>) {
  if (type === 'entrega_confirmada' && typeof payload.cliente_id === 'string')
    await db.runAsync(
      `UPDATE conta_corrente SET confirmacao_do_motorista = 1
       WHERE cliente_id = ? AND codigo_de_operacao = 'S' AND COALESCE(confirmacao_do_motorista, 0) = 0`,
      payload.cliente_id,
    )
  else if (type === 'entrega_confirmada' && typeof payload.conta_corrente_id === 'string')
    await db.runAsync('UPDATE conta_corrente SET confirmacao_do_motorista = 1 WHERE bubble_id = ?', payload.conta_corrente_id)
  if (type === 'retorno_caixa' && typeof payload.conta_corrente_id === 'string')
    await db.runAsync('UPDATE conta_corrente SET confirmacao_de_retorno = 1 WHERE bubble_id = ?', payload.conta_corrente_id)
  if (type === 'recolhimento_feito' && typeof payload.recolhimento_id === 'string')
    await db.runAsync('UPDATE recolhimento SET recolhido = 1 WHERE bubble_id = ?', payload.recolhimento_id)
  if (type === 'canhoto_fotografado' && typeof payload.controle_assinatura_id === 'string' && payload.controle_assinatura_id)
    await db.runAsync('UPDATE controle_assinatura SET assinado = 1 WHERE bubble_id = ?', payload.controle_assinatura_id)
  if (type === 'entrega_confirmada' && typeof payload.cliente_id === 'string')
    await db.runAsync('UPDATE controle_assinatura SET entregue = 1 WHERE cliente_id = ? AND COALESCE(entregue, 0) = 0', payload.cliente_id)
  if (type === 'retorno_loja_confirmado' && typeof payload.cliente_id === 'string')
    await db.runAsync(
      `UPDATE conta_corrente SET confirmacao_do_motorista = 1, codigo_de_operacao = 'E'
       WHERE cliente_id = ? AND codigo_de_operacao = 'L'`, payload.cliente_id,
    )
  if (type === 'aviso_carteira_lido' && typeof payload.validade_carteira_id === 'string')
    await db.runAsync(
      `UPDATE validade_carteira SET ${payload.aviso === 2 ? 'aviso_2_ok' : 'aviso_1_ok'} = 1 WHERE bubble_id = ?`,
      payload.validade_carteira_id,
    )
  if (type === 'rota_encerrada' && typeof payload.fim_de_rota_id === 'string')
    await db.runAsync('UPDATE fim_de_rota SET encerrado = 1 WHERE bubble_id = ?', payload.fim_de_rota_id)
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

export async function pendingDeliveryCustomers(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<{ payload: string }>(
    `SELECT e.payload FROM evento_pendente e JOIN pacote_dados p ON p.id = e.pacote_id
     WHERE p.status = 'ativo' AND e.tipo = 'entrega_confirmada' AND e.status IN ('pendente', 'enviado')`,
  )
  return [...new Set(rows.flatMap(({ payload }) => {
    try {
      const customerId = (JSON.parse(payload) as Record<string, unknown>).cliente_id
      return typeof customerId === 'string' ? [customerId] : []
    } catch { return [] }
  }))]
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

function sqliteValue(value: unknown): string | number | null | Uint8Array {
  if (value === null || value === undefined) return null
  if (typeof value === 'boolean') return value ? 1 : 0
  if (typeof value === 'string' || typeof value === 'number') return value
  if (value instanceof Uint8Array) return value
  return JSON.stringify(value)
}

function readJwtClaims(token: string): Record<string, string> {
  const base64 = token.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/')
  if (!base64) return {}
  try { return JSON.parse(atob(base64)) as Record<string, string> } catch { return {} }
}

// Clientes com canhoto do dia em aberto e sem saída de caixas: entregam pela seta, sem foto (a página faz o mesmo).
export async function getDeliveriesWithoutBoxes(db: SQLiteDatabase) {
  return db.getAllAsync<{ cliente_id: string; cliente: string | null; notas: number }>(
    `SELECT c.cliente_id, p.nome AS cliente, COUNT(*) AS notas
     FROM controle_assinatura c LEFT JOIN parceiro p ON p.bubble_id = c.cliente_id
     WHERE c.cliente_id IS NOT NULL AND COALESCE(c.entregue, 0) = 0 AND COALESCE(c.cancelado, 0) = 0
       AND NOT EXISTS (
         SELECT 1 FROM conta_corrente a
         WHERE a.cliente_id = c.cliente_id AND a.codigo_de_operacao = 'S' AND COALESCE(a.confirmacao_do_motorista, 0) = 0)
     GROUP BY c.cliente_id, p.nome ORDER BY p.nome COLLATE NOCASE`,
  )
}

// Retornos que a loja lançou ("L") e confirmou, aguardando a conferência do motorista; somados por cliente.
export async function getStoreReturns(db: SQLiteDatabase) {
  return db.getAllAsync<{ cliente_id: string; cliente: string | null; caixas: string | null }>(
    `SELECT a.cliente_id, p.nome AS cliente,
            (SELECT json_group_object(tipo_caixa_codigo, total) FROM (
               SELECT c.tipo_caixa_codigo, SUM(c.quantidade) AS total
               FROM conta_corrente_caixa c JOIN conta_corrente b ON b.bubble_id = c.conta_corrente_id
               WHERE b.cliente_id = a.cliente_id AND b.codigo_de_operacao = 'L'
                 AND COALESCE(b.confirmacao_responsavel_da_loja, 0) = 1 AND COALESCE(b.confirmacao_do_motorista, 0) = 0
               GROUP BY c.tipo_caixa_codigo)) AS caixas
     FROM conta_corrente a LEFT JOIN parceiro p ON p.bubble_id = a.cliente_id
     WHERE a.codigo_de_operacao = 'L' AND COALESCE(a.confirmacao_responsavel_da_loja, 0) = 1
       AND COALESCE(a.confirmacao_do_motorista, 0) = 0 AND a.cliente_id IS NOT NULL
     GROUP BY a.cliente_id, p.nome ORDER BY p.nome COLLATE NOCASE`,
  )
}

// Aviso de vencimento da carteira que já passou da data e o motorista ainda não viu.
export async function getDueLicenseNotice(db: SQLiteDatabase) {
  const now = new Date().toISOString()
  const row = await db.getFirstAsync<{ bubble_id: string; data_de_validade: string | null; aviso: number }>(
    `SELECT bubble_id, data_de_validade,
            CASE WHEN COALESCE(aviso_1_ok, 0) = 0 AND data_de_aviso_1 <= ? THEN 1 ELSE 2 END AS aviso
     FROM validade_carteira
     WHERE (COALESCE(aviso_1_ok, 0) = 0 AND data_de_aviso_1 <= ?) OR (COALESCE(aviso_2_ok, 0) = 0 AND data_aviso_2 <= ?)
     ORDER BY data_de_validade LIMIT 1`, now, now, now,
  )
  return row
}
