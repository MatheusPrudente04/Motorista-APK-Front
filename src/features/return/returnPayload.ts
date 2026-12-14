// Os mesmos campos do popup de retorno da página motorista.
export type BoxType = 'bandeja' | 'caixotao' | 'maloqueira' | 'isopor' | 'agua_de_coco' | 'pregados'
export type BoxCounts = Record<BoxType, string>

export const BOX_TYPES: { id: BoxType; label: string }[] = [
  { id: 'bandeja', label: 'Bandeja' },
  { id: 'caixotao', label: 'Caixotão' },
  { id: 'maloqueira', label: 'Caixa pq (maloqueira)' },
  { id: 'isopor', label: 'Isopor' },
  { id: 'agua_de_coco', label: 'Água de coco' },
  { id: 'pregados', label: 'Pregados / descartáveis' },
]

export const emptyBoxCounts = () => Object.fromEntries(BOX_TYPES.map(({ id }) => [id, ''])) as BoxCounts

type ReturnPayload = { cliente_id: string; caixas: Record<string, number>; motivo_nao_coleta: string }
export type ReturnDraft = { error: string } | { payload: ReturnPayload }

// Só entram quantidades positivas; sem caixa nenhuma, o motivo de não coleta é obrigatório.
export function buildReturnPayload(customerId: string, counts: BoxCounts, noPickupReason: string): ReturnDraft {
  if (!customerId) return { error: 'Selecione o cliente do retorno.' }
  const caixas = Object.fromEntries(BOX_TYPES
    .map(({ id }): [string, number] => [id, Number.parseInt(counts[id], 10) || 0])
    .filter(([, quantity]) => quantity > 0))
  const reason = noPickupReason.trim()
  if (!Object.keys(caixas).length && !reason) return { error: 'Informe ao menos uma quantidade ou o motivo de não coleta.' }
  return { payload: { cliente_id: customerId, caixas, motivo_nao_coleta: reason } }
}
