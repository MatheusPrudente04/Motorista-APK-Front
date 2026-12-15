// Roda o banco real do app sobre o SQLite do Node, com chaves estrangeiras; só os módulos do Expo são trocados.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { DatabaseSync } from 'node:sqlite'

const STUBS: Record<string, string> = {
  'expo-crypto': `import { createHash, randomUUID } from 'node:crypto'
    export { randomUUID }
    export const getRandomBytesAsync = async (size) => new Uint8Array(size)
    export const CryptoDigestAlgorithm = { SHA256: 'sha256' }
    export const digestStringAsync = async (algorithm, text) => createHash(algorithm).update(text).digest('hex')`,
  'expo-secure-store': 'export const getItemAsync = async () => null; export const setItemAsync = async () => {}',
  'expo-sqlite': 'export const openDatabaseAsync = async () => null',
}

registerHooks({
  resolve(specifier, context, next) {
    if (specifier in STUBS) return { url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`, shortCircuit: true }
    if (specifier.startsWith('.') && !specifier.endsWith('.ts')) {
      for (const candidate of [`${specifier}.ts`, `${specifier}/index.ts`]) {
        if (existsSync(new URL(candidate, context.parentURL))) return next(candidate, context)
      }
    }
    return next(specifier, context)
  },
})

const database = await import('./database.ts')

async function openMemory() {
  const raw = new DatabaseSync(':memory:')
  const prepared: string[] = []
  const args = (params: unknown[]) => (params.length === 1 && Array.isArray(params[0]) ? params[0] : params) as never[]
  const db = {
    execAsync: async (sql: string) => { raw.exec(sql) },
    runAsync: async (sql: string, ...params: unknown[]) => { raw.prepare(sql).run(...args(params)) },
    getAllAsync: async (sql: string, ...params: unknown[]) => raw.prepare(sql).all(...args(params)),
    getFirstAsync: async (sql: string, ...params: unknown[]) => raw.prepare(sql).get(...args(params)) ?? null,
    prepareAsync: async (sql: string) => {
      prepared.push(sql)
      const statement = raw.prepare(sql)
      return { executeAsync: async (values: never[]) => { statement.run(...values) }, finalizeAsync: async () => {} }
    },
    withTransactionAsync: async (task: () => Promise<void>) => {
      raw.exec('BEGIN')
      try { await task(); raw.exec('COMMIT') } catch (error) { raw.exec('ROLLBACK'); throw error }
    },
  }
  const column = (sql: string) => raw.prepare(sql).all().map((row) => Object.values(row)[0])
  // Mesma abertura do app: schema e migrações.
  await database.initializeDatabase(db as never)
  return { db: db as never, raw, prepared, column }
}

const token = (sub: string) =>
  `x.${Buffer.from(JSON.stringify({ sub, org: 'o', active_operation: 'p', active_branch: 'b' })).toString('base64url')}.y`

const pull = (id: string, partnerName = 'Mercado') => ({
  pacote_id: id, pacote: `assinado-${id}`, emitido_em: `2026-01-01T00:00:0${id.length}Z`, expira_em: '2999-01-01T00:00:00Z',
  tabelas: [
    { nome: 'parceiro', linhas: [{ bubble_id: 'c1', nome: partnerName, coluna_que_o_app_nao_tem: 1 }, { bubble_id: 'c2', nome: 'Feira' }] },
    { nome: 'pedido_cliente', linhas: [{ bubble_id: 'ped1', cliente_id: 'c1' }] },
    { nome: 'conta_corrente', linhas: [{ bubble_id: 'cc1', cliente_id: 'c1', codigo_de_operacao: 'S' }] },
    { nome: 'conta_corrente_caixa', linhas: [{ conta_corrente_id: 'cc1', tipo_caixa_codigo: 'bandeja', quantidade: 3 }] },
  ],
})

test('pull grava uma vez por statement e só regrava a tabela fria que mudou', async () => {
  const { db, prepared, column } = await openMemory()
  await database.savePull(db, pull('a'), token('m1'), 'd')
  assert.equal(prepared.filter((sql) => sql.includes('"parceiro"')).length, 1)
  assert.equal((await database.getAccounts(db))[0].cliente, 'Mercado')

  prepared.length = 0
  await database.savePull(db, pull('bb'), token('m1'), 'd')
  assert.equal(prepared.some((sql) => sql.includes('"parceiro"') || sql.includes('"pedido_cliente"')), false)
  assert.equal(prepared.some((sql) => sql.includes('"conta_corrente"')), true)

  // Parceiro muda e o pedido, que o referencia, não: a chave estrangeira fecha no commit.
  await database.savePull(db, pull('ccc', 'Mercado Novo'), token('m1'), 'd')
  assert.equal((await database.getAccounts(db))[0].cliente, 'Mercado Novo')
  assert.deepEqual(column('SELECT bubble_id FROM pedido_cliente'), ['ped1'])
  assert.deepEqual(column('PRAGMA foreign_key_check'), [])
})

test('a limpeza só apaga o que o servidor confirmou', async () => {
  const { db, raw, column } = await openMemory()
  await database.savePull(db, pull('a'), token('m1'), 'd')
  for (const id of ['aceito', 'enviado', 'recusado', 'pendente']) {
    await database.enqueueEvent(db, { id, type: 'recolhimento_feito', occurredAt: 'agora', payload: {} })
    raw.prepare('UPDATE evento_pendente SET status = ? WHERE id = ?').run(id, id)
  }
  await database.addGpsPoint(db, 'a', { latitude: 1, longitude: 1, speed: null, recordedAt: 'agora' })
  await database.addGpsPoint(db, 'a', { latitude: 2, longitude: 2, speed: null, recordedAt: 'depois' })
  raw.exec("UPDATE ponto_gps SET status = 'enviado' WHERE latitude = 1")

  await database.savePull(db, pull('bb'), token('m1'), 'd')
  assert.deepEqual(column('SELECT id FROM evento_pendente ORDER BY id'), ['enviado', 'pendente', 'recusado'])
  assert.deepEqual(column('SELECT latitude FROM ponto_gps'), [2])
  assert.deepEqual(column('SELECT id FROM pacote_dados ORDER BY id'), ['a', 'bb'])
})

test('troca de motorista limpa o turno e o extrato, mantém a fila e o catálogo', async () => {
  const { db, column } = await openMemory()
  await database.savePull(db, pull('a'), token('m1'), 'd')
  await database.saveStatement(db, { coletados_16h: {}, movimentos: [] })
  await database.enqueueEvent(db, { id: 'e1', type: 'recolhimento_feito', occurredAt: 'agora', payload: {} })

  await database.switchDriver(db, 'm2')
  assert.deepEqual(await database.getAccounts(db), [])
  assert.equal(await database.getCachedStatement(db), null)
  assert.equal(await database.getActivePackage(db), null)
  assert.equal(column('SELECT COUNT(*) FROM parceiro')[0], 2)
  assert.equal((await database.pendingEvents(db, 'm1')).length, 1)
  assert.equal((await database.pendingEvents(db, 'm2')).length, 0)
})

test('as consultas da tela rodam contra o schema', async () => {
  const { db, column } = await openMemory()
  await database.savePull(db, pull('a'), token('m1'), 'd')
  for (const query of [database.getPickups, database.getSignatures, database.getRouteEnd, database.getReturnCustomers,
    database.getDeliveriesWithoutBoxes, database.getStoreReturns, database.getDueLicenseNotice,
    database.getPendingActions, database.pendingEventCount]) await query(db)
  assert.equal(await database.nextGpsBatch(db, 'm1'), null)
  assert.ok(column("SELECT name FROM sqlite_master WHERE type = 'index'").includes('ix_conta_corrente_operacao'))
})
