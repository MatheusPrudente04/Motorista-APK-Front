import type { SQLiteDatabase } from 'expo-sqlite'
import { openDatabaseAsync } from 'expo-sqlite'
import * as SecureStore from 'expo-secure-store'
import * as Crypto from 'expo-crypto'
import { SCHEMA_SQL } from './schema'

const SQL_KEY_NAME = 'motorista.sqlite.key.v1'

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
