// Texto para o motorista a partir do motivo que a API devolve (mesmos textos da página motorista).
const BY_REASON: Record<string, string> = {
  payload_invalido: 'Há dados faltando ou inválidos. Confira e tente de novo.',
  fora_do_pacote: 'Este cliente ou registro não faz parte do seu turno. Atualize o turno.',
  funcao_nao_definida: 'Seu cadastro está sem função (Motorista ou Ajudante). Procure a logística.',
  longe_do_cliente: 'Você está a mais de 2 km do cliente.',
  retorno_lancado_pela_loja: 'A loja já lançou um retorno para este cliente. Confira em "Retornos lançados pela loja".',
  conta_sem_cnpj: 'A conta da empresa está sem CNPJ. Procure a logística.',
  foto_obrigatoria: 'A foto é obrigatória para esta entrega.',
  nota_nao_encontrada: 'Foto recebida, mas a nota não foi encontrada. A logística vai conferir.',
  baixa_parcial: 'Registrado, mas parte da baixa falhou. Avise a logística e não lance de novo.',
  codigo_loja_invalido: 'Código da loja incorreto. Peça o código ao responsável da loja para alterar a contagem.',
  nada_a_confirmar: 'Não há retorno da loja aguardando conferência para este cliente.',
  motorista_nao_autorizado: 'Motorista não encontrado ou inativo. Procure a logística.',
}

export function reasonMessage(reason: string | null | undefined) {
  if (!reason) return 'O registro foi recusado. Procure a logística.'
  return BY_REASON[reason] ?? `O registro foi recusado (${reason}). Procure a logística.`
}
