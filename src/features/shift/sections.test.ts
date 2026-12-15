import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildSections, groupDeliveries, pendingKeys } from './sections.ts'

const account = (over: Record<string, unknown>) => ({
  bubble_id: 'c1', cliente_id: 'a', cliente: 'Mercado', rota: null, codigo_de_operacao: 'S',
  confirmacao_do_motorista: 0, confirmacao_de_retorno: 0, confirmacao_responsavel_da_loja: 0,
  exige_codigo_loja: 0, bubble_criado_em: null, caixas: null, ...over,
})

test('soma as saídas abertas por cliente, em valor absoluto', () => {
  const [group, ...rest] = groupDeliveries([
    account({ caixas: '{"bandeja":-3}' }),
    account({ bubble_id: 'c2', caixas: '{"bandeja":-2}', exige_codigo_loja: 1 }),
    account({ bubble_id: 'c3', confirmacao_do_motorista: 1, caixas: '{"bandeja":-9}' }),
    account({ bubble_id: 'c4', codigo_de_operacao: 'E' }),
  ])
  assert.equal(rest.length, 0)
  assert.equal(group.expected.bandeja, 5)
  assert.equal(group.requiresStoreCode, true)
})

test('caixas ilegíveis não derrubam o agrupamento', () => {
  assert.equal(groupDeliveries([account({ caixas: 'x' })])[0].expected.bandeja, 0)
})

test('a fila marca o item registrado offline, por tipo', () => {
  const keys = pendingKeys([
    { tipo: 'recolhimento_feito', payload: '{"recolhimento_id":"r1"}' },
    { tipo: 'canhoto_fotografado', payload: '{"controle_assinatura_id":""}' },
    { tipo: 'retorno_registrado', payload: '{"cliente_id":"a"}' },
    { tipo: 'rota_encerrada', payload: 'x' },
  ])
  assert.deepEqual([...keys], ['recolhimento_feito:r1'])
})

test('monta as seções, marca o que está na fila e esconde a seção opcional vazia', () => {
  const empty = { accounts: [], deliveriesWithoutBoxes: [], pickups: [], storeReturns: [], signatures: [], pendingActions: [] }
  assert.deepEqual(buildSections(empty).map((section) => section.key), ['deliveries', 'pickups', 'storeReturns', 'signatures'])

  const [, pickups] = buildSections({
    ...empty,
    pickups: [{ bubble_id: 'r1', fornecedor: null, objeto: null, endereco_texto: null }],
    pendingActions: [{ tipo: 'recolhimento_feito', payload: '{"recolhimento_id":"r1"}' }],
  })
  assert.equal(pickups.data[0].done, true)
})
