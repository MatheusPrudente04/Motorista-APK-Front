import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inspectionStatus } from './inspectionStatus.ts'

const event = (posicao: string, status: string, checkout = 'c1') => ({ status, payload: JSON.stringify({ check_out_id: checkout, posicao }) })

test('mostra a situação mais nova de cada vista, só do check-out aberto', () => {
  assert.deepEqual(inspectionStatus([
    event('frente', 'recusado'), event('frente', 'aceito'), event('traseira', 'pendente'),
    event('lateral1', 'aceito', 'antigo'), { status: 'aceito', payload: 'x' },
  ], 'c1'), { frente: 'Enviada', traseira: 'Salva no aparelho, aguardando envio' })
})
