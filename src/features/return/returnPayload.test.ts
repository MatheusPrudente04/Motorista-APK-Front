import assert from 'node:assert/strict'
import test from 'node:test'
import { buildReturnPayload, emptyBoxCounts } from './returnPayload.ts'

test('exige cliente', () => {
  assert.deepEqual(buildReturnPayload('', emptyBoxCounts(), ''), { error: 'Selecione o cliente do retorno.' })
})

test('sem caixas exige o motivo de não coleta', () => {
  assert.ok('error' in buildReturnPayload('c1', emptyBoxCounts(), '   '))
  assert.deepEqual(buildReturnPayload('c1', emptyBoxCounts(), ' loja fechada '),
    { payload: { cliente_id: 'c1', caixas: {}, motivo_nao_coleta: 'loja fechada' } })
})

test('ignora quantidades zeradas e inválidas', () => {
  const counts = { ...emptyBoxCounts(), bandeja: '3', caixotao: '0', isopor: 'x' }
  assert.deepEqual(buildReturnPayload('c1', counts, ''),
    { payload: { cliente_id: 'c1', caixas: { bandeja: 3 }, motivo_nao_coleta: '' } })
})
