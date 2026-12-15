const KEY_LENGTH = 44
const CHECK_DIGIT_INDEX = KEY_LENGTH - 1
const MAX_WEIGHT = 9

// Dígito verificador da chave da NF-e: módulo 11, pesos 2 a 9 da direita para a esquerda nos 43 primeiros dígitos.
export function hasValidCheckDigit(key: string) {
  let sum = 0
  let weight = 2
  for (let index = CHECK_DIGIT_INDEX - 1; index >= 0; index -= 1) {
    sum += Number(key[index]) * weight
    weight = weight === MAX_WEIGHT ? 2 : weight + 1
  }
  const remainder = sum % 11
  return (remainder < 2 ? 0 : 11 - remainder) === Number(key[CHECK_DIGIT_INDEX])
}

// Chave de acesso da NF-e (44 dígitos), no código de barras do canhoto ou dentro do QR. Leitura com dígito errado não vale.
export function readInvoiceKey(data: string) {
  const compact = data.replace(/[\s.]/g, '')
  for (const match of compact.matchAll(/(?=(\d{44}))/g)) {
    const key = match[1]
    if (hasValidCheckDigit(key)) return { key, nota: key.slice(25, 34), cnpj: key.slice(6, 20) }
  }
  return null
}
