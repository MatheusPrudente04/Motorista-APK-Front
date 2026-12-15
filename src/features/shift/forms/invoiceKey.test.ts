import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hasValidCheckDigit, readInvoiceKey } from './invoiceKey.ts'

// Exemplo do Manual de Orientação do Contribuinte da NF-e: UF(2) AAMM(4) CNPJ(14) modelo(2) série(3) número(9) tipo(1) código(8) DV(1)
const KEY = '35080599999090910270550010000000015180051273'
const EXPECTED = { key: KEY, nota: '000000001', cnpj: '99999090910270' }
const WRONG_DIGIT = `${KEY.slice(0, 43)}4`

test('dígito verificador do exemplo oficial confere', () => {
  assert.equal(hasValidCheckDigit(KEY), true)
  assert.equal(hasValidCheckDigit(WRONG_DIGIT), false)
})

test('lê nota e CNPJ da chave, pura ou dentro do QR', () => {
  assert.deepEqual(readInvoiceKey(KEY), EXPECTED)
  assert.deepEqual(readInvoiceKey(`https://sefaz.example/qr?p=${KEY}|2`), EXPECTED)
})

test('aceita a chave digitada em grupos', () => {
  assert.deepEqual(readInvoiceKey(KEY.replace(/(\d{4})/g, '$1 ')), EXPECTED)
})

test('leitura com um dígito errado não vira nota', () => {
  assert.equal(readInvoiceKey(WRONG_DIGIT), null)
})

test('código sem chave não vira nota', () => {
  assert.equal(readInvoiceKey('7891234567895'), null)
})
