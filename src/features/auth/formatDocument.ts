const CPF_DIGITS = 11
const CNPJ_DIGITS = 14

export const onlyDigits = (value: string) => value.replace(/\D/g, '').slice(0, CNPJ_DIGITS)
export const isValidDocumentLength = (digits: string) => digits.length === CPF_DIGITS || digits.length === CNPJ_DIGITS

// Máscara de CPF até 11 dígitos; de CNPJ a partir do 12º.
export function formatDocument(value: string) {
  const d = onlyDigits(value)
  if (d.length > CPF_DIGITS) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`
  if (d.length > 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
  if (d.length > 6) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
  if (d.length > 3) return `${d.slice(0, 3)}.${d.slice(3)}`
  return d
}
