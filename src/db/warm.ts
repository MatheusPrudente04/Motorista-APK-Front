import type { SQLiteDatabase } from 'expo-sqlite'

export type AccountRow = {
  bubble_id: string
  cliente_id: string | null
  cliente: string | null
  rota: string | null
  codigo_de_operacao: string | null
  confirmacao_do_motorista: number | null
  confirmacao_de_retorno: number | null
  confirmacao_responsavel_da_loja: number | null
  exige_codigo_loja: number | null
  bubble_criado_em: string | null
  caixas: string | null
}

export async function getAccounts(db: SQLiteDatabase) {
  return db.getAllAsync<AccountRow>(
    `SELECT a.bubble_id, a.cliente_id, p.nome AS cliente, a.rota_id AS rota, a.codigo_de_operacao,
            a.confirmacao_do_motorista, a.confirmacao_de_retorno, a.confirmacao_responsavel_da_loja, a.exige_codigo_loja, a.bubble_criado_em,
            (SELECT json_group_object(tipo_caixa_codigo, quantidade)
             FROM conta_corrente_caixa c WHERE c.conta_corrente_id = a.bubble_id) AS caixas
     FROM conta_corrente a LEFT JOIN parceiro p ON p.bubble_id = a.cliente_id
     ORDER BY a.bubble_criado_em`)
}

export async function getReturnCustomers(db: SQLiteDatabase) {
  return db.getAllAsync<{ cliente_id: string; codigo: string | null; nome: string | null; latitude: number | null; longitude: number | null }>(
    `SELECT cliente_id, codigo, nome, latitude, longitude
     FROM cliente_retorno ORDER BY nome COLLATE NOCASE, codigo COLLATE NOCASE`,
  )
}

export async function getPickups(db: SQLiteDatabase) {
  return db.getAllAsync<{ bubble_id: string; fornecedor: string | null; objeto: string | null; endereco_texto: string | null; motivo_da_nao_colheta: string | null }>(
    `SELECT bubble_id, fornecedor, objeto, endereco_texto, motivo_da_nao_colheta
     FROM recolhimento WHERE COALESCE(recolhido, 0) = 0 ORDER BY data`,
  )
}

export type SignatureRow = {
  bubble_id: string
  numero_do_documento: string | null
  nota: string | null
  cliente: string | null
  cliente_id: string | null
  codigo_cliente: string | null
  data_de_entrega: string | null
}

// Canhotos ainda não assinados: o leitor procura por eles pelo código do cliente, como a página.
export async function getSignatures(db: SQLiteDatabase) {
  return db.getAllAsync<SignatureRow>(
    `SELECT c.bubble_id, c.numero_do_documento, c.nota, p.nome AS cliente, c.cliente_id,
            COALESCE(p.codigo, c.codigo_do_cliente) AS codigo_cliente, c.data_de_entrega
     FROM controle_assinatura c LEFT JOIN parceiro p ON p.bubble_id = c.cliente_id
     WHERE COALESCE(c.assinado, 0) = 0 AND COALESCE(c.cancelado, 0) = 0
     ORDER BY c.data_de_entrega LIMIT 300`,
  )
}

export async function getRouteEnd(db: SQLiteDatabase) {
  return db.getFirstAsync<{ bubble_id: string }>(
    `SELECT f.bubble_id FROM fim_de_rota f
     JOIN escala e ON e.fim_de_rota_id = f.bubble_id
     WHERE COALESCE(f.encerrado, 0) = 0 LIMIT 1`,
  )
}

export async function applyLocalEvent(db: SQLiteDatabase, type: string, payload: Record<string, unknown>) {
  if (type === 'entrega_confirmada' && typeof payload.cliente_id === 'string')
    await db.runAsync(
      `UPDATE conta_corrente SET confirmacao_do_motorista = 1
       WHERE cliente_id = ? AND codigo_de_operacao = 'S' AND COALESCE(confirmacao_do_motorista, 0) = 0`,
      payload.cliente_id,
    )
  else if (type === 'entrega_confirmada' && typeof payload.conta_corrente_id === 'string')
    await db.runAsync('UPDATE conta_corrente SET confirmacao_do_motorista = 1 WHERE bubble_id = ?', payload.conta_corrente_id)
  if (type === 'retorno_caixa' && typeof payload.conta_corrente_id === 'string')
    await db.runAsync('UPDATE conta_corrente SET confirmacao_de_retorno = 1 WHERE bubble_id = ?', payload.conta_corrente_id)
  if (type === 'recolhimento_feito' && typeof payload.recolhimento_id === 'string')
    await db.runAsync('UPDATE recolhimento SET recolhido = 1 WHERE bubble_id = ?', payload.recolhimento_id)
  if (type === 'canhoto_fotografado' && typeof payload.controle_assinatura_id === 'string' && payload.controle_assinatura_id)
    await db.runAsync('UPDATE controle_assinatura SET assinado = 1 WHERE bubble_id = ?', payload.controle_assinatura_id)
  if (type === 'entrega_confirmada' && typeof payload.cliente_id === 'string')
    await db.runAsync('UPDATE controle_assinatura SET entregue = 1 WHERE cliente_id = ? AND COALESCE(entregue, 0) = 0', payload.cliente_id)
  if (type === 'retorno_loja_confirmado' && typeof payload.cliente_id === 'string')
    await db.runAsync(
      `UPDATE conta_corrente SET confirmacao_do_motorista = 1, codigo_de_operacao = 'E'
       WHERE cliente_id = ? AND codigo_de_operacao = 'L'`, payload.cliente_id,
    )
  if (type === 'aviso_carteira_lido' && typeof payload.validade_carteira_id === 'string')
    await db.runAsync(
      `UPDATE validade_carteira SET ${payload.aviso === 2 ? 'aviso_2_ok' : 'aviso_1_ok'} = 1 WHERE bubble_id = ?`,
      payload.validade_carteira_id,
    )
  if (type === 'rota_encerrada' && typeof payload.fim_de_rota_id === 'string')
    await db.runAsync('UPDATE fim_de_rota SET encerrado = 1 WHERE bubble_id = ?', payload.fim_de_rota_id)
}

