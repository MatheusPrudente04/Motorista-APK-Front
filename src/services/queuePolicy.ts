// Falha sem status (sem sinal), sessão vencida, limite de requisições ou erro do servidor valem para a fila inteira.
// Os demais erros 4xx são do próprio registro: ele continua salvo e a fila segue para o próximo.
export function blocksQueue(status: number | undefined) {
  return status === undefined || status === 401 || status === 408 || status === 429 || status >= 500
}
