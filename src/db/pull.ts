import type { SQLiteDatabase, SQLiteStatement } from 'expo-sqlite'
import * as Crypto from 'expo-crypto'
import { pruneOutbox } from './hot'
import { COLD_TABLES, WARM_TABLES } from './tables'
import type { PullResponse, PullTable } from '../services/api'

export const driverIdOf = (token: string) => readJwtClaims(token).sub ?? ''

async function columnsOf(db: SQLiteDatabase, table: string) {
  const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info("${table}")`)
  return new Set(columns.map((column) => column.name))
}

// Um statement preparado por conjunto de colunas: o SQL é compilado uma vez, não a cada linha.
async function insertRows(db: SQLiteDatabase, table: string, columns: Set<string>, rows: PullTable['linhas']) {
  const statements = new Map<string, SQLiteStatement>()
  try {
    for (const row of rows) {
      const fields = Object.keys(row).filter((column) => columns.has(column))
      if (!fields.length) continue
      const key = fields.join(',')
      let statement = statements.get(key)
      if (!statement) {
        const names = fields.map((field) => `"${field}"`).join(', ')
        statement = await db.prepareAsync(`INSERT OR REPLACE INTO "${table}" (${names}) VALUES (${fields.map(() => '?').join(', ')})`)
        statements.set(key, statement)
      }
      await statement.executeAsync(fields.map((field) => sqliteValue(row[field])))
    }
  } finally {
    for (const statement of statements.values()) await statement.finalizeAsync()
  }
}

// Tabelas frias cujo conteúdo (ou colunas locais) mudou desde o último pull. O servidor não manda versão.
async function changedColdTables(db: SQLiteDatabase, tables: PullTable[]) {
  const changed: { table: PullTable; hash: string }[] = []
  for (const table of tables) {
    if (!COLD_TABLES.includes(table.nome)) continue
    const content = JSON.stringify([[...await columnsOf(db, table.nome)], table.linhas])
    const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, content)
    const saved = await db.getFirstAsync<{ valor_json: string }>('SELECT valor_json FROM cache_consulta WHERE chave = ?', `hash:${table.nome}`)
    if (saved?.valor_json !== hash) changed.push({ table, hash })
  }
  return changed
}

export async function savePull(db: SQLiteDatabase, pull: PullResponse, token: string, deviceId: string) {
  const claims = readJwtClaims(token)
  if (!claims.sub || !claims.org || !claims.active_operation || !claims.active_branch)
    throw new Error('O token não contém o contexto necessário para salvar o pacote offline.')

  const routeId = pull.tabelas.find((table) => table.nome === 'escala')?.linhas[0]?.rota_id
  const cold = await changedColdTables(db, pull.tabelas)

  await db.withTransactionAsync(async () => {
    // Uma tabela fria regravada é referenciada por linhas que ficam: as chaves são conferidas no commit.
    await db.execAsync('PRAGMA defer_foreign_keys = ON')
    await db.runAsync(
      `INSERT OR REPLACE INTO pacote_dados
        (id, organization_id, operation_id, branch_id, driver_id, device_id, route_id, package_version, pacote_assinado, generated_at, expires_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 'ativo')`,
      pull.pacote_id, claims.org, claims.active_operation, claims.active_branch, claims.sub, deviceId,
      typeof routeId === 'string' ? routeId : null, pull.pacote, pull.emitido_em, pull.expira_em,
    )

    for (const table of WARM_TABLES) await db.runAsync(`DELETE FROM "${table}"`)
    for (const { table, hash } of cold) {
      await db.runAsync(`DELETE FROM "${table.nome}"`)
      await db.runAsync(
        'INSERT OR REPLACE INTO cache_consulta (chave, valor_json, atualizado_em) VALUES (?, ?, ?)',
        `hash:${table.nome}`, hash, new Date().toISOString(),
      )
    }
    const rewrite = [...cold.map((item) => item.table), ...pull.tabelas.filter((table) => WARM_TABLES.includes(table.nome))]
    for (const table of rewrite) await insertRows(db, table.nome, await columnsOf(db, table.nome), table.linhas)

    await db.runAsync(
      `INSERT INTO sync_estado (id, pacote_id, cursor_sync, atualizado_em) VALUES (1, ?, NULL, ?)
       ON CONFLICT(id) DO UPDATE SET pacote_id = excluded.pacote_id, atualizado_em = excluded.atualizado_em`,
      pull.pacote_id, new Date().toISOString(),
    )
    await pruneOutbox(db, pull.pacote_id)
  })
}

// Outro motorista no mesmo aparelho: o turno anterior some da tela, mas a fila dele fica guardada até ele voltar.
export async function switchDriver(db: SQLiteDatabase, driverId: string) {
  const other = await db.getFirstAsync(
    "SELECT 1 FROM pacote_dados WHERE status = 'ativo' AND driver_id <> ? LIMIT 1", driverId,
  )
  if (!other) return
  await db.withTransactionAsync(async () => {
    await db.execAsync('PRAGMA defer_foreign_keys = ON')
    for (const table of WARM_TABLES) await db.runAsync(`DELETE FROM "${table}"`)
    await db.runAsync("DELETE FROM cache_consulta WHERE chave = 'extrato'")
    await db.runAsync("UPDATE pacote_dados SET status = 'revogado' WHERE driver_id <> ?", driverId)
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