// Clientes com canhoto do dia em aberto e sem saída de caixas: entregam pela seta, sem foto (a página faz o mesmo).
export async function getDeliveriesWithoutBoxes(db: SQLiteDatabase) {
  return db.getAllAsync<{ cliente_id: string; cliente: string | null; notas: number }>(
    `SELECT c.cliente_id, p.nome AS cliente, COUNT(*) AS notas
     FROM controle_assinatura c LEFT JOIN parceiro p ON p.bubble_id = c.cliente_id
     WHERE c.cliente_id IS NOT NULL AND COALESCE(c.entregue, 0) = 0 AND COALESCE(c.cancelado, 0) = 0
       AND NOT EXISTS (
         SELECT 1 FROM conta_corrente a
         WHERE a.cliente_id = c.cliente_id AND a.codigo_de_operacao = 'S' AND COALESCE(a.confirmacao_do_motorista, 0) = 0)
     GROUP BY c.cliente_id, p.nome ORDER BY p.nome COLLATE NOCASE`,
  )
}

// Retornos que a loja lançou ("L") e confirmou, aguardando a conferência do motorista; somados por cliente.
export async function getStoreReturns(db: SQLiteDatabase) {
  return db.getAllAsync<{ cliente_id: string; cliente: string | null; caixas: string | null }>(
    `SELECT a.cliente_id, p.nome AS cliente,
            (SELECT json_group_object(tipo_caixa_codigo, total) FROM (
               SELECT c.tipo_caixa_codigo, SUM(c.quantidade) AS total
               FROM conta_corrente_caixa c JOIN conta_corrente b ON b.bubble_id = c.conta_corrente_id
               WHERE b.cliente_id = a.cliente_id AND b.codigo_de_operacao = 'L'
                 AND COALESCE(b.confirmacao_responsavel_da_loja, 0) = 1 AND COALESCE(b.confirmacao_do_motorista, 0) = 0
               GROUP BY c.tipo_caixa_codigo)) AS caixas
     FROM conta_corrente a LEFT JOIN parceiro p ON p.bubble_id = a.cliente_id
     WHERE a.codigo_de_operacao = 'L' AND COALESCE(a.confirmacao_responsavel_da_loja, 0) = 1
       AND COALESCE(a.confirmacao_do_motorista, 0) = 0 AND a.cliente_id IS NOT NULL
     GROUP BY a.cliente_id, p.nome ORDER BY p.nome COLLATE NOCASE`,
  )
}

// Aviso de vencimento da carteira que já passou da data e o motorista ainda não viu.
export async function getDueLicenseNotice(db: SQLiteDatabase) {
  const now = new Date().toISOString()
  const row = await db.getFirstAsync<{ bubble_id: string; data_de_validade: string | null; aviso: number }>(
    `SELECT bubble_id, data_de_validade,
            CASE WHEN COALESCE(aviso_1_ok, 0) = 0 AND data_de_aviso_1 <= ? THEN 1 ELSE 2 END AS aviso
     FROM validade_carteira
     WHERE (COALESCE(aviso_1_ok, 0) = 0 AND data_de_aviso_1 <= ?) OR (COALESCE(aviso_2_ok, 0) = 0 AND data_aviso_2 <= ?)
     ORDER BY data_de_validade LIMIT 1`, now, now, now,
  )
  return row
}

export type OpenCheckout = {
  bubble_id: string
  data_de_saida: string | null
  placa: string | null
  motorista: string | null
  ajudante: string | null
}

// Check-out liberado e não verificado: o mesmo que o atalho "Check-list" da página abre.
export async function getOpenCheckout(db: SQLiteDatabase) {
  return db.getFirstAsync<OpenCheckout>(
    `SELECT c.bubble_id, c.data_de_saida, v.placa, m.nome AS motorista, a.nome AS ajudante
     FROM check_out c
     LEFT JOIN veiculo v ON v.bubble_id = c.veiculo_id
     LEFT JOIN parceiro m ON m.bubble_id = c.motorista_id
     LEFT JOIN parceiro a ON a.bubble_id = c.ajudante_id
     WHERE COALESCE(c.liberado, 0) = 1 AND COALESCE(c.verificado, 0) = 0
     ORDER BY c.data_de_saida DESC LIMIT 1`,
  )
}

// Vistorias já registradas neste aparelho, para mostrar o que falta de cada check-out.
export async function getInspectionEvents(db: SQLiteDatabase) {
  return db.getAllAsync<{ payload: string; status: string }>(
    "SELECT payload, status FROM evento_pendente WHERE tipo = 'vistoria_registrada' ORDER BY criado_em",
  )
}
