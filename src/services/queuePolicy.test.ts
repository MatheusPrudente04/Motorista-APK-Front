import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blocksQueue } from './queuePolicy.ts'

test('falha geral para a fila', () => {
  for (const status of [undefined, 401, 408, 429, 500, 503]) assert.equal(blocksQueue(status), true)
})

test('erro do próprio registro não prende os seguintes', () => {
  for (const status of [400, 404, 410, 413, 422]) assert.equal(blocksQueue(status), false)
})
