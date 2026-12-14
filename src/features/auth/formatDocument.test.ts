import assert from 'node:assert/strict'
import test from 'node:test'
import { formatDocument, isValidDocumentLength, onlyDigits } from './formatDocument.ts'

test('mascara o CPF enquanto digita', () => {
  assert.equal(formatDocument('529'), '529')
  assert.equal(formatDocument('5299822'), '529.982.2')
  assert.equal(formatDocument('52998224725'), '529.982.247-25')
})

test('troca para a máscara de CNPJ a partir do 12º dígito', () => {
  assert.equal(formatDocument('112223330001'), '11.222.333/0001-')
  assert.equal(formatDocument('11222333000181'), '11.222.333/0001-81')
})

test('ignora o que não é dígito e corta em 14', () => {
  assert.equal(onlyDigits('11.222.333/0001-81999'), '11222333000181')
  assert.equal(formatDocument('abc'), '')
})

test('só CPF (11) e CNPJ (14) têm tamanho válido', () => {
  assert.equal(isValidDocumentLength('52998224725'), true)
  assert.equal(isValidDocumentLength('11222333000181'), true)
  assert.equal(isValidDocumentLength('529982247'), false)
  assert.equal(isValidDocumentLength('112223330001'), false)
})
