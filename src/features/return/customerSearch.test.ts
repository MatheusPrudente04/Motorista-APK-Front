import assert from 'node:assert/strict'
import test from 'node:test'
import { buildCustomerIndex, searchCustomers } from './customerSearch.ts'

const CUSTOMERS = [
  { cliente_id: '1', nome: 'Pão de Açúcar Centro', codigo: 'CL000500' },
  { cliente_id: '2', nome: 'Mercado Bom Preço', codigo: 'CL000501' },
  { cliente_id: '3', nome: null, codigo: 'CL000777' },
]
const index = buildCustomerIndex(CUSTOMERS)
const ids = (query: string, limit?: number) => searchCustomers(index, query, limit).items.map((item) => item.cliente_id)

test('ignora acento e caixa', () => {
  assert.deepEqual(ids('PAO acucar'), ['1'])
})

test('busca por código e por nome ausente', () => {
  assert.deepEqual(ids('cl000777'), ['3'])
})

test('palavras em qualquer ordem; todas precisam casar', () => {
  assert.deepEqual(ids('preço mercado'), ['2'])
  assert.deepEqual(ids('mercado centro'), [])
})

test('busca vazia lista tudo e o limite corta só o que é devolvido', () => {
  assert.deepEqual(searchCustomers(index, '   ', 2), { items: [CUSTOMERS[0], CUSTOMERS[1]], total: 3 })
})
