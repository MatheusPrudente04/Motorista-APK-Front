import type { SQLiteDatabase } from 'expo-sqlite'
import * as SecureStore from 'expo-secure-store'
import * as Crypto from 'expo-crypto'
import { SCHEMA_SQL } from './schema'
import type { PullResponse, Statement } from '../services/api'

const SQL_KEY_NAME = 'motorista.sqlite.key.v1'
const MIRROR_TABLES = new Set([
  'endereco', 'parceiro', 'produto', 'rota', 'veiculo', 'rota_do_dia', 'rota_do_dia_cliente',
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
  cliente: string | null
  rota: string | null
  confirmacao_do_motorista: number | null
  confirmacao_de_retorno: number | null
  bubble_criado_em: string | null
  caixas: string | null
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

export async function initializeDatabase(db: SQLiteDatabase) {
  let key = await SecureStore.getItemAsync(SQL_KEY_NAME)
  if (!key) {
    key = Array.from(await Crypto.getRandomBytesAsync(32), (v) => v.toString(16).padStart(2, '0')).join('')
    await SecureStore.setItemAsync(SQL_KEY_NAME, key, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY })
  }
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
  `)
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

export async function getActivePackage(db: SQLiteDatabase) {
  return db.getFirstAsync<PackageRow>(
    `SELECT id, pacote_assinado, expires_at, device_id, status FROM pacote_dados
     WHERE status = 'ativo' ORDER BY generated_at DESC LIMIT 1`,
  )
}

export async function getAccounts(db: SQLiteDatabase) {
  return db.getAllAsync<AccountRow>(
    `SELECT a.bubble_id, p.nome AS cliente, a.rota_id AS rota,
            a.confirmacao_do_motorista, a.confirmacao_de_retorno, a.bubble_criado_em,
            (SELECT json_group_object(tipo_caixa_codigo, quantidade)
             FROM conta_corrente_caixa c WHERE c.conta_corrente_id = a.bubble_id) AS caixas
     FROM conta_corrente a LEFT JOIN parceiro p ON p.bubble_id = a.cliente_id
     ORDER BY a.bubble_criado_em`)
}

export async function getPickups(db: SQLiteDatabase) {
  return db.getAllAsync<{ bubble_id: string; fornecedor: string | null; objeto: string | null; endereco_texto: string | null; motivo_da_nao_colheta: string | null }>(
    `SELECT bubble_id, fornecedor, objeto, endereco_texto, motivo_da_nao_colheta
     FROM recolhimento WHERE COALESCE(recolhido, 0) = 0 ORDER BY data`,
  )
}

export async function getSignatures(db: SQLiteDatabase) {
  return db.getAllAsync<{ bubble_id: string; numero_do_documento: string | null; nota: string | null; cliente: string | null }>(
    `SELECT c.bubble_id, c.numero_do_documento, c.nota, p.nome AS cliente
     FROM controle_assinatura c LEFT JOIN parceiro p ON p.bubble_id = c.cliente_id
     WHERE COALESCE(c.entregue, 0) = 0 AND COALESCE(c.cancelado, 0) = 0
     ORDER BY c.data_de_entrega LIMIT 100`,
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

export async function createLocalReturn(db: SQLiteDatabase, boxes: Record<string, number>) {
  const source = await db.getFirstAsync<{ cliente_id: string | null; rota_id: string | null; motorista_id: string | null }>(
    'SELECT cliente_id, rota_id, motorista_id FROM conta_corrente ORDER BY bubble_criado_em LIMIT 1',
  )
  const id = `demo-retorno-${crypto.randomUUID()}`
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO conta_corrente
        (bubble_id, cliente_id, rota_id, motorista_id, codigo_de_operacao,
         confirmacao_do_motorista, confirmacao_de_retorno, bubble_criado_em)
       VALUES (?, ?, ?, ?, 'E', 1, 0, ?)`,
      id, source?.cliente_id ?? null, source?.rota_id ?? null, source?.motorista_id ?? null, new Date().toISOString(),
    )
    for (const [type, quantity] of Object.entries(boxes)) {
      if (quantity <= 0) continue
      await db.runAsync(
        'INSERT INTO conta_corrente_caixa (conta_corrente_id, tipo_caixa_codigo, quantidade) VALUES (?, ?, ?)',
        id, type, quantity,
      )
    }
  })
  return id
}

export async function getCachedStatement(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ valor_json: string }>(`SELECT valor_json FROM cache_consulta WHERE chave = 'extrato'`)
  return row ? JSON.parse(row.valor_json) as Statement : null
}

