// Chave de acesso da NF-e (44 dígitos), no código de barras do canhoto ou dentro do QR: CNPJ do emissor e número da nota.
export function readInvoiceKey(data: string) {
  const key = data.match(/\d{44}/)?.[0]
  return key ? { nota: key.slice(25, 34), cnpj: key.slice(6, 20) } : null
}
