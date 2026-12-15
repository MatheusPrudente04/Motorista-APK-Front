export type LoginResponse = { token: string; expira_em: string; nome: string }
export type PullTable = { nome: string; linhas: Record<string, unknown>[] }
export type PullResponse = {
  pacote_id: string
  pacote: string
  emitido_em: string
  expira_em: string
  tabelas: PullTable[]
}
export type SyncStatus = 'aceito' | 'repetido' | 'recusado' | 'pendente'
export type SyncResponse = {
  resultados: { id: string; status: SyncStatus; motivo?: string | null }[]
  recebido_em: string
}
export type Statement = {
  coletados_16h: Record<string, number>
  movimentos: {
    id: string
    data: string
    cliente?: string | null
    operacao?: string | null
    descricao?: string | null
    caixas: Record<string, number>
    foto_url?: string | null
  }[]
}
export type GpsResponse = { recebidos: number; repetido: boolean }

const baseUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/$/, '')
const accessCode = (process.env.EXPO_PUBLIC_ACCESS ?? '').trim()
export const DEMO_MODE = __DEV__ && !baseUrl

export class ApiError extends Error {
  constructor(message: string, readonly status?: number, readonly code?: string) {
    super(message)
    this.name = 'ApiError'
  }
}

let onUnauthorized: (() => void) | undefined
// A sessão registra aqui o que fazer quando a API recusa o token.
export const setUnauthorizedHandler = (handler: (() => void) | undefined) => { onUnauthorized = handler }

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  if (!baseUrl) throw new ApiError('Configure EXPO_PUBLIC_API_URL para conectar à API.')
  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new ApiError('Sem conexão com o servidor. Os registros continuam salvos no aparelho.')
  }

  const body = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401 && token) onUnauthorized?.()
    throw new ApiError(body?.mensagem ?? `Falha na API (${response.status}).`, response.status, body?.codigo)
  }
  return body as T
}

export const api = {
  // documento: CPF ou CNPJ. "cpf" segue junto para a API publicada antes do login por CNPJ.
  // acesso: unidade fixada no build; a API recusa motorista de outra unidade.
  login: (documento: string, senha: string, deviceId: string) =>
    request<LoginResponse>('/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ documento, cpf: documento, senha, aparelho_id: deviceId, acesso: accessCode }),
    }),

  pull: (token: string) => request<PullResponse>('/v1/sync/pull', {}, token),

  push: (token: string, sealedPackage: string, event: Record<string, unknown>) =>
    request<SyncResponse>('/v1/sync/push', {
      method: 'POST',
      body: JSON.stringify({ pacote: sealedPackage, eventos: [event] }),
    }, token),

  statement: (token: string) => request<Statement>('/v1/extrato', {}, token),

  gps: (token: string, batch: {
    lote_id: string
    pacote: string
    pontos: { latitude: number; longitude: number; velocidade: number | null; registrado_em: string }[]
  }) => request<GpsResponse>('/v1/gps/pontos', { method: 'POST', body: JSON.stringify(batch) }, token),

  uploadFile: (token: string, fileId: string, uri: string, name: string, type: string) => {
    const form = new FormData()
    form.append('arquivo_id', fileId)
    form.append('arquivo', { uri, name, type } as unknown as Blob)
    return request<{ arquivo_id: string; url: string }>('/v1/arquivos', { method: 'POST', body: form }, token)
  },
}