export async function enqueueEvent(
  db: SQLiteDatabase,
  event: { id: string; type: string; occurredAt: string; payload: Record<string, unknown> },
) {
  const active = await getActivePackage(db)
  if (!active || new Date(active.expires_at) <= new Date()) throw new Error('Baixe um pacote de turno válido antes de registrar eventos.')
  const last = await db.getFirstAsync<{ sequence: number }>(
    'SELECT COALESCE(MAX(sequencia), 0) AS sequence FROM evento_pendente WHERE pacote_id = ?', active.id,
  )
  const sequence = (last?.sequence ?? 0) + 1
  await db.runAsync(
    `INSERT INTO evento_pendente (id, pacote_id, tipo, sequencia, ocorrido_em, payload, status, criado_em)
     VALUES (?, ?, ?, ?, ?, ?, 'pendente', ?)`,
    event.id, active.id, event.type, sequence, event.occurredAt, JSON.stringify(event.payload), new Date().toISOString(),
  )
  return active
}

export async function pendingEvents(db: SQLiteDatabase) {
  return db.getAllAsync<PendingEventRow>(
    `SELECT e.id, e.pacote_id, e.tipo, e.sequencia, e.ocorrido_em, e.payload, e.status, e.motivo,
            p.pacote_assinado, p.device_id
     FROM evento_pendente e JOIN pacote_dados p ON p.id = e.pacote_id
     WHERE e.status IN ('pendente', 'enviado') ORDER BY e.sequencia LIMIT 50`,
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
    "SELECT payload FROM evento_pendente WHERE tipo = ? AND status IN ('pendente', 'enviado')", type,
  )
  return events.some(({ payload }) => {
    try { return Object.values(JSON.parse(payload) as Record<string, unknown>).includes(targetId) } catch { return false }
  })
}

export async function applyLocalEvent(db: SQLiteDatabase, type: string, payload: Record<string, unknown>) {
  if (type === 'entrega_confirmada' && typeof payload.conta_corrente_id === 'string')
    await db.runAsync('UPDATE conta_corrente SET confirmacao_do_motorista = 1 WHERE bubble_id = ?', payload.conta_corrente_id)
  if (type === 'retorno_caixa' && typeof payload.conta_corrente_id === 'string')
    await db.runAsync('UPDATE conta_corrente SET confirmacao_de_retorno = 1 WHERE bubble_id = ?', payload.conta_corrente_id)
  if (type === 'recolhimento_feito' && typeof payload.recolhimento_id === 'string')
    await db.runAsync('UPDATE recolhimento SET recolhido = 1 WHERE bubble_id = ?', payload.recolhimento_id)
  if (type === 'canhoto_entregue' && typeof payload.controle_assinatura_id === 'string')
    await db.runAsync('UPDATE controle_assinatura SET entregue = 1 WHERE bubble_id = ?', payload.controle_assinatura_id)
  if (type === 'rota_encerrada' && typeof payload.fim_de_rota_id === 'string')
    await db.runAsync('UPDATE fim_de_rota SET encerrado = 1 WHERE bubble_id = ?', payload.fim_de_rota_id)
}

export async function markEventAttempt(db: SQLiteDatabase, id: string) {
  await db.runAsync("UPDATE evento_pendente SET status = 'enviado', tentativas = tentativas + 1 WHERE id = ?", id)
}

export async function pendingEventCount(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM evento_pendente WHERE status IN ('pendente', 'enviado')",
  )
  return row?.count ?? 0
}

export async function addGpsPoint(db: SQLiteDatabase, packageId: string, point: { latitude: number; longitude: number; speed: number | null; recordedAt: string }) {
  await db.runAsync(
    `INSERT INTO ponto_gps (pacote_id, latitude, longitude, velocidade, ocorrido_em, status)
     VALUES (?, ?, ?, ?, ?, 'pendente')`, packageId, point.latitude, point.longitude, point.speed, point.recordedAt,
  )
}

export async function nextGpsBatch(db: SQLiteDatabase) {
  let lot = await db.getFirstAsync<{ lote_id: string }>(
    "SELECT lote_id FROM ponto_gps WHERE lote_id IS NOT NULL AND status = 'pendente' ORDER BY id LIMIT 1",
  )
  if (!lot) {
    const id = await db.getFirstAsync<{ id: number }>("SELECT id FROM ponto_gps WHERE lote_id IS NULL AND status = 'pendente' ORDER BY id LIMIT 1")
    if (!id) return null
    const batchId = crypto.randomUUID()
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE ponto_gps SET lote_id = ? WHERE id IN
         (SELECT id FROM ponto_gps WHERE lote_id IS NULL AND status = 'pendente' ORDER BY id LIMIT 500)`, batchId,
      )
    })
    lot = { lote_id: batchId }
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
