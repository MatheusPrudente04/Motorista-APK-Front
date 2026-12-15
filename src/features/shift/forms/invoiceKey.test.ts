import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readInvoiceKey } from './invoiceKey.ts'

// UF(2) AAMM(4) CNPJ(14) modelo(2) série(3) número(9) tipo(1) código(8) dígito(1)
const KEY = '35' + '2612' + '12345678000195' + '55' + '001' + '000001042' + '1' + '12345678' + '9'

test('lê nota e CNPJ da chave, pura ou dentro do QR', () => {
  const expected = { nota: '000001042', cnpj: '12345678000195' }
  assert.deepEqual(readInvoiceKey(KEY), expected)
  assert.deepEqual(readInvoiceKey(`https://sefaz.example/qr?p=${KEY}|2`), expected)
})

test('código sem chave não vira nota', () => {
  assert.equal(readInvoiceKey('7891234567895'), null)
})
