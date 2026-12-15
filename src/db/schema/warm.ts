// Pool morno: operação do turno ativo. Lido pela tela, substituído a cada pull e limpo na troca de motorista.
export const WARM_SCHEMA = String.raw`
-- Lista de clientes habilitados para lançamento de retorno, enviada separada do cadastro reduzido.
CREATE TABLE IF NOT EXISTS cliente_retorno (
  cliente_id TEXT PRIMARY KEY,
  codigo TEXT,
  nome TEXT,
  latitude REAL,
  longitude REAL
);

-- ===== Rota do dia (lida pela página; montada pelo backend rota_do_dia_do_motorista) =====

CREATE TABLE IF NOT EXISTS rota_do_dia (
  bubble_id TEXT PRIMARY KEY,                -- rota do dia do cadastro de parceiros e usuario
  pessoa_id TEXT REFERENCES parceiro (bubble_id) -- pessoa (motorista)
);

CREATE TABLE IF NOT EXISTS rota_do_dia_cliente (
  rota_do_dia_id TEXT NOT NULL REFERENCES rota_do_dia (bubble_id),
  cliente_id TEXT NOT NULL REFERENCES parceiro (bubble_id), -- clientes (lista)
  ordem INTEGER NOT NULL,                    -- posição na lista do Bubble (ordem de visita)
  PRIMARY KEY (rota_do_dia_id, cliente_id)
);

-- ===== Escala, fim de rota, check-out =====

CREATE TABLE IF NOT EXISTS fim_de_rota (
  bubble_id TEXT PRIMARY KEY,                -- fim de rota
  motorista_id TEXT REFERENCES parceiro (bubble_id), -- motorista
  ajudante_id TEXT REFERENCES parceiro (bubble_id),  -- ajudante
  rota_id TEXT REFERENCES rota (bubble_id),          -- rota
  veiculo_id TEXT REFERENCES veiculo (bubble_id),    -- veículo
  data_de_saida TEXT,                        -- data de saída
  data_e_hora_de_encerramento TEXT,          -- data e hora de encerramento (escrito pela página)
  encerrado INTEGER CHECK (encerrado IN (0, 1)),     -- encerrado (escrito pela página)
  verificado INTEGER CHECK (verificado IN (0, 1))
);

CREATE TABLE IF NOT EXISTS escala (
  bubble_id TEXT PRIMARY KEY,                -- escala
  motorista_id TEXT REFERENCES parceiro (bubble_id), -- Motorista
  ajudante_id TEXT REFERENCES parceiro (bubble_id),  -- ajudante
  rota_id TEXT REFERENCES rota (bubble_id),          -- rota
  veiculo_id TEXT REFERENCES veiculo (bubble_id),    -- veículo
  fim_de_rota_id TEXT REFERENCES fim_de_rota (bubble_id), -- fim de rota referente
  data_de_saida TEXT,                        -- data de saída
  motorista_dobra INTEGER CHECK (motorista_dobra IN (0, 1)), -- motorista dobra?
  ajudante_dobra INTEGER CHECK (ajudante_dobra IN (0, 1)),   -- ajudante dobra
  criado_por_id TEXT                         -- criado por (-> parceiro; auditoria, sem FK)
);

CREATE TABLE IF NOT EXISTS check_out (
  bubble_id TEXT PRIMARY KEY,                -- check out
  motorista_id TEXT REFERENCES parceiro (bubble_id), -- Motorista
  ajudante_id TEXT REFERENCES parceiro (bubble_id),  -- Ajudante
  rota_id TEXT REFERENCES rota (bubble_id),          -- rota
  veiculo_id TEXT REFERENCES veiculo (bubble_id),    -- veículo
  km_de_saida REAL,                          -- km de saída
  numero_do_trava TEXT,                      -- número do trava
  numero_do_lacre TEXT,                      -- numero do lacre
  numero_do_carrinho REAL,                   -- numero do carrinho
  data_de_saida TEXT,                        -- data de saida
  chegada TEXT,                              -- chegada
  pontos_do_motorista REAL,                  -- pontos do motorista
  ano_do_documento TEXT,                     -- ano do documento
  observacoes_admi TEXT,                     -- Observações admi
  observacoes_veiculo TEXT,                  -- Observações Veículo
  liberado INTEGER CHECK (liberado IN (0, 1)),   -- liberado?
  verificado INTEGER CHECK (verificado IN (0, 1)) -- verificado?
  -- Os 28 itens de checklist (booleanos) ficam em check_out_item, não em colunas.
);

CREATE TABLE IF NOT EXISTS check_out_item (
  check_out_id TEXT NOT NULL REFERENCES check_out (bubble_id),
  item_codigo TEXT NOT NULL REFERENCES checklist_item (codigo),
  conforme INTEGER NOT NULL CHECK (conforme IN (0, 1)),  -- valor do booleano do Bubble
  PRIMARY KEY (check_out_id, item_codigo)
);

CREATE TABLE IF NOT EXISTS validade_carteira (
  bubble_id TEXT PRIMARY KEY,                -- data de validade da carteira de motorista
  motorista_id TEXT REFERENCES parceiro (bubble_id), -- motorista
  data_de_validade TEXT,                     -- data de validade
  data_de_aviso_1 TEXT,                      -- data de aviso 1
  data_aviso_2 TEXT,                         -- data aviso 2
  aviso_1_ok INTEGER CHECK (aviso_1_ok IN (0, 1)), -- aviso 1 ok? (escrito pela página)
  aviso_2_ok INTEGER CHECK (aviso_2_ok IN (0, 1))  -- aviso 2 ok? (escrito pela página)
);

-- ===== Operação: conta corrente (movimento de caixas e entregas) =====

CREATE TABLE IF NOT EXISTS conta_corrente (
  bubble_id TEXT PRIMARY KEY,                -- conta corrente (criada e alterada pela página)
  rota_id TEXT REFERENCES rota (bubble_id),          -- rota
  motorista_id TEXT REFERENCES parceiro (bubble_id), -- motorista
  ajudante_id TEXT REFERENCES parceiro (bubble_id),  -- ajudante
  cliente_id TEXT REFERENCES parceiro (bubble_id),   -- cliente/produtor (chave interna "responsável")
  responsavel_cl_id TEXT,                    -- responsável c/l (-> parceiro; sem FK)
  endereco_check_id TEXT REFERENCES endereco (bubble_id), -- Check (GeographicAddress)
  regiao TEXT,                               -- região (option set)
  expedicao TEXT,                            -- expedição (option set)
  codigo_de_operacao TEXT,                   -- código de operação
  distancia REAL,                            -- distância (o Bubble tem também "distancia": unificados)
  hora_de_descarga TEXT,                     -- hora de descarga
  data_e_hora_de_entrega TEXT,               -- data e hora de entrega
  lacre TEXT,                                -- lacre
  motivo_da_nao_coleta TEXT,                 -- motivo da não coleta
  observacoes_de_recepcao_da_loja TEXT,      -- observações de recepção da loja
  observacoes_e_placa TEXT,                  -- Observações e placa
  recebido_por_id TEXT,                      -- recebido por (-> parceiro; sem FK)
  feito_por_telefone TEXT,                   -- feito por telefone (PII)
  quem_lancou_id TEXT,                       -- quem lançou (-> parceiro; auditoria, sem FK)
  quem_lancou_colaborador_id TEXT,           -- quem lançou colaborador (-> COLABORADORES; sem FK)
  cnpj_da_empresa_que_lancou TEXT,           -- cnpj da empresa que lançou
  quem_alterou_id TEXT,                      -- Quem alterou? (-> parceiro; auditoria, sem FK)
  confirmacao_de_retorno INTEGER CHECK (confirmacao_de_retorno IN (0, 1)),
  confirmacao_do_motorista INTEGER CHECK (confirmacao_do_motorista IN (0, 1)),
  confirmacao_responsavel_da_loja INTEGER CHECK (confirmacao_responsavel_da_loja IN (0, 1)),
  liberado INTEGER CHECK (liberado IN (0, 1)),          -- Liberado
  alteracao INTEGER CHECK (alteracao IN (0, 1)),        -- Alteração
  calcular_motorista INTEGER CHECK (calcular_motorista IN (0, 1)),
  calcular_ajudante INTEGER CHECK (calcular_ajudante IN (0, 1)),
  ceasa INTEGER CHECK (ceasa IN (0, 1)),
  audio TEXT,                                -- audio (arquivo)
  foto TEXT,                                 -- foto (imagem)
  url_foto TEXT,                             -- URL FOTO
  foto_de_recepcao_da_loja TEXT,             -- foto de recepção da loja
  bubble_criado_em TEXT,                     -- Created Date (data operacional do movimento)
  bubble_modificado_em TEXT                  -- Modified Date
  -- EXCLUÍDOS do APK: token e permissão da conta (sensíveis), cpf (PII; use motorista_id).
);

CREATE TABLE IF NOT EXISTS conta_corrente_caixa (
  conta_corrente_id TEXT NOT NULL REFERENCES conta_corrente (bubble_id),
  tipo_caixa_codigo TEXT NOT NULL REFERENCES tipo_caixa (codigo),
  quantidade REAL NOT NULL,                  -- valor da coluna do tipo de caixa no Bubble
  PRIMARY KEY (conta_corrente_id, tipo_caixa_codigo)
);

CREATE TABLE IF NOT EXISTS divergencia_chegada (
  bubble_id TEXT PRIMARY KEY,                -- divergencia na chegada (criada pela página)
  identificacao_unica TEXT,                  -- identificação unica
  cliente_id TEXT REFERENCES parceiro (bubble_id),  -- cliente/produtor
  ajudante_id TEXT REFERENCES parceiro (bubble_id), -- ajudante
  responsavel_id TEXT,                       -- responsável (-> parceiro; sem FK)
  reclamante_id TEXT,                        -- Reclamante (-> parceiro; sem FK)
  passo_anterior TEXT,                       -- passo anterior
  bubble_criado_em TEXT
);

-- Uma linha por tipo de caixa. Nem todo tipo tem as 4 medidas: campos ausentes ficam NULL.
--   deveria_ter  <- "deveria ter X" / "X deveria ter" / "legumes deveria chegar"
--   lancado      <- "foi lançado X" (bandeja, caixotão, maloqueira) / "pregado lançado"
--   chegou       <- "X chegou" (água de coco, legumes)
--   diferenca    <- "X diferença" / "X diferenca"
CREATE TABLE IF NOT EXISTS divergencia_caixa (
  divergencia_id TEXT NOT NULL REFERENCES divergencia_chegada (bubble_id),
  tipo_caixa_codigo TEXT NOT NULL REFERENCES tipo_caixa (codigo),
  deveria_ter REAL,
  lancado REAL,
  chegou REAL,
  diferenca REAL,
  PRIMARY KEY (divergencia_id, tipo_caixa_codigo)
);

-- ===== Recolhimento =====

CREATE TABLE IF NOT EXISTS recolhimento (
  bubble_id TEXT PRIMARY KEY,                -- RECOLHIMENTOS (página altera "recolhido")
  data TEXT,                                 -- data
  endereco_texto TEXT,                       -- ENDEREÇO (texto)
  fornecedor TEXT,                           -- FORNECEDOR
  telefone_do_fornecedor TEXT,               -- TELEFONE DO FORNECEDOR (PII)
  objeto TEXT,                               -- OBJETO
  motorista_id TEXT REFERENCES parceiro (bubble_id), -- MOTORISTA
  rota_id TEXT REFERENCES rota (bubble_id),          -- ROTA
  veiculo_id TEXT REFERENCES veiculo (bubble_id),    -- veiculo
  motivo_da_nao_colheta TEXT,                -- motivo da não colheta (grafia do Bubble)
  recolhido INTEGER CHECK (recolhido IN (0, 1)),
  comunicado INTEGER CHECK (comunicado IN (0, 1))
  -- lista de emails fica no servidor (comunicação ao fornecedor é do backend).
);

-- ===== Canhoto: "controle de assinaturas" (interno controle_de_canhotos; swagger controledeassinaturas) =====

CREATE TABLE IF NOT EXISTS controle_assinatura (
  bubble_id TEXT PRIMARY KEY,                -- controle de assinaturas (página altera "entregue")
  numero_do_documento TEXT,                  -- numero do documento
  nota TEXT,                                 -- nota
  numero_pedido_sap TEXT,                    -- numero pedido SAP
  numero_do_pedido_do_cliente TEXT,          -- numero do pedido do cliente
  codigo_do_cliente TEXT,                    -- codigo do cliente
  cliente_id TEXT REFERENCES parceiro (bubble_id),   -- CLIENTE/FORNECEDOR
  rota_id TEXT REFERENCES rota (bubble_id),          -- rota
  veiculo_do_dia_id TEXT REFERENCES veiculo (bubble_id), -- veículo do dia
  responsavel_id TEXT,                       -- responsável (-> parceiro; sem FK)
  quem_coletou_id TEXT,                      -- quem coletou (-> parceiro; sem FK)
  assinatura_retirada_por_id TEXT,           -- assinatura retirada por: (-> parceiro; sem FK)
  regiao_do_cliente TEXT,                    -- REGIÃO DO CLIENTE (option set)
  data_de_entrega TEXT,                      -- DATA DE ENTREGA
  data_e_hora_da_coleta TEXT,                -- data e hora da coleta
  posicao TEXT,                              -- posição (texto no Bubble)
  id_do_aparelho TEXT,                       -- id do aparelho
  motivo_da_nao_colheta TEXT,                -- motivo da não colheta?
  url_da_autenticacao TEXT,                  -- url da autenticação
  roteirizacao_do_dia REAL,                  -- roteirização do dia (ordem na rota)
  entregue INTEGER CHECK (entregue IN (0, 1)),       -- entregue (escrito pela página)
  assinado INTEGER CHECK (assinado IN (0, 1)),       -- assinado
  impresso INTEGER CHECK (impresso IN (0, 1)),       -- impresso
  cancelado INTEGER CHECK (cancelado IN (0, 1)),     -- Cancelado
  rejeitado INTEGER CHECK (rejeitado IN (0, 1)),     -- Rejeitado
  doc_fechado INTEGER CHECK (doc_fechado IN (0, 1))  -- Doc_fechado
  -- EXCLUÍDOS do APK: chave, encriptografia, data de expiração do token (segredos);
  -- valor, boleto referente, cobrança, vencimento (financeiro).
);

-- ===== Checklist de ônibus (página motorista_onibus) =====

CREATE TABLE IF NOT EXISTS check_list_bus (
  bubble_id TEXT PRIMARY KEY,                -- check_list_bus
  data TEXT,                                 -- data
  escala_onibus_id TEXT,                     -- escala referente (-> escala onibus; não modelado, sem FK)
  feito INTEGER CHECK (feito IN (0, 1)),     -- feito
  motorista_id TEXT REFERENCES parceiro (bubble_id) -- motorista
  -- "lista de check list" é o inverso de lista_check_list_bus.check_list_bus_id: não duplicado.
);

CREATE TABLE IF NOT EXISTS lista_check_list_bus (
  bubble_id TEXT PRIMARY KEY,                -- lista_de_check_list_bus (criada pela página)
  onibus_id TEXT REFERENCES veiculo (bubble_id),            -- onibus
  check_list_bus_id TEXT REFERENCES check_list_bus (bubble_id), -- chek list referente bus
  oleo_verificado INTEGER CHECK (oleo_verificado IN (0, 1)),       -- óleo verificado
  agua_verificado INTEGER CHECK (agua_verificado IN (0, 1)),       -- agua verificado
  parte_eletrica_verificado INTEGER CHECK (parte_eletrica_verificado IN (0, 1)), -- parte elétrica verificado
  pneu_verificado INTEGER CHECK (pneu_verificado IN (0, 1)),       -- Pneu verificado
  visual_geral INTEGER CHECK (visual_geral IN (0, 1))              -- visual geral
);

CREATE TABLE IF NOT EXISTS lista_check_list_bus_foto (
  lista_check_list_bus_id TEXT NOT NULL REFERENCES lista_check_list_bus (bubble_id),
  foto_url TEXT NOT NULL,                    -- fotos (lista)
  PRIMARY KEY (lista_check_list_bus_id, foto_url)
);

CREATE INDEX IF NOT EXISTS ix_conta_corrente_operacao ON conta_corrente (codigo_de_operacao, cliente_id);

CREATE INDEX IF NOT EXISTS ix_controle_assinatura_cliente ON controle_assinatura (cliente_id, entregue, cancelado);
`
