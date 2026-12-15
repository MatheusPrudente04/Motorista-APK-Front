import type { SQLiteDatabase } from 'expo-sqlite'
import type { Statement } from '../services/api'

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
