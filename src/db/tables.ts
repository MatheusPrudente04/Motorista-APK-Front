// Tabelas que o pull pode preencher, por pool. tipo_caixa e checklist_item são sementes fixas do schema.
export const WARM_TABLES = [
  'cliente_retorno', 'rota_do_dia', 'rota_do_dia_cliente', 'fim_de_rota', 'escala', 'check_out', 'check_out_item',
  'validade_carteira', 'conta_corrente', 'conta_corrente_caixa', 'divergencia_chegada', 'divergencia_caixa',
  'recolhimento', 'controle_assinatura', 'check_list_bus', 'lista_check_list_bus', 'lista_check_list_bus_foto',
]
export const COLD_TABLES = ['endereco', 'parceiro', 'produto', 'rota', 'veiculo', 'pedido_cliente', 'posicao_geografica']

