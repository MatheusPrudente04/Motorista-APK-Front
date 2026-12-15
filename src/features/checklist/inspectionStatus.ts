// Situação de cada vista de um check-out, a partir da fila do aparelho (o registro mais novo vale).
export function inspectionStatus(events: { payload: string; status: string }[], checkoutId: string) {
  const result: Record<string, string> = {}
  for (const event of events) {
    let payload: { check_out_id?: string; posicao?: string }
    try { payload = JSON.parse(event.payload) as typeof payload } catch { continue }
    if (payload.check_out_id !== checkoutId || !payload.posicao) continue
    if (event.status === 'recusado') result[payload.posicao] = 'Recusada pelo servidor. Registre de novo.'
    else if (event.status === 'aceito' || event.status === 'repetido') result[payload.posicao] = 'Enviada'
    else result[payload.posicao] = 'Salva no aparelho, aguardando envio'
  }
  return result
}
