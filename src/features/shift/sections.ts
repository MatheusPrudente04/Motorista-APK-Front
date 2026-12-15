// Regras puras do turno: o que aparece na tela a partir do que está no aparelho.
import type { AccountRow, SignatureRow } from '../../db/database'

export type DeliveryBoxType = 'bandeja' | 'caixotao' | 'maloqueira' | 'outros' | 'isopor' | 'agua_de_coco'

export const DELIVERY_BOX_TYPES: { id: DeliveryBoxType; label: string }[] = [
  { id: 'bandeja', label: 'Bandeja' },
  { id: 'caixotao', label: 'Caixotão' },
  { id: 'maloqueira', label: 'Maloqueira' },
  { id: 'outros', label: 'Outros' },
  { id: 'isopor', label: 'Isopor / legumes' },
  { id: 'agua_de_coco', label: 'Água de coco' },
]

export const STORE_RETURN_BOX_TYPES: { id: string; label: string }[] = [
  { id: 'bandeja', label: 'Bandeja' },
  { id: 'caixotao', label: 'Caixotão' },
  { id: 'maloqueira', label: 'Caixa pq (maloqueira)' },
  { id: 'isopor', label: 'Isopor' },
  { id: 'agua_de_coco', label: 'Água de coco' },
]

export type DeliveryGroup = {
  clienteId: string
  cliente: string
  rota: string | null
  requiresStoreCode: boolean
  expected: Record<DeliveryBoxType, number>
}

export function parseBoxes(json: string | null): Record<string, number> {
  if (!json) return {}
  // Cache de caixas ilegível vale como sem caixas: o motorista ainda consegue informar a contagem.
  try { return JSON.parse(json) as Record<string, number> } catch { return {} }
}

const emptyCounts = () => Object.fromEntries(DELIVERY_BOX_TYPES.map(({ id }) => [id, 0])) as Record<DeliveryBoxType, number>

// Saídas ainda não confirmadas, somadas por cliente.
export function groupDeliveries(accounts: AccountRow[]): DeliveryGroup[] {
  const grouped = new Map<string, DeliveryGroup>()
  for (const account of accounts) {
    if (account.codigo_de_operacao !== 'S' || account.confirmacao_do_motorista || !account.cliente_id) continue
    let group = grouped.get(account.cliente_id)
    if (!group) {
      group = {
        clienteId: account.cliente_id,
        cliente: account.cliente ?? 'Cliente sem nome',
        rota: account.rota,
        requiresStoreCode: false,
        expected: emptyCounts(),
      }
      grouped.set(account.cliente_id, group)
    }
    if (account.exige_codigo_loja) group.requiresStoreCode = true
    const boxes = parseBoxes(account.caixas)
    for (const { id } of DELIVERY_BOX_TYPES) group.expected[id] += Number(boxes[id]) || 0
  }
  for (const group of grouped.values())
    for (const { id } of DELIVERY_BOX_TYPES) group.expected[id] = Math.abs(group.expected[id])
  return [...grouped.values()]
}

export type PendingAction = { tipo: string; payload: string }

// Campo do payload que identifica o item da tela em cada tipo de evento.
const TARGET_FIELD: Record<string, string> = {
  entrega_confirmada: 'cliente_id',
  recolhimento_feito: 'recolhimento_id',
  canhoto_fotografado: 'controle_assinatura_id',
  retorno_loja_confirmado: 'cliente_id',
  rota_encerrada: 'fim_de_rota_id',
}

export const pendingKey = (type: string, targetId: string) => `${type}:${targetId}`

// Offline o banco só muda quando o servidor aceita; a fila diz o que já foi registrado.
export function pendingKeys(actions: PendingAction[]) {
  const keys = new Set<string>()
  for (const { tipo, payload } of actions) {
    const field = TARGET_FIELD[tipo]
    if (!field) continue
    let target: unknown
    try { target = (JSON.parse(payload) as Record<string, unknown>)[field] } catch { continue }
    if (typeof target === 'string' && target) keys.add(pendingKey(tipo, target))
  }
  return keys
}

export type TurnData = {
  accounts: AccountRow[]
  deliveriesWithoutBoxes: { cliente_id: string; cliente: string | null; notas: number }[]
  pickups: { bubble_id: string; fornecedor: string | null; objeto: string | null; endereco_texto: string | null }[]
  storeReturns: { cliente_id: string; cliente: string | null; caixas: string | null }[]
  signatures: SignatureRow[]
  pendingActions: PendingAction[]
}

// done: a ação já está na fila deste aparelho.
export type TurnItem = { key: string; done: boolean } & (
  | { kind: 'delivery'; group: DeliveryGroup }
  | { kind: 'noBoxes'; clienteId: string; cliente: string | null; notas: number }
  | { kind: 'pickup'; id: string; fornecedor: string | null; objeto: string | null; endereco: string | null }
  | { kind: 'storeReturn'; clienteId: string; cliente: string | null; caixas: string | null }
  | { kind: 'signature'; signature: SignatureRow }
)

export type SectionKey = 'deliveries' | 'noBoxes' | 'pickups' | 'storeReturns' | 'signatures'
export type TurnSection = { key: SectionKey; title: string; empty: string; data: TurnItem[] }

export function buildSections(turn: TurnData): TurnSection[] {
  const queued = pendingKeys(turn.pendingActions)
  const done = (type: string, id: string) => queued.has(pendingKey(type, id))
  const sections: TurnSection[] = [
    {
      key: 'deliveries', title: 'Entregas do turno', empty: 'Nenhuma entrega pendente foi encontrada no pacote do turno.',
      data: groupDeliveries(turn.accounts).map((group) => (
        { kind: 'delivery', key: `entrega-${group.clienteId}`, group, done: done('entrega_confirmada', group.clienteId) })),
    },
    {
      key: 'noBoxes', title: 'Entregas sem caixas', empty: '',
      data: turn.deliveriesWithoutBoxes.map((row) => (
        { kind: 'noBoxes', key: `sem-caixas-${row.cliente_id}`, clienteId: row.cliente_id, cliente: row.cliente, notas: row.notas,
          done: done('entrega_confirmada', row.cliente_id) })),
    },
    {
      key: 'pickups', title: 'Recolhimentos', empty: 'Nenhum recolhimento pendente no pacote.',
      data: turn.pickups.map((row) => (
        { kind: 'pickup', key: `recolhimento-${row.bubble_id}`, id: row.bubble_id, fornecedor: row.fornecedor, objeto: row.objeto,
          endereco: row.endereco_texto, done: done('recolhimento_feito', row.bubble_id) })),
    },
    {
      key: 'storeReturns', title: 'Retornos lançados pela loja', empty: 'Nenhum retorno da loja aguardando sua conferência.',
      data: turn.storeReturns.map((row) => (
        { kind: 'storeReturn', key: `loja-${row.cliente_id}`, clienteId: row.cliente_id, cliente: row.cliente, caixas: row.caixas,
          done: done('retorno_loja_confirmado', row.cliente_id) })),
    },
    {
      key: 'signatures', title: 'Canhotos pendentes', empty: 'Nenhum canhoto pendente no pacote.',
      data: turn.signatures.map((signature) => (
        { kind: 'signature', key: `canhoto-${signature.bubble_id}`, signature, done: done('canhoto_fotografado', signature.bubble_id) })),
    },
  ]
  // "Entregas sem caixas" só aparece quando há alguma.
  return sections.filter((section) => section.data.length || section.empty)
}
